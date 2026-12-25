import { Chess } from './chess.js';
import { Board, mini } from './board.js';
import { engine, winPct } from './engine.js';
import { state, setState, call, pinKey } from './sync.js';
import { isFen, split, head, positions, SAMPLE } from './pgn.js';
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const RED = '#d9232c', GREEN = '#0b8a5d', DAY = 864e5;

/* ---------- storage: this browser only, one deck per player ---------- */
let cards = new Map(), games = new Map(), done = new Set(), player = '', loaded = true;
const warn = t => { $('warn').textContent = t; $('warn').hidden = !t; };
const norm = u => u.trim().replace(/^@/, '').toLowerCase(), key = (kind, p = player) => `bt:${norm(p)}:${kind}`;
const readKey = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
function loadDeck() { cards = new Map(Object.entries(readKey(key('cards')))); games = new Map(Object.entries(readKey(key('games')))); done = new Set(Object.keys(readKey(key('done')))); }
// Reads the stored copy first, so another open tab's changes are kept.
function save(kind, id, data) {
  const all = readKey(key(kind)); if (data) all[id] = data; else delete all[id];
  let ok = true; try { localStorage.setItem(key(kind), JSON.stringify(all)); } catch { ok = false; warn('This browser is not letting the app save, so puzzles will be lost when you close it. A private window or full storage can cause this.'); }
  if (ok && signedIn()) { const st = state(norm(player)); (st.pending ||= {})[kind + '/' + id] = 1; setState(norm(player), st); syncSoon(); }
  if (ok) loadDeck(); else { const m = { cards, games }[kind]; if (m) data ? m.set(id, data) : m.delete(id); else done.add(id); }
  refresh(); if (kind === 'cards' && data) navigator.storage?.persist?.().catch(() => {}); return true;
}
addEventListener('storage', e => { if (e.key?.startsWith('bt:')) { loadDeck(); refresh(); } });
function setPlayer(u) {
  u = u.trim().replace(/^@/, ''); if (norm(u) === norm(player)) { player = u; return; }
  // Puzzles made before a name was entered move to the first name that has no deck.
  if (!player && u && !Object.keys(readKey(key('cards', u))).length) for (const k of ['cards', 'games', 'done']) { const v = localStorage.getItem(key(k, '')); if (v) try { localStorage.setItem(key(k, u), v); localStorage.removeItem(key(k, '')); } catch {} }
  player = u; loadDeck(); syncNote = ''; tr = null; online = new Map(); months = []; stopReview(); $('review').hidden = true; $('import').hidden = false;
  try { localStorage.setItem('bt:last', u); } catch {}
}

/* ---------- online deck ---------- */
const signedIn = () => !!(player && state(norm(player)).token);
let syncT, syncing = null, syncNote = '';
const syncSoon = () => { clearTimeout(syncT); syncT = setTimeout(sync, 800); };
function sync() { return syncing ||= run().catch(e => { syncNote = e.code === 'offline' ? 'Offline. Changes will be sent when you reconnect.' : e.message; }).finally(() => { syncing = null; refresh(); }); }
async function run() {
  const p = norm(player); if (!state(p).token) return;
  for (let go = true; go;) {
    const st = state(p), sent = Object.keys(st.pending || {}).slice(0, 100);
    const changes = sent.map(k => { const [kind, id] = k.split('/'); return { kind, id, data: readKey(key(kind, p))[id] ?? null }; });
    let r; try { r = await call('sync', { user: p, token: st.token, since: st.since || 0, changes }); }
    catch (e) { if (e.code === 'signed_out') { const now = state(p); delete now.token; setState(p, now); drawSync(); toast('This browser was signed out. Sign in again to save online.'); } throw e; }
    // Anything changed here while the request was out stays pending and is not overwritten.
    const now = state(p); if (now.token !== st.token) return;
    const same = k => { const c = changes[sent.indexOf(k)]; return c && JSON.stringify(readKey(key(c.kind, p))[c.id] ?? null) === JSON.stringify(c.data); };
    for (const k of sent) if (same(k)) delete now.pending[k];
    const by = {}; for (const i of r.items) if (!now.pending?.[i.kind + '/' + i.id]) { const all = by[i.kind] ||= readKey(key(i.kind, p)); if (i.data == null) delete all[i.id]; else if (i.kind !== 'cards' || validCard(i.data)) all[i.id] = i.data; }
    try { for (const kind in by) localStorage.setItem(key(kind, p), JSON.stringify(by[kind])); } catch { throw new Error('This browser has no room for your deck.'); }
    now.since = r.seq; setState(p, now); go = r.more || Object.keys(now.pending || {}).length > 0;
    if (p === norm(player)) loadDeck();
  }
  syncNote = 'All puzzles are saved online.';
}
function drawSync() {
  const on = signedIn(); $('signbar').hidden = on; if (on) warn('');
  $('syncinfo').innerHTML = on ? `<h3>Your deck is online</h3><p>Signed in as ${esc(player)}. ${esc(syncNote)} Open this site in any browser and sign in with the same username and PIN.</p><div class="row"><button data-a="newpin">Change PIN</button><button data-a="signout">Sign out here</button></div>` : '<h3>Your deck is only in this browser</h3><p>Sign in to save it online and open it in any browser.</p><div class="row"><button class="go" data-a="signin">Sign in or create</button></div>';
}
const PIN_HELP = 'At least 6 letters or numbers. Don’t reuse a password from anywhere else.';
function signin() {
  const d = $('dlg'); d.dataset.id = ''; d.innerHTML = `<form id="sform"><h3>Open your online deck</h3><p>The same username and PIN open your puzzles in any browser. New here? Pick a PIN and your deck is created.</p><label for="suser">Chess.com username</label><input id="suser" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="40" required value="${esc(player)}"><label for="spin" style="margin-top:12px">PIN</label><input id="spin" type="password" autocomplete="current-password" minlength="6" maxlength="64" required><p class="dim" style="margin-top:6px">${PIN_HELP}</p><p id="serr" class="bad" role="alert"></p><div class="row"><button class="go" id="sgo">Continue</button><button type="button" data-a="closedlg">Cancel</button></div></form>`; if (!d.open) d.showModal(); (player ? $('spin') : $('suser')).focus();
}
let making = null;
async function submitSign(create) {
  const u = create ? making.u : $('suser').value.trim().replace(/^@/, ''), pin = create ? making.pin : $('spin').value, b = $('sgo'); if (!/^[\w-]{2,40}$/.test(u)) return $('serr').textContent = 'Chess.com usernames have only letters, numbers, - and _.';
  b.disabled = true; $('serr').textContent = '';
  try {
    const r = await call('login', { user: norm(u), key: await pinKey(norm(u), pin), create: !!create }); making = null;
    const changed = norm(u) !== norm(player); if (changed) setPlayer(u);
    // Fetch the online copy first, then add only what it lacks from this browser.
    const mine = {}; for (const k of ['cards', 'games', 'done']) mine[k] = readKey(key(k));
    setState(norm(u), { token: r.token, since: 0, pending: {} }); await syncing; await sync();
    const st = state(norm(u)); if (st.token) { let seen = await onlineIds(norm(u), st.token); for (const k in mine) for (const id in mine[k]) if (!seen.has(k + '/' + id)) { (st.pending ||= {})[k + '/' + id] = 1; } setState(norm(u), st); await sync(); }
    $('dlg').close(); toast(r.created ? 'Your online deck is ready.' : `Signed in. ${cards.size} puzzle${cards.size === 1 ? '' : 's'} in your deck.`);
    if (changed || !online.size) getGames(u); else refresh();
  } catch (e) {
    if (e.code === 'no_deck') { making = { u, pin }; $('sform').innerHTML = `<h3>Create an online deck for ${esc(u)}?</h3><p>There isn’t one yet. If you expected your puzzles here, go back and check the username.</p><p>Your PIN is <b>${esc(pin)}</b>. Write it down: it can’t be recovered if every browser is signed out.</p><p id="serr" class="bad" role="alert"></p><div class="row"><button type="button" class="go" id="sgo" data-a="createdeck">Create deck</button><button type="button" data-a="signin">Go back</button></div>`; return; }
    if ($('serr')) { $('serr').textContent = e.message; b.disabled = false; }
  }
}
// Every id the server knows, deleted ones too, so a deletion made elsewhere is not undone.
async function onlineIds(u, token) { const ids = new Set(); for (let since = 0, more = true; more;) { const r = await call('sync', { user: u, token, since }); r.items.forEach(i => ids.add(i.kind + '/' + i.id)); since = r.seq; more = r.more; } return ids; }
function newpin() { const d = $('dlg'); d.dataset.id = ''; d.innerHTML = `<form id="pform"><h3>Change your PIN</h3><p>Other browsers will be signed out.</p><label for="npin">New PIN</label><input id="npin" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="6" maxlength="64" required><p class="dim" style="margin-top:6px">${PIN_HELP}</p><p id="serr" class="bad" role="alert"></p><div class="row"><button class="go">Change PIN</button><button type="button" data-a="closedlg">Cancel</button></div></form>`; d.showModal(); }
async function signout() {
  const p = norm(player); await sync(); const st = state(p); if (Object.keys(st.pending || {}).length) return toast('Some puzzles are not saved online yet. Connect to the internet, then sign out.');
  try { await call('logout', { user: p, token: st.token }); } catch (e) { return toast(e.message); }
  for (const k of ['cards', 'games', 'done', 'sync']) localStorage.removeItem(key(k)); loadDeck(); tr = null; refresh(); toast('Signed out. Your deck is still online.');
}
document.addEventListener('submit', async e => {
  if (e.target.id === 'sform') { e.preventDefault(); submitSign(); }
  if (e.target.id === 'pform') { e.preventDefault(); const p = norm(player); try { await call('pin', { user: p, token: state(p).token, key: await pinKey(p, $('npin').value) }); $('dlg').close(); toast('PIN changed.'); } catch (x) { $('serr').textContent = x.message; } }
});
addEventListener('online', () => sync()); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' ? sync() : signedIn() && Object.keys(state(norm(player)).pending || {}).length && sync());

/* ---------- Chess.com's public game archive ---------- */
let online = new Map(), months = [], fetching = 0;
async function api(url) {
  let r; try { r = await fetch(url); } catch { throw new Error('Chess.com could not be reached. Check your connection and try again.'); }
  if (r.status === 404) throw new Error('Chess.com has no player with that username. Check the spelling.');
  if (r.status === 429) throw new Error('Chess.com is busy. Wait a minute, then try again.');
  if (!r.ok) throw new Error('Chess.com did not answer properly. Try again in a few minutes.'); return r.json();
}
async function getGames(u) {
  setPlayer(u); $('user').value = player; history.replaceState(null, '', (player ? '?player=' + encodeURIComponent(player) : location.pathname) + location.hash); refresh();
  if (!player) return $('ustat').textContent = 'Enter a username to get games.';
  const run = ++fetching; $('ustat').className = ''; $('ustat').textContent = 'Getting games from Chess.com…';
  try {
    const list = (await api(`https://api.chess.com/pub/player/${encodeURIComponent(norm(player))}/games/archives`)).archives || []; if (run !== fetching) return;
    months = list.filter(x => /^https:\/\/api\.chess\.com\/pub\/player\/[^/]+\/games\/\d{4}\/\d\d$/.test(x)); await older(run, 60);
    if (run === fetching && !online.size) $('ustat').textContent = 'This player has no finished games on Chess.com yet.';
  } catch (e) { if (run === fetching) { $('ustat').className = 'bad'; $('ustat').textContent = e.message; } }
}
// Loads whole months, newest first, until at least `want` more games are in.
async function older(run, want) {
  const from = online.size; $('older').disabled = true;
  try {
    while (months.length && online.size - from < want) {
      $('ustat').textContent = `Getting games from ${monthName(months.at(-1))}…`;
      const d = await api(months.at(-1)); if (run !== fetching) return; months.pop();
      for (const g of d.games || []) { if (g.rules !== 'chess' || !g.pgn) continue; const h = head(g.pgn); if (/^https:\/\/www\.chess\.com\//.test(g.url)) h.url = g.url; h.tc = g.time_class; online.set(h.id, h); }
      drawGames();
    }
    $('ustat').textContent = '';
  } finally { if (run === fetching) { $('older').disabled = false; $('older').hidden = !months.length; drawGames(); } }
}
const monthName = u => { const [y, m] = u.split('/').slice(-2); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };

/* ---------- small helpers ---------- */
let toastT; function toast(t, label, fn) { const e = $('toast'); e.textContent = t; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { e.hidden = true; fn(); }; e.append(b); } e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 6000); }
const play = (fen, uci) => { const c = new Chess(fen); let m; try { m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; } return { fen: c.fen(), san: m.san, over: c.isGameOver(), mate: c.isCheckmate() }; };
const side = fen => fen.split(' ')[1], sideName = s => s === 'w' ? 'White' : 'Black';
const num = (fen, san) => `${fen.split(' ')[5]}${side(fen) === 'w' ? '.' : '…'} ${san}`;
const fmtDate = d => { if (!/^\d{4}-\d\d-\d\d/.test(d || '')) return d || ''; const [y, m, a] = d.slice(0, 10).split('-'); return new Date(y, m - 1, a).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
const span = ms => ms < 36e5 ? Math.max(1, Math.round(ms / 6e4)) + ' min' : ms < DAY ? Math.round(ms / 36e5) + ' h' : Math.round(ms / DAY) + (Math.round(ms / DAY) === 1 ? ' day' : ' days');
const isDue = c => c.srs.due <= Date.now();
const eachDue = () => [...cards].filter(([, c]) => isDue(c)).sort((a, b) => a[1].srs.due - b[1].srs.due);
const chance = (a, b) => a == null || b == null ? '' : `<div class="chance"><span>Before</span><div class="bar b"><i style="width:${a}%"></i></div><b>${Math.round(a)}%</b><span>After</span><div class="bar w"><i style="width:${b}%"></i></div><b>${Math.round(b)}%</b></div>`;
/* clickable move lines */
let lines = {};
function lineHtml(key, label, fen, ucis) {
  const L = lines[key] = [{ fen }]; let h = '', f = fen;
  for (const u of ucis || []) { const p = play(f, u); if (!p) break; h += `<button data-a="ply" data-k="${key}" data-i="${L.length}">${L.length === 1 || side(f) === 'w' ? num(f, p.san) : p.san}</button>`; L.push({ fen: p.fen, uci: u }); f = p.fen; }
  return h ? `<p class="line"><b>${label}</b>${h}</p>` : '';
}
function showPly(b, board, flip) {
  const p = lines[b.dataset.k][b.dataset.i]; board.set({ fen: p.fen, flip, last: p.uci });
  b.closest('.panel').querySelectorAll('.line .on').forEach(x => x.classList.remove('on')); b.classList.add('on');
}

/* ---------- views ---------- */
let view = 'train';
function route() {
  $('toast').hidden = true;
  view = ['add', 'deck'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'train';
  for (const v of ['train', 'add', 'deck']) { $('v-' + v).hidden = v !== view; v === view ? $('n-' + v).setAttribute('aria-current', 'page') : $('n-' + v).removeAttribute('aria-current'); }
  if (view === 'train' && (!tr || tr.stage === 'idle')) nextCard(); refresh();
}
function refresh() {
  drawSync(); const n = eachDue().length; $('due').textContent = n; $('due').hidden = !n;
  if (view === 'deck') drawDeck();
  if (view === 'add') drawGames();
  if (view === 'train' && loaded && (!tr || tr.stage === 'idle')) nextCard();
}

/* ---------- train ---------- */
let tr = null, noteT;
const tb = new Board($('tb'), onTry);
function nextCard(id, extra) {
  const due = eachDue(); let e = id ? [id, cards.get(id)] : due.find(([i]) => i !== tr?.id) || due[0];
  if (!e && extra) { const all = [...cards].filter(([i]) => i !== tr?.id || cards.size === 1); e = all[Math.floor(Math.random() * all.length)]; }
  if (!e?.[1]) return idle();
  const c = e[1]; tr = { id: e[0], c, stage: 'ask', failed: false, extra: !isDue(c), msg: '' }; ask();
}
function idle() {
  tr = { stage: 'idle' };
  if (!cards.size) {
    const p = positions(SAMPLE); tb.set({ fen: p[9].fen, flip: true, last: p[9].uci, arrows: [['g4d1', RED]] });
    $('tp').innerHTML = loaded ? `<h2>Turn your blunders into puzzles</h2><p>Bring in a game you lost your way in. The app finds the moves that cost you, and each one becomes a card: same position, your wrong move remembered, room for a note.</p><p class="dim">On the board: Black grabs the queen here and gets mated in two.</p><div class="row"><button class="go" data-a="goadd">Bring in a game</button><button data-a="sample">Try a sample game</button></div>` : '<p>Opening your deck…</p>';
    return;
  }
  const next = Math.min(...[...cards.values()].map(c => c.srs.due)), c = [...cards.values()].find(c => c.srs.due === next);
  tb.set({ fen: c.fen, flip: side(c.fen) === 'b' });
  $('tp').innerHTML = `<h2>All caught up</h2><p>Your next puzzle is due in ${span(next - Date.now())}.</p><div class="row"><button class="go" data-a="extra">Practise anyway</button><button data-a="goadd">Bring in a game</button></div>`;
}
const source = c => c.game ? `<p class="src">${c.game.opp ? 'Against ' + esc(c.game.opp) : 'From a position you added'}${c.game.date ? ', ' + esc(fmtDate(c.game.date)) : ''}${c.game.url ? `. <a href="${esc(c.game.url)}">See the game</a>` : ''}</p>` : '';
function ask() {
  const { c } = tr, s = side(c.fen); tb.set({ fen: c.fen, flip: s === 'b', move: true, last: c.last, hint: tr.hint && c.best[0].uci.slice(0, 2) });
  $('tp').innerHTML = `<h2>${sideName(s)} to move</h2>${source(c)}<div id="msg">${tr.msg || '<p>You went wrong here. Find the better move.</p>'}</div><div class="row"><button data-a="hint" ${tr.hint ? 'disabled' : ''}>Hint</button><button data-a="reveal">Show answer</button></div>`;
}
async function onTry(uci) {
  const { c } = tr, me = tr, p = play(c.fen, uci); if (!p || tr.stage !== 'ask') return;
  tb.set({ fen: p.fen, flip: side(c.fen) === 'b', last: uci });
  if (c.best.some(b => b.uci === uci) || p.mate) return solve(uci, p.san);
  if (uci === c.wrong.uci) {
    tr.failed = true; tr.stage = 'miss';
    $('msg').innerHTML = `<p class="bad"><b>${esc(p.san)} is the move you played in the game.</b></p>${chance(c.wBest, c.wWrong)}${lineHtml('r', 'What happens', p.fen, c.refute)}<button class="go" data-a="retry">Try again</button>`;
    if (c.refute?.[0]) setTimeout(() => { const b = tr === me && tr.stage === 'miss' && $('tp').querySelector('.line button'); if (b) showPly(b, tb, side(c.fen) === 'b'); }, 700);
    return;
  }
  tr.stage = 'check'; $('msg').innerHTML = `<p>Checking ${esc(p.san)}…</p>`;
  const r = p.over ? [{ cp: 0, pv: [] }] : await engine.go(p.fen, { ms: 700, tag: 'try' }); if (tr !== me || tr.stage !== 'check') return;
  const w = r && 100 - winPct(r[0]);
  if (r && c.wBest != null && c.wBest - w < 6) return solve(uci, p.san, true);
  tr.failed = true; tr.stage = 'miss';
  $('msg').innerHTML = `<p class="bad"><b>${esc(p.san)} is not it.</b></p>${r && c.wBest != null ? chance(c.wBest, w) + lineHtml('r', 'The reply', p.fen, r[0].pv.slice(0, 5)) : '<p>It isn’t one of the saved answers, and the engine could not check it.</p>'}<button class="go" data-a="retry">Try again</button>`;
}
function solve(uci, san, alt) {
  const { c } = tr, f = side(c.fen) === 'b', b = c.best[0]; tr.stage = 'done'; clearTimeout(noteT);
  const title = !uci ? `The answer is ${esc(b.san)}` : `${esc(san)} ${alt ? 'works too' : 'is right'}`;
  tb.set({ fen: c.fen, flip: f, arrows: [[c.wrong.uci, RED], [uci || b.uci, GREEN]] });
  const bad = play(c.fen, c.wrong.uci);
  $('tp').innerHTML = `<h2>${title}</h2>${chance(c.wBest, c.wWrong).replace('Before', esc(b.san)).replace('After', esc(c.wrong.san))}${lineHtml('b', 'Better', c.fen, c.pv?.length ? c.pv : [b.uci])}${lineHtml('w', 'You played', c.fen, [c.wrong.uci, ...(bad ? c.refute || [] : [])])}
<label for="tnote">Your note</label><textarea id="tnote" rows="3" placeholder="What did you miss? What will you look for next time?">${esc(c.note)}</textarea>
${tr.extra ? '<div class="row"><button class="go" data-a="extra">Next puzzle</button></div>' : `<div class="grade">${(tr.failed ? ['again', 'hard'] : ['hard', 'good', 'easy']).map(g => `<button ${g === (tr.failed ? 'again' : 'good') ? 'class="go"' : ''} data-a="grade" data-g="${g}">${g[0].toUpperCase() + g.slice(1)}<small>${span(sched(c.srs, g).due - Date.now())}</small></button>`).join('')}</div>`}${source(c)}`;
}
function sched(s, g) {
  let { ivl = 0, ease = 2.5, reps = 0, lapses = 0 } = s;
  if (g === 'again') { ivl = 0; ease = Math.max(1.3, ease - .2); lapses++; }
  else if (g === 'hard') { ivl = Math.max(1, ivl * 1.2); ease = Math.max(1.3, ease - .15); }
  else if (g === 'good') ivl = ivl < 1 ? 1 : ivl < 3 ? 3 : ivl * ease;
  else { ivl = ivl < 1 ? 4 : ivl * ease * 1.3; ease += .15; }
  ivl = Math.min(365, Math.round(ivl)); return { ivl, ease: +ease.toFixed(2), reps: reps + 1, lapses, due: Date.now() + (ivl ? ivl * DAY : 6e5) };
}
async function flushNote() {
  clearTimeout(noteT); const t = $('tnote'); if (!t || tr?.stage !== 'done') return; const c = cards.get(tr.id);
  if (c && t.value !== (c.note || '')) { tr.c = { ...c, note: t.value }; await save('cards', tr.id, tr.c); }
}

/* ---------- add ---------- */
let batch = [], shown = 10, rv = null;
const rb = new Board($('rb'), onReviewMove);
function load(text) {
  $('perr').textContent = ''; text = text.trim(); if (!text) return $('perr').textContent = 'Paste a PGN or a FEN first.';
  const fen = isFen(text); if (fen) return openFen(fen);
  if (/^https?:\S+$/.test(text)) return $('perr').textContent = 'A link does not carry the moves. In the Chess.com app, open the game, tap More, then Export PGN, and paste that instead.';
  const gs = split(text); if (!gs.length) return $('perr').textContent = 'No chess moves found in that text. Paste a PGN, or a FEN for a single position.';
  if (gs.length === 1) return openGame(head(gs[0]));
  batch = gs.map(head); shown = 10; $('paste').value = ''; drawGames(); $('gbox').scrollIntoView({ behavior: 'smooth' });
}
const allGames = () => [...new Map([...batch.map(g => [g.id, g]), ...games, ...online]).entries()].map(([id, g]) => ({ ...g, id, reviewed: done.has(id) })).sort((a, b) => ((b.date || '') + b.time).localeCompare((a.date || '') + a.time));
const mine = g => { const u = norm(player); return u && g.white.toLowerCase() === u ? 'w' : u && g.black.toLowerCase() === u ? 'b' : null; };
const outcome = g => { const m = mine(g); return g.result === '1/2-1/2' ? 'Draw' : m && /^[01]-[01]$/.test(g.result) ? ((g.result === '1-0') === (m === 'w') ? 'Won' : 'Lost') : g.result; };
function drawGames() {
  const all = allGames(), q = $('gq').value.toLowerCase().trim(), f = $('gf').value; $('gbox').hidden = !all.length;
  const gs = all.filter(g => (f === 'all' || f === 'lost' && outcome(g) === 'Lost' || f === 'new' && !g.reviewed) && (!q || [g.white, g.black, g.opening, g.tc, g.date, fmtDate(g.date)].join(' ').toLowerCase().includes(q)));
  $('gn').textContent = `${gs.length.toLocaleString()} game${gs.length === 1 ? '' : 's'}, newest first. Tap one to find your blunders in it.`;
  $('games').innerHTML = gs.slice(0, shown).map(g => `<button class="item" data-a="open" data-id="${esc(g.id)}"><span>${esc(g.white)} – ${esc(g.black)}<small>${esc([fmtDate(g.date), g.tc, g.opening].filter(Boolean).join(', '))}</small></span><span class="n">${esc(outcome(g))}${g.reviewed ? '<small>Reviewed</small>' : ''}</span></button>`).join('') + (gs.length > shown ? `<button data-a="more">Show more (${gs.length - shown} left)</button>` : '');
}
function openGame(g) {
  let pos; try { pos = positions(g.pgn); } catch (e) { $('perr').textContent = e.message; $('perr').scrollIntoView({ block: 'center' }); return; }
  if (pos.length < 2) return $('perr').textContent = 'That PGN has no moves in it.';
  const sample = g.white === 'Sample opponent'; begin({ g, pos, me: sample ? 'b' : mine(g) || 'w', sample });
  if (!sample) { if (!online.has(g.id)) { const { id, reviewed, ...d } = g; save('games', id, d); } save('done', g.id, 1); }
  scan();
}
function openFen(fen) {
  if (new Chess(fen).isGameOver()) return $('perr').textContent = 'The game is already over in that position, so there is no move to find.';
  begin({ g: null, pos: [{ fen }], me: side(fen), mode: 'wrong' });
}
function begin(o) { stopReview(); rv = { ply: 0, found: [], evals: [], tag: 'scan', ...o }; $('import').hidden = true; $('review').hidden = false; if (view !== 'add') location.hash = 'add'; drawHead(); drawReview(); drawEdit(); drawList(); scrollTo(0, 0); }
function stopReview() { engine.cancel('scan'); engine.cancel('edit'); if (rv) rv.gone = true; rv = null; }
function closeReview() { stopReview(); $('review').hidden = true; $('import').hidden = false; $('paste').value = ''; drawGames(); }
function drawHead() {
  const { g, me } = rv; $('rhead').innerHTML = `<div class="row" style="margin-top:0"><button data-a="close">‹ All games</button></div>` + (g ? `<h2>${esc(g.white)} – ${esc(g.black)}</h2><p class="dim">${esc([g.result, fmtDate(g.date), g.opening].filter(Boolean).join(', '))}</p><p id="prog" role="status"></p><div class="bar" id="pbar"><i></i></div><canvas id="graph" hidden role="img" aria-label="Your winning chances through the game"></canvas><label for="me">You played</label><select id="me"><option value="w" ${me === 'w' ? 'selected' : ''}>White (${esc(g.white)})</option><option value="b" ${me === 'b' ? 'selected' : ''}>Black (${esc(g.black)})</option></select>` : `<h2>${sideName(me)} to move</h2>`);
}
function drawReview() {
  const { pos, ply, d, g } = rv, p = pos[ply];
  $('at').textContent = !g ? 'Position' : p.san ? num(pos[ply - 1].fen, p.san) : 'Start'; document.querySelector('.steps').hidden = !g;
  if (d) rb.set({ fen: d.fen, flip: rv.me === 'b', last: d.last, move: !!rv.mode, arrows: [d.wrong && [d.wrong.uci, RED], d.best?.[0] && [d.best[0].uci, GREEN]].filter(Boolean) });
  else rb.set({ fen: p.fen, flip: rv.me === 'b', last: p.uci, move: !!rv.mode });
  graph();
}
async function evalAt(fen, o) { const c = new Chess(fen); if (c.isCheckmate()) return [{ mate: -0.5, pv: [] }]; if (c.isGameOver()) return [{ cp: 0, pv: [] }]; return engine.go(fen, o); }
async function scan() {
  const r = rv; engine.cancel('scan'); const run = r.run = {}; const live = () => rv === r && r.run === run, prog = (t, f) => { $('prog').textContent = t; $('pbar').hidden = f == null; $('pbar').firstChild.style.width = (f || 0) * 100 + '%'; };
  r.found = []; r.done = false; drawList(); prog('Starting the engine (a 7 MB download the first time)…', 0);
  if (!await engine.start()) { if (live()) { r.done = r.noEngine = true; prog('The engine could not start here. Step to a mistake and save it by hand.'); drawList(); } return; }
  const n = r.pos.length;
  for (let i = 0; i < n; i++) { if (!live()) return; if (!r.evals[i]) { prog(`Checking move ${Math.ceil(i / 2) || 1} of ${Math.ceil((n - 1) / 2)}`, i / n * .85); const e = await evalAt(r.pos[i].fen, { ms: 180, tag: 'scan' }); if (!live()) return; if (!e) { r.done = true; return prog('The check stopped early. Open the game again to restart it.'); } r.evals[i] = e[0]; graph(); } }
  const cand = []; for (let i = 0; i < n - 1; i++) if (side(r.pos[i].fen) === r.me && winPct(r.evals[i]) - (100 - winPct(r.evals[i + 1])) >= 7) cand.push(i);
  for (let k = 0; k < cand.length; k++) {
    prog('Looking closer at the worst moves', .85 + .15 * k / cand.length);
    const d = await analyse(r.pos[cand[k]].fen, r.pos[cand[k] + 1], 'scan'); if (!live()) return;
    if (d && d.wBest - d.wWrong >= 10 && !d.best.some(b => b.uci === d.wrong.uci)) { r.found.push({ ply: cand[k], ...d }); drawList(); }
  }
  r.done = true; const b = r.found.filter(f => f.wBest - f.wWrong >= 20).length, m = r.found.length - b;
  prog(r.found.length ? `Found ${[b && `${b} blunder${b > 1 ? 's' : ''}`, m && `${m} mistake${m > 1 ? 's' : ''}`].filter(Boolean).join(' and ')} of yours.` : 'No clear mistakes of yours in this game. You can still step to any move and save it.'); drawList(); graph();
}
// Full puzzle data for a position and the wrong move played in it.
async function analyse(fen, wrong, tag) {
  const a = await evalAt(fen, { ms: 900, mpv: 3, tag }), b = a && await evalAt(wrong.fen, { ms: 600, tag }); if (!a || !b) return null;
  const w = winPct(a[0]); return { fen, wrong: { uci: wrong.uci, san: wrong.san }, best: a.filter((l, i) => l && w - winPct(l) < 4 && a.findIndex(k => k?.pv[0] === l.pv[0]) === i).map(l => ({ uci: l.pv[0], san: play(fen, l.pv[0]).san })), pv: a[0].pv.slice(0, 6), refute: b[0].pv.slice(0, 5), wBest: +w.toFixed(1), wWrong: +(100 - winPct(b[0])).toFixed(1) };
}
const cardId = d => { let h = 5381; for (const ch of d.fen.split(' ').slice(0, 4).join(' ') + d.wrong.uci) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0; return 'c-' + h.toString(36); };
function drawList() {
  if (!rv.g) return $('rlist').innerHTML = '';
  $('rlist').innerHTML = rv.found.map((f, i) => `<button class="item ${rv.d?.ply === f.ply ? 'on' : ''}" data-a="pick" data-i="${i}"><span><b>${esc(num(f.fen, f.wrong.san))}</b><small>Better: ${esc(f.best.map(b => b.san).join(' or '))}</small></span><span class="n ${f.wBest - f.wWrong >= 20 ? 'bad' : ''}">${cards.has(cardId(f)) ? 'Saved' : `${Math.round(f.wBest)}% → ${Math.round(f.wWrong)}%`}</span></button>`).join('');
}
function drawEdit() {
  const { d, mode, g, pos, ply } = rv, e = $('redit');
  if (mode === 'wrong') return e.innerHTML = '<p><b>Play the wrong move on the board</b>, the one you made in the game.</p>';
  if (mode === 'best') return e.innerHTML = `<p>You played <b class="bad">${esc(d.wrong.san)}</b>. The engine is unavailable, so <b>play the better move on the board</b>.</p>`;
  if (mode === 'wait') return e.innerHTML = `<p>Finding what was better than ${esc(d.wrong.san)}…</p>`;
  if (d) { const old = cards.get(cardId(d)), same = d.best.some(b => b.uci === d.wrong.uci);
    return e.innerHTML = `<h3>${esc(num(d.fen, d.wrong.san))} ${same ? 'was a good move' : 'was the mistake'}</h3>${same ? '<p>The engine agrees with this one, so there is nothing to train here.</p>' : `${chance(d.wBest, d.wWrong)}${lineHtml('eb', 'Better', d.fen, d.pv?.length ? d.pv : [d.best[0].uci])}${lineHtml('er', 'You played', d.fen, [d.wrong.uci, ...(d.refute || [])])}<label for="dnote">Your note</label><textarea id="dnote" rows="3" placeholder="What did you miss? What will you look for next time?">${esc(rv.note ?? old?.note ?? '')}</textarea><div class="row"><button class="go" data-a="keep">${old ? 'Update puzzle' : 'Save puzzle'}</button>${g ? '' : '<button data-a="redo">Choose another move</button>'}</div>`}`; }
  const nx = pos[ply + 1]; e.innerHTML = g && nx && side(pos[ply].fen) === rv.me ? `<div class="row"><button data-a="manual">Make a puzzle from ${esc(num(pos[ply].fen, nx.san))}</button></div>` : '';
}
async function draft(fen, wrong, extra) {
  const r = rv; r.d = { fen, wrong, ...extra }; r.mode = 'wait'; r.note = null; drawEdit(); drawReview();
  // The user's own request goes ahead of the background scan.
  const d = await analyse(fen, wrong, 'edit'); if (rv !== r || r.d?.wrong !== wrong) return;
  if (d) { r.d = { ...d, ...extra }; r.mode = null; } else r.mode = 'best'; drawEdit(); drawReview();
}
function onReviewMove(uci, san) {
  if (rv.mode === 'wrong') { const p = play(rv.pos[0].fen, uci); draft(rv.pos[0].fen, { uci, san, fen: p.fen }, {}); }
  else if (rv.mode === 'best') { if (uci === rv.d.wrong.uci) { toast('That is the wrong move again. Play a better one.'); return drawReview(); } rv.d = { ...rv.d, wrong: { uci: rv.d.wrong.uci, san: rv.d.wrong.san }, best: [{ uci, san }], pv: [uci], refute: [], wBest: null, wWrong: null }; rv.mode = null; drawEdit(); drawReview(); }
}
async function keep() {
  const { d, g, me } = rv, id = cardId(d), old = cards.get(id), { ply, ...rest } = d;
  const c = { ...rest, last: d.last || null, note: $('dnote').value.trim(), created: old?.created || Date.now(), srs: old?.srs || { due: Date.now(), ivl: 0, ease: 2.5, reps: 0, lapses: 0 }, game: g ? { id: g.id, opp: me === 'w' ? g.black : g.white, date: g.date, url: g.url, opening: g.opening } : {} };
  delete c.wrong.fen; rv.note = null;
  if (await save('cards', id, JSON.parse(JSON.stringify(c)))) { toast(old ? 'Puzzle updated.' : 'Saved to your deck.', 'Train', () => location.hash = 'train'); if (rv) { drawEdit(); drawList(); } }
}
function step(to) { if (!rv?.g) return; rv.ply = Math.max(0, Math.min(rv.pos.length - 1, to)); rv.d = rv.mode = rv.note = null; engine.cancel('edit'); drawEdit(); drawReview(); drawList(); }
function pick(f) { rv.ply = f.ply; rv.mode = rv.note = null; const p = rv.pos[f.ply]; rv.d = { ...f, last: p.uci || null }; drawEdit(); drawReview(); drawList(); scrollTo({ top: 0, behavior: "smooth" }); }
function graph() {
  const c = $('graph'); if (!c || !rv?.g || !rv.evals.length) return; c.hidden = false;
  const W = c.width = c.clientWidth * devicePixelRatio, H = c.height = c.clientHeight * devicePixelRatio, x = c.getContext('2d'), n = Math.max(1, rv.pos.length - 1);
  const w = i => { const v = winPct(rv.evals[i]); return side(rv.pos[i].fen) === rv.me ? v : 100 - v; }, X = i => i / n * W, Y = v => H * .06 + H * .88 * (1 - v / 100);
  const k = rv.evals.findIndex(e => !e), end = (k < 0 ? rv.evals.length : k) - 1; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= end; i++) x.lineTo(X(i), Y(w(i))); x.lineTo(X(end), H); x.fillStyle = '#8fa4e2'; x.fill();
  x.fillStyle = '#ffffff55'; x.fillRect(0, H / 2, W, devicePixelRatio); x.fillStyle = '#ffcb3d'; x.fillRect(Math.min(W - 3 * devicePixelRatio, X(rv.ply)), 0, 3 * devicePixelRatio, H);
  for (const f of rv.found) { x.beginPath(); x.arc(X(f.ply + 1), Y(f.wWrong), 5 * devicePixelRatio, 0, 7); x.fillStyle = '#ff5a60'; x.fill(); x.lineWidth = devicePixelRatio * 1.5; x.strokeStyle = '#fff'; x.stroke(); }
}

/* ---------- deck ---------- */
let deckN = 48;
function drawDeck() {
  const q = $('q').value.toLowerCase(), f = $('flt').value;
  const L = [...cards].filter(([, c]) => (f === 'all' || f === 'due' && isDue(c) || f === 'hard' && c.srs.lapses > 1 || f === 'note' && c.note) && (!q || [c.note, c.game?.opp, c.game?.opening, c.wrong.san, ...c.best.map(b => b.san)].join(' ').toLowerCase().includes(q))).sort((a, b) => b[1].created - a[1].created);
  $('cards').innerHTML = L.slice(0, deckN).map(([id, c]) => `<button class="card" data-a="detail" data-id="${esc(id)}">${mini(c.fen, side(c.fen) === 'b')}<b>${esc(num(c.fen, c.wrong.san))}</b><small>${esc(c.note || (c.game?.opp ? 'vs ' + c.game.opp : 'No note'))}</small><small>${isDue(c) ? 'Due now' : 'Due in ' + span(c.srs.due - Date.now())}</small></button>`).join('') || `<p>${cards.size ? 'No puzzles match.' : loaded ? 'No puzzles yet. Bring in a game to make your first one.' : 'Opening your deck…'}</p>`;
  if (L.length > deckN) $('cards').insertAdjacentHTML('beforeend', '<button data-a="moredeck">Show more</button>');
}
function detail(id) {
  const c = cards.get(id), d = $('dlg'); if (!c) return; d.dataset.id = id;
  d.innerHTML = `${mini(c.fen, side(c.fen) === 'b')}<h3>You played ${esc(num(c.fen, c.wrong.san))}</h3><p>Better: ${esc(c.best.map(b => b.san).join(' or '))}. ${c.srs.reps ? `Practised ${c.srs.reps} time${c.srs.reps > 1 ? 's' : ''}, missed ${c.srs.lapses}.` : 'Not practised yet.'}</p>${source(c)}<label for="enote">Your note</label><textarea id="enote" rows="4">${esc(c.note)}</textarea><div class="row"><button class="go" data-a="dsave">Done</button><button data-a="dplay">Practise this</button><button data-a="ddel" class="bad">Delete</button></div>`; d.showModal();
}
async function saveDetail() { const id = $('dlg').dataset.id, c = cards.get(id), t = $('enote'); if (c && t && t.value.trim() !== (c.note || '')) await save('cards', id, { ...c, note: t.value.trim() }); }

function backup() {
  if (!cards.size) return toast('There are no puzzles to back up yet.');
  const n = new Date(), a = document.createElement('a'), day = [n.getFullYear(), n.getMonth() + 1, n.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'blunder-trainer', version: 1, player, cards: Object.fromEntries(cards) })], { type: 'application/json' }));
  a.download = `blunder-trainer-${norm(player) || 'deck'}-${day}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const validCard = c => { try { return !!(play(c.fen, c.wrong.uci) && c.best.length && c.best.every(b => play(c.fen, b.uci)) && ['due', 'ivl', 'ease', 'reps', 'lapses'].every(k => Number.isFinite(c.srs[k])) && Number.isFinite(c.created) && [c.wBest, c.wWrong].every(w => w == null || Number.isFinite(w)) && [c.pv, c.refute].every(l => !l || Array.isArray(l) && l.every(u => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))) && (!c.last || /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(c.last)) && (!c.game?.url || /^https:\/\//.test(c.game.url))); } catch { return false; } };
function restore(text) {
  let d; try { d = JSON.parse(text); } catch {} if (d?.app !== 'blunder-trainer' || !d.cards) return toast('That is not a Blunder trainer backup file.');
  const all = readKey(key('cards')); let n = 0, bad = 0; const add = [];
  for (const [id, c] of Object.entries(d.cards)) { if (!/^c-\w+$/.test(id) || !validCard(c)) { bad++; continue; } if (!all[id] || (c.srs.reps || 0) > (all[id].srs.reps || 0)) { all[id] = c; n++; add.push(id); } }
  try { localStorage.setItem(key('cards'), JSON.stringify(all)); } catch { return toast('This browser has no room to load that backup.'); }
  if (signedIn()) { const st = state(norm(player)); for (const id of add) (st.pending ||= {})['cards/' + id] = 1; setState(norm(player), st); syncSoon(); }
  loadDeck(); refresh(); toast(`${n} puzzle${n === 1 ? '' : 's'} loaded${bad ? `, ${bad} could not be read` : ''}.`);
}

/* ---------- events ---------- */
const acts = {
  load: () => load($('paste').value), file: () => $('file').click(), sample: () => openGame(head(SAMPLE)), goadd: () => { if (rv) closeReview(); location.hash = 'add'; },
  open: b => { const g = allGames().find(g => g.id === b.dataset.id); g && openGame(g); }, more: () => { shown += 40; drawGames(); }, close: closeReview,
  first: () => step(0), prev: () => step(rv.ply - 1), next: () => step(rv.ply + 1), last: () => step(1e9), pick: b => pick(rv.found[b.dataset.i]),
  manual: () => { const p = rv.pos[rv.ply], n = rv.pos[rv.ply + 1]; draft(p.fen, { uci: n.uci, san: n.san, fen: n.fen }, { ply: rv.ply, last: p.uci || null }); },
  redo: () => { rv.d = null; rv.mode = 'wrong'; drawEdit(); drawReview(); }, keep,
  hint: () => { tr.hint = true; tr.failed = true; if (tr.stage === 'ask') ask(); }, reveal: () => { tr.failed = true; engine.cancel('try'); solve(); }, retry: () => { tr.stage = 'ask'; ask(); },
  grade: async b => { const id = tr.id; await flushNote(); const c = cards.get(id); if (!c) return nextCard(); if (await save('cards', id, { ...c, srs: sched(c.srs, b.dataset.g) })) { nextCard(); scrollTo(0, 0); } },
  extra: () => { flushNote(); nextCard(null, true); scrollTo(0, 0); },
  ply: b => $('review').contains(b) ? showPly(b, rb, rv.me === 'b') : showPly(b, tb, side(tr.c.fen) === 'b'),
  older: async () => { const run = fetching; try { await older(run, 60); } catch (e) { $('ustat').className = 'bad'; $('ustat').textContent = e.message; } }, backup, signin, newpin, signout, createdeck: () => submitSign(true), closedlg: () => $('dlg').close(), restore: () => $('bfile').click(),
  detail: b => detail(b.dataset.id), moredeck: () => { deckN += 48; drawDeck(); }, dsave: async () => { await saveDetail(); $('dlg').close(); },
  dplay: async () => { const id = $('dlg').dataset.id; await saveDetail(); $('dlg').close(); location.hash = 'train'; nextCard(id); },
  ddel: async () => { const id = $('dlg').dataset.id, c = cards.get(id); $('dlg').close(); if (await save('cards', id, null)) { if (tr?.id === id) tr = null; toast('Puzzle deleted.', 'Undo', () => save('cards', id, c)); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a](b); });
$('paste').addEventListener('paste', () => setTimeout(() => load($('paste').value)));
$('file').addEventListener('change', async e => { const t = await Promise.all([...e.target.files].map(f => f.text())); e.target.value = ''; if (t.length) load(t.join('\n\n')); });
$('uform').addEventListener('submit', e => { e.preventDefault(); getGames($('user').value); });
$('bfile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(await f.text()); });
for (const [i, e] of [['gq', 'input'], ['gf', 'change']]) $(i).addEventListener(e, () => { shown = 10; drawGames(); });
$('q').addEventListener('input', drawDeck); $('flt').addEventListener('change', drawDeck);
document.addEventListener('change', e => { if (e.target.id === 'me') { rv.me = e.target.value; rv.d = rv.mode = null; drawEdit(); drawReview(); scan(); } });
document.addEventListener('input', e => { if (e.target.id === 'dnote') rv.note = e.target.value; if (e.target.id === 'tnote') { clearTimeout(noteT); noteT = setTimeout(flushNote, 900); } });
document.addEventListener('click', e => { if (e.target.id !== 'graph') return; const b = e.target.getBoundingClientRect(), at = (e.clientX - b.left) / b.width * (rv.pos.length - 1), f = rv.found.find(f => Math.abs(f.ply + 1 - at) < Math.max(1, rv.pos.length / 30)); f ? pick(f) : step(Math.round(at)); });
document.addEventListener('keydown', e => { if (view !== 'add' || !rv?.g || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') step(rv.ply - 1); if (e.key === 'ArrowRight') step(rv.ply + 1); });
addEventListener('hashchange', () => { flushNote(); route(); });
addEventListener('resize', () => rv && graph());
setInterval(() => { if (tr?.stage === 'idle' && document.visibilityState === 'visible') refresh(); }, 30000);

/* ---------- start ---------- */
const linked = new URLSearchParams(location.search).get('player'); let last = ''; try { last = localStorage.getItem('bt:last') || ''; } catch {}
setPlayer(linked || last); loadDeck();
if (player && !cards.size && !location.hash) history.replaceState(null, '', '#add');
route(); if (player) getGames(player); sync();
