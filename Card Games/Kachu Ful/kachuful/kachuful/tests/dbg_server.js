// Test-only: starts the real server plus a debug port that jumps a room to a round.
const http = require('http');
const { server, manager } = require('../server/server');
server.listen(parseInt(process.env.PORT, 10) || 3111);
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const room = manager.get(u.searchParams.get('code'));
  if (room && room.phase !== 'lobby') room.startRound(parseInt(u.searchParams.get('round'), 10));
  else if (room) { room.start(0); room.startRound(parseInt(u.searchParams.get('round'), 10)); }
  if (u.searchParams.get('trick')) {
    for (const seat of room.bidSeq) { let v = 1; if (v === room.forbiddenForTurn()) v = 2; room.bid(seat, v); }
    while (room.turn !== 0) room.play(room.turn, room.legalFor(room.turn)[0]);
  }
  for (const [i, p] of room.players.entries()) if (p.send) p.send({ type: 'state', state: room.viewFor(i) });
  res.end('ok');
}).listen(3112);
