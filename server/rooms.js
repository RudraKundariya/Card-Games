'use strict';
const crypto = require('crypto');
const E = require('./engine');

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L
const AVATARS = 6;
const MAX_CHAT = 100;

class GameError extends Error {}
const fail = (m) => { throw new GameError(m); };

function cleanName(s) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
  return s.slice(0, 16);
}

class Room {
  constructor(code) {
    this.code = code;
    this.players = []; // index = seat, players[0] is the host
    this.phase = 'lobby'; // lobby | bidding | playing | roundEnd | gameEnd
    this.chat = [];
    this.lastActive = Date.now();
    this.resetGame();
  }

  resetGame() {
    this.round = -1;
    this.hands = [];
    this.bids = [];
    this.bidSeq = [];
    this.turn = 0;
    this.trick = []; // [{seat, card}]
    this.trickDone = false;
    this.trickWinner = null;
    this.holding = false; // true while the last card of a hand stays on show
    this.won = [];
    this.totals = this.players.map(() => 0);
    this.history = [];
    this.acks = new Set();
  }

  touch() { this.lastActive = Date.now(); }
  get n() { return this.players.length; }
  seatOfToken(token) { return this.players.findIndex((p) => p.token === token); }
  get connectedCount() { return this.players.filter((p) => p.connected).length; }

  addChat(name, text, system) {
    this.chat.push({ name, text, system: !!system, t: Date.now() });
    if (this.chat.length > MAX_CHAT) this.chat.shift();
  }

  addPlayer(name, avatar) {
    if (this.phase !== 'lobby') fail('This game has already started.');
    if (this.n >= E.MAX_PLAYERS) fail('This room is full (6 players).');
    name = cleanName(name);
    if (!name) fail('Please enter your name.');
    if (this.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) fail('That name is already taken in this room.');
    const av = Number.isInteger(avatar) && avatar >= 0 && avatar < AVATARS ? avatar : 0;
    const p = { token: crypto.randomBytes(16).toString('hex'), name, avatar: av, connected: false, send: null };
    this.players.push(p);
    this.totals.push(0);
    this.addChat('', name + ' joined the room', true);
    this.touch();
    return p;
  }

  // Rejoin an in-progress game by name when the old browser session was lost.
  reclaim(name) {
    name = cleanName(name).toLowerCase();
    const p = this.players.find((x) => x.name.toLowerCase() === name);
    if (!p) fail('This game has already started.');
    if (p.connected) fail('That player is already connected.');
    return p;
  }

  removePlayer(seat) {
    if (this.phase !== 'lobby') return;
    const [p] = this.players.splice(seat, 1);
    this.totals.splice(seat, 1);
    this.addChat('', p.name + ' left the room', true);
    this.touch();
  }

  start(seat) {
    if (this.phase !== 'lobby') fail('The game has already started.');
    if (seat !== 0) fail('Only the host can start the game.');
    if (this.n < E.MIN_PLAYERS) fail('At least 3 players are needed to start.');
    this.resetGame();
    this.addChat('', 'Game started. Good luck!', true);
    this.startRound(0);
  }

  startRound(r) {
    this.round = r;
    this.hands = E.dealRound(this.n, r);
    this.bids = new Array(this.n).fill(null);
    this.bidSeq = E.bidOrder(this.n, r);
    this.turn = this.bidSeq[0];
    this.trick = [];
    this.trickDone = false;
    this.trickWinner = null;
    this.holding = false;
    this.won = new Array(this.n).fill(0);
    this.acks = new Set();
    this.phase = 'bidding';
    this.touch();
  }

  cards() { return E.cardsFor(this.round); }
  trump() { return E.trumpFor(this.round); }

  forbiddenForTurn() {
    if (this.phase !== 'bidding') return null;
    const made = this.bidSeq.filter((s) => this.bids[s] !== null).map((s) => this.bids[s]);
    return E.forbiddenBid(this.cards(), made, this.n);
  }

  bid(seat, value) {
    if (this.phase !== 'bidding') fail('It is not the prediction time.');
    if (seat !== this.turn) fail('It is not your turn.');
    if (!Number.isInteger(value) || value < 0 || value > this.cards()) fail('Invalid prediction.');
    if (value === this.forbiddenForTurn()) fail('You cannot predict ' + value + ': all predictions together cannot equal ' + this.cards() + '.');
    this.bids[seat] = value;
    const next = this.bidSeq.find((s) => this.bids[s] === null);
    if (next === undefined) {
      this.phase = 'playing';
      this.turn = E.starterFor(this.round, this.n);
    } else {
      this.turn = next;
    }
    this.touch();
  }

  ledSuit() {
    if (this.trickDone || this.trick.length === 0) return null;
    return E.suitOf(this.trick[0].card);
  }

  legalFor(seat) {
    if (this.phase !== 'playing' || seat !== this.turn) return [];
    return E.legalCards(this.hands[seat], this.ledSuit());
  }

  play(seat, card) {
    if (this.phase !== 'playing') fail('You cannot play a card now.');
    if (seat !== this.turn) fail('It is not your turn.');
    if (typeof card !== 'string' || !this.hands[seat].includes(card)) fail('You do not have that card.');
    if (!this.legalFor(seat).includes(card)) fail('You must play a card of the led suit.');
    if (this.trickDone) { this.trick = []; this.trickDone = false; this.trickWinner = null; }
    this.hands[seat] = this.hands[seat].filter((c) => c !== card);
    this.trick.push({ seat, card });
    if (this.trick.length < this.n) {
      this.turn = (seat + 1) % this.n;
    } else {
      // Everyone has played. Nobody may act until finishTrick() is called.
      this.holding = true;
      this.turn = -1;
    }
    this.touch();
  }

  // Decide who won the hand on the table. The server calls this after a short pause.
  finishTrick() {
    if (this.phase !== 'playing' || !this.holding) return false;
    this.holding = false;
    const w = this.trick[E.trickWinner(this.trick, this.trump())].seat;
    this.won[w]++;
    this.trickDone = true;
    this.trickWinner = w;
    this.turn = w;
    if (this.hands.every((h) => h.length === 0)) this.endRound();
    this.touch();
    return true;
  }

  endRound() {
    const pts = this.bids.map((b, i) => E.scoreFor(b, this.won[i]));
    pts.forEach((p, i) => { this.totals[i] += p; });
    this.history.push({ round: this.round + 1, cards: this.cards(), trump: this.trump(), bids: this.bids.slice(), won: this.won.slice(), pts });
    this.phase = 'roundEnd';
    this.acks = new Set();
  }

  ack(seat) {
    if (this.phase !== 'roundEnd') return;
    this.acks.add(seat);
    this.maybeAdvance();
  }

  maybeAdvance() {
    if (this.phase !== 'roundEnd') return;
    const need = this.players.map((p, i) => (p.connected ? i : -1)).filter((i) => i >= 0);
    if (need.length === 0 || !need.every((i) => this.acks.has(i))) return;
    if (this.round + 1 >= E.TOTAL_ROUNDS) {
      this.phase = 'gameEnd';
      const top = Math.max(...this.totals);
      const names = this.players.filter((p, i) => this.totals[i] === top).map((p) => p.name);
      this.addChat('', 'Game over. ' + (names.length > 1 ? 'Tie between ' + names.join(' and ') : names[0] + ' wins') + '!', true);
    } else {
      this.startRound(this.round + 1);
    }
  }

  backToLobby(seat) {
    if (this.phase !== 'gameEnd') fail('The game is not finished yet.');
    if (seat !== 0) fail('Only the host can do this.');
    this.phase = 'lobby';
    this.resetGame();
    this.touch();
  }

  sendChat(seat, text) {
    text = String(text == null ? '' : text).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
    if (!text) return;
    this.addChat(this.players[seat].name, text, false);
    this.touch();
  }

  winners() {
    if (this.phase !== 'gameEnd') return [];
    const top = Math.max(...this.totals);
    return this.players.map((p, i) => (this.totals[i] === top ? i : -1)).filter((i) => i >= 0);
  }

  // The view sent to one player. Other players' hands are never included.
  viewFor(seat) {
    const inGame = this.phase !== 'lobby';
    return {
      code: this.code,
      phase: this.phase,
      me: seat,
      host: 0,
      minPlayers: E.MIN_PLAYERS,
      maxPlayers: E.MAX_PLAYERS,
      players: this.players.map((p, i) => ({
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
        bid: inGame ? this.bids[i] : null,
        won: inGame ? this.won[i] : 0,
        total: this.totals[i] || 0,
        cards: inGame && this.hands[i] ? this.hands[i].length : 0,
        acked: this.phase === 'roundEnd' ? this.acks.has(i) : false
      })),
      round: this.round,
      totalRounds: E.TOTAL_ROUNDS,
      cardsThisRound: inGame ? this.cards() : 0,
      trump: inGame ? this.trump() : null,
      starter: inGame ? E.starterFor(this.round, this.n) : 0,
      turn: this.turn,
      forbidden: this.phase === 'bidding' && seat === this.turn ? this.forbiddenForTurn() : null,
      hand: inGame && this.hands[seat] ? this.hands[seat] : [],
      legal: this.legalFor(seat),
      trick: this.trick.map((t) => ({ seat: t.seat, card: t.card })),
      trickDone: this.trickDone,
      holding: this.holding,
      trickWinner: this.trickWinner,
      history: this.history,
      winners: this.winners(),
      chat: this.chat.slice(-60)
    };
  }
}

class RoomManager {
  constructor() { this.rooms = new Map(); }

  newCode() {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < 6; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
    fail('Server is busy. Try again.');
  }

  create(name, avatar) {
    if (this.rooms.size >= 500) fail('Server is busy. Try again later.');
    const room = new Room(this.newCode());
    this.rooms.set(room.code, room);
    const p = room.addPlayer(name, avatar);
    return { room, player: p };
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }

  join(code, name, avatar) {
    const room = this.get(code);
    if (!room) fail('Room not found. Check the code.');
    if (room.phase !== 'lobby') return { room, player: room.reclaim(name) };
    return { room, player: room.addPlayer(name, avatar) };
  }

  resume(token) {
    for (const room of this.rooms.values()) {
      const seat = room.seatOfToken(token);
      if (seat >= 0) return { room, player: room.players[seat] };
    }
    return null;
  }

  sweep(maxIdleMs) {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      if (room.connectedCount === 0 && now - room.lastActive > maxIdleMs) this.rooms.delete(code);
    }
  }
}

module.exports = { Room, RoomManager, GameError };
