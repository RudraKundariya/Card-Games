'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { RoomManager, GameError } = require('./rooms');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const PUBLIC = path.join(__dirname, '..', 'public');
// How long all cards stay on the table before the winner of the hand is shown.
const TRICK_HOLD_MS = parseInt(process.env.TRICK_HOLD_MS, 10) || 4000;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json'
};

const manager = new RoomManager();

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/health') { res.writeHead(200); res.end('ok'); return; }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

function broadcast(room) {
  room.players.forEach((p, seat) => {
    if (p.connected && p.send) p.send({ type: 'state', state: room.viewFor(seat) });
  });
}

wss.on('connection', (ws) => {
  let ctx = null; // { room, player }
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  const send = (o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const err = (m) => send({ type: 'error', message: m });
  let chatTimes = [];

  function attach(room, player) {
    if (player.send && player.ws && player.ws !== ws) { try { player.ws.close(4000, 'replaced'); } catch (e) { /* ignore */ } }
    player.ws = ws;
    player.send = send;
    player.connected = true;
    ctx = { room, player };
    send({ type: 'joined', token: player.token, code: room.code });
    room.touch();
    broadcast(room);
  }

  function detach() {
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.ws === ws) {
      player.connected = false;
      player.send = null;
      player.ws = null;
      if (room.maybeAdvance) room.maybeAdvance();
      broadcast(room);
    }
    ctx = null;
  }

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!m || typeof m.type !== 'string') return;
    try {
      switch (m.type) {
        case 'create': {
          detach();
          const { room, player } = manager.create(m.name, m.avatar, m.game);
          attach(room, player);
          break;
        }
        case 'join': {
          detach();
          const { room, player } = manager.join(m.code, m.name, m.avatar);
          attach(room, player);
          break;
        }
        case 'resume': {
          const r = typeof m.token === 'string' ? manager.resume(m.token) : null;
          if (!r) { send({ type: 'resumeFailed' }); break; }
          detach();
          attach(r.room, r.player);
          break;
        }
        default: {
          if (!ctx) { err('You are not in a room.'); break; }
          const { room } = ctx;
          const seat = room.seatOfToken(ctx.player.token);
          if (seat < 0) { err('You are not in this room.'); break; }
          if (m.type === 'start') room.start(seat);
          else if (m.type === 'ask' && room.game === 'napoleon') room.ask(seat, m.to, m.rank, m.suit);
          else if ((m.type === 'bid' || m.type === 'play' || m.type === 'ack') && room.game !== 'kachuful') break;
          else if (m.type === 'bid') room.bid(seat, m.value);
          else if (m.type === 'play') {
            room.play(seat, m.card);
            if (room.holding) setTimeout(() => { if (room.finishTrick()) broadcast(room); }, TRICK_HOLD_MS);
          }
          else if (m.type === 'ack') room.ack(seat);
          else if (m.type === 'lobby') room.backToLobby(seat);
          else if (m.type === 'chat') {
            const now = Date.now();
            chatTimes = chatTimes.filter((t) => now - t < 5000);
            if (chatTimes.length >= 5) { err('You are sending messages too fast.'); break; }
            chatTimes.push(now);
            room.sendChat(seat, m.text);
          } else if (m.type === 'leave') {
            const was = ctx;
            ctx = null;
            was.player.connected = false;
            was.player.send = null;
            was.player.ws = null;
            if (was.room.phase === 'lobby') {
              const s = was.room.seatOfToken(was.player.token);
              if (s >= 0) was.room.removePlayer(s);
            } else {
              if (was.room.maybeAdvance) was.room.maybeAdvance();
            }
            broadcast(was.room);
            send({ type: 'left' });
            break;
          } else break;
          broadcast(room);
        }
      }
    } catch (e) {
      if (e instanceof GameError) err(e.message);
      else { console.error(e); err('Something went wrong.'); }
    }
  });

  ws.on('close', detach);
  ws.on('error', () => {});
});

setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) { ws.terminate(); return; }
    ws.isAlive = false;
    try { ws.ping(); } catch (e) { /* ignore */ }
  });
}, 25000);
setInterval(() => manager.sweep(6 * 60 * 60 * 1000), 10 * 60 * 1000);

if (require.main === module) {
  server.listen(PORT, () => console.log('Kachu Ful server running on port ' + PORT));
}
module.exports = { server, manager };
