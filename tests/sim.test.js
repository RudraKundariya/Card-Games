'use strict';
process.env.TRICK_HOLD_MS = '20'; // keep full games quick; the real pause is 4 seconds
const test = require('node:test');
const assert = require('node:assert');
const WebSocket = require('ws');
const { server } = require('../server/server');
const E = require('../server/engine');

let port;
test.before(async () => { await new Promise((r) => server.listen(0, r)); port = server.address().port; });
test.after(() => { server.close(); setTimeout(() => process.exit(0), 100); });

function client(name) {
  const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws');
  const c = { ws, name, state: null, token: null, errors: [], waiters: [] };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.type === 'state') { c.state = m.state; c.waiters.splice(0).forEach((f) => f()); }
    if (m.type === 'joined') c.token = m.token;
    if (m.type === 'error') c.errors.push(m.message);
  });
  c.open = new Promise((r) => ws.on('open', r));
  c.send = (o) => ws.send(JSON.stringify(o));
  c.next = () => new Promise((r) => c.waiters.push(r));
  return c;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 3000) { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timeout'); await sleep(5); } }

async function playGame(n) {
  const cs = []; for (let i = 0; i < n; i++) cs.push(client('P' + i));
  await Promise.all(cs.map((c) => c.open));
  cs[0].send({ type: 'create', name: 'P0', avatar: 0 });
  await until(() => cs[0].state);
  const code = cs[0].state.code;
  for (let i = 1; i < n; i++) { cs[i].send({ type: 'join', code, name: 'P' + i, avatar: i % 6 }); await until(() => cs[i].state && cs[i].state.players.length === i + 1); }
  // non-host cannot start; also cannot start before 3 handled elsewhere
  cs[1].send({ type: 'start' }); await sleep(30);
  assert.ok(cs[1].errors.some((e) => /host/i.test(e)));
  cs[0].send({ type: 'start' });
  await until(() => cs[0].state.phase === 'bidding');

  const audit = [];
  let guard = 0;
  while (cs[0].state.phase !== 'gameEnd') {
    if (++guard > 5000) throw new Error('stuck');
    const s0 = cs[0].state;
    if (s0.phase === 'bidding') {
      const t = s0.turn; const c = cs[t]; const st = c.state;
      // try an illegal bid first when restricted
      if (st.forbidden !== null) {
        const before = c.errors.length;
        c.send({ type: 'bid', value: st.forbidden }); await sleep(15);
        assert.ok(c.errors.length > before, 'forbidden bid must be rejected');
      }
      // out of turn bid rejected
      const other = cs[(t + 1) % n]; const be = other.errors.length;
      other.send({ type: 'bid', value: 0 }); await sleep(10);
      assert.ok(other.errors.length > be, 'out of turn bid must be rejected');
      let v; do { v = Math.floor(Math.random() * (st.cardsThisRound + 1)); } while (v === st.forbidden);
      c.send({ type: 'bid', value: v });
      await until(() => cs[0].state.phase !== 'bidding' || cs[0].state.turn !== t);
    } else if (s0.phase === 'playing' && s0.holding) {
      await sleep(5);
    } else if (s0.phase === 'playing') {
      const t = s0.turn; const c = cs[t]; const st = c.state;
      assert.ok(st.legal.length > 0);
      // try an illegal card if possible
      const ill = st.hand.find((h) => !st.legal.includes(h));
      if (ill) { const be = c.errors.length; c.send({ type: 'play', card: ill }); await sleep(10); assert.ok(c.errors.length > be, 'illegal card rejected'); }
      const card = st.legal[Math.floor(Math.random() * st.legal.length)];
      const handBefore = st.hand.length; const tricksBefore = st.trick.length;
      c.send({ type: 'play', card });
      await until(() => cs[0].state.turn !== t || cs[0].state.phase !== 'playing' || cs[0].state.trick.length !== tricksBefore || cs[0].state.trickDone);
      await sleep(5);
    } else if (s0.phase === 'roundEnd') {
      const last = cs[0].state.history[cs[0].state.history.length - 1];
      audit.push(last);
      const rnd = cs[0].state.round;
      cs.forEach((c) => c.send({ type: 'ack' }));
      await until(() => cs[0].state.round !== rnd || cs[0].state.phase === 'gameEnd');
    } else await sleep(5);
  }
  await sleep(30);
  const fin = cs[0].state;
  assert.strictEqual(fin.history.length, 16);
  const sums = new Array(n).fill(0);
  fin.history.forEach((h, i) => {
    assert.strictEqual(h.cards, E.CARDS_PER_ROUND[i]);
    assert.strictEqual(h.trump, 'SDCH'[i % 4]);
    assert.strictEqual(h.won.reduce((a, b) => a + b, 0), h.cards, 'tricks per round = cards');
    assert.notStrictEqual(h.bids.reduce((a, b) => a + b, 0), h.cards, 'bids never equal cards');
    h.pts.forEach((p, k) => { assert.strictEqual(p, h.bids[k] === h.won[k] ? h.bids[k] * 11 + 10 : 0); sums[k] += p; });
  });
  fin.players.forEach((p, k) => assert.strictEqual(p.total, sums[k]));
  const top = Math.max(...sums);
  assert.deepStrictEqual(fin.winners, sums.map((s, i) => (s === top ? i : -1)).filter((i) => i >= 0));
  // hands of others never leak
  cs.forEach((c) => assert.ok(c.state.hand.length === 0));
  cs.forEach((c) => c.ws.close());
}

for (const n of [3, 4, 5, 6]) test('full 16-round game with ' + n + ' players', { timeout: 120000 }, () => playGame(n));

test('all cards stay on the table before the hand is decided', () => {
  const { Room } = require('../server/rooms');
  const room = new Room('HOLD01');
  ['A', 'B', 'C'].forEach((n) => room.addPlayer(n, 0));
  room.start(0);
  while (room.phase === 'bidding') room.bid(room.turn, room.forbiddenForTurn() === 0 ? 1 : 0);
  for (let i = 0; i < 3; i++) room.play(room.turn, room.legalFor(room.turn)[0]);
  const v = room.viewFor(0);
  assert.strictEqual(v.phase, 'playing'); // round 1 has one card: scoreboard must wait too
  assert.strictEqual(v.holding, true);
  assert.strictEqual(v.trick.length, 3);
  assert.strictEqual(v.trickWinner, null);
  assert.deepStrictEqual(v.legal, []);
  assert.throws(() => room.play(0, '14S'), /not your turn/);
  assert.strictEqual(room.finishTrick(), true);
  assert.strictEqual(room.phase, 'roundEnd');
  assert.strictEqual(room.finishTrick(), false);
});

test('lobby rules, reconnect and chat', async () => {
  const a = client('a'), b = client('b'), c = client('c'), d = client('d');
  await Promise.all([a.open, b.open, c.open, d.open]);
  a.send({ type: 'create', name: 'Amit', avatar: 1 }); await until(() => a.state);
  const code = a.state.code;
  b.send({ type: 'join', code: code.toLowerCase(), name: 'Bina', avatar: 2 }); await until(() => b.state);
  b.send({ type: 'chat', text: 'hello <b>x</b>' }); await until(() => a.state.chat.some((m) => m.name === 'Bina'));
  a.send({ type: 'start' }); await sleep(30);
  assert.ok(a.errors.some((e) => /3 players/.test(e)), 'needs 3 players');
  c.send({ type: 'join', code, name: 'bina', avatar: 0 }); await sleep(30);
  assert.ok(c.errors.some((e) => /taken/.test(e)), 'duplicate name rejected');
  c.send({ type: 'join', code: 'ZZZZZZ', name: 'Cee', avatar: 0 }); await sleep(30);
  assert.ok(c.errors.some((e) => /not found/i.test(e)));
  c.send({ type: 'join', code, name: 'Cee', avatar: 0 }); await until(() => c.state && c.state.players.length === 3);
  a.send({ type: 'start' }); await until(() => a.state.phase === 'bidding');
  d.send({ type: 'join', code, name: 'Dev', avatar: 0 }); await sleep(30);
  assert.ok(d.errors.some((e) => /already started/.test(e)));
  // b disconnects and resumes with token
  const tok = b.token; b.ws.close(); await sleep(60);
  assert.strictEqual(a.state.players[1].connected, false);
  const b2 = client('b2'); await b2.open; b2.send({ type: 'resume', token: tok }); await until(() => b2.state);
  assert.strictEqual(b2.state.me, 1); assert.ok(b2.state.hand.length === 1);
  assert.strictEqual(a.state.players[1].connected, true);
  // reclaim by name after losing the token
  b2.ws.close(); await sleep(60);
  const b3 = client('b3'); await b3.open; b3.send({ type: 'join', code, name: 'bina', avatar: 0 }); await until(() => b3.state);
  assert.strictEqual(b3.state.me, 1);
  [a, b3, c, d].forEach((x) => x.ws.close());
});
