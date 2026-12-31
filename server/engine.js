'use strict';
// Kachu Ful rules engine. Pure functions, no networking.
// Cards are strings: rank (2..14, 14 = Ace) + suit letter (S, D, C, H). Example: "14S" = Ace of spades.

const SUITS = ['S', 'D', 'C', 'H'];
const CARDS_PER_ROUND = [1, 2, 3, 4, 5, 6, 7, 8, 8, 7, 6, 5, 4, 3, 2, 1];
const TRUMP_ORDER = ['S', 'D', 'C', 'H']; // spade, diamond, club, heart, repeating
const TOTAL_ROUNDS = 16;
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 6;

const rankOf = (c) => parseInt(c.slice(0, -1), 10);
const suitOf = (c) => c.slice(-1);

function makeDeck() {
  const d = [];
  for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(r + s);
  return d;
}

function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function trumpFor(roundIdx) { return TRUMP_ORDER[roundIdx % 4]; }
function cardsFor(roundIdx) { return CARDS_PER_ROUND[roundIdx]; }
// Host (seat 0) starts round 1, then the start moves one seat each round.
function starterFor(roundIdx, n) { return roundIdx % n; }

// Points for a finished round: exact prediction scores bid*11+10, otherwise 0.
function scoreFor(bid, won) { return bid === won ? bid * 11 + 10 : 0; }

// Which cards in `hand` may be played when `led` is the suit that was led (null if leading).
function legalCards(hand, led) {
  if (!led) return hand.slice();
  const follow = hand.filter((c) => suitOf(c) === led);
  return follow.length ? follow : hand.slice();
}

// Winner index (into plays) of a completed trick. plays = [{seat, card}] in play order.
function trickWinner(plays, trump) {
  const led = suitOf(plays[0].card);
  let best = 0;
  const beats = (a, b) => { // does card a beat card b ?
    const sa = suitOf(a), sb = suitOf(b);
    if (sa === sb) return rankOf(a) > rankOf(b);
    if (sa === trump) return true;
    if (sb === trump) return false;
    if (sa === led) return true; // b is neither led nor trump
    return false;
  };
  for (let i = 1; i < plays.length; i++) if (beats(plays[i].card, plays[best].card)) best = i;
  return best;
}

// Start a round. `game` holds seats count `n`.
function dealRound(n, roundIdx, rnd = Math.random) {
  const per = cardsFor(roundIdx);
  const deck = shuffle(makeDeck(), rnd);
  const hands = [];
  for (let i = 0; i < n; i++) hands.push(deck.slice(i * per, (i + 1) * per));
  // keep each hand sorted by suit then rank for display
  const order = { S: 0, H: 1, C: 2, D: 3 };
  hands.forEach((h) => h.sort((a, b) => order[suitOf(a)] - order[suitOf(b)] || rankOf(b) - rankOf(a)));
  return hands;
}

// Bidding order for a round: starter first, the player just before the starter last.
function bidOrder(n, roundIdx) {
  const s = starterFor(roundIdx, n);
  const o = [];
  for (let i = 0; i < n; i++) o.push((s + i) % n);
  return o;
}

// The one value the last bidder may not choose (or null if none).
function forbiddenBid(cards, bidsSoFar, bidsNeeded) {
  if (bidsSoFar.length !== bidsNeeded - 1) return null; // only the last bidder is restricted
  const sum = bidsSoFar.reduce((a, b) => a + b, 0);
  const f = cards - sum;
  return f >= 0 && f <= cards ? f : null;
}

module.exports = {
  SUITS, CARDS_PER_ROUND, TOTAL_ROUNDS, MIN_PLAYERS, MAX_PLAYERS,
  rankOf, suitOf, makeDeck, shuffle, trumpFor, cardsFor, starterFor, scoreFor,
  legalCards, trickWinner, dealRound, bidOrder, forbiddenBid
};
