'use strict';
process.env.NAP_PAUSE_MS = '0';
const test = require('node:test');
const assert = require('node:assert');
const { NapoleonRoom, dealAll, RANKS } = require('../server/napoleon');
const E = require('../server/engine');

function lobby(n) {
  const room = new NapoleonRoom('NAP001');
  for (let i = 0; i < n; i++) room.addPlayer('P' + i, 0);
  return room;
}
// Start a game with chosen hands.
function rig(hands) {
  const room = lobby(hands.length);
  room.begin(hands.map((h) => h.slice()), 0);
  return room;
}
const set = (r) => E.SUITS.map((s) => r + s);
const rest = (used) => E.makeDeck().filter((c) => !used.includes(c));

test('4 to 10 players, whole deck dealt', () => {
  assert.throws(() => lobby(3).start(0), /4 players/);
  assert.throws(() => lobby(11), /full \(10/);
  for (let n = 4; n <= 10; n++) {
    const hands = dealAll(n, 2 % n, Math.random);
    assert.strictEqual(new Set(hands.flat()).size, 52);
    assert.ok(Math.max(...hands.map((h) => h.length)) - Math.min(...hands.map((h) => h.length)) <= 1);
  }
});

test('phase 1: ask rules, success keeps the turn, failure moves it', () => {
  const a = ['2S', '2H', '3S'], b = ['2D', '4S'];
  const c = ['2C', '3H', '4H'];
  const d = rest([...a, ...b, ...c]);
  const room = rig([a, b, c, d]);
  assert.throws(() => room.ask(1, 0, 2, 'S'), /not your turn/);
  assert.throws(() => room.ask(0, 0, 2, 'D'), /another player/);
  assert.throws(() => room.ask(0, 1, 5, 'D'), /number that you hold/);
  assert.throws(() => room.ask(0, 1, 2, 'S'), /already have/);
  room.ask(0, 1, 2, 'D');
  assert.strictEqual(room.turn, 0);
  assert.strictEqual(room.lastAsk.got, true);
  room.ask(0, 1, 2, 'C'); // b does not have it
  assert.strictEqual(room.turn, 1);
  assert.strictEqual(room.lastAsk.got, false);
});

test('phase 1: a player with only full sets cannot be asked', () => {
  const a = ['2S', '3S'], b = set(9);
  const c = ['2H', '2D', '2C', '3H'];
  const room = rig([a, b, c, rest([...a, ...b, ...c])]);
  assert.throws(() => room.ask(0, 1, 2, 'H'), /only full sets/);
  assert.strictEqual(room.lastAsk, null);
  assert.strictEqual(room.turn, 0);
  assert.strictEqual(room.viewFor(0).players[1].askable, false);
  assert.strictEqual(room.viewFor(0).players[2].askable, true);
});

test('completing a set is not announced', () => {
  const a = ['2S', '2H', '2D', '3S'], b = ['2C', '4S'];
  const room = rig([a, b, ['3H', '4H'], rest([...a, ...b, '3H', '4H'])]);
  const before = room.chat.length;
  room.ask(0, 1, 2, 'C');
  assert.ok(room.done.has(2));
  assert.strictEqual(room.chat.length, before);
});

// Every set already complete except the last card of the 2s.
function nearlyFinal() {
  const a = ['2S', '2H', '2D', ...set(3), ...set(4)];
  const b = ['2C', ...set(5), ...set(6)];
  const c = [7, 8, 9, 10].flatMap(set);
  const d = [11, 12, 13, 14].flatMap(set);
  return rig([a, b, c, d]);
}

test('final phase: first completer starts, sets and counts are hidden', () => {
  const room = nearlyFinal();
  assert.strictEqual(room.firstSetBy, 0);
  room.ask(0, 1, 2, 'C');
  assert.strictEqual(room.phase, 'sets');
  assert.strictEqual(room.turn, 0);
  let v = room.viewFor(0);
  assert.deepStrictEqual(v.hand, []); // own sets hidden on own turn
  assert.strictEqual(v.handHidden, true);
  assert.ok(v.players.every((p) => p.cards === null));
  assert.strictEqual(room.viewFor(1).hand.length, 8); // visible when it is not your turn
  room.ask(0, 2, 7, null); // success: same player again
  assert.strictEqual(room.turn, 0);
  room.ask(0, 3, 3, null); // asking a number you already hold is a wrong guess
  assert.strictEqual(room.lastAsk.got, false);
  assert.strictEqual(room.turn, 3);
  v = room.viewFor(0);
  assert.strictEqual(v.hand.length, 16); // 2s, 3s, 4s and 7s
});

test('final phase: empty players are out, last one with all sets wins', () => {
  const room = nearlyFinal();
  room.ask(0, 1, 2, 'C');
  for (const [to, r] of [[1, 5], [1, 6]]) room.ask(0, to, r);
  assert.strictEqual(room.isOut(1), true);
  assert.throws(() => room.ask(0, 1, 7), /out of the game/);
  for (const r of [7, 8, 9, 10]) room.ask(0, 2, r);
  for (const r of [11, 12, 13, 14]) room.ask(0, 3, r);
  assert.strictEqual(room.phase, 'gameEnd');
  assert.strictEqual(room.winner, 0);
  assert.deepStrictEqual(room.viewFor(2).winners, [0]);
});

test('a pause follows every ask', () => {
  process.env.NAP_PAUSE_MS = '3000';
  const a = ['2S', '3S'], b = ['4S'];
  const room = rig([a, b, ['4H'], rest([...a, ...b, '4H'])]);
  room.ask(0, 1, 2, 'H');
  assert.throws(() => room.ask(room.turn, 2, 4, 'D'), /Wait a moment/);
  assert.ok(room.viewFor(0).waitMs > 2000);
  process.env.NAP_PAUSE_MS = '0';
});

test('random full games with 4 to 10 players always finish with one winner', () => {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  for (let n = 4; n <= 10; n++) for (let g = 0; g < 20; g++) {
    const room = lobby(n);
    room.start(0);
    let moves = 0;
    while (room.phase !== 'gameEnd') {
      assert.ok(++moves < 200000, 'game is stuck');
      const s = room.turn, h = room.hands[s];
      assert.ok(room.canAsk(s), 'the turn is with a player who can ask');
      const to = pick([...Array(n).keys()].filter((i) => i !== s && !room.isOut(i) && room.canAsk(i)));
      if (room.phase === 'collect') {
        const r = E.rankOf(pick(h.filter((c) => h.filter((x) => E.rankOf(x) === E.rankOf(c)).length < 4)));
        room.ask(s, to, r, pick(E.SUITS.filter((u) => !h.includes(r + u))));
      } else room.ask(s, to, pick(RANKS));
      assert.strictEqual(room.hands.flat().length, 52);
    }
    assert.strictEqual(room.hands[room.winner].length, 52);
  }
});
