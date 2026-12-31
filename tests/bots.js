// Test-only helper: scripted players for visual/e2e testing. Not part of the product.
const WebSocket = require('ws');
const [,, port, code, count, delay] = process.argv;
const d = parseInt(delay || '150', 10);
for (let i = 0; i < parseInt(count, 10); i++) {
  const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws');
  let st = null, busy = false;
  const send = (o) => ws.send(JSON.stringify(o));
  ws.on('open', () => send({ type: 'join', code, name: ['Priya', 'Rahul', 'Amit', 'Neha', 'Kiran'][i], avatar: (i + 1) % 6 }));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.type !== 'state') return;
    st = m.state;
    if (busy) return;
    const act = () => {
      busy = false;
      if (!st) return;
      if (st.phase === 'bidding' && st.turn === st.me) {
        let v; do { v = Math.floor(Math.random() * (st.cardsThisRound + 1)); } while (v === st.forbidden);
        send({ type: 'bid', value: v });
      } else if (st.phase === 'playing' && st.turn === st.me) {
        send({ type: 'play', card: st.legal[Math.floor(Math.random() * st.legal.length)] });
      } else if (st.phase === 'roundEnd' && !st.players[st.me].acked) {
        send({ type: 'ack' });
      }
    };
    const mine = (st.phase === 'bidding' || st.phase === 'playing') && st.turn === st.me || (st.phase === 'roundEnd' && !st.players[st.me].acked);
    if (mine) { busy = true; setTimeout(act, d); }
  });
}
