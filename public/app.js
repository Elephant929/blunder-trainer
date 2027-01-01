import { Chess } from './chess.js';
import { Board, mini } from './board.js';
import { engine, winPct } from './engine.js';
import { play, side, evalAt, analyse, findMistakes, drop, roomy } from './analysis.js';
import { state, setState, call, pinKey } from './sync.js';
import { initFinds } from './finds.js';
import { tellStory } from './story.js';
import { initOpenings } from './openings.js';
import { findPuzzles } from './tactics.js';
import { NAME } from './name.js';
import { advise, judge } from './coaches.js';
import { RATE, bookNames, isBad, isStart, lookCloser, mark } from './kinds.js';
import { BOTS, as } from './bots.js';
import { initSettings } from './settings.js';
import { initWatch } from './watch.js';
import { ko } from './ko.js';
import { initReplay } from './replay.js';
import { initFun } from './fun.js';
import { initHome } from './home.js';
import { newReport } from './report.js';
import { initRecord } from './record.js';
import { initPeople, liveNow } from './lichess.js';
import { initArena } from './arena.js';
import { initClub } from './club.js';
import { initPlay } from './play.js';
import { isFen, split, head, positions, SAMPLE } from './pgn.js';
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const RED = '#d9232c', GREEN = '#0b8a5d', DAY = 864e5;

/* ---------- storage: this browser only, one deck per player ---------- */
let cards = new Map(), games = new Map(), done = new Map(), finds = new Map(), player = '', loaded = true;
const warn = t => { $('warn').textContent = t; $('warn').hidden = !t; };
const norm = u => u.trim().replace(/^@/, '').toLowerCase(), key = (kind, p = player) => `bt:${norm(p)}:${kind}`;
const readKey = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
function loadDeck() { cards = new Map(Object.entries(readKey(key('cards')))); games = new Map(Object.entries(readKey(key('games')))); done = new Map(Object.entries(readKey(key('done')))); finds = new Map(Object.entries(readKey(key('finds'))).filter(([, f]) => { try { return /^(best|brill|back)$/.test(f.type) && play(f.fen, f.best[0].uci) && play(f.fen, f.played.uci); } catch { return false; } })); }
// Reads the stored copy first, so another open tab's changes are kept.
function save(kind, id, data) {
  const all = readKey(key(kind)); if (data) all[id] = data; else delete all[id];
  let ok = true; try { localStorage.setItem(key(kind), JSON.stringify(all)); } catch { ok = false; warn('This browser is not letting the app save, so puzzles will be lost when you close it. A private window or full storage can cause this.'); }
  if (ok && signedIn()) { const st = state(norm(player)); (st.pending ||= {})[kind + '/' + id] = 1; setState(norm(player), st); syncSoon(); }
  if (ok) loadDeck(); else { const m = { cards, games, finds }[kind]; if (m) data ? m.set(id, data) : m.delete(id); else if (kind === 'done') done.set(id, data); }
  refresh(); if (kind === 'cards' && data) navigator.storage?.persist?.().catch(() => {}); return true;
}
addEventListener('storage', e => { if (e.key?.startsWith('bt:')) { loadDeck(); refresh(); } });
function setPlayer(u) {
  u = u.trim().replace(/^@/, ''); if (norm(u) === norm(player)) { player = u; return; }
  // Puzzles made before a name was entered move to the first name that has no deck.
  if (!player && u && !Object.keys(readKey(key('cards', u))).length) for (const k of ['cards', 'games', 'done', 'finds', 'fun', 'play', 'playing']) { const v = localStorage.getItem(key(k, '')); if (v) try { localStorage.setItem(key(k, u), v); localStorage.removeItem(key(k, '')); } catch {} }
  queue = []; puz?.stop(); game?.stop(); stopScan(true); sel.clear(); fresh.clear(); player = u; loadDeck(); syncNote = ''; tr = null; online = new Map(); months = []; stopReview(); $('review').hidden = true; $('import').hidden = false; game?.load(); if (view === 'play') game?.show();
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
    const mine = {}; for (const k of ['cards', 'games', 'done', 'finds', 'fun', 'play']) mine[k] = readKey(key(k));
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
  for (const k of ['cards', 'games', 'done', 'finds', 'fun', 'sync', 'play', 'playing']) localStorage.removeItem(key(k)); loadDeck(); game.load(); tr = null; refresh(); toast('Signed out. Your deck is still online.');
}
document.addEventListener('submit', async e => {
  if (e.target.id === 'sform') { e.preventDefault(); submitSign(); }
  if (e.target.id === 'pform') { e.preventDefault(); const p = norm(player); try { await call('pin', { user: p, token: state(p).token, key: await pinKey(p, $('npin').value) }); $('dlg').close(); toast('PIN changed.'); } catch (x) { $('serr').textContent = x.message; } }
});
addEventListener('online', () => sync()); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' ? sync() : signedIn() && Object.keys(state(norm(player)).pending || {}).length && sync());

/* ---------- Chess.com's public game archive ---------- */
let online = new Map(), months = [], fetching = 0;
async function api(url) {
  let r; try { r = await fetch(url, { cache: 'no-cache' }); } catch { throw new Error('Chess.com could not be reached. Check your connection and try again.'); }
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
    if (run === fetching) offerResume();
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
      addGames(d.games);
      drawGames();
    }
    $('ustat').textContent = '';
  } finally { if (run === fetching) { $('older').disabled = false; $('older').hidden = !months.length; refresh(); } }
}
// Adds games to the list and returns the ids that were not there before.
function addGames(list) {
  const added = [];
  for (const g of list || []) { if (g.rules !== 'chess' || !g.pgn) continue; const h = head(g.pgn); if (/^https:\/\/www\.chess\.com\//.test(g.url)) h.url = g.url; h.tc = g.time_class; if (!online.has(h.id)) added.push(h.id); online.set(h.id, h); }
  return added;
}
// Asks Chess.com again for the newest month, so a game that just ended shows up.
async function refreshGames() {
  if (!player) return $('user').focus(); if (!online.size) return getGames(player);
  const run = fetching, b = $('rf'); b.disabled = true; b.textContent = 'Refreshing…';
  try {
    const list = (await api(`https://api.chess.com/pub/player/${encodeURIComponent(norm(player))}/games/archives`)).archives || [], url = list.at(-1); if (run !== fetching) return;
    if (!/^https:\/\/api\.chess\.com\/pub\/player\/[^/]+\/games\/\d{4}\/\d\d$/.test(url || '')) return;
    const added = addGames((await api(url)).games); if (run !== fetching) return;
    added.forEach(id => fresh.add(id)); $('ustat').textContent = ''; $('gf').value = 'all'; $('gq').value = ''; shown = 10;
    const ids = added.filter(id => mine(online.get(id))).sort((a, b) => stamp(online.get(b)).localeCompare(stamp(online.get(a)))).slice(0, 5);
    if (ids.length && $('auto').checked && !sc) { toast(`${added.length} new game${added.length > 1 ? 's' : ''}. Looking for blunders now.`); startScan(ids); }
    else toast(added.length ? `${added.length} new game${added.length > 1 ? 's' : ''} added.` : 'No new games yet. Chess.com can take a minute or two to list one.');
  } catch (e) { toast(e.message); } finally { b.disabled = false; b.textContent = 'Refresh games'; refresh(); }
}
const monthName = u => { const [y, m] = u.split('/').slice(-2); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };

/* ---------- scanning a few games for puzzles ---------- */
const MAX_SCAN = 20, sel = new Set(), fresh = new Set(); let sc = null, scEnd = null, lock = null;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const scanKeep = v => { try { v ? localStorage.setItem(key('scan'), JSON.stringify(v)) : localStorage.removeItem(key('scan')); } catch {} };
const unscanned = () => allGames().filter(g => done.get(g.id) !== 2 && mine(g));
const awake = async () => { try { if (sc && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', awake);
function drawScan(text, f) {
  const bar = $('scanbar'); bar.hidden = !(sc || scEnd); if (sc && text) { $('sctext').textContent = text; $('scfill').style.width = f * 100 + '%'; } else if (scEnd) $('sctext').textContent = scEnd.text;
  $('scfill').parentNode.hidden = !sc; $('scbtn').innerHTML = sc ? '<button data-a="stopscan">Stop</button>' : scEnd ? `${scEnd.go ? `<button data-a="${scEnd.go[0]}">${scEnd.go[1]}</button>` : ''}${scEnd.extra?.length ? `<button data-a="addextra">Add ${scEnd.extra.length === 1 ? 'it' : 'those'} too</button>` : ''}<button data-a="hidescan">Close</button>` : '';
  const n = sel.size; $('scgo').textContent = n ? `Scan ${n} selected` : 'Scan'; $('scgo').disabled = !!sc; $('scpick').hidden = !!n; $('scclear').hidden = !n;
}
// One game at a time, one search at a time. Each game is saved before the next begins, so stopping loses nothing.
async function startScan(ids, minor = $('minor').checked) {
  if (liveNow()) return toast('Scanning is off during a live game.'); if (sc) return toast('A scan is already running.'); ids = ids.slice(0, MAX_SCAN); if (!ids.length) return toast('There are no unscanned games in the list. Load older games or refresh.');
  const me = sc = { ids: [...ids], n: ids.length, added: 0, extra: [], failed: 0 }, live = () => sc === me; scEnd = null; sel.clear(); scanKeep({ ids: me.ids, minor }); drawScan('Starting the engine (a 7 MB download the first time)…', 0); drawGames(); awake();
  if (!await engine.start()) { if (live()) { sc = null; scEnd = { text: 'The engine could not start in this browser, so games can’t be scanned here.' }; drawScan(); } return; }
  while (live() && me.ids.length) {
    const g = allGames().find(x => x.id === me.ids[0]), k = me.n - me.ids.length, s = g && mine(g); let found = null;
    if (s) try {
      const pos = positions(g.pgn), opp = s === 'w' ? g.black : g.white, evals = [];
      const say = (t, f) => drawScan(`Game ${k + 1} of ${me.n}, against ${opp}: ${t}. ${plural(me.added, 'puzzle')} added.`, (k + f) / me.n);
      const opt = { ms: 110, book: await bookOf(pos), min: minor ? 10 : 20, tag: 'auto', live, evals, onMove: (i, n) => say(`move ${Math.ceil(i / 2) || 1} of ${Math.ceil((n - 1) / 2)}`, i / n * .8), onClose: (i, n) => say('checking the worst moves', .8 + .2 * i / n) };
      found = await findMistakes(pos, s, opt); if (!found && live()) found = await findMistakes(pos, s, opt);
      if (!live()) return;
      for (const f of found || []) { const id = cardId(f), c = makeCard(f, g, s, ''); if (cards.has(id)) continue; if (f.few) { save('cards', id, c); me.added++; } else me.extra.push([id, c]); }
    } catch (e) { console.error(e); }
    if (!live()) return; if (found) save('done', g.id, 2); else me.failed++;
    me.ids.shift(); scanKeep(me.ids.length ? { ids: me.ids, minor } : null);
  }
  if (!live()) return; sc = null; lock?.release?.().catch(() => {}); scEnd = { text: `${me.added ? `Added ${plural(me.added, 'puzzle')} from ${plural(me.n, 'game')}.` : `No new puzzles from ${plural(me.n, 'game')}.`}${me.extra.length ? ` ${plural(me.extra.length, minor ? 'other mistake' : 'other blunder')} had only a few good moves to choose from.` : ''}${me.failed ? ` ${plural(me.failed, 'game')} could not be read.` : ''}`, go: me.added ? ['gotrain', 'Train'] : null, extra: me.extra }; refresh();
}
function stopScan(quiet) { const was = sc; sc = null; engine.cancel('auto'); lock?.release?.().catch(() => {}); if (quiet) { scEnd = null; return; } if (was) { if (!was.find) scanKeep(null); scEnd = { text: `Scan stopped. ${plural(was.added, 'puzzle')} added.`, go: was.added && !was.find ? ['gotrain', 'Train'] : null }; refresh(); } }
function offerResume() { const v = readKey(key('scan')); if (sc || !Array.isArray(v.ids) || !v.ids.length) return; scEnd = { text: `Your last scan was cut short with ${plural(v.ids.length, 'game')} left.`, go: ['resume', 'Continue'] }; drawScan(); }
function makeCard(d, g, me, note, old) {
  const { ply, ...rest } = d; return JSON.parse(JSON.stringify({ ...rest, wrong: { uci: d.wrong.uci, san: d.wrong.san }, last: d.last || null, note, created: old?.created || Date.now(), srs: old?.srs || { due: Date.now(), ivl: 0, ease: 2.5, reps: 0, lapses: 0 }, game: g ? { id: g.id, opp: g.opp || (me === 'w' ? g.black : g.white), date: g.date, url: g.url, opening: g.opening } : {} }));
}

/* ---------- small helpers ---------- */
let toastT; function toast(t, label, fn) { const e = $('toast'); e.textContent = t; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { e.hidden = true; fn(); }; e.append(b); } e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 6000); }
const sideName = s => s === 'w' ? 'White' : 'Black';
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
let view = 'home';
function route() {
  // The other app's link brings the profile along as a code that works once. It leaves the address straight away.
  const code = /^#profile=([A-Za-z0-9]{8})$/.exec(location.hash)?.[1]; if (code) { history.replaceState(null, '', location.pathname + location.search + '#online'); booted ? club.look(code, true) : brought = code; }
  $('toast').hidden = true;
  const at = location.hash.slice(1), tab = { coach: 'coaches', online: 'people' }[at]; view = tab ? 'play' : ['train', 'play', 'add', 'deck', 'find', 'live', 'match', 'open', 'watch', 'fun'].includes(at) ? at : 'home';
  if (people?.playing() && view !== 'live') { toast('Finish your live game first.'); view = 'live'; history.replaceState(null, '', '#live'); }
  if (arena?.playing() && view !== 'match') { toast('Finish your live game first.'); view = 'match'; history.replaceState(null, '', '#match'); }
  if (view === 'live' && !people?.has() || view === 'match' && !arena?.has()) view = 'play'; $('v-live').hidden = view !== 'live'; $('v-match').hidden = view !== 'match'; if (view !== 'match') arena?.away();
  if (view === 'find' && !puz?.active() || view === 'fun' && !fun?.active()) { view = 'deck'; history.replaceState(null, '', '#deck'); } $('v-fun').hidden = view !== 'fun'; if (view !== 'fun') fun?.stop();
  $('v-watch').hidden = view !== 'watch'; view === 'watch' ? watch?.show() : watch?.stop(); view === 'open' ? openings?.show() : openings?.stop();
  $('v-find').hidden = view !== 'find'; for (const v of ['home', 'train', 'play', 'open', 'add', 'deck']) { $('v-' + v).hidden = v !== view; v === (view === 'find' || view === 'fun' ? 'deck' : /^(live|match|watch)$/.test(view) ? 'play' : view) ? $('n-' + v).setAttribute('aria-current', 'page') : $('n-' + v).removeAttribute('aria-current'); }
  if (tab) game?.pick(tab); else if (at === 'play' && /coaches|people/.test(game?.tab())) game.pick('bots'); marks(); game?.shown(); if (view === 'play') game?.show(); if (view === 'train' && (!tr || tr.stage === 'idle')) nextCard(); refresh();
}
// Coaches and Online are parts of the Play page with a place of their own in the menu.
function marks() { const at = view === 'live' || view === 'match' ? 'online' : view === 'play' ? { coaches: 'coach', people: 'online' }[game?.tab()] : null; for (const k of ['coach', 'online']) $('n-' + k).toggleAttribute('aria-current', at === k); if (at) $('n-play').removeAttribute('aria-current'); else if (view === 'play') $('n-play').setAttribute('aria-current', 'page'); }
function refresh() {
  drawSync(); drawScan(); const n = eachDue().length; $('due').textContent = n; $('due').hidden = !n;
  if (view === 'deck') drawDeck();
  if (view === 'home') home?.draw(); if (view === 'play') { game?.refresh(); marks(); }
  if (view === 'add') drawGames();
  if (view === 'train' && loaded && (!tr || tr.stage === 'idle')) nextCard();
}

/* ---------- train ---------- */
let tr = null, noteT, queue = []; // queue: puzzles picked from the list, still to come
const tb = new Board($('tb'), onTry);
function nextCard(id, extra) {
  if (!id) while (queue.length && !id) { const q = queue.shift(); if (cards.has(q)) id = q; }
  const due = eachDue(); let e = id ? [id, cards.get(id)] : due.find(([i]) => i !== tr?.id) || due[0];
  if (!e && extra) { const all = [...cards].filter(([i]) => i !== tr?.id || cards.size === 1); e = all[Math.floor(Math.random() * all.length)]; }
  if (!e?.[1]) return idle();
  const c = e[1]; tr = { id: e[0], c, stage: 'ask', failed: false, extra: !isDue(c), msg: '' }; ask();
}
function idle() {
  tr = { stage: 'idle' };
  if (!cards.size) {
    const p = positions(SAMPLE); tb.set({ fen: p[9].fen, flip: true, last: p[9].uci, arrows: [['g4d1', RED]] });
    $('tp').innerHTML = loaded ? `<h2>Turn your blunders into puzzles</h2><p>Bring in a game you lost your way in. The app finds the moves that cost you, and each one becomes a card: same position, your wrong move remembered, room for a note.</p><p class="dim">On the board: Black grabs the queen here and gets mated in two.</p><div class="row">${sc ? '' : unscanned().length ? '<button class="go" data-a="scan5">Scan my newest 5 games</button><button data-a="goadd">Choose games</button>' : '<button class="go" data-a="goadd">Bring in a game</button><button data-a="sample">Try a sample game</button>'}</div>` : '<p>Opening your deck…</p>';
    return;
  }
  const next = Math.min(...[...cards.values()].map(c => c.srs.due)), c = [...cards.values()].find(c => c.srs.due === next);
  tb.set({ fen: c.fen, flip: side(c.fen) === 'b' });
  $('tp').innerHTML = `<h2>All caught up</h2><p>Your next puzzle is due in ${span(next - Date.now())}.</p><div class="row"><button class="go" data-a="extra">Practise anyway</button><button data-a="puzzles">All my puzzles</button>${!sc && unscanned().length ? '<button data-a="scan5">Scan 5 more games</button>' : ''}</div>`;
}
const source = c => c.game ? `<p class="src">${c.game.opp ? 'Against ' + esc(c.game.opp) : 'From a position you added'}${c.game.date ? ', ' + esc(fmtDate(c.game.date)) : ''}${c.game.url ? `. <a href="${esc(c.game.url)}">See the game</a>` : ''}</p>` : '';
// Older cards have no list of bad moves: only the move played counts, and the engine checks the rest.
const fallsFor = (c, uci) => c.wrong.uci === uci || !!c.bad?.some(m => m.uci === uci);
const aim = c => c.want?.length ? c.want : c.best, names = l => esc(l.map(m => m.san).join(' or '));
function ask() {
  const { c } = tr, s = side(c.fen), n = eachDue().length; tb.set({ fen: c.fen, flip: s === 'b', move: true, last: c.last, hint: tr.hint && c.wrong.uci.slice(0, 2) });
  $('tp').innerHTML = `<h2>${c.few === false ? 'Find the way out' : 'Avoid the danger'}</h2><p><b>${sideName(s)} to move.</b> ${c.few === false ? 'Most moves lose ground here. Find one that holds.' : 'One tempting move goes wrong here. Spot it, then play something safe.'}</p>${tr.hint ? '<p>In the game, you went wrong with the highlighted piece.</p>' : ''}<div id="msg"></div><div class="row"><button data-a="hint" ${tr.hint ? 'disabled' : ''}>Hint</button><button data-a="reveal">Show the danger</button></div>${source(c)}${queue.length ? `<p class="dim">${queue.length} more after this one.</p>` : n > 1 && !tr.extra ? `<p class="dim">${n} puzzles due.</p>` : ''}`;
}
async function onTry(uci) {
  const { c } = tr, me = tr, p = play(c.fen, uci); if (!p || tr.stage !== 'ask') return;
  tb.set({ fen: p.fen, flip: side(c.fen) === 'b', last: uci });
  const known = [...c.best, ...c.want || []].some(b => b.uci === uci) || p.mate, wrong = !known && fallsFor(c, uci);
  if (known || c.bad && !wrong) return solve(uci, p.san);
  let reply = uci === c.wrong.uci ? c.refute : null, w = uci === c.wrong.uci ? c.wWrong : null;
  if (!reply) {
    tr.stage = 'check'; $('msg').innerHTML = `<p>Checking ${esc(p.san)}…</p>`;
    const r = p.over ? [{ cp: 0, pv: [] }] : await engine.go(p.fen, { ms: 600, tag: 'try' }); if (tr !== me || tr.stage !== 'check') return;
    if (r) { w = 100 - winPct(r[0]); reply = r[0].pv.slice(0, 5); }
    if (!wrong && (!r || c.wBest == null || c.wBest - w < Math.max(8, drop(c) / 2))) return solve(uci, p.san);
  }
  tr.failed = true; tr.stage = 'miss';
  $('msg').innerHTML = `<p class="bad"><b>${esc(p.san)} ${uci === c.wrong.uci ? 'is the danger. You played it in the game too.' : 'runs into trouble too.'}</b></p>${chance(c.wBest, w)}${lineHtml('r', 'What happens', p.fen, reply)}<button class="go" data-a="retry">Try again</button>`;
  if (reply?.[0]) setTimeout(() => { const b = tr === me && tr.stage === 'miss' && $('tp').querySelector('.line button'); if (b) showPly(b, tb, side(c.fen) === 'b'); }, 700);
}
function solve(uci, san) {
  const { c } = tr, f = side(c.fen) === 'b', good = aim(c), top = good.some(b => b.uci === uci); tr.stage = 'done'; clearTimeout(noteT);
  const others = (c.bad || []).filter(m => m.uci !== c.wrong.uci), mark = tr.failed ? 'again' : 'good', label = { again: 'Missed it', hard: 'Only just', good: 'Saw it', easy: 'Easy' };
  tb.set({ fen: c.fen, flip: f, arrows: [[c.wrong.uci, RED], [top ? uci : good[0].uci, GREEN]] });
  $('tp').innerHTML = `<h2>${!uci ? `The danger is ${esc(c.wrong.san)}` : top ? `${esc(san)} is the best answer` : `${esc(san)} is safe`}</h2>${uci ? `<p>${top ? '' : `You avoided the danger. ${c.want?.length ? 'The move you noted as better' : 'The strongest move'} was ${names(good)}. `}The danger was <b class="bad">${esc(c.wrong.san)}</b>.</p>` : ''}
${lineHtml('w', 'The danger', c.fen, [c.wrong.uci, ...c.refute || []])}${lineHtml('b', c.want?.length ? 'You noted' : 'Strongest', c.fen, c.want?.length ? [c.want[0].uci] : c.pv?.length ? c.pv : [c.best[0].uci])}
${others.length ? `<p>Also bad here: ${esc(others.slice(0, 4).map(m => m.san).join(', '))}${others.length > 4 ? ` and ${others.length - 4} more` : ''}.</p>` : ''}${chance(c.wBest, c.wWrong).replace('Before', 'Best').replace('After', esc(c.wrong.san))}
<label for="tnote">Your note</label><textarea id="tnote" rows="3" placeholder="What is the danger? How will you spot it next time?">${esc(c.note)}</textarea>
${tr.extra ? '<div class="row"><button class="go" data-a="extra">Next puzzle</button></div>' : `<p style="margin:16px 0 0"><b>Did you see the danger before you moved?</b></p><div class="grade" style="margin-top:8px">${(tr.failed ? ['again', 'hard'] : ['again', 'hard', 'good', 'easy']).map(g => `<button ${g === mark ? 'class="go"' : ''} data-a="grade" data-g="${g}">${label[g]}<small>${span(sched(c.srs, g).due - Date.now())}</small></button>`).join('')}</div>`}${source(c)}`;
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
const allGames = () => [...new Map([...batch.map(g => [g.id, g]), ...games, ...online]).entries()].map(([id, g]) => ({ ...g, id, reviewed: done.has(id) })).sort((a, b) => stamp(b).localeCompare(stamp(a)));
const stamp = g => (g.date || '') + g.time;
const mine = g => { const u = norm(player); return u && g.white.toLowerCase() === u ? 'w' : u && g.black.toLowerCase() === u ? 'b' : null; };
const outcome = g => { const m = mine(g); return g.result === '1/2-1/2' ? 'Draw' : m && /^[01]-[01]$/.test(g.result) ? ((g.result === '1-0') === (m === 'w') ? 'Won' : 'Lost') : g.result; };
function drawGames() {
  const all = allGames(), q = $('gq').value.toLowerCase().trim(), f = $('gf').value; $('gbox').hidden = !all.length;
  const gs = all.filter(g => (f === 'all' || f === 'lost' && outcome(g) === 'Lost' || f === 'new' && done.get(g.id) !== 2) && (!q || [g.white, g.black, g.opening, g.tc, g.date, fmtDate(g.date)].join(' ').toLowerCase().includes(q)));
  $('gn').textContent = `${gs.length.toLocaleString()} game${gs.length === 1 ? '' : 's'}, newest first. Tap a game to step through it, or tick games to scan.`;
  $('games').innerHTML = gs.slice(0, shown).map(g => `<div class="grow"><label class="tick"><input type="checkbox" data-sel="${esc(g.id)}" ${sel.has(g.id) ? 'checked' : ''} ${mine(g) ? '' : 'disabled'} aria-label="Select ${esc(g.white)} against ${esc(g.black)}"></label><button class="item" data-a="open" data-id="${esc(g.id)}"><span>${esc(g.white)} – ${esc(g.black)}<small>${esc([fmtDate(g.date), g.tc, g.opening].filter(Boolean).join(', '))}</small></span><span class="n">${esc(outcome(g))}<small>${done.get(g.id) === 2 ? 'Scanned' : fresh.has(g.id) ? 'New' : g.reviewed ? 'Opened' : ''}</small></span></button></div>`).join('') + (gs.length > shown ? `<button data-a="more">Show more (${gs.length - shown} left)</button>` : '');
}
function openGame(g) {
  let pos; try { pos = positions(g.pgn); } catch (e) { $('perr').textContent = e.message; $('perr').scrollIntoView({ block: 'center' }); return; }
  if (pos.length < 2) return $('perr').textContent = 'That PGN has no moves in it.';
  const sample = g.white === 'Sample opponent'; begin({ g, pos, me: sample ? 'b' : mine(g) || 'w', sample });
  if (!sample && !/^\[Event "Bot match"/.test(g.pgn)) { if (!online.has(g.id)) { const { id, reviewed, ...d } = g; save('games', id, d); } if (!done.has(g.id)) save('done', g.id, 1); }
  scan();
}
function openFen(fen) {
  if (new Chess(fen).isGameOver()) return $('perr').textContent = 'The game is already over in that position, so there is no move to find.';
  begin({ g: null, pos: [{ fen }], me: side(fen), mode: 'wrong' });
}
function begin(o) { stopReview(); rv = { ply: 0, found: [], evals: [], tag: 'scan', ...o }; $('import').hidden = true; $('review').hidden = false; if (view !== 'add') location.hash = 'add'; drawHead(); drawReview(); drawEdit(); drawList(); scrollTo(0, 0); }
function stopReview() { rv?.rep?.stop(); engine.cancel('scan'); engine.cancel('edit'); engine.cancel('coach'); engine.cancel('brill'); shutBrill(); if (rv) rv.gone = true; rv = null; }
// Brilliant moves found in the open game. A coach points them out, and this shows one in full.
let brillStory = null;
function shutBrill() { brillStory?.stop(); brillStory = null; $('review').classList.remove('brill'); $('rbrill').innerHTML = ''; }
function openBrill(f) {
  const r = rv; step(f.ply); $('review').classList.add('brill'); const own = f.played.uci === f.best[0].uci;
  brillStory = tellStory({ root: $('rbrill'), board: rb, f, flip: r.me === 'b', esc, top: `<h2>${own ? 'You played a brilliant move' : 'You could have played a brilliant move'}: ${esc(num(f.fen, f.best[0].san))}</h2>`, foot: '<div class="row"><button data-a="shutbrill">Back to the game</button></div>' }); scrollTo({ top: 0, behavior: 'smooth' });
}
const brillAt = i => rv.brills?.find(f => f.ply === i);
function closeReview() { stopReview(); $('review').hidden = true; $('import').hidden = false; $('paste').value = ''; drawGames(); }
function drawHead() {
  const { g, me } = rv; $('rhead').innerHTML = `<div class="row" style="margin-top:0"><button data-a="close">‹ All games</button></div>` + (g ? `<h2>${esc(g.white)} – ${esc(g.black)}</h2><p class="dim">${esc([g.result, fmtDate(g.date), g.opening].filter(Boolean).join(', '))}</p><p id="prog" role="status"></p><div class="bar" id="pbar"><i></i></div><canvas id="graph" hidden role="img" aria-label="Your winning chances through the game"></canvas><label for="me">You played</label><select id="me"><option value="w" ${me === 'w' ? 'selected' : ''}>White (${esc(g.white)})</option><option value="b" ${me === 'b' ? 'selected' : ''}>Black (${esc(g.black)})</option></select>` : `<h2>${sideName(me)} to move</h2>`);
}
function drawBoard() {
  const { pos, ply, d } = rv, p = pos[ply];
  if (d) rb.set({ fen: d.fen, flip: rv.me === 'b', last: d.last, move: !!rv.mode, arrows: [d.wrong && [d.wrong.uci, RED], (d.want?.[0] || d.best?.[0]) && [(d.want?.[0] || d.best[0]).uci, GREEN]].filter(Boolean) });
  else { const kind = p.uci && (rv.notes?.[rv.ply]?.v.rate || rv.rep?.kindOf(rv.ply - 1)); rb.set({ fen: p.fen, flip: rv.me === 'b', last: p.uci, badge: kind && [p.uci.slice(2, 4), kind], move: !!rv.mode }); }
}
function drawReview() {
  const { pos, ply, d, g } = rv, p = pos[ply];
  $('at').textContent = !g ? 'Position' : p.san ? num(pos[ply - 1].fen, p.san) : 'Start'; document.querySelector('.steps').hidden = !g;
  drawBoard();
  graph(); drawCoach();
}
/* The chosen coach comments on the move that led to the position on the board. */
const VOICE = { ginger: ['Show me the game. I want blood on the board.', 'I would go for this: '], maisey: ['Let us creep through this game together.', 'Here is what I would sneak in: '], mittens: ['Hello. Let us look at your game. Do not be scared.', 'I would softly play '], badminton: ['Rackets ready! Let us replay this match shot by shot.', 'My shot here is '], ged: ['Take your time. Step through the game and I will talk you through each move.', 'I would calmly play '] };
// One coach per game: the first choice is kept with the game.
const coachMap = () => { try { return JSON.parse(getPref('coachof')) || []; } catch { return []; } }, coachOf = id => coachMap().find(x => x[0] === id)?.[1], keepCoach = (id, c) => { if (!coachOf(id)) setPref('coachof', JSON.stringify([...coachMap(), [id, c]].slice(-200))); };
let coachT; const coaches = BOTS.filter(b => b.style);
async function drawCoach() {
  const e = $('rcoach'), r = rv, i = r.ply; clearTimeout(coachT); if (!r.g) return e.innerHTML = '';
  const k = coaches.find(b => b.id === coachOf(r.g.id));
  if (!k) { e.innerHTML = `<h3>Choose your coach</h3><p>You get one coach per game, and you can’t switch after. They are all equally strong.</p><div class="pickcoach">${coaches.map(b => `<button data-a="coach" data-c="${b.id}">${game.face(b)}<small>${b.name}</small></button>`).join('')}</div>`; return; }
  const say = h => { e.innerHTML = `<div class="mycoach">${game.face(k)}<h3>${k.name}, your coach for this game</h3></div><div class="say" role="status">${h}</div>`; }, now = () => rv === r && r.ply === i;
  // What the coach adds when a brilliant move was on: right before it was your turn to play it, and right after.
  const spot = (f, b = f && f.played.uci === f.best[0].uci) => f ? `<p class="best"><b class="tone">${b ? `${esc(f.best[0].san)} is brilliant!` : `There was a brilliant move here: ${esc(f.best[0].san)}.`}</b> ${b ? 'You saw it.' : k.style === 'ginger' ? 'You had them, and you let them go!' : k.style === 'maisey' ? 'Such a lovely trap, and nobody sprang it.' : k.style === 'mittens' ? 'So close. It would have been over so gently.' : k.style === 'badminton' ? 'An open court, and nobody hit the smash!' : 'It is hard to see, so let’s look at it together.'}</p><div class="row"><button class="go" data-a="brill" data-i="${f.ply}">Show me why</button></div>` : '';
  if (!i) return say(`<p>${VOICE[k.style][0]}</p>${r.brills?.length ? `<p>I found ${plural(r.brills.length, 'brilliant move')} for you in this game. ${r.brills.length > 1 ? 'They are' : 'It is'} in the list below.</p>` : ''}`);
  const p = r.pos[i], fen = r.pos[i - 1].fen, own = side(fen) === r.me; r.notes ||= {};
  if (!r.notes[i]) {
    say(`<p>Looking at ${esc(num(fen, p.san))}…</p>`); await new Promise(f => coachT = setTimeout(f, 250)); if (!now()) return;
    engine.cancel('coach'); const a = await evalAt(fen, { ms: 700, mpv: 8, tag: 'coach' }), q = a && play(fen, p.uci), b = q && (q.mate ? [{ mate: -0.5, pv: [] }] : await evalAt(p.fen, { ms: 600, mpv: 3, tag: 'coach' })), was = r.evals?.[i - 2];
    const more = b && !q.over ? await lookCloser({ fen, uci: p.uci, after: p.fen, a, b, tag: 'coach' }) : {}; more.book = (await bookOf(r.pos))[i - 1];
    if (!now()) return; if (!a?.[0] || !b?.[0]) return say('<p>The engine stopped answering. Step to another move and back to try again.</p>'); r.notes[i] = { a, v: judge(fen, p.uci, q, a, b, own ? 'your opponent' : 'you', { last: r.pos[i - 1].uci, ...more, before: was ? 100 - winPct(was) : null }) }; if (!$('review').classList.contains('brill')) drawBoard(); return drawCoach();
  }
  const { a, v } = r.notes[i], bad = v.why, t = advise(k.style, fen, a), same = t.uci === p.uci;
  say(`<p class="${v.rate}"><b class="tone">${mark(v.rate)}${own ? 'Your move' : 'Their move'}, ${esc(num(fen, p.san))}: ${RATE[v.rate].toLowerCase()}.</b></p><p>${own && isBad(v.rate) && k.style === 'ged' ? 'Let’s look at that one. ' : ''}${esc(bad ? `${v.why} ${own ? 'Better was' : 'They had'} ${v.better}. ${v.plan || ''}` : v.trick || v.plan || 'It keeps the position steady.')}</p>${same ? `<p>That is my choice too.</p>` : `<p>${VOICE[k.style][1]}<b>${esc(t.san)}</b>. ${esc(t.text)}</p>`}${spot(own && brillAt(i - 1))}`);
}
const bookOf = pos => isStart(pos[0].fen) ? bookNames(pos.slice(1).map(p => p.san)) : Promise.resolve([]);
async function scan() {
  const r = rv; engine.cancel('scan'); const run = r.run = {}, live = () => rv === r && r.run === run, prog = (t, f) => { $('prog').textContent = t; $('pbar').hidden = f == null; $('pbar').firstChild.style.width = (f || 0) * 100 + '%'; };
  r.rep?.stop(); r.rep = null; $('rreport').innerHTML = ''; r.found = []; drawList(); prog('Starting the engine (a 7 MB download the first time)…', 0);
  if (!await engine.start()) { if (live()) prog('The engine could not start here. You can still step to a mistake and add it by hand.'); return; }
  if (!live()) return;
  const found = await findMistakes(r.pos, r.me, { tag: 'scan', book: await bookOf(r.pos), live, evals: r.evals, onMove: (i, n) => { prog(`Checking move ${Math.ceil(i / 2) || 1} of ${Math.ceil((n - 1) / 2)}`, i / n * .85); graph(); }, onClose: (k, n) => { graph(); prog('Looking closer at the worst moves', .85 + .15 * k / n); }, onFound: f => { r.found.push(f); drawList(); } });
  if (!live()) return; if (!found) return prog('The check stopped early. Open the game again to restart it.');
  const b = found.filter(f => drop(f) >= 20).length, m = found.length - b;
  prog(found.length ? `Found ${[b && plural(b, 'blunder'), m && plural(m, 'mistake')].filter(Boolean).join(' and ')} of yours.` : 'No clear mistakes of yours in this game. You can still add any move yourself.'); drawList(); graph();
  const summary = $('prog').textContent; prog(summary + ' Now looking for brilliant moves…', 0);
  const br = await findPuzzles(r.pos, r.me, { tag: 'brill', only: true, live, onMove: (i, n) => prog(summary + ' Now looking for brilliant moves…', i / n) }); if (!live()) return;
  r.brills = br || []; prog(summary + (!br ? '' : br.length ? ` ${br.length > 1 ? `${br.length} brilliant moves were` : 'A brilliant move was'} there for you.` : ' There was no clear brilliant move for you.')); drawList(); if (!$('review').classList.contains('brill')) drawCoach(); if (!br) return;
  // The report uses what the scan already found, so both agree.
  const rated = {}, bad = new Map(found.map(f => [f.ply, drop(f)])); r.pos.forEach((p, i) => { const n = r.pos[i + 1]; if (!n || side(p.fen) !== r.me) return; const e = r.evals[i], loss = Math.max(0, winPct(e) - (100 - winPct(r.evals[i + 1]))), k = bad.get(i); rated[i] = { loss: k ?? loss, rate: k >= 20 ? 'blunder' : k != null ? 'mistake' : e.pv?.[0] === n.uci || loss < 1 ? 'best' : loss < 5 ? 'good' : 'slip', more: true }; });
  const their = r.me === 'w' ? 'Black' : 'White', res = r.g.result; if (r.told || !/^(1-0|0-1|1\/2-1\/2)$/.test(res)) return;
  r.rep = newReport({ pos: r.pos, me: r.me, opp: { name: r.g[their.toLowerCase()], elo: +new RegExp(`\\[${their}Elo "(\\d+)"`).exec(r.g.pgn)?.[1] || 0 }, res: res === '1/2-1/2' ? .5 : (res === '1-0') === (r.me === 'w') ? 1 : 0, rated, brills: br }, { esc, live: () => rv === r, draw: () => { if (rv === r) $('rreport').innerHTML = r.rep.html(); }, show: i => { if (i != null) { step(i + 1); scrollTo({ top: 0, behavior: 'smooth' }); } } });
  if (reports()) r.rep.run(); else $('rreport').innerHTML = r.rep.html();
}
const cardId = d => { let h = 5381; for (const ch of d.fen.split(' ').slice(0, 4).join(' ') + d.wrong.uci) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0; return 'c-' + h.toString(36); };
function drawList() {
  if (!rv.g) return $('rlist').innerHTML = '';
  $('rlist').innerHTML = (rv.brills || []).map(f => `<button class="item brilliant" data-a="brill" data-i="${f.ply}"><span><b>${esc(num(f.fen, f.best[0].san))} is brilliant</b><small>${f.played.uci === f.best[0].uci ? 'You played it' : `You played ${esc(f.played.san)}`}. See how it works.</small></span><span class="n">${Math.round(f.w)}%</span></button>`).join('') + rv.found.map((f, i) => `<button class="item ${rv.d?.ply === f.ply ? 'on' : ''}" data-a="pick" data-i="${i}"><span><b>${esc(num(f.fen, f.wrong.san))}</b><small>Better: ${esc(f.best.map(b => b.san).join(' or '))}</small></span><span class="n ${f.wBest - f.wWrong >= 20 ? 'bad' : ''}">${cards.has(cardId(f)) ? 'Saved' : `${Math.round(f.wBest)}% → ${Math.round(f.wWrong)}%`}</span></button>`).join('');
}
// The move of yours nearest to the position on the board: the one just played, or else the next one.
function nearMove() { const { pos, ply, me } = rv; return ply > 0 && side(pos[ply - 1].fen) === me ? ply - 1 : pos[ply + 1] && side(pos[ply].fen) === me ? ply : null; }
const chips = (list, kind) => list.map((m, i) => `<span class="chip">${esc(m.san)}${kind && !(kind === 'bad' && m.uci === rv.d.wrong.uci) ? `<button data-a="unchip" data-k="${kind}" data-i="${i}" aria-label="Remove ${esc(m.san)}">×</button>` : ''}</span>`).join('');
function drawEdit() {
  const { d, mode, g, pos } = rv, e = $('redit');
  if (mode === 'wrong') return e.innerHTML = '<p><b>Play the wrong move on the board</b>, the one you made in the game.</p>';
  if (mode === 'wait') return e.innerHTML = `<p>Looking at ${esc(d.wrong.san)}…</p>`;
  if (mode === 'want' || mode === 'bad') return e.innerHTML = `<p><b>Play the ${mode === 'want' ? 'better' : 'other bad'} move on the board.</b> ${mode === 'want' ? 'This is the move you expect next time.' : 'Training will treat it as falling for the danger.'}</p>${d.best.length ? '<div class="row"><button data-a="cancelmode">Cancel</button></div>' : ''}`;
  if (d) {
    const old = cards.get(cardId(d)), small = d.wBest != null && drop(d) < 8, nl = new Chess(d.fen).moves().length;
    return e.innerHTML = `<h3>${esc(num(d.fen, d.wrong.san))} is the mistake</h3>${small ? '<p>The engine doesn’t mind this move, but you can still save it as a mistake to avoid.</p>' : chance(d.wBest, d.wWrong)}${lineHtml('er', 'What happens', d.fen, [d.wrong.uci, ...d.refute || []])}
<p class="chips"><b>Better move</b>${chips(d.want?.length ? d.want : d.best, d.want?.length ? 'want' : '')}<button data-a="addwant">${d.want?.length ? 'Add another' : 'Choose my own'}</button></p>
<p class="chips"><b>Moves to avoid</b>${chips([...d.bad].slice(0, 4), 'bad')}${d.bad.length > 4 ? `<span>and ${d.bad.length - 4} more</span>` : ''}<button data-a="addbad">Add another</button></p>
<p class="dim">${`${nl - d.bad.length} of ${nl} moves are safe here. ${d.few ? 'Training accepts any of them.' : 'Training will ask you to find one.'}`}</p>
<label for="dnote">Your comment</label><textarea id="dnote" rows="3" placeholder="Why is it a mistake? What is the better idea?">${esc(rv.note ?? old?.note ?? '')}</textarea><div class="row"><button class="go" data-a="keep">${old ? 'Update puzzle' : 'Add to training'}</button>${g ? '<button data-a="dropdraft">Back to the game</button>' : '<button data-a="redo">Choose another move</button>'}</div>`;
  }
  const i = g ? nearMove() : null; e.innerHTML = i == null ? '' : `<div class="row"><button data-a="manual">${esc(num(pos[i].fen, pos[i + 1].san))} was a mistake</button></div><p class="dim">Adds this position to your training, with your own comment and better move.</p>`;
}
async function draft(fen, wrong, extra) {
  const r = rv; r.d = { fen, wrong, best: [], bad: [], ...extra }; r.mode = 'wait'; r.note = null; drawEdit(); drawReview();
  const d = await analyse(fen, wrong, 'edit'); if (rv !== r || r.d?.wrong !== wrong) return;
  // With no engine, the player names the better move.
  if (d) { r.d = withSaved({ ...d, ...extra }); r.mode = d.best.length ? null : 'want'; } else { r.d = { fen, wrong: { uci: wrong.uci, san: wrong.san }, best: [], bad: [{ uci: wrong.uci, san: wrong.san }], few: true, pv: [], refute: [], wBest: null, wWrong: null, ...extra }; r.mode = 'want'; } drawEdit(); drawReview();
}
// Keeps the moves the player chose earlier when a saved position is opened again.
function withSaved(d) { const c = cards.get(cardId(d)); return c ? { ...d, ...(c.want?.length ? { want: c.want } : {}), ...(c.bad ? { bad: c.bad, few: c.few } : {}) } : d; }
const recount = d => { d.few = roomy(new Chess(d.fen).moves().length, d.bad.length); };
function onReviewMove(uci, san) {
  const { mode, d } = rv, m = { uci, san }, not = l => (l || []).filter(x => x.uci !== uci);
  if (mode === 'wrong') { const p = play(rv.pos[0].fen, uci); return draft(rv.pos[0].fen, { uci, san, fen: p.fen }, {}); }
  if (mode === 'want') { if (uci === d.wrong.uci) { toast('That is the mistake itself. Play a different move.'); return drawReview(); } rv.d = { ...d, want: [...not(d.want), m], bad: not(d.bad) }; if (!d.best.length) rv.d.best = [m]; }
  if (mode === 'bad') { const best = not(d.best), want = not(d.want); if (!best.length) { toast('That is the only good move the engine found. Choose your own better move first.'); return drawReview(); } rv.d = { ...d, best, want, bad: [not(d.bad)[0], m, ...not(d.bad).slice(1)] }; }
  recount(rv.d); rv.mode = null; drawEdit(); drawReview();
}
async function keep() {
  const { d, g, me } = rv, id = cardId(d), old = cards.get(id), c = makeCard(d, g, me, $('dnote').value.trim(), old); rv.note = null;
  if (await save('cards', id, c)) { toast(old ? 'Puzzle updated.' : 'Added to your training.', 'Train', () => location.hash = 'train'); if (rv) { if (g) { rv.d = null; } drawEdit(); drawReview(); drawList(); } }
}
function step(to) { if (!rv?.g) return; shutBrill(); rv.ply = Math.max(0, Math.min(rv.pos.length - 1, to)); rv.d = rv.mode = rv.note = null; engine.cancel('edit'); drawEdit(); drawReview(); drawList(); }
function pick(f) { shutBrill(); engine.cancel('edit'); rv.ply = f.ply; rv.mode = rv.note = null; rv.d = withSaved(f); drawEdit(); drawReview(); drawList(); scrollTo({ top: 0, behavior: 'smooth' }); }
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
function deckList() {
  const q = $('q').value.toLowerCase(), f = $('flt').value;
  return [...cards].filter(([, c]) => (f === 'all' || f === 'due' && isDue(c) || f === 'new' && !c.srs.reps || f === 'hard' && c.srs.lapses > 1 || f === 'note' && c.note) && (!q || [c.note, c.game?.opp, c.game?.opening, c.wrong.san, ...c.best.map(b => b.san)].join(' ').toLowerCase().includes(q))).sort((a, b) => b[1].created - a[1].created);
}
const MODES = {
  best: ['Best move', 'One move is clearly best. Find it.', 'Find the best move in positions from your own games.'],
  brill: ['Brilliants', 'What could you do that is brilliant?', 'Brilliant moves you could have played: you let a piece go and come out better. They are rare, so expect about one in every few games.'],
  back: ['Comebacks', 'Win from a losing position', 'Positions where you were losing. Find the move that turns it around, or play it out against a bot. To do this in any other game, open it under Add, step to the position and tap Practise from here.'],
  danger: ['Avoid the danger', 'Your own blunders', 'Positions where you went wrong. Tap any puzzle to play it, even when it is not due.']
};
let mode = null;
const findList = () => [...finds].filter(([, f]) => f.type === mode).sort((a, b) => !!a[1].solved - !!b[1].solved || b[1].created - a[1].created);
const unfound = () => allGames().filter(g => mine(g) && done.get('x-' + g.id) !== 2);
// Tapping a puzzle plays it, so the list doesn't give the answer away.
function drawDeck() {
  if (fun) $('funhome').innerHTML = fun.menu();
  mode ||= [...finds.values()].some(f => f.type === 'best') || !cards.size ? 'best' : 'danger'; const danger = mode === 'danger', n = { best: 0, brill: 0, back: 0, danger: cards.size }; for (const f of finds.values()) n[f.type]++;
  $('pmodes').innerHTML = Object.entries(MODES).map(([k, [t, s]]) => `<button data-a="pmode" data-m="${k}" aria-pressed="${k === mode}">${t} (${n[k]})<small>${s}</small></button>`).join(''); $('pabout').textContent = MODES[mode][2];
  $('pfind').hidden = danger; $('pfilter').hidden = !danger; $('findgo').disabled = !!sc; $('findgo').className = danger || findList().length ? '' : 'go';
  const L = danger ? deckList() : findList(); $('playall').hidden = !L.length; $('playall').textContent = L.length === n[mode] ? `Play all ${L.length}` : `Play these ${L.length}`; if (!danger) return drawFinds(L);
  $('cards').innerHTML = L.slice(0, deckN).map(([id, c]) => `<div><button class="card" data-a="playcard" data-id="${esc(id)}">${mini(c.fen, side(c.fen) === 'b')}<b>${sideName(side(c.fen))} to move</b><small>${c.game?.opp ? 'vs ' + esc(c.game.opp) : 'Your own position'}</small><small>${!c.srs.reps ? 'Not tried yet' : isDue(c) ? 'Due now' : 'Due in ' + span(c.srs.due - Date.now())}</small></button><button class="info" data-a="detail" data-id="${esc(id)}">Answer and note</button></div>`).join('') || (cards.size ? '<p>No puzzles match.</p>' : `<div class="none"><p>No puzzles in this browser yet. ${signedIn() ? 'Scan some of your games to make them.' : 'If you already made some in another browser, sign in to get them. Or scan some of your games to make them.'}</p><div class="row">${signedIn() ? '' : '<button class="go" data-a="signdeck">Sign in</button>'}<button data-a="goadd">Scan my games</button></div></div>`);
  if (L.length > deckN) $('cards').insertAdjacentHTML('beforeend', '<button data-a="moredeck">Show more</button>');
}
function drawFinds(L) {
  $('cards').innerHTML = L.slice(0, deckN).map(([id, f]) => `<button class="card" data-a="playfind" data-id="${esc(id)}">${mini(f.fen, side(f.fen) === 'b')}<b>${sideName(side(f.fen))} to move</b><small>${f.game?.opp ? 'vs ' + esc(f.game.opp) : ''}</small><small>${f.out ? 'Play it out. ' : ''}${f.solved ? 'Solved' : f.tries ? 'Not solved yet' : 'Not tried yet'}</small></button>`).join('') || `<div class="none"><p>${!allGames().length ? 'Get your games first, then come back here.' : `No ${mode === 'brill' ? 'brilliants' : mode === 'back' ? 'comebacks' : 'puzzles'} here yet. ${unfound().length ? 'Look through a few of your games to find some.' : 'All the games in your list have been looked through. Load older games under Add.'}`}</p>${allGames().length ? '' : `<div class="row"><button class="go" data-a="goadd">Get my games</button>${signedIn() ? '' : '<button data-a="signdeck">Sign in</button>'}</div>`}</div>`;
  if (L.length > deckN) $('cards').insertAdjacentHTML('beforeend', '<button data-a="moredeck">Show more</button>');
}
// Looks through a few games for best-move and brilliant puzzles. Each game is saved before the next begins.
async function startFind() {
  if (liveNow()) return toast('Scanning is off during a live game.'); if (sc) return toast('A scan is already running.'); const gs = unfound().slice(0, Math.min(MAX_SCAN, +$('fn').value)); if (!gs.length) return toast(allGames().length ? 'All the games in your list have been looked through. Load older games under Add.' : 'Get your games first, under Add.');
  const me = sc = { ids: [], n: gs.length, added: 0, find: true }, live = () => sc === me, c = { best: 0, brill: 0, back: 0 }; let failed = 0; scEnd = null; drawScan('Starting the engine (a 7 MB download the first time)…', 0); drawDeck(); awake();
  if (!await engine.start()) { if (live()) { sc = null; scEnd = { text: 'The engine could not start in this browser, so games can’t be looked through here.' }; refresh(); } return; }
  for (const [k, g] of gs.entries()) {
    const s = mine(g), opp = s === 'w' ? g.black : g.white; let out = null;
    try { const pos = positions(g.pgn), o = { tag: 'auto', live, onMove: (i, n) => drawScan(`Looking for puzzles in game ${k + 1} of ${gs.length}, against ${opp}. ${plural(me.added, 'puzzle')} found.`, (k + i / n) / gs.length) }; out = await findPuzzles(pos, s, o); if (!out && live()) out = await findPuzzles(pos, s, o); } catch (e) { console.error(e); }
    if (!live()) return; if (!out) { failed++; continue; }
    for (const { ply, ...f } of out) { const id = 'f' + cardId({ fen: f.fen, wrong: f.best[0] }).slice(1); if (finds.has(id)) continue; save('finds', id, { ...f, created: Date.now(), game: { id: g.id, opp, date: g.date, url: g.url } }); me.added++; c[f.type]++; }
    save('done', 'x-' + g.id, 2);
  }
  sc = null; lock?.release?.().catch(() => {}); const sum = c.best + c.brill + c.back, parts = [c.best && plural(c.best, 'best-move puzzle'), c.brill && plural(c.brill, 'brilliant'), c.back && plural(c.back, 'comeback')].filter(Boolean); if (sum && !c[mode] && mode !== 'danger') mode = c.best ? 'best' : c.brill ? 'brill' : 'back';
  scEnd = { text: `${sum ? `Found ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts[0]} in ${plural(gs.length, 'game')}.` : `Nothing new in ${plural(gs.length, 'game')}. Try a few more.`}${failed ? ` ${plural(failed, 'game')} could not be read.` : ''}`, go: sum && view !== 'deck' ? ['puzzles', 'See them'] : null }; refresh();
}
function detail(id) {
  const c = cards.get(id), d = $('dlg'); if (!c) return; d.dataset.id = id;
  d.innerHTML = `${mini(c.fen, side(c.fen) === 'b')}<h3>You played ${esc(num(c.fen, c.wrong.san))}</h3><p>Better: ${names(aim(c))}.${c.bad?.length > 1 ? ` Avoid: ${esc(c.bad.slice(0, 4).map(m => m.san).join(', '))}.` : ''} ${c.srs.reps ? `Practised ${c.srs.reps} time${c.srs.reps > 1 ? 's' : ''}, missed ${c.srs.lapses}.` : 'Not practised yet.'}</p>${source(c)}<label for="enote">Your note</label><textarea id="enote" rows="4">${esc(c.note)}</textarea><div class="row"><button class="go" data-a="dsave">Done</button><button data-a="dplay">Play it</button><button data-a="ddel" class="bad">Delete</button></div>`; d.showModal();
}
async function saveDetail() { const id = $('dlg').dataset.id, c = cards.get(id), t = $('enote'); if (c && t && t.value.trim() !== (c.note || '')) await save('cards', id, { ...c, note: t.value.trim() }); }

function backup() {
  if (!cards.size) return toast('There are no puzzles to back up yet.');
  const n = new Date(), a = document.createElement('a'), day = [n.getFullYear(), n.getMonth() + 1, n.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'blunder-trainer', version: 1, player, cards: Object.fromEntries(cards) })], { type: 'application/json' }));
  a.download = `blunder-trainer-${norm(player) || 'deck'}-${day}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const validCard = c => { try { return !!(play(c.fen, c.wrong.uci) && c.best.length && c.best.every(b => play(c.fen, b.uci)) && ['due', 'ivl', 'ease', 'reps', 'lapses'].every(k => Number.isFinite(c.srs[k])) && Number.isFinite(c.created) && [c.bad, c.want].every(l => l == null || Array.isArray(l) && l.every(m => typeof m.san === 'string' && play(c.fen, m.uci))) && [c.wBest, c.wWrong].every(w => w == null || Number.isFinite(w)) && [c.pv, c.refute].every(l => !l || Array.isArray(l) && l.every(u => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))) && (!c.last || /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(c.last)) && (!c.game?.url || /^https:\/\//.test(c.game.url))); } catch { return false; } };
function restore(text) {
  let d; try { d = JSON.parse(text); } catch {} if (d?.app !== 'blunder-trainer' || !d.cards) return toast(`That is not a ${NAME} backup file.`);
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
  manual: () => { const i = nearMove(), p = rv.pos[i], n = rv.pos[i + 1]; draft(p.fen, { uci: n.uci, san: n.san, fen: n.fen }, { ply: i, last: p.uci || null }); },
  addwant: () => { rv.mode = 'want'; drawEdit(); drawReview(); scrollTo({ top: 0, behavior: 'smooth' }); }, addbad: () => { rv.mode = 'bad'; drawEdit(); drawReview(); scrollTo({ top: 0, behavior: 'smooth' }); }, cancelmode: () => { rv.mode = null; drawEdit(); drawReview(); }, dropdraft: () => step(rv.ply),
  unchip: b => { const k = b.dataset.k; rv.d = { ...rv.d, [k]: rv.d[k].filter((_, i) => i !== +b.dataset.i) }; recount(rv.d); drawEdit(); drawReview(); },
  addextra: () => { const x = scEnd.extra; for (const [id, c] of x) save('cards', id, c); scEnd = { text: `Added ${plural(x.length, 'more puzzle')}. For these, you find one of the few moves that hold.`, go: ['gotrain', 'Train'] }; refresh(); },
  refreshgames: refreshGames, scgo: () => { const ids = [...sel]; startScan(ids.length ? ids : unscanned().slice(0, +$('scn').value).map(g => g.id)); }, scclear: () => { sel.clear(); drawGames(); drawScan(); }, scan5: () => startScan(unscanned().slice(0, 5).map(g => g.id)), stopscan: () => stopScan(), hidescan: () => { scEnd = null; scanKeep(null); drawScan(); }, gotrain: () => { scEnd = null; location.hash = 'train'; drawScan(); if (view === 'train') nextCard(); }, resume: () => { const v = readKey(key('scan')); startScan(v.ids || [], !!v.minor); },
  redo: () => { rv.d = null; rv.mode = 'wrong'; drawEdit(); drawReview(); }, keep,
  hint: () => { tr.hint = true; tr.failed = true; if (tr.stage === 'ask') ask(); }, reveal: () => { tr.failed = true; engine.cancel('try'); solve(); }, retry: () => { tr.stage = 'ask'; ask(); },
  grade: async b => { const id = tr.id; await flushNote(); const c = cards.get(id); if (!c) return nextCard(); if (await save('cards', id, { ...c, srs: sched(c.srs, b.dataset.g) })) { nextCard(); scrollTo(0, 0); } },
  puzzles: () => { if (view === 'train' && tr?.stage === 'idle') mode = 'danger'; scEnd = null; location.hash = 'deck'; }, signdeck: signin, playcard: b => { flushNote(); const L = deckList().map(([id]) => id), i = L.indexOf(b.dataset.id); queue = L.slice(i + 1); location.hash = 'train'; nextCard(b.dataset.id); scrollTo(0, 0); },
  brill: b => { const f = brillAt(+b.dataset.i); if (f) openBrill(f); }, shutbrill: () => step(rv.ply),
  settings: () => { voices.shut(); settings.open(); }, voices: () => voices.open(),
  playon: () => { const d = $('dlg'), f = d.dataset.fen, b = $('obot').value, m = $('ome').value; const s = $('ostart'); d.close(); takeOver(s?.value === 'before' ? d.dataset.before : f, b, m); }, fromhere: () => {
    const { d, pos, ply, me, found } = rv, p = pos[ply]; if (d || !p.san) return playFrom((d || p).fen, me);
    playFrom(p.fen, me, { fen: pos[ply - 1].fen, san: num(pos[ply - 1].fen, p.san), first: found.some(f => f.ply === ply - 1) });
  }, coach: b => { setPref('coach', b.dataset.c); keepCoach(rv.g.id, b.dataset.c); drawCoach(); },
  pmode: b => { mode = b.dataset.m; deckN = 48; drawDeck(); }, findgo: startFind, playfind: b => { const L = findList().map(([id]) => id); puz.start(L.slice(L.indexOf(b.dataset.id))); location.hash = 'find'; },
  playall: () => { if (mode !== 'danger') { puz.start(findList().map(([id]) => id)); return location.hash = 'find'; } flushNote(); queue = deckList().map(([id]) => id); location.hash = 'train'; nextCard(); scrollTo(0, 0); },
  extra: () => { flushNote(); nextCard(null, true); scrollTo(0, 0); },
  ply: b => $('v-find').contains(b) ? showPly(b, puz.board, puz.flip()) : $('v-play').contains(b) ? showPly(b, game.board, game.flip()) : $('review').contains(b) ? showPly(b, rb, rv.me === 'b') : showPly(b, tb, side(tr.c.fen) === 'b'),
  older: async () => { const run = fetching; try { await older(run, 60); } catch (e) { $('ustat').className = 'bad'; $('ustat').textContent = e.message; } }, backup, signin, newpin, signout, createdeck: () => submitSign(true), closedlg: () => $('dlg').close(), restore: () => $('bfile').click(),
  detail: b => detail(b.dataset.id), moredeck: () => { deckN += 48; drawDeck(); }, dsave: async () => { await saveDetail(); $('dlg').close(); },
  dplay: async () => { const id = $('dlg').dataset.id; await saveDetail(); $('dlg').close(); queue = []; location.hash = 'train'; nextCard(id); },
  ddel: async () => { const id = $('dlg').dataset.id, c = cards.get(id); $('dlg').close(); if (await save('cards', id, null)) { if (tr?.id === id) tr = null; toast('Puzzle deleted.', 'Undo', () => save('cards', id, c)); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a](b); });
$('paste').addEventListener('paste', () => setTimeout(() => load($('paste').value)));
$('file').addEventListener('change', async e => { const t = await Promise.all([...e.target.files].map(f => f.text())); e.target.value = ''; if (t.length) load(t.join('\n\n')); });
$('uform').addEventListener('submit', e => { e.preventDefault(); getGames($('user').value); });
$('bfile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(await f.text()); });
for (const [i, e] of [['gq', 'input'], ['gf', 'change']]) $(i).addEventListener(e, () => { shown = 10; drawGames(); });
$('q').addEventListener('input', drawDeck); $('flt').addEventListener('change', drawDeck);
document.addEventListener('change', e => { const id = e.target.dataset?.sel; if (id) { if (e.target.checked && sel.size >= MAX_SCAN) { e.target.checked = false; return toast(`You can scan up to ${MAX_SCAN} games at a time.`); } e.target.checked ? sel.add(id) : sel.delete(id); drawScan(); } });
for (const i of ['auto', 'minor']) { try { const v = localStorage.getItem('bt-set:' + i); if (v) $(i).checked = v === '1'; } catch {} $(i).addEventListener('change', e => { try { localStorage.setItem('bt-set:' + i, e.target.checked ? '1' : '0'); } catch {} }); }
document.addEventListener('change', e => { if (e.target.id === 'me') { rv.me = e.target.value; rv.d = rv.mode = null; drawEdit(); drawReview(); scan(); } });
document.addEventListener('input', e => { if (e.target.id === 'dnote') rv.note = e.target.value; if (e.target.id === 'tnote') { clearTimeout(noteT); noteT = setTimeout(flushNote, 900); } });
document.addEventListener('click', e => { if (e.target.id !== 'graph') return; const b = e.target.getBoundingClientRect(), at = (e.clientX - b.left) / b.width * (rv.pos.length - 1), f = rv.found.find(f => Math.abs(f.ply + 1 - at) < Math.max(1, rv.pos.length / 30)); f ? pick(f) : step(Math.round(at)); });
// The big board: the menu steps aside and the board fills the height of the window. Escape or the same button brings it back.
const BIG = '<path d="M4 4h7v2.500H8.300l4 4-1.800 1.800-4-4V11H4Zm16 16h-7v-2.500h2.700l-4-4 1.800-1.800 4 4V13H20Z"/>', SMALL = '<path d="M11 11H4V8.500h2.700l-4-4 1.800-1.800 4 4V4H11Zm2 2h7v2.500h-2.700l4 4-1.800 1.800-4-4V20H13Z"/>';
function bigBoard(on) {
  document.documentElement.classList.toggle('big', on); document.querySelectorAll('.bigbtn').forEach(b => { b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${on ? SMALL : BIG}</svg>${on ? 'Smaller board' : 'Bigger board'}`; });
}
document.querySelectorAll('.field').forEach(f => { const b = document.createElement('button'); b.className = 'bigbtn'; f.append(b); });
// Every board has a way back to the main screen. Games against bots are kept, and their clock waits.
document.querySelectorAll('.field').forEach(f => f.insertAdjacentHTML('afterbegin', '<button class="homebtn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500 1.500 12H5v9h5.500v-6h3v6H19v-9h3.500Z"/></svg>Home</button>'));
document.addEventListener('click', e => { if (e.target.closest('.homebtn')) location.hash = 'home'; });
const flipBig = () => { const on = !document.documentElement.classList.contains('big'); setPref('big', on ? '1' : '0'); bigBoard(on); scrollTo(0, 0); };
document.addEventListener('click', e => { if (e.target.closest('.bigbtn')) flipBig(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]') && document.documentElement.classList.contains('big')) flipBig(); });
document.addEventListener('keydown', e => { if (view !== 'add' || !rv?.g || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') step(rv.ply - 1); if (e.key === 'ArrowRight') step(rv.ply + 1); });
addEventListener('hashchange', () => { flushNote(); route(); });
// Tapping the menu item you are already on goes back to its first page.
$('top').addEventListener('click', e => { const a = e.target.closest('nav a'); if (a && a.hash === location.hash) { flushNote(); route(); } });
// Games against bots are saved after every move, so only a live game keeps you here.
$('catlink').addEventListener('click', e => { if (people?.playing() || arena?.playing()) { e.preventDefault(); toast('Finish your live game first.'); } else { flushNote(); if (club?.me && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); club.travel(e.currentTarget.href); } } });
addEventListener('resize', () => rv && graph());
setInterval(() => { if (tr?.stage === 'idle' && document.visibilityState === 'visible') refresh(); }, 30000);

/* ---------- play ---------- */
const puz = initFinds({ esc, lineHtml, source, get: id => finds.get(id), save: (id, f) => save('finds', id, f), back: () => location.hash = 'deck', bots: () => game.options(), playFrom, play: takeOver });
function takeOver(fen, bot, me, from, open, real) { if (bot) setPref('bot', bot); game.startFrom(fen, bot, me, from, open, real); location.hash = 'play'; if (view === 'play') game.show(); }
// from: the position before the last move, {fen, san, first}, to offer that as the start too. first: suggest it.
function playFrom(fen, me, from) {
  if (new Chess(fen).isGameOver()) { if (from) return playFrom(from.fen, me); return toast('The game is over in this position. Step back a move or two.'); }
  const d = $('dlg'); d.dataset.id = ''; d.innerHTML = `<h3>Practise from here</h3>${from ? `<label for="ostart">Start</label><select id="ostart"><option value="after">After ${esc(from.san)} (${sideName(side(fen))} to move)</option><option value="before" ${from.first ? 'selected' : ''}>Before ${esc(from.san)} (${sideName(side(from.fen))} to move)</option></select>` : `<p>${sideName(side(fen))} moves first.</p>`}<label for="obot" ${from ? 'style="margin-top:12px"' : ''}>Play against</label><select id="obot">${game.options()}</select><label for="ome" style="margin-top:12px">You play</label><select id="ome"><option value="w">White</option><option value="b" ${me === 'b' ? 'selected' : ''}>Black</option></select><div class="row"><button class="go" data-a="playon">Start</button><button data-a="closedlg">Cancel</button></div>`; d.dataset.fen = fen; d.dataset.before = from?.fen || ''; const last = $('obot').querySelector(`[value="${getPref('bot')}"]`); if (last) last.selected = true; d.showModal();
}
let game = null, booted = false, brought = null;
const setPref = (k, v) => { try { localStorage.setItem('bt-set:' + k, v); } catch {} }, getPref = k => { try { return localStorage.getItem('bt-set:' + k); } catch { return null; } };
bigBoard(getPref('big') === '1');
let people = null, arena = null, club = null, watch = null, fun = null, home = null; const reports = () => settings.reports();
$('rreport').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) rv?.rep?.click(b); });
// The K.O. finish, if it is switched on for this result.
const showKo = o => settings.ko(o.kind) ? ko({ ...o, volume: settings.talk().volume }) : Promise.resolve();
const settings = initSettings({ demo: k => { const b = as('ginger1', k === 'lose'); ko({ kind: k, face: game.face(b, 1), title: k === 'win' ? 'You win!' : 'You lose!', sub: k === 'win' ? `${b.name} is knocked out.` : `${b.name} wins by knockout.`, volume: settings.talk().volume }); }, get: getPref, set: setPref, changed: () => { refresh(); game.redraw(); people.redraw(); arena.redraw(); watch.redraw(); fun.redraw(); } });
const voices = initRecord({ esc, toast, volume: () => settings.talk().volume || .8 });
// Opening a game from a coach's button picks that coach, unless the game already has one.
const chosen = () => { const id = rv?.g?.id, want = getPref('coach') || 'ged', has = id && coachOf(id); if (!id) return; if (has && has !== want) toast(`${coaches.find(b => b.id === has)?.name} is already the coach for this game.`); keepCoach(id, want); drawCoach(); };
// told: the game has just had its report, so the review doesn't repeat it.
const reviewGame = (pgn, me) => { openGame(head(pgn)); if (!rv) return; rv.told = true; chosen(); if (rv.me !== me) { rv.me = me; drawHead(); drawEdit(); drawReview(); scan(); } };
const replay = initReplay({ esc, toast, options: () => game.options(), last: () => getPref('bot'), get: () => location.hash = 'add', play: (fen, bot, me, real) => takeOver(fen, bot, me, null, null, real), games: () => allGames().map(g => ({ ...g, me: mine(g), info: [outcome(g), fmtDate(g.date), g.opening].filter(Boolean).join(', ') })) });
game = initPlay({ moved: () => { if (/^#(coach|online)$/.test(location.hash)) history.replaceState(null, '', '#play'); marks(); }, replay: () => replay.open(), ko: showKo, recs: () => getPref('recs') !== '0', setRecs: v => setPref('recs', v ? '1' : '0'), reports, playFrom, analysing: () => !!rv?.g, people: () => people.panel(), duel: () => arena.html(), club: () => club.html(), clubTop: () => club.top(), connect: () => people.connect(), premoves: () => getPref('pre') !== '0', talk: () => settings.talk(), esc, toast, games: () => readKey(key('play')), save: (id, d) => save('play', id, d), clear: () => localStorage.removeItem(key('play')), current: () => readKey(key('playing')).id, setCurrent: id => { try { localStorage.setItem(key('playing'), JSON.stringify({ id })); } catch {} }, player: () => player, lineHtml, last: () => getPref('bot'), setLast: v => setPref('bot', v), go: v => location.hash = v,
  saveCard: (d, g, me) => { const id = cardId(d), old = cards.get(id); save('cards', id, makeCard(withSaved(d), g, me, old?.note || '', old)); },
  solved: id => { const f = finds.get(id); if (f) save('finds', id, { ...f, solved: true }); }, coach: () => getPref('coach') || 'ged', setCoach: v => setPref('coach', v), open: id => { const g = allGames().find(g => g.id === id); if (g) { openGame(g); chosen(); } },
  recent: () => allGames().sort((a, b) => stamp(b).localeCompare(stamp(a))).slice(0, 5).map(g => ({ id: g.id, white: g.white, black: g.black, info: [outcome(g), fmtDate(g.date), g.opening].filter(Boolean).join(', ') })),
  review: reviewGame });

/* ---------- real people ---------- */
fun = initFun({ esc, playFrom, talk: () => settings.talk(), face: (b, big) => game.face(b, big), get: () => readKey(key('fun')).me, put: d => save('fun', 'me', d), home: () => { fun.stop(); location.hash = 'deck'; if (view === 'deck') refresh(); }, seen: () => { try { return JSON.parse(getPref('seen')) || []; } catch { return []; } }, setSeen: l => setPref('seen', JSON.stringify(l)) });
$('funhome').addEventListener('click', e => { const b = e.target.closest('[data-fun]'); if (b) { fun.start(b.dataset.fun); location.hash = 'fun'; } });
home = initHome({ turns: () => arena?.turns() || 0, me: () => club?.chip() || '', tag: () => club?.tag || '', music: () => settings.music.on(), esc, el: $('home'), player: () => player, face: (b, big) => game.face(b, big), fun: () => fun.today(), due: () => eachDue().length, cards: () => cards.size, unfinished: () => game.unfinished(), games: () => allGames().length, go: v => location.hash = v, act: { me: () => { location.hash = 'online'; setTimeout(() => club.me ? $('club')?.scrollIntoView() : club.edit(), 60); }, daily: () => { fun.start('daily'); location.hash = 'fun'; }, replay: () => replay.open(), look: () => settings.open('look'), music: () => { settings.music.flip(); home.draw(); }, resume: id => { location.hash = 'play'; game.resume(id); } } });
people = initPeople({ busy: () => arena.on(), ko: showKo, reports, playFrom, esc, toast, premoves: () => getPref('pre') !== '0', panel: () => game.panel(), coaches: act => game.coachPick('l', act), setCoach: v => setPref('coach', v), review: reviewGame,
  show: () => { if (location.hash === '#live') route(); else location.hash = 'live'; scrollTo(0, 0); }, leave: () => { location.hash = 'online'; }, refreshGames: () => { location.hash = 'add'; refreshGames(); },
  // Everything that uses the engine stops when a game against a person begins.
  quiet: () => { stopScan(); if (rv) closeReview(); game.park(); if ($('dlg').open) $('dlg').close(); engine.stopAll(); } });
club = initClub({ esc, toast, arena: () => arena, changed: () => home.draw(), open: () => { if (location.hash !== '#online') location.hash = 'online'; } });
arena = initArena({ club, ko: showKo, reports, playFrom, esc, toast, player: () => player, premoves: () => getPref('pre') !== '0', options: () => game.options(), coaches: act => game.coachPick('q', act), setCoach: v => setPref('coach', v), review: reviewGame, busy: () => people.playing(), changed: () => home.draw(),
  bot: (id, ms) => { game.startClock(id, ms); location.hash = 'play'; }, show: () => { if (location.hash === '#match') route(); else location.hash = 'match'; scrollTo(0, 0); }, leave: () => { if (location.hash === '#online') route(); else location.hash = 'online'; },
  quiet: () => { stopScan(); if (rv) closeReview(); game.park(); if ($('dlg').open) $('dlg').close(); engine.stopAll(); } });
watch = initWatch({ ko: showKo, esc, face: (b, big) => game.face(b, big), options: () => game.options(), coachPick: (a, b) => game.coachPick(a, b), setCoach: v => setPref('coach', v), review: reviewGame, playFrom, talk: () => settings.talk(), blocked: () => people.playing() || arena.on() || liveNow(), back: () => location.hash = 'play', get: getPref, set: setPref });
const openings = initOpenings({ last: () => getPref('bot'), esc, toast, bots: () => game.options(), play: takeOver, playFrom, blocked: () => people.playing() || arena.on() || liveNow() });
engine.blocked = () => people.playing() || arena.on() || liveNow();

/* ---------- start ---------- */
const back = people.returned(), linked = new URLSearchParams(location.search).get('player'); let last = ''; try { last = localStorage.getItem('bt:last') || ''; } catch {}
settings.use(); setPlayer(linked || last); loadDeck(); game.load();
if (back) history.replaceState(null, '', location.pathname + location.search + '#online'); route(); if (player) getGames(player); sync(); if (people.wasLive()) people.connect(); arena.boot(); booted = true; club.boot(brought);
