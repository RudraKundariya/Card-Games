(function () {
'use strict';

/* ================= helpers ================= */
const SUIT = {
  S: 'M12 2C12 2 4 9 4 14a4 4 0 0 0 7 2.6C10.7 19 10 20.5 8.5 22h7c-1.5-1.5-2.2-3-2.5-5.4A4 4 0 0 0 20 14c0-5-8-12-8-12z',
  H: 'M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z',
  D: 'M12 2l7 10-7 10-7-10z',
  C: 'M12 3a4 4 0 0 0-3.5 6A4.5 4.5 0 1 0 11 15.2c-.2 2-.8 4-2 6.8h6c-1.2-2.8-1.8-4.8-2-6.8A4.5 4.5 0 1 0 15.5 9 4 4 0 0 0 12 3z'
};
const EMB = { 13: 'M3 19h18l1.5-11-5.5 4.5L12 4 7 12.5 1.5 8z', 12: 'M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z', 11: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z' };
const SUIT_NAME = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const rankOf = (c) => parseInt(c, 10);
const suitOf = (c) => c.slice(-1);
const isRed = (s) => s === 'H' || s === 'D';
const SVGNS = 'http://www.w3.org/2000/svg';

// Language: English now. Add a Gujarati dictionary here later: DICT.gu = { 'English text': 'ગુજરાતી' }
const DICT = {};
let lang = 'en';
const t = (s) => (DICT[lang] && DICT[lang][s]) || s;

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'vars') for (const n in v) el.style.setProperty(n, v[n]);
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
  }
}
function svg(path, cls) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', path);
  s.appendChild(p);
  return s;
}
function strokeIcon(path) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', path); s.appendChild(p);
  return s;
}
const ICON_CHAT = 'M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5.2A8.5 8.5 0 1 1 21 12z';
const ICON_BACK = 'M15 5l-7 7 7 7';
const ICON_LIST = 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01';
const AVATAR_SUITS = ['S', 'H', 'D', 'C', 'S', 'H'];
const avatar = (idx, cls) => h('span', { class: 'avatar av' + (idx % 6) + (cls ? ' ' + cls : '') }, svg(SUIT[AVATAR_SUITS[idx % 6]]));

function hash(str) { let x = 0; for (let i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) >>> 0; return x; }

/* ================= cards ================= */
function cardEl(code, extra) {
  const r = rankOf(code), s = suitOf(code);
  const label = RANK_LABEL[r] || String(r);
  const corner = (cls) => h('span', { class: 'cr' + (cls ? ' ' + cls : '') }, h('b', { text: label }), svg(SUIT[s]));
  let mid;
  if (r === 14) mid = svg(SUIT[s]);
  else if (r >= 11) mid = h('div', { class: 'panel' }, svg(EMB[r]), svg(SUIT[s]));
  else mid = svg(SUIT[s]);
  const el = h('div', { class: 'card ' + (isRed(s) ? 'red' : 'blk') + (r === 14 ? ' ace' : '') + (extra ? ' ' + extra : ''), 'data-c': code, role: 'img', 'aria-label': label + ' of ' + SUIT_NAME[s] },
    corner(''), h('div', { class: 'mid' }, mid), corner('br'));
  return el;
}
const cardLabel = (c) => (RANK_LABEL[rankOf(c)] || rankOf(c)) + ' of ' + SUIT_NAME[suitOf(c)];

/* ---- in-match card faces (follow the reference deck) ---- */
// Card is drawn on a 100 x 140 grid. Rank glyphs are line drawings on a 20 x 30 box.
const GLYPH = {
  2: 'M3 8C3 0 17 0 17 8c0 6-9 10-14 20h15',
  3: 'M3 6C6 0 17 1 17 8c0 4-4 6-8 6 5 0 9 3 9 8 0 8-12 9-16 3',
  4: 'M14 29V2L2 21h17',
  5: 'M16 2H5L4 14c4-4 14-3 14 6 0 10-12 11-15 5',
  6: 'M15 3C7 5 3 13 3 20c0 12 15 11 15 1 0-9-11-10-15-2',
  7: 'M2 2h16L7 29',
  8: 'M10 14C1 12 2 2 10 2s9 10 0 12C0 16 1 28 10 28s10-12 0-14z',
  9: 'M5 28c8-2 12-10 12-17C17-1 2 0 2 10c0 9 11 10 15 2',
  10: 'M1 2v26M13 2c-7 0-7 26 0 26s7-26 0-26z',
  11: 'M9 2h9M14 2v19c0 10-12 9-12 2',
  12: 'M10 2C0 2 0 26 10 26S20 2 10 2zM11 20l7 9',
  13: 'M3 2v26M17 2L3 17M8 12l10 16',
  14: 'M2 28L10 2l8 26M5 19h10'
};
const X1 = 31, X2 = 69, XM = 50;
const PIPS = {
  2: [[XM, 28], [XM, 112]],
  3: [[XM, 28], [XM, 70], [XM, 112]],
  4: [[X1, 28], [X2, 28], [X1, 112], [X2, 112]],
  5: [[X1, 28], [X2, 28], [XM, 70], [X1, 112], [X2, 112]],
  6: [[X1, 28], [X2, 28], [X1, 70], [X2, 70], [X1, 112], [X2, 112]],
  7: [[X1, 28], [X2, 28], [XM, 49], [X1, 70], [X2, 70], [X1, 112], [X2, 112]],
  8: [[X1, 28], [X2, 28], [XM, 49], [X1, 70], [X2, 70], [XM, 91], [X1, 112], [X2, 112]],
  9: [[X1, 28], [X2, 28], [X1, 56], [X2, 56], [XM, 70], [X1, 84], [X2, 84], [X1, 112], [X2, 112]],
  10: [[X1, 28], [X2, 28], [XM, 42], [X1, 56], [X2, 56], [X1, 84], [X2, 84], [XM, 98], [X1, 112], [X2, 112]]
};
function node(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  kids.forEach((c) => e.appendChild(c));
  return e;
}
function pip(s, x, y, size) {
  const k = size / 20; // suit paths are about 20 units tall on their 24 x 24 box
  const turn = y > 72 ? 'rotate(180 ' + x + ' ' + y + ') ' : '';
  return node('path', { d: SUIT[s], transform: turn + 'translate(' + (x - 12 * k) + ' ' + (y - 12 * k) + ') scale(' + k + ')' });
}
const courtSrc = (r, s) => 'cards/' + RANK_LABEL[r] + s + '.webp';
function faceEl(code, extra) {
  const r = rankOf(code), s = suitOf(code);
  const art = node('svg', { viewBox: '0 0 100 140', 'aria-hidden': 'true', class: 'face' });
  const corner = () => node('g', {},
    node('path', { d: GLYPH[r], class: 'rk', transform: 'translate(3.5 5) scale(.62)' }),
    pip(s, 9.7, 32, 11));
  const br = corner(); br.setAttribute('transform', 'rotate(180 50 70)');
  if (r >= 11 && r <= 13) art.appendChild(node('image', { href: courtSrc(r, s), x: 17, y: 10, width: 66, height: 120, preserveAspectRatio: 'none' }));
  else if (r === 14) art.appendChild(pip(s, XM, 70, s === 'S' ? 42 : 24));
  else PIPS[r].forEach((p) => art.appendChild(pip(s, p[0], p[1], 22)));
  art.appendChild(corner()); art.appendChild(br);
  return h('div', { class: 'card std ' + (isRed(s) ? 'red' : 'blk') + (extra ? ' ' + extra : ''), 'data-c': code, role: 'img', 'aria-label': cardLabel(code) }, art);
}
const keptArt = []; // load picture cards early so they do not flash in during a hand
function preloadCourts() {
  ['S', 'H', 'D', 'C'].forEach((s) => [11, 12, 13].forEach((r) => { const i = new Image(); i.src = courtSrc(r, s); keptArt.push(i); }));
}

/* ================= background ================= */
function buildBg() {
  const bg = document.getElementById('bg');
  const pool = ['13H', '7C', '14D', '12S', '11H', '3S', '9D', '14S', '10C', '13D', '5H', '12C', '8S', '6D'];
  const rnd = (i, n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  const count = window.innerWidth < 700 ? 8 : 14;
  for (let i = 0; i < count; i++) {
    const sc = 0.5 + rnd(i, 1) * 0.6, dur = 48 + rnd(i, 2) * 56, rot = (rnd(i, 3) - 0.5) * 44;
    const wrap = h('div', { class: 'bgc ' + (i % 2 ? 'dn' : 'up'), style: { left: ((i * (94 / count)) + rnd(i, 4) * 3).toFixed(1) + '%', animationDuration: dur.toFixed(0) + 's', animationDelay: '-' + (rnd(i, 5) * dur).toFixed(1) + 's' }, vars: { '--y0': Math.round(rnd(i, 6) * 800) + 'px' } });
    const c = cardEl(pool[i % pool.length]);
    c.style.setProperty('--cw', '150px');
    c.style.transform = 'rotate(' + rot.toFixed(1) + 'deg) scale(' + sc.toFixed(2) + ')';
    c.style.opacity = (0.34 * (0.5 + sc * 0.7)).toFixed(2);
    if (sc < 0.8) c.style.filter = 'blur(2.5px)';
    wrap.appendChild(c); bg.appendChild(wrap);
  }
  const marks = ['D', 'S', 'C', 'H'];
  for (let i = 0; i < 12; i++) {
    const sz = 8 + rnd(i, 7) * 12;
    const sp = svg(SUIT[marks[i % 4]], 'spk');
    sp.style.cssText = 'left:' + (rnd(i, 9) * 98).toFixed(1) + '%;width:' + sz.toFixed(0) + 'px;height:' + sz.toFixed(0) + 'px;fill:currentColor;animation-duration:' + (26 + rnd(i, 8) * 30).toFixed(0) + 's;animation-delay:-' + (rnd(i, 10) * 30).toFixed(0) + 's';
    bg.appendChild(sp);
  }
}

/* ================= state / network ================= */
let S = null;               // latest server view
let screen = 'boot';        // boot | home | setup | lobby | table | results
let ws = null, token = null, pendingMsg = null, retry = 0, wantLeave = false;
let setupTab = 'create';
let setupGame = 'kachuful';
const GAME_NAME = { kachuful: 'Kachu Ful', napoleon: 'Napoleon' };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
};
let myName = store.get('kf_name', ''), myAvatar = parseInt(store.get('kf_avatar', '0'), 10) || 0;
token = store.get('kf_token', null);
const params = new URLSearchParams(location.search);
let presetCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

const connEl = document.getElementById('conn');
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3200);
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
  ws = new WebSocket(proto + location.host + '/ws');
  ws.onopen = () => {
    retry = 0; connEl.hidden = true;
    if (token) send({ type: 'resume', token });
    else if (screen === 'boot') go('home');
    if (pendingMsg) { send(pendingMsg); pendingMsg = null; }
  };
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.type === 'joined') { token = m.token; store.set('kf_token', token); }
    else if (m.type === 'state') { S = m.state; routeFromState(); }
    else if (m.type === 'error') { setupError(m.message); toast(m.message); }
    else if (m.type === 'resumeFailed') { token = null; store.del('kf_token'); S = null; go('home'); }
    else if (m.type === 'left') { token = null; store.del('kf_token'); S = null; go('home'); }
  };
  ws.onclose = () => {
    if (wantLeave) return;
    connEl.hidden = false;
    retry = Math.min(retry + 1, 6);
    setTimeout(connect, Math.min(800 * retry, 5000));
  };
  ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
}
function send(o) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
  else { pendingMsg = o; toast(t('Connecting... please wait')); }
}

function routeFromState() {
  const p = S.phase;
  const want = p === 'lobby' ? 'lobby' : p === 'gameEnd' ? 'results' : S.game === 'napoleon' ? 'nap' : 'table';
  if (screen !== want) go(want);
  else updateScreen();
}

/* ================= router ================= */
const app = document.getElementById('app');
let ui = {};
function go(s) {
  screen = s; ui = {};
  document.body.dataset.screen = s;
  window.scrollTo(0, 0);
  if (s === 'home') buildHome();
  else if (s === 'setup') buildSetup();
  else if (s === 'lobby') buildLobby();
  else if (s === 'table') buildTable();
  else if (s === 'nap') buildNap();
  else if (s === 'results') buildResults();
  else app.replaceChildren(h('div', { class: 'wrap', style: { textAlign: 'center', paddingTop: '30vh' }, text: t('Loading...') }));
  if (S && (s === 'lobby' || s === 'table' || s === 'nap' || s === 'results')) updateScreen();
}
function updateScreen() {
  if (screen === 'lobby') updateLobby();
  else if (screen === 'table') updateTable();
  else if (screen === 'nap') updateNap();
  else if (screen === 'results') updateResults();
}

/* ================= shared bits ================= */
function logo() {
  return h('a', { class: 'logo', href: '/', onclick: (e) => { e.preventDefault(); if (!S) go('home'); } }, h('i', null, svg(SUIT.S)), 'Card Games');
}
function langToggle() {
  return h('div', { class: 'lang' },
    h('button', { class: 'on', 'aria-pressed': 'true', 'aria-label': 'English', text: 'EN' }),
    h('button', { disabled: true, title: t('Coming later'), 'aria-label': 'Gujarati, coming later', text: 'ગુજરાતી' }));
}
function header(right) { return h('header', { class: 'topbar' }, logo(), h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, right || null, langToggle())); }
function copyText(text) {
  const done = () => toast(t('Copied'));
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } }); ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ } ta.remove();
}

/* ---- chat ---- */
function makeChat() {
  const msgs = h('div', { class: 'msgs', role: 'log', 'aria-live': 'polite' });
  const input = h('input', { class: 'input', type: 'text', placeholder: t('Type a message'), maxlength: '200', autocomplete: 'off', 'aria-label': t('Message'), enterkeyhint: 'send' });
  const sendBtn = h('button', { class: 'btn gold small', type: 'button', text: t('Send') });
  const doSend = () => { const v = input.value.trim(); if (!v) return; send({ type: 'chat', text: v }); input.value = ''; };
  sendBtn.addEventListener('click', doSend);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSend(); } });
  const el = h('div', { class: 'chat' }, h('h2', { text: t('Chat') }), msgs, h('div', { class: 'chatform' }, input, sendBtn));
  let lastT = null;
  return {
    el,
    update(chat, me, players) {
      const stick = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
      msgs.replaceChildren(...chat.map((m) => {
        if (m.system) return h('div', { class: 'msg sys' }, h('span', { text: m.text }));
        const mine = players[me] && m.name === players[me].name;
        return h('div', { class: 'msg' + (mine ? ' me' : '') }, mine ? null : h('small', { text: m.name }), h('span', { text: m.text }));
      }));
      if (stick) msgs.scrollTop = msgs.scrollHeight;
      const fresh = lastT === null ? 0 : chat.filter((m) => m.t > lastT).length;
      if (chat.length) lastT = chat[chat.length - 1].t; else if (lastT === null) lastT = 0;
      return fresh;
    },
    scroll() { msgs.scrollTop = msgs.scrollHeight; }
  };
}

/* ================= HOW TO PLAY ================= */
// A game without `sections` shows "Rules coming soon". Add its sections here when the rules are decided.
const RULES = {
  'Kachu Ful': [
    ['Players and cards', ['3 to 6 players, one 52-card deck.', 'Ace is high: A, K, Q, J, 10 ... 2.', 'Cards that are not dealt stay unused.']],
    ['Rounds', ['16 rounds. Cards for each player: 1, 2, 3, 4, 5, 6, 7, 8, then 8, 7, 6, 5, 4, 3, 2, 1.', 'The trump colour goes Spade, Diamond, Club, Heart, and then repeats. In round 9 it is Spade again.']],
    ['Predict your hath', ['Look at your cards and say how many hath you will win.', 'The last player to predict cannot make the total of all predictions equal the number of cards in that round.', 'The host starts round 1. The start moves one seat each round.']],
    ['Playing a hath', ['You must play the suit that was led if you have it.', 'If you do not have it, you may play any card.', 'The highest trump wins. If no trump is played, the highest card of the led suit wins.', 'The winner of a hath leads the next one.']],
    ['Scoring', ['Win exactly your prediction: prediction x 11 + 10 points.', 'So 0 = 10, 1 = 21, 2 = 32, 3 = 43, and so on.', 'Win more or fewer: 0 points for that round.', 'Highest total after 16 rounds wins. Equal top totals are a tie.']]
  ],
  'Napoleon': [
    ['Players and cards', ['4 to 10 players, one 52-card deck.', 'All the cards are dealt. A random player starts.']],
    ['Part 1: complete your sets', ['A set is one number in all four colours: Spade, Heart, Diamond and Club.', 'Ask any player for one card, for example the 2 of Diamonds. You can only ask for a number you already hold.', 'If the player has it, you get it and you ask again.', 'You cannot ask a player who has no single cards, only full sets.', 'If the player has it, the card is shown to everyone.', 'If not, it is that player\'s turn.', 'Nobody is told when you complete a set.', 'Part 1 ends when all 13 sets are complete.']],
    ['Part 2: collect all the sets', ['The player who completed a set first starts.', 'Ask any player for all four cards of a number, for example all the Queens.', 'While it is your turn you cannot see your own sets. At other times you can.', 'If the player has it, you get the set and ask again.', 'If not, it is that player\'s turn. Asking for a number you already hold also counts as wrong.', 'Nobody can see how many cards or sets another player has.']],
    ['Winning', ['A player with no cards left is out.', 'The player who collects all 13 sets wins.']]
  ]
};
function showRules(game) {
  const sections = RULES[game];
  const dlg = h('dialog', { class: 'rules', 'aria-label': game + ': ' + t('How to play') });
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.appendChild(h('div', { class: 'rules-in' },
    h('div', { class: 'rules-head' }, h('h2', { text: game }), h('button', { class: 'iconbtn', type: 'button', text: t('Close'), onclick: close })),
    h('div', { class: 'rules-body' }, sections
      ? sections.map((sec) => h('section', null, h('h3', { text: t(sec[0]) }), h('ul', null, sec[1].map((line) => h('li', { text: t(line) })))))
      : h('p', { class: 'muted', text: t('Rules coming soon.') }))));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // tap outside
  dlg.addEventListener('close', () => dlg.remove());
  app.appendChild(dlg);
  dlg.showModal();
}
function howTo(card, game) {
  return h('div', { class: 'gamecol' }, card,
    h('button', { class: 'btn ghost small', type: 'button', text: t('How to play'), 'aria-label': t('How to play') + ' ' + game, onclick: () => showRules(game) }));
}

/* ================= HOME ================= */
function startSetup(game) { setupGame = game; setupTab = 'create'; go('setup'); }
function buildHome() {
  const fan = h('div', { class: 'fan', 'aria-hidden': 'true' }, h('div', { class: 'glow' }));
  [['10D', -26], ['11C', -13], ['14S', 0], ['13H', 13], ['12S', 26]].forEach((c, i) => {
    const card = cardEl(c[0]); card.style.setProperty('--cw', 'clamp(96px,14vw,150px)');
    fan.appendChild(h('div', { class: 'fanc', style: { transform: 'rotate(' + c[1] + 'deg)', animationDelay: (i * 90) + 'ms' } }, h('div', { class: 'bob', style: { animationDelay: (i * 400) + 'ms' } }, card)));
  });
  const games = h('div', { class: 'games rv', style: { animationDelay: '300ms' } },
    howTo(h('button', { type: 'button', class: 'game on', onclick: () => startSetup('kachuful') }, h('span', { class: 'num', text: '01' }), h('h3', { text: 'Kachu Ful' }), h('span', { class: 'muted', text: t('Predict your hath, then win exactly that many.') }), h('span', { class: 'tag', text: t('Play now') })), 'Kachu Ful'),
    howTo(h('div', { class: 'game soon' }, h('span', { class: 'num', text: '02' }), h('h3', { text: 'Kali ni Tidi' }), h('span', { class: 'muted', text: t('Coming soon') }), h('span', { class: 'tag', text: t('Soon') })), 'Kali ni Tidi'),
    howTo(h('button', { type: 'button', class: 'game on', onclick: () => startSetup('napoleon') }, h('span', { class: 'num', text: '03' }), h('h3', { text: 'Napoleon' }), h('span', { class: 'muted', text: t('Collect all 13 sets. Memory wins.') }), h('span', { class: 'tag', text: t('Play now') })), 'Napoleon'));
  app.replaceChildren(h('div', null, header(),
    h('main', { class: 'wrap' },
      h('div', { class: 'hero' },
        h('div', null,
          h('span', { class: 'chip rv', text: t('Card games with friends') }),
          h('h1', { class: 'rv', style: { animationDelay: '80ms' } }, t('Play cards'), h('br'), h('em', { text: t('with your friends') })),
          h('p', { class: 'lead rv', style: { animationDelay: '160ms' }, text: t('Make a room, share the code, and play together on your laptop, tablet or phone.') }),
          h('div', { class: 'cta-row rv', style: { animationDelay: '240ms' } },
            h('button', { class: 'btn gold', type: 'button', text: t('Create room'), onclick: () => { setupTab = 'create'; go('setup'); } }),
            h('button', { class: 'btn ghost', type: 'button', text: t('Join with code'), onclick: () => { setupTab = 'join'; go('setup'); } }))),
        fan),
      games)));
  if (presetCode) { setupTab = 'join'; go('setup'); }
}

/* ================= SETUP ================= */
function buildSetup() {
  const nameIn = h('input', { class: 'input', id: 'your-name', type: 'text', placeholder: t('Enter your name'), maxlength: '16', autocomplete: 'nickname', value: myName });
  const codeIn = h('input', { class: 'input', id: 'room-code', type: 'text', placeholder: t('Room code'), maxlength: '6', autocomplete: 'off', autocapitalize: 'characters', style: { letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: '600' }, value: presetCode });
  const errEl = h('div', { class: 'err', role: 'alert' });
  ui.err = errEl;
  const avBox = h('div', { class: 'avatars', role: 'radiogroup', 'aria-label': t('Choose your avatar') });
  const drawAv = () => avBox.replaceChildren(...[0, 1, 2, 3, 4, 5].map((i) => h('button', { type: 'button', class: 'av' + i + (i === myAvatar ? ' on' : ''), role: 'radio', 'aria-checked': i === myAvatar ? 'true' : 'false', 'aria-label': t('Avatar') + ' ' + (i + 1), onclick: () => { myAvatar = i; drawAv(); } }, svg(SUIT[AVATAR_SUITS[i]]))));
  drawAv();
  const tabCreate = h('button', { type: 'button', text: t('Create room') });
  const tabJoin = h('button', { type: 'button', text: t('Join room') });
  const codeField = h('div', { class: 'field' }, h('label', { for: 'room-code', text: t('Room code') }), codeIn);
  const goBtn = h('button', { class: 'btn gold', type: 'button', style: { width: '100%' } });
  const gameTabs = h('div', { class: 'tabs' });
  const gameField = h('div', { class: 'field' }, h('span', { class: 'label', text: t('Game') }), gameTabs);
  const refresh = () => {
    tabCreate.className = setupTab === 'create' ? 'on' : ''; tabJoin.className = setupTab === 'join' ? 'on' : '';
    codeField.style.display = setupTab === 'join' ? '' : 'none';
    gameField.style.display = setupTab === 'create' ? '' : 'none';
    gameTabs.replaceChildren(...Object.keys(GAME_NAME).map((g) => h('button', { type: 'button', class: setupGame === g ? 'on' : '', 'aria-pressed': setupGame === g ? 'true' : 'false', text: GAME_NAME[g], onclick: () => { setupGame = g; refresh(); } })));
    goBtn.textContent = setupTab === 'create' ? t('Create room') : t('Join room');
    errEl.textContent = '';
  };
  tabCreate.onclick = () => { setupTab = 'create'; refresh(); };
  tabJoin.onclick = () => { setupTab = 'join'; refresh(); };
  const submit = () => {
    const name = nameIn.value.trim();
    if (!name) { errEl.textContent = t('Please enter your name.'); nameIn.focus(); return; }
    myName = name; store.set('kf_name', name); store.set('kf_avatar', String(myAvatar));
    if (setupTab === 'create') send({ type: 'create', name, avatar: myAvatar, game: setupGame });
    else {
      const code = codeIn.value.trim().toUpperCase();
      if (code.length < 4) { errEl.textContent = t('Please enter the room code.'); codeIn.focus(); return; }
      presetCode = '';
      send({ type: 'join', code, name, avatar: myAvatar });
    }
  };
  goBtn.onclick = submit;
  [nameIn, codeIn].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); }));
  app.replaceChildren(h('div', null, header(h('button', { class: 'btn ghost small', type: 'button', text: t('Back'), onclick: () => go('home') })),
    h('main', { class: 'wrap page-narrow' },
      h('h1', { class: 'rv', style: { fontSize: 'clamp(40px,8vw,64px)', lineHeight: '1', margin: '6px 0 10px' } }, t('Set up your'), ' ', h('em', { style: { color: 'var(--gold2)' }, text: t('room') })),
      h('p', { class: 'muted rv', style: { margin: '0 0 18px', fontSize: '17px', lineHeight: '1.5' }, text: t('Choose a name and avatar, then create a room or join one with a code.') }),
      h('div', { class: 'panel-g stack rv', style: { padding: 'clamp(18px,4vw,32px)', animationDelay: '120ms' } },
        h('div', { class: 'tabs', role: 'tablist' }, tabCreate, tabJoin),
        h('div', { class: 'field' }, h('label', { for: 'your-name', text: t('Your name') }), nameIn),
        h('div', { class: 'field' }, h('span', { class: 'label', text: t('Avatar') }), avBox),
        gameField,
        codeField, errEl, goBtn))));
  refresh();
  ui.err = errEl;
}
function setupError(msg) { if (screen === 'setup' && ui.err) ui.err.textContent = msg; }

/* ================= LOBBY ================= */
function buildLobby() {
  ui.chat = makeChat();
  ui.code = h('div', { class: 'v' });
  ui.qr = h('div', { class: 'qr', role: 'img', 'aria-label': t('QR code to join this room') });
  ui.list = h('div', { class: 'plist' });
  ui.count = h('span', { class: 'muted' });
  ui.start = h('button', { class: 'btn gold', type: 'button', style: { width: '100%' }, text: t('Start game'), onclick: () => send({ type: 'start' }) });
  ui.note = h('span', { class: 'muted', style: { fontSize: '14px', textAlign: 'center' } });
  const link = () => location.origin + '/?room=' + S.code;
  const copyBtn = h('button', { class: 'btn gold', type: 'button', text: t('Copy code'), onclick: () => copyText(S.code) });
  const linkBtn = h('button', { class: 'btn ghost', type: 'button', text: t('Copy invite link'), onclick: () => copyText(link()) });
  const wa = h('a', { class: 'btn ghost', target: '_blank', rel: 'noopener', text: 'WhatsApp' });
  ui.wa = wa;
  ui.link = link;
  app.replaceChildren(h('div', null, header(h('button', { class: 'btn ghost small', type: 'button', text: t('Leave'), onclick: () => send({ type: 'leave' }) })),
    h('main', { class: 'wrap' }, h('div', { class: 'lobby' },
      h('div', { class: 'stack' },
        h('span', { class: 'chip rv', style: { alignSelf: 'flex-start' }, text: GAME_NAME[S.game] }),
        h('h1', { class: 'rv' }, t('Waiting for'), ' ', h('em', { text: t('players') })),
        h('p', { class: 'muted rv', style: { margin: 0, fontSize: '18px', lineHeight: '1.5' }, text: t('Share this code with your friends. The host can start once at least') + ' ' + S.minPlayers + ' ' + t('players have joined.') }),
        h('div', { class: 'codecard rv' }, h('div', { class: 'k', text: t('Room code') }), ui.code,
          h('div', { class: 'qrbox' }, ui.qr, h('div', { class: 'muted', style: { fontSize: '14px' }, text: t('Scan with a phone camera to join instantly') }))),
        h('div', { class: 'share rv' }, copyBtn, linkBtn, wa)),
      h('div', { class: 'stack' },
        h('div', { class: 'panel-g stack rv', style: { padding: 'clamp(16px,3vw,28px)' } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' } }, h('h2', { style: { fontSize: '32px' }, text: t('Players') }), ui.count),
          ui.list, ui.start, ui.note),
        h('div', { class: 'panel-g rv', style: { padding: '18px', height: '380px' } }, ui.chat.el))))));
}
function drawQr(text) {
  ui.qr.replaceChildren();
  if (typeof qrcode !== 'function') return;
  try {
    const q = qrcode(0, 'M');
    q.addData(text); q.make();
    const doc = new DOMParser().parseFromString(q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }), 'image/svg+xml');
    const node = document.importNode(doc.documentElement, true);
    node.setAttribute('aria-hidden', 'true');
    ui.qr.appendChild(node);
  } catch (e) { /* QR is optional */ }
}
function updateLobby() {
  ui.code.textContent = S.code;
  const joinUrl = ui.link();
  if (ui.qrFor !== joinUrl) { ui.qrFor = joinUrl; drawQr(joinUrl); }
  ui.wa.href = 'https://wa.me/?text=' + encodeURIComponent(t('Join my') + ' ' + GAME_NAME[S.game] + ' ' + t('game!') + ' ' + t('Room code') + ': ' + S.code + '\n' + ui.link());
  const rows = S.players.map((p, i) => h('div', { class: 'prow' + (p.connected ? '' : ' off') }, avatar(p.avatar), h('span', { class: 'nm', text: p.name + (i === S.me ? ' (' + t('You') + ')' : '') }), h('span', { class: 'tg', text: i === S.host ? t('Host') : (p.connected ? t('Joined') : t('Offline')) })));
  for (let i = S.players.length; i < Math.max(4, S.players.length + 1) && i < S.maxPlayers; i++) rows.push(h('div', { class: 'prow empty' }, h('span', { class: 'ph' }), h('span', { text: t('Waiting for a player...') })));
  ui.list.replaceChildren(...rows);
  ui.count.textContent = S.players.length + ' ' + t('joined') + ' · ' + S.minPlayers + '-' + S.maxPlayers + ' ' + t('players');
  const isHost = S.me === S.host;
  ui.start.style.display = isHost ? '' : 'none';
  ui.start.disabled = S.players.length < S.minPlayers;
  ui.note.textContent = isHost ? (S.players.length < S.minPlayers ? t('You need at least') + ' ' + S.minPlayers + ' ' + t('players to start.') : t('Everyone here? Press Start game.')) : t('Only the host can start the game.');
  ui.chat.update(S.chat, S.me, S.players);
}

/* ================= TABLE ================= */
let prevRound = -2, prevTrickKeys = '', selCard = null, dealFlag = false;
function trumpBadge(fresh) {
  return h('div', { class: 'trumpbadge ' + (isRed(S.trump) ? 'red' : 'blk') + (fresh ? ' fresh' : ''), role: 'img', 'aria-label': t('Trump') + ': ' + SUIT_NAME[S.trump] },
    h('span', { class: 'disc' }, svg(SUIT[S.trump])),
    h('span', { class: 'lbl', 'aria-hidden': 'true' }, h('small', { text: t('Trump') }), h('b', { text: SUIT_NAME[S.trump] })));
}
function buildTable() {
  ui.chat = makeChat();
  prevRound = -2; prevTrickKeys = ''; selCard = null;
  ui.title = h('div', { class: 'ttl' });
  ui.wm = null;
  ui.trump = h('div', null);
  ui.scoreBtn = h('button', { class: 'iconbtn only-small', type: 'button', 'aria-label': t('Scores'), onclick: () => openSide('scores') }, strokeIcon(ICON_LIST), h('span', { text: t('Scores') }));
  ui.badge = h('span', { class: 'badge', hidden: true });
  ui.chatBtn = h('button', { class: 'iconbtn only-small', type: 'button', 'aria-label': t('Chat'), onclick: () => openSide('chat') }, strokeIcon(ICON_CHAT), ui.badge);
  ui.leave = h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('Leave table'), onclick: () => { if (confirm(t('Leave the table? You can come back with the same room code and your name.'))) send({ type: 'leave' }); } }, strokeIcon(ICON_BACK), h('span', { class: 'txt', text: t('Leave') }));
  ui.dyn = h('div', { style: { position: 'absolute', inset: 0 } });
  ui.arena = h('div', { class: 'arena' },
    h('div', { class: 'rail' }, h('div', { class: 'leather' }, h('div', { class: 'felt' }, ui.wm = h('div', { class: 'wm' })))),
    ui.dyn);
  ui.hand = h('div', { class: 'hand' });
  ui.me = h('div', { class: 'me-line' });
  ui.scores = h('div', { class: 'stack', style: { gap: '10px' } });
  ui.side = h('aside', { class: 'side', 'aria-label': t('Scores and chat') },
    h('div', { class: 'panel-g box scores' }, h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('h2', { style: { fontSize: '30px' }, text: t('Scores') }), h('button', { class: 'iconbtn drawer-close', type: 'button', text: t('Close'), onclick: closeSide })), ui.scores),
    h('div', { class: 'panel-g box chatbox' }, ui.chat.el));
  ui.backdrop = h('div', { class: 'backdrop', onclick: closeSide });
  app.replaceChildren(h('div', { class: 'game-screen' },
    h('div', { class: 'gbar' }, ui.leave, ui.title, ui.trump, ui.scoreBtn, ui.chatBtn),
    h('div', { class: 'gmain' },
      h('div', { class: 'stage' }, ui.arena, h('div', { class: 'handbar' }, ui.me, ui.hand)),
      ui.side),
    ui.backdrop));
  ui.unread = 0; ui.sideOpen = false;
  window.addEventListener('resize', onResize);
}
function onResize() { if (screen === 'table') { layoutHand(); drawSeats(); } else window.removeEventListener('resize', onResize); }
function openSide(which) {
  ui.side.classList.add('open'); ui.backdrop.classList.add('open'); ui.sideOpen = which;
  if (which === 'chat') { ui.unread = 0; ui.badge.hidden = true; ui.chat.scroll(); }
}
function closeSide() { ui.side.classList.remove('open'); ui.backdrop.classList.remove('open'); ui.sideOpen = false; }

function seatPos(k, n) {
  const small = window.innerWidth < 640;
  const short = window.innerHeight < 560;
  const rx = short ? 41 : 38, ry = short ? 40 : !small ? 36 : window.innerHeight < 720 ? 38 : 43;
  const a = (90 + (k * 360) / n) * Math.PI / 180;
  return { x: 50 + rx * Math.cos(a), y: 50 + ry * Math.sin(a), dx: Math.cos(a), dy: Math.sin(a) };
}
function bidText(p) { return (p.bid === null || p.bid === undefined) ? '-' : String(p.bid); }

function updateTable() {
  const newRound = S.round !== prevRound;
  dealFlag = newRound;
  if (newRound) { selCard = null; prevTrickKeys = ''; }
  prevRound = S.round;
  const me = S.players[S.me];
  ui.title.replaceChildren('Kachu Ful', h('br'), h('small', { text: t('Round') + ' ' + (S.round + 1) + ' ' + t('of') + ' ' + S.totalRounds }));
  if (newRound) { // rebuild only once a round so the highlight animation plays once
    ui.trump.replaceChildren(trumpBadge(true));
    ui.wm.replaceChildren(svg(SUIT[S.trump]), h('span', { text: t('Trump') }));
    ui.wm.className = 'wm ' + (isRed(S.trump) ? 'red' : 'blk') + ' fresh';
  }
  drawSeats();
  drawMe();
  drawHand();
  drawScores();
  const fresh = ui.chat.update(S.chat, S.me, S.players);
  if (fresh > 0 && ui.sideOpen !== 'chat') {
    const last = S.chat.slice(-fresh).filter((m) => !m.system && m.name !== me.name).length;
    if (last > 0) { ui.unread += last; ui.badge.textContent = String(ui.unread); ui.badge.hidden = false; }
  }
  if (ui.sideOpen === 'chat') ui.chat.scroll();
}

function statusText() {
  const n = S.players.length;
  if (S.phase === 'bidding') return S.turn === S.me ? t('Your turn to predict') : t('Waiting for') + ' ' + S.players[S.turn].name + ' ' + t('to predict');
  if (S.phase === 'playing') {
    if (S.holding) return S.players[S.trick[S.trick.length - 1].seat].name + ' ' + t('played the last card');
    if (S.turn === S.me) return S.trick.length === 0 || S.trickDone ? t('Your turn: lead a card') : t('Your turn: pick a card');
    return t('Waiting for') + ' ' + S.players[S.turn].name;
  }
  if (S.phase === 'roundEnd') return t('Round complete');
  return '';
}

function drawSeats() {
  if (!S) return;
  const n = S.players.length, me = S.me;
  const nodes = [];
  for (let i = 0; i < n; i++) {
    if (i === me) continue;
    const p = S.players[i], k = (i - me + n) % n, pos = seatPos(k, n);
    const turn = (S.phase === 'bidding' || S.phase === 'playing') && S.turn === i;
    nodes.push(h('div', { class: 'seat' + (turn ? ' turn' : '') + (p.connected ? '' : ' off') + (S.trickDone && S.trickWinner === i ? ' won' : ''), style: { left: pos.x + '%', top: pos.y + '%' } },
      avatar(p.avatar),
      h('span', { class: 'nm', text: p.name }),
      h('span', { class: 'st', text: p.connected ? (t('Bid') + ' ' + bidText(p) + ' · ' + t('Won') + ' ' + p.won) : t('Offline') })));
    if (S.phase !== 'lobby') nodes.push(h('div', { class: 'sr', text: p.name + ' ' + p.cards + ' ' + t('cards') }));
  }
  // played cards
  const keys = [];
  S.trick.forEach((tp, idx) => {
    const k = (tp.seat - me + n) % n, pos = seatPos(k, n);
    const isNew = !prevTrickKeys.split(',').includes(tp.card);
    keys.push(tp.card);
    const isLast = S.holding && idx === S.trick.length - 1;
    const card = faceEl(tp.card, (isNew ? 'pop ' : '') + (isLast ? 'last ' : '') + (S.trickDone && S.trickWinner === tp.seat ? 'winner' : ''));
    const rot = ((hash(tp.card) % 11) - 5) * 2;
    nodes.push(h('div', { class: 'pc', vars: { '--dx': pos.dx.toFixed(3), '--dy': pos.dy.toFixed(3), '--rot': rot + 'deg' } }, card));
  });
  prevTrickKeys = keys.join(',');
  // status line + modals
  const st = statusText();
  if (st && S.phase !== 'roundEnd') nodes.push(h('div', { class: 'statusline' }, h('span', { class: 'pill', style: S.turn === S.me ? { background: 'var(--gold)', color: 'var(--ongold)', borderColor: 'var(--gold)' } : null, text: st })));
  if (S.trickDone && S.phase === 'playing') nodes.push(h('div', { class: 'statusline', style: { bottom: '14%' } }, h('span', { class: 'pill', text: S.players[S.trickWinner].name + ' ' + t('wins this hath') })));
  if (S.phase === 'bidding' && S.turn === S.me) nodes.push(bidModal());
  if (S.phase === 'roundEnd') nodes.push(roundModal());
  ui.dyn.replaceChildren(...nodes);
}

function bidModal() {
  const n = S.cardsThisRound;
  const others = S.players.map((p, i) => ({ p, i })).filter((x) => x.i !== S.me && x.p.bid !== null && x.p.bid !== undefined);
  const btns = [];
  for (let v = 0; v <= n; v++) {
    const bad = v === S.forbidden;
    btns.push(h('button', { class: 'bidbtn', type: 'button', disabled: bad, 'aria-label': t('Predict') + ' ' + v + (bad ? ' (' + t('not allowed') + ')' : ''), text: String(v), onclick: () => send({ type: 'bid', value: v }) }));
  }
  return h('div', { class: 'modal', role: 'dialog', 'aria-label': t('Predict your hath') },
    h('h2', null, t('How many'), ' ', h('em', { text: t('hath') }), ' ', t('will you win?')),
    h('span', { class: 'muted', style: { fontSize: '14px' }, text: t('Round') + ' ' + (S.round + 1) + ' · ' + n + ' ' + (n === 1 ? t('card') : t('cards')) }),
    trumpBadge(false),
    others.length ? h('span', { class: 'muted', style: { fontSize: '14px' }, text: t('Predicted so far') + ': ' + others.map((x) => x.p.name + ' ' + x.p.bid).join(', ') }) : null,
    h('div', { class: 'bids' }, btns),
    S.forbidden !== null ? h('span', { style: { color: 'var(--gold2)', fontSize: '14px' }, text: S.forbidden + ' ' + t('is not allowed: all predictions together cannot equal') + ' ' + n + '.' }) : null);
}

function roundModal() {
  const last = S.history[S.history.length - 1];
  const rows = S.players.map((p, i) => h('tr', null,
    h('td', { text: p.name }), h('td', { text: String(last.bids[i]) }), h('td', { text: String(last.won[i]) }),
    h('td', { class: last.pts[i] ? 'ok' : 'bad', text: last.pts[i] ? '+' + last.pts[i] : '0' }), h('td', { text: String(p.total) })));
  const mineAcked = S.players[S.me].acked;
  const ackCount = S.players.filter((p) => p.acked).length;
  const finalRound = S.round + 1 >= S.totalRounds;
  return h('div', { class: 'modal', role: 'dialog', 'aria-label': t('Round complete') },
    h('h2', null, t('Round'), ' ', String(S.round + 1), ' ', h('em', { text: t('complete') })),
    h('table', { class: 'rt' }, h('thead', null, h('tr', null, h('th', { text: t('Player') }), h('th', { text: t('Bid') }), h('th', { text: t('Won') }), h('th', { text: t('Points') }), h('th', { text: t('Total') }))), h('tbody', null, rows)),
    h('button', { class: 'btn gold', type: 'button', disabled: mineAcked, text: mineAcked ? t('Waiting for others') + ' (' + ackCount + '/' + S.players.filter((p) => p.connected).length + ')' : (finalRound ? t('See final results') : t('Next round')), onclick: () => send({ type: 'ack' }) }));
}

function drawMe() {
  const me = S.players[S.me];
  const turn = (S.phase === 'bidding' || S.phase === 'playing') && S.turn === S.me;
  const nodes = [avatar(me.avatar, 'sm'), h('span', { class: 'nm', text: me.name + ' · ' + me.total }), h('span', { class: 'pill', text: t('Bid') + ' ' + bidText(me) + ' · ' + t('Won') + ' ' + me.won }), h('span', { class: 'grow' })];
  if (S.phase === 'playing' && turn) {
    const b = h('button', { class: 'btn gold', type: 'button', text: t('Play card'), disabled: !selCard, onclick: playSelected });
    ui.playBtn = b; nodes.push(b);
  } else ui.playBtn = null;
  ui.me.replaceChildren(...nodes);
  ui.me.classList.toggle('turn', turn);
}
function playSelected() {
  if (!selCard) return;
  const c = selCard; selCard = null;
  send({ type: 'play', card: c });
}

function drawHand() {
  const myTurnPlay = S.phase === 'playing' && S.turn === S.me;
  if (selCard && (!S.hand.includes(selCard) || !myTurnPlay)) selCard = null;
  ui.hand.classList.toggle('mine', myTurnPlay);
  const cards = S.hand.map((c, i) => {
    const legal = !myTurnPlay || S.legal.includes(c);
    const el = faceEl(c, (dealFlag ? 'deal ' : '') + (legal ? '' : 'dim ') + (selCard === c ? 'sel' : ''));
    if (dealFlag) el.style.animationDelay = (i * 60) + 'ms';
    el.tabIndex = myTurnPlay && legal ? 0 : -1;
    const pick = () => {
      if (!myTurnPlay) return;
      if (!legal) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); toast(t('You must play a card of the led suit.')); return; }
      selCard = selCard === c ? null : c;
      drawHand(); drawMe();
    };
    el.addEventListener('click', pick);
    el.addEventListener('dblclick', () => { if (myTurnPlay && legal) { selCard = c; playSelected(); } });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    return el;
  });
  ui.hand.replaceChildren(...cards);
  layoutHand();
  dealFlag = false;
}
function layoutHand() {
  if (!ui.hand || !S) return;
  const cards = ui.hand.children, n = cards.length;
  const W = ui.hand.clientWidth || 300;
  const byH = (window.innerHeight * 0.2) / 1.4;
  let cw = Math.max(44, Math.min(104, byH, n > 1 ? W / (1 + 0.55 * (n - 1)) : 104));
  cw = Math.floor(cw);
  const step = n > 1 ? Math.min(cw * 1.1, (W - cw) / (n - 1)) : 0;
  const total = cw + (n - 1) * step;
  const left0 = Math.max(0, (W - total) / 2);
  ui.hand.style.setProperty('--hcw', cw + 'px');
  ui.hand.style.height = Math.round(cw * 1.4 + 22) + 'px';
  for (let i = 0; i < n; i++) { cards[i].style.left = (left0 + i * step).toFixed(1) + 'px'; cards[i].style.zIndex = String(i + 1); }
}

function drawScores() {
  const n = S.players.length;
  const order = S.players.map((p, i) => i).sort((a, b) => S.players[b].total - S.players[a].total || a - b);
  ui.scores.replaceChildren(...order.map((i) => {
    const p = S.players[i];
    const turn = (S.phase === 'bidding' || S.phase === 'playing') && S.turn === i;
    return h('div', { class: 'srow' + (turn ? ' turn' : '') }, avatar(p.avatar, 'sm'),
      h('span', { class: 'nm' }, h('b', { text: p.name + (i === S.me ? ' (' + t('You') + ')' : '') }), h('small', { text: t('Bid') + ' ' + bidText(p) + ' · ' + t('Won') + ' ' + p.won })),
      h('span', { class: 'tot', text: String(p.total) }));
  }));
}

/* ================= NAPOLEON ================= */
const NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const SUIT_ORDER = ['S', 'H', 'D', 'C'];
const rankWord = (r) => RANK_LABEL[r] || String(r);
const plural = (r) => ({ 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces' }[r] || r + 's');

function buildNap() {
  ui.chat = makeChat();
  ui.sel = { to: null, rank: null, suit: null };
  ui.seenAsk = null; ui.askTimer = null; ui.readyAt = 0; ui.prevHand = null; ui.unread = 0; ui.sideOpen = false;
  ui.title = h('div', { class: 'ttl' });
  ui.badge = h('span', { class: 'badge', hidden: true });
  const help = h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('How to play'), text: '?', onclick: () => showRules('Napoleon') });
  const chatBtn = h('button', { class: 'iconbtn only-small', type: 'button', 'aria-label': t('Chat'), onclick: () => openSide('chat') }, strokeIcon(ICON_CHAT), ui.badge);
  const leave = h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('Leave table'), onclick: () => { if (confirm(t('Leave the table? You can come back with the same room code and your name.'))) send({ type: 'leave' }); } }, strokeIcon(ICON_BACK), h('span', { class: 'txt', text: t('Leave') }));
  ui.seats = h('div', { class: 'nplayers' });
  ui.banner = h('div', { class: 'nbanner', role: 'status', 'aria-live': 'polite' });
  ui.status = h('div', { class: 'nstatus' });
  ui.hand = h('div', { class: 'nhand' });
  ui.bar = h('div', { class: 'nbar' });
  ui.side = h('aside', { class: 'side', 'aria-label': t('Chat') },
    h('div', { class: 'panel-g box chatbox' }, h('button', { class: 'iconbtn drawer-close', type: 'button', text: t('Close'), onclick: closeSide }), ui.chat.el));
  ui.backdrop = h('div', { class: 'backdrop', onclick: closeSide });
  app.replaceChildren(h('div', { class: 'game-screen nap-screen' },
    h('div', { class: 'gbar' }, leave, ui.title, help, chatBtn),
    h('div', { class: 'gmain' },
      h('div', { class: 'nstage' }, h('div', { class: 'nfelt' }, ui.seats, ui.banner, ui.status), ui.hand, ui.bar),
      ui.side),
    ui.backdrop));
}

function updateNap() {
  const me = S.players[S.me];
  ui.title.replaceChildren('Napoleon', h('br'), h('small', { text: S.phase === 'collect' ? t('Part 1: complete sets') : t('Part 2: collect all sets') }));
  showAsk();
  drawNap();
  const fresh = ui.chat.update(S.chat, S.me, S.players);
  if (fresh > 0 && ui.sideOpen !== 'chat') {
    const n = S.chat.slice(-fresh).filter((m) => !m.system && m.name !== me.name).length;
    if (n > 0) { ui.unread += n; ui.badge.textContent = String(ui.unread); ui.badge.hidden = false; }
  }
}

// The latest ask stays on screen for a few seconds, then disappears.
function showAsk() {
  const a = S.lastAsk;
  if (!a || a.id === ui.seenAsk) return;
  ui.seenAsk = a.id;
  const name = (i) => (i === S.me ? t('You') : S.players[i].name);
  const what = a.part === 'collect' ? rankWord(a.rank) + ' ' + t('of') + ' ' + SUIT_NAME[a.suit] : t('all the') + ' ' + plural(a.rank);
  const box = h('div', { class: 'askbox ' + (a.got ? 'yes' : 'no') },
    h('span', { class: 'q' }, h('b', { text: name(a.from) }), ' ' + t('asked') + ' ', h('b', { text: name(a.to) }), ' ' + t('for') + ' ', h('b', { text: what }), a.suit ? svg(SUIT[a.suit], isRed(a.suit) ? 'r' : 'k') : null),
    h('span', { class: 'ans', text: a.got ? t('Yes! Given') : t('No') }));
  ui.banner.replaceChildren(box);
  clearTimeout(ui.askTimer);
  ui.askTimer = setTimeout(() => box.remove(), 6000);
  if (a.got) showGiven(a, name);
  ui.readyAt = Date.now() + S.waitMs;
  if (S.waitMs > 0) setTimeout(() => { if (screen === 'nap') drawNap(); }, S.waitMs + 50);
  if (a.from === S.me) { ui.sel.suit = null; if (a.part === 'sets') ui.sel.rank = null; }
}

// A card that changes hands is shown large to everyone, so nobody has to read the message.
function showGiven(a, name) {
  const codes = a.part === 'collect' ? [a.rank + a.suit] : SUIT_ORDER.map((s) => a.rank + s);
  const pop = h('div', { class: 'given', 'aria-hidden': 'true' },
    h('div', { class: 'given-box' },
      h('div', { class: 'given-cards' + (codes.length > 1 ? ' four' : '') }, codes.map((c) => faceEl(c))),
      h('b', { text: name(a.to) + ' \u2192 ' + name(a.from) })));
  app.querySelectorAll('.given').forEach((e) => e.remove());
  app.querySelector('.nap-screen').appendChild(pop);
  setTimeout(() => pop.remove(), 3000);
}

function drawNap() {
  const myTurn = S.turn === S.me, collect = S.phase === 'collect', sel = ui.sel;
  const blocked = (p) => p.out || (collect && !p.askable);
  if (sel.to !== null && (!myTurn || blocked(S.players[sel.to]))) sel.to = null;
  if (!myTurn) { sel.rank = null; sel.suit = null; }
  const mine = (r) => S.hand.filter((c) => rankOf(c) === r);
  if (collect && sel.rank !== null && (mine(sel.rank).length === 0 || mine(sel.rank).length === 4)) { sel.rank = null; sel.suit = null; }

  // other players, in seat order after me
  const n = S.players.length, seats = [];
  for (let k = 1; k < n; k++) {
    const i = (S.me + k) % n, p = S.players[i];
    const sub = p.out ? t('Out') : !p.connected ? t('Offline') : myTurn && blocked(p) ? t('Full sets only') : p.cards === null ? '' : p.cards + ' ' + (p.cards === 1 ? t('card') : t('cards'));
    seats.push(h('button', { type: 'button', class: 'nseat' + (S.turn === i ? ' turn' : '') + (sel.to === i ? ' sel' : '') + (p.out || !p.connected || (myTurn && blocked(p)) ? ' off' : ''), disabled: !myTurn || blocked(p), 'aria-pressed': sel.to === i ? 'true' : 'false', 'data-seat': String(i), onclick: () => { sel.to = i; drawNap(); } },
      avatar(p.avatar, 'sm'), h('span', { class: 'nm', text: p.name }), sub ? h('span', { class: 'st', text: sub }) : null));
  }
  ui.seats.replaceChildren(...seats);

  const meOut = S.players[S.me].out;
  ui.status.replaceChildren(h('span', { class: 'pill' + (myTurn ? ' mine' : ''), text: myTurn ? t('Your turn: ask a player') : meOut ? t('You are out. You can keep watching.') : t('Waiting for') + ' ' + S.players[S.turn].name }));

  // my cards, grouped by number
  const added = ui.prevHand ? S.hand.filter((c) => !ui.prevHand.includes(c)) : [];
  if (!S.handHidden) ui.prevHand = S.hand.slice();
  if (S.handHidden) ui.hand.replaceChildren(h('div', { class: 'nhidden' }, h('b', { text: t('Your sets are hidden') }), h('span', { text: t('It is your turn. Remember which numbers you have!') })));
  else if (!S.hand.length) ui.hand.replaceChildren(h('div', { class: 'nhidden' }, h('b', { text: t('You have no cards') })));
  else ui.hand.replaceChildren(...NUMBERS.filter((r) => mine(r).length).map((r) => {
    const cards = mine(r), full = cards.length === 4, pickable = collect && myTurn && !full;
    return h('button', { type: 'button', class: 'group' + (full ? ' full' : '') + (sel.rank === r ? ' sel' : ''), disabled: !pickable, 'data-rank': String(r), 'aria-label': plural(r) + ': ' + cards.map(cardLabel).join(', '), onclick: () => { sel.rank = r; sel.suit = null; drawNap(); } },
      h('span', { class: 'fanrow' }, cards.map((c) => faceEl(c, added.includes(c) ? 'pop' : ''))),
      full ? h('span', { class: 'fulltag', text: t('Full set') }) : null);
  }));

  // ask controls
  if (!myTurn) { ui.bar.replaceChildren(); return; }
  const parts = [];
  if (collect && sel.rank !== null) {
    const missing = SUIT_ORDER.filter((s) => !S.hand.includes(sel.rank + s));
    if (missing.length === 1) sel.suit = missing[0];
    parts.push(h('div', { class: 'chips' }, missing.map((s) => h('button', { type: 'button', class: 'suitchip ' + (isRed(s) ? 'red' : 'blk') + (sel.suit === s ? ' sel' : ''), 'aria-pressed': sel.suit === s ? 'true' : 'false', 'data-suit': s, onclick: () => { sel.suit = s; drawNap(); } }, svg(SUIT[s]), h('span', { text: rankWord(sel.rank) + ' ' + SUIT_NAME[s] })))));
  }
  if (!collect) parts.push(h('div', { class: 'ranks' }, NUMBERS.map((r) => h('button', { type: 'button', class: 'rankchip' + (sel.rank === r ? ' sel' : ''), 'aria-pressed': sel.rank === r ? 'true' : 'false', 'data-rank': String(r), text: rankWord(r), onclick: () => { sel.rank = r; drawNap(); } }))));
  const waiting = Date.now() < ui.readyAt;
  const hint = sel.to === null ? t('Tap a player') : sel.rank === null ? (collect ? t('Tap a number in your cards') : t('Choose a number')) : collect && !sel.suit ? t('Choose a colour') : null;
  const label = hint || t('Ask') + ' ' + S.players[sel.to].name + ' ' + t('for') + ' ' + (collect ? rankWord(sel.rank) + ' ' + t('of') + ' ' + SUIT_NAME[sel.suit] : t('all the') + ' ' + plural(sel.rank));
  parts.push(h('button', { class: 'btn gold askbtn', type: 'button', text: waiting && !hint ? t('Wait a moment...') : label, disabled: !!hint || waiting, onclick: (e) => { e.currentTarget.disabled = true; send({ type: 'ask', to: sel.to, rank: sel.rank, suit: collect ? sel.suit : null }); } }));
  ui.bar.replaceChildren(...parts);
}

function napResults() {
  const w = S.winners[0];
  ui.body.replaceChildren(h('div', { class: 'panel-g win rv' },
    h('span', { class: 'chip', text: t('Game over') }),
    h('h1', null, h('em', { text: S.players[w].name + ' ' + t('wins') + '!' })),
    h('p', { class: 'muted', style: { fontSize: '18px' }, text: t('All 13 sets collected.') }),
    w === S.me ? h('p', { style: { color: 'var(--gold2)', fontSize: '18px' }, text: t('Congratulations!') }) : null,
    h('div', { class: 'cta-row', style: { justifyContent: 'center' } },
      S.me === S.host ? h('button', { class: 'btn gold', type: 'button', text: t('Play again (back to lobby)'), onclick: () => send({ type: 'lobby' }) }) : h('span', { class: 'muted', text: t('Waiting for the host to start another game.') }),
      h('button', { class: 'btn ghost', type: 'button', text: t('Leave'), onclick: () => send({ type: 'leave' }) }))));
}

/* ================= RESULTS ================= */
function buildResults() {
  ui.body = h('div', null);
  app.replaceChildren(h('div', null, header(), h('main', { class: 'wrap' }, ui.body)));
}
function updateResults() {
  if (S.game === 'napoleon') { napResults(); return; }
  const order = S.players.map((p, i) => i).sort((a, b) => S.players[b].total - S.players[a].total || a - b);
  const winners = S.winners.map((i) => S.players[i].name);
  const iWon = S.winners.includes(S.me);
  const head = h('div', { class: 'panel-g win rv' },
    h('span', { class: 'chip', text: t('Game over') }),
    h('h1', null, winners.length > 1 ? t('It is a') + ' ' : '', h('em', { text: winners.length > 1 ? t('tie') + '!' : winners[0] + ' ' + t('wins') + '!' })),
    winners.length > 1 ? h('p', { class: 'muted', style: { fontSize: '18px' }, text: winners.join(' & ') + ' ' + t('share the top score.') }) : null,
    iWon ? h('p', { style: { color: 'var(--gold2)', fontSize: '18px', margin: 0 }, text: t('Congratulations!') }) : null,
    h('div', { class: 'rank' }, order.map((i) => {
      const p = S.players[i];
      return h('div', { class: 'srow' + (S.winners.includes(i) ? ' first' : '') }, avatar(p.avatar, 'sm'), h('span', { class: 'nm' }, h('b', { text: p.name + (i === S.me ? ' (' + t('You') + ')' : '') })), h('span', { class: 'tot', text: String(p.total) }));
    })),
    h('div', { class: 'cta-row', style: { justifyContent: 'center' } },
      S.me === S.host ? h('button', { class: 'btn gold', type: 'button', text: t('Play again (back to lobby)'), onclick: () => send({ type: 'lobby' }) }) : h('span', { class: 'muted', text: t('Waiting for the host to start another game.') }),
      h('button', { class: 'btn ghost', type: 'button', text: t('Leave'), onclick: () => send({ type: 'leave' }) })));
  const head2 = h('tr', null, h('th', { text: t('Round') }), h('th', { text: t('Cards') }), h('th', { text: t('Trump') }), S.players.map((p) => h('th', { text: p.name })));
  const body = S.history.map((r) => h('tr', null, h('td', { text: String(r.round) }), h('td', { text: String(r.cards) }), h('td', null, svg(SUIT[r.trump], ''), ''),
    S.players.map((p, i) => h('td', { class: r.pts[i] ? 'ok' : 'bad', text: (r.pts[i] ? '+' + r.pts[i] : '0') + ' (' + r.bids[i] + '/' + r.won[i] + ')' }))));
  const totalRow = h('tr', null, h('td', { text: t('Total'), colspan: '3', style: { fontWeight: '700' } }), S.players.map((p) => h('td', { class: 'ok', text: String(p.total) })));
  const hist = h('div', { class: 'panel-g rv', style: { padding: '18px', marginTop: '20px', animationDelay: '120ms' } },
    h('h2', { style: { fontSize: '30px' }, text: t('Round by round') }),
    h('p', { class: 'muted', style: { margin: '4px 0 0', fontSize: '13px' }, text: t('Points (bid/won)') }),
    h('div', { class: 'tablewrap' }, h('table', { class: 'rt' }, h('thead', null, head2), h('tbody', null, body, totalRow))));
  ui.body.replaceChildren(head, hist);
  document.querySelectorAll('.rt td svg').forEach((s) => { s.style.cssText = 'width:16px;height:16px;fill:currentColor;vertical-align:middle'; });
}

/* ================= boot ================= */
buildBg();
preloadCourts();
go('boot');
connect();
setTimeout(() => { if (screen === 'boot') go('home'); }, 2500);
})();
