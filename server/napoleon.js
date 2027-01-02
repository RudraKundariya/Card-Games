'use strict';
// Napoleon: collect all four suits of a number, then win all 13 sets from the others.
const crypto = require('crypto');
const E = require('./engine');
const { Room, GameError } = require('./room');

const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const ORDER = { S: 0, H: 1, C: 2, D: 3 };
const fail = (m) => { throw new GameError(m); };

const countRank = (hand, r) => hand.reduce((n, c) => n + (E.rankOf(c) === r ? 1 : 0), 0);
const sortHand = (h) => h.sort((a, b) => E.rankOf(a) - E.rankOf(b) || ORDER[E.suitOf(a)] - ORDER[E.suitOf(b)]);

// Deal the whole deck one card at a time, beginning with seat `first`.
function dealAll(n, first, rnd) {
  const hands = Array.from({ length: n }, () => []);
  E.shuffle(E.makeDeck(), rnd).forEach((c, i) => hands[(first + i) % n].push(c));
  hands.forEach(sortHand);
  return hands;
}

class NapoleonRoom extends Room {
  get game() { return 'napoleon'; }
  get minPlayers() { return 4; }
  get maxPlayers() { return 10; }
  // Short pause after every ask so that everyone can read it.
  get pauseMs() { const v = parseInt(process.env.NAP_PAUSE_MS, 10); return Number.isNaN(v) ? 3000 : v; }

  resetGame() {
    this.hands = [];
    this.turn = 0;
    this.done = new Set();      // numbers whose four cards are together
    this.firstSetBy = null;     // seat that completed a set first
    this.lastAsk = null;
    this.askCount = 0;
    this.readyAt = 0;
    this.winner = null;
    this.totals = this.players.map(() => 0); // kept for the shared room code
  }

  start(seat, rnd = Math.random) {
    if (this.phase !== 'lobby') fail('The game has already started.');
    if (seat !== 0) fail('Only the host can start the game.');
    if (this.n < this.minPlayers) fail('At least ' + this.minPlayers + ' players are needed to start.');
    this.resetGame();
    const first = crypto.randomInt(this.n); // random player starts
    this.addChat('', 'Game started. ' + this.players[first].name + ' plays first.', true);
    this.begin(dealAll(this.n, first, rnd), first);
  }

  begin(hands, first) {
    this.hands = hands;
    this.turn = first;
    this.phase = 'collect';
    // A player may be dealt a full set. Nobody is told; the first one from the starting seat counts as first.
    for (let i = 0; i < this.n; i++) this.noteSets((first + i) % this.n);
    if (this.done.size === RANKS.length) this.startSets();
    else if (!this.canAsk(this.turn)) this.turn = this.nextAsker(this.turn);
    this.touch();
  }

  noteSets(seat) {
    for (const r of RANKS) {
      if (this.done.has(r) || countRank(this.hands[seat], r) !== 4) continue;
      this.done.add(r);
      if (this.firstSetBy === null) this.firstSetBy = seat;
    }
  }

  isOut(seat) { return this.phase !== 'lobby' && this.hands[seat].length === 0; }

  // Can this seat make an ask now?
  canAsk(seat) {
    const h = this.hands[seat];
    if (this.phase === 'sets') return h.length > 0;
    return h.some((c) => countRank(h, E.rankOf(c)) < 4);
  }

  nextAsker(seat) {
    for (let i = 1; i <= this.n; i++) if (this.canAsk((seat + i) % this.n)) return (seat + i) % this.n;
    return seat;
  }

  ask(seat, to, rank, suit) {
    if (this.phase !== 'collect' && this.phase !== 'sets') fail('You cannot ask now.');
    if (seat !== this.turn) fail('It is not your turn.');
    if (Date.now() < this.readyAt) fail('Wait a moment, everyone is still reading the last ask.');
    if (!Number.isInteger(to) || to < 0 || to >= this.n || to === seat) fail('Choose another player.');
    if (this.isOut(to)) fail('That player is out of the game.');
    if (!RANKS.includes(rank)) fail('Choose a number.');
    const part = this.phase;
    if (part === 'collect' && !this.canAsk(to)) fail('That player has no single cards, only full sets.');
    let moved = [];
    if (part === 'collect') {
      const mine = countRank(this.hands[seat], rank);
      if (mine === 0) fail('You can only ask for a number that you hold.');
      if (mine === 4) fail('That set is already complete.');
      if (!E.SUITS.includes(suit)) fail('Choose a colour.');
      if (this.hands[seat].includes(rank + suit)) fail('You already have that card.');
      moved = this.hands[to].filter((c) => c === rank + suit);
    } else {
      suit = null;
      moved = this.hands[to].filter((c) => E.rankOf(c) === rank); // none if the asker holds it: a wrong guess
    }
    const got = moved.length > 0;
    this.lastAsk = { id: ++this.askCount, from: seat, to, rank, suit, got, part };
    this.readyAt = Date.now() + this.pauseMs;

    if (got) {
      this.hands[to] = this.hands[to].filter((c) => !moved.includes(c));
      this.hands[seat] = sortHand(this.hands[seat].concat(moved));
      if (this.isOut(to)) this.addChat('', this.players[to].name + ' is out of the game', true);
      if (part === 'collect') {
        this.noteSets(seat);
        if (this.done.size === RANKS.length) this.startSets();
        else if (!this.canAsk(seat)) this.turn = this.nextAsker(seat);
      } else this.checkWinner();
    } else {
      this.turn = to;
    }
    this.touch();
  }

  startSets() {
    this.phase = 'sets';
    this.turn = this.firstSetBy;
    this.addChat('', 'All 13 sets are complete. Final part: ' + this.players[this.turn].name + ' asks first.', true);
    this.checkWinner();
  }

  checkWinner() {
    const i = this.hands.findIndex((h) => h.length === 52);
    if (i < 0) return;
    this.winner = i;
    this.phase = 'gameEnd';
    this.addChat('', 'Game over. ' + this.players[i].name + ' wins!', true);
  }

  backToLobby(seat) {
    if (this.phase !== 'gameEnd') fail('The game is not finished yet.');
    if (seat !== 0) fail('Only the host can do this.');
    this.phase = 'lobby';
    this.resetGame();
    this.touch();
  }

  // The view for one player. Never contains another player's cards.
  viewFor(seat) {
    const inGame = this.phase !== 'lobby';
    // In the final part you cannot see your own sets while it is your turn.
    const hidden = this.phase === 'sets' && this.turn === seat;
    return {
      game: this.game,
      code: this.code,
      phase: this.phase,
      me: seat,
      host: 0,
      minPlayers: this.minPlayers,
      maxPlayers: this.maxPlayers,
      players: this.players.map((p, i) => ({
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
        out: inGame ? this.hands[i].length === 0 : false,
        cards: this.phase === 'collect' ? this.hands[i].length : null, // hidden in the final part
        // Part 1: only players who still have single cards can be asked.
        askable: inGame && this.canAsk(i)
      })),
      turn: this.turn,
      hand: inGame && !hidden ? this.hands[seat] : [],
      handHidden: hidden,
      lastAsk: Date.now() < this.readyAt + 5000 ? this.lastAsk : null, // shown only briefly
      waitMs: Math.max(0, this.readyAt - Date.now()),
      winners: this.phase === 'gameEnd' ? [this.winner] : [],
      chat: this.chat.slice(-60)
    };
  }
}

module.exports = { NapoleonRoom, dealAll, RANKS };
