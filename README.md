# Card Games

A website to play card games online with friends. Kachu Ful is the first game; more will be added later.

Play online with friends: create a room, share the code, chat, and play on a laptop, tablet or phone.

## Run it on your computer
1. Install Node.js 18 or newer.
2. In this folder run `npm install` and then `npm start`.
3. Open http://localhost:3000. Friends on the same Wi-Fi can open http://YOUR-COMPUTER-IP:3000.

## Put it online
It is a normal Node.js web service (HTTP + WebSocket, one process). Any host that runs Node and allows WebSockets works (for example Render, Railway or Fly.io).
- Build command: `npm install`
- Start command: `npm start`
- The host sets the `PORT` variable automatically.

Rooms live in the server's memory. If the server restarts or sleeps, running games are lost.

## Rules built in
3 to 6 players, one 52-card deck, 16 rounds (1 to 8 cards, then back to 1), trump suit spade, diamond, club, heart repeating. Each player predicts their hath; the last predictor cannot make the total equal the cards. Follow suit if you can; trump beats the led suit; Ace is high. A player scores prediction x 11 + 10 only when the hath won equals the prediction, otherwise 0. Highest total wins; equal totals tie.

## Napoleon
4 to 10 players, one deck, all cards dealt. Part 1: ask for single cards to complete sets (a number in all four colours); only for numbers you hold. Part 2: ask for whole sets; you cannot see your own cards on your turn. Whoever collects all 13 sets wins. The full rules are in the app under How to play. Server code: `server/napoleon.js`.

## Tests
`npm test` checks the rules and plays full 3, 4, 5 and 6 player games through the real server.

## Files
- `server/engine.js` rules, `server/room.js` shared room and Kachu Ful flow, `server/napoleon.js` Napoleon, `server/rooms.js` room list, `server/server.js` web server
- `public/` the web app (index.html, style.css, app.js). Strings go through `t()` in app.js so a Gujarati dictionary can be added later.
