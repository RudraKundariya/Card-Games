'use strict';
const test = require('node:test');
const assert = require('node:assert');
const E = require('../server/engine');

test('round table matches the rules', () => {
  assert.deepStrictEqual(E.CARDS_PER_ROUND, [1,2,3,4,5,6,7,8,8,7,6,5,4,3,2,1]);
  assert.strictEqual(E.TOTAL_ROUNDS, 16);
  const trumps = []; for (let r = 0; r < 16; r++) trumps.push(E.trumpFor(r));
  assert.deepStrictEqual(trumps.join(''), 'SDCH' + 'SDCH' + 'SDCH' + 'SDCH');
});

test('scoring: exact = bid*11+10, otherwise 0', () => {
  assert.deepStrictEqual([0,1,2,3,4,5,6].map((b) => E.scoreFor(b, b)), [10,21,32,43,54,65,76]);
  assert.strictEqual(E.scoreFor(3, 2), 0);
  assert.strictEqual(E.scoreFor(0, 1), 0);
});

test('starter moves one seat each round', () => {
  assert.deepStrictEqual([0,1,2,3,4,5].map((r) => E.starterFor(r, 4)), [0,1,2,3,0,1]);
  assert.deepStrictEqual(E.bidOrder(4, 1), [1,2,3,0]);
});

test('last bidder cannot make total equal cards', () => {
  assert.strictEqual(E.forbiddenBid(1, [1, 0, 0], 4), 0 - 0 + 0 === 0 ? 0 : null); // 1-1 = 0 forbidden
  assert.strictEqual(E.forbiddenBid(1, [1, 0, 0], 4), 0);
  assert.strictEqual(E.forbiddenBid(1, [0, 0, 0], 4), 1);
  assert.strictEqual(E.forbiddenBid(4, [3, 3, 2], 4), null); // would need -4
  assert.strictEqual(E.forbiddenBid(4, [1, 2], 4), null); // not the last bidder yet
  assert.strictEqual(E.forbiddenBid(3, [1, 1], 3), 1);
});

test('follow suit rule', () => {
  assert.deepStrictEqual(E.legalCards(['14S','5H','9S'], 'S').sort(), ['14S','9S']);
  assert.deepStrictEqual(E.legalCards(['5H','9D'], 'S').sort(), ['5H','9D']); // no spade: anything
  assert.deepStrictEqual(E.legalCards(['5H','9D'], null).sort(), ['5H','9D']); // leading
});

test('trick winner: highest led suit wins when no trump', () => {
  const plays = [{seat:0,card:'10S'},{seat:1,card:'14S'},{seat:2,card:'14H'}];
  assert.strictEqual(E.trickWinner(plays, 'D'), 1); // ace of spades, hearts is off-suit
});
test('trick winner: trump beats led suit (spec example)', () => {
  const plays = [{seat:0,card:'4S'},{seat:1,card:'2H'}];
  assert.strictEqual(E.trickWinner(plays, 'H'), 1);
});
test('trick winner: highest trump wins among several', () => {
  const plays = [{seat:0,card:'14S'},{seat:1,card:'3H'},{seat:2,card:'9H'},{seat:3,card:'13S'}];
  assert.strictEqual(E.trickWinner(plays, 'H'), 2);
});
test('trick winner: off suit non-trump never wins', () => {
  const plays = [{seat:0,card:'3S'},{seat:1,card:'14D'},{seat:2,card:'14C'}];
  assert.strictEqual(E.trickWinner(plays, 'H'), 0);
});
test('trick winner: when trump is led, highest trump wins', () => {
  const plays = [{seat:0,card:'5H'},{seat:1,card:'12H'},{seat:2,card:'14S'}];
  assert.strictEqual(E.trickWinner(plays, 'H'), 1);
});
test('ace is high', () => {
  const plays = [{seat:0,card:'13S'},{seat:1,card:'14S'}];
  assert.strictEqual(E.trickWinner(plays, 'H'), 1);
  assert.strictEqual(E.trickWinner([{seat:0,card:'2S'},{seat:1,card:'3S'}], 'H'), 1);
});

test('dealing: unique cards, right counts, up to 6 players x 8 cards', () => {
  for (let n = 3; n <= 6; n++) for (let r = 0; r < 16; r++) {
    const hands = E.dealRound(n, r);
    assert.strictEqual(hands.length, n);
    const all = hands.flat();
    assert.strictEqual(all.length, n * E.cardsFor(r));
    assert.strictEqual(new Set(all).size, all.length);
    hands.forEach((h) => assert.strictEqual(h.length, E.cardsFor(r)));
  }
});
