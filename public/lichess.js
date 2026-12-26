// Playing real people through Lichess's Board API. Lichess forbids computer help, so the engine is off for the whole game.
import { Chess } from './chess.js';
import { Board } from './board.js';
import { newReport } from './report.js';
const HOST = 'https://lichess.org', CLIENT = 'blunder-trainer', SCOPES = 'board:play challenge:read challenge:write', $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get: k => { try { return localStorage.getItem('bt-lichess:' + k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('bt-lichess:' + k) : localStorage.setItem('bt-lichess:' + k, v); } catch {} } };
const form = o => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])), standard = v => !v || v === 'standard' || v === 'fromPosition';
const TIMES = [['10+0', '10 minutes'], ['10+5', '10 minutes + 5 seconds a move'], ['15+10', '15 minutes + 10 seconds a move'], ['30+0', '30 minutes'], ['5+3', '5 minutes + 3 seconds (friends only)']];
// True while a live game is on, in this tab or another one.
export const liveNow = () => +store.get('live') > Date.now();

// app: {esc, toast, premoves, show(), panel(), review(pgn, me), quiet(), refreshGames, asleep}
export function initPeople(app) {
  let rep = null, peek = null; // the report on the finished game, and the move from it shown on the board
  const { esc } = app, board = new Board($('lb'), onMove); let token = store.get('token'), me = null, busy = '', seek = null, events = null, listening = null, expecting = false, time = '10+0', rated = false, G = null, lock = null, name = '';
  const incoming = new Map(), others = new Map(), playing = () => !!G && !G.over;

  /* ----- talking to Lichess ----- */
  async function call(path, { method = 'GET', body, signal } = {}) {
    let r; try { r = await fetch(HOST + path, { method, signal, body: body && form(body), headers: token ? { Authorization: 'Bearer ' + token } : {} }); } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('Lichess could not be reached. Check your connection.'); }
    if (r.status === 401 && token) { signedOut(); throw new Error('Your Lichess sign-in has ended. Sign in again.'); }
    if (r.status === 429) throw Object.assign(new Error('Lichess asked us to slow down. Try again in a minute.'), { slow: true });
    if (!r.ok) { let t = ''; try { const j = await r.json(); t = typeof j.error === 'string' ? j.error : j.error ? Object.values(j.error).flat().join(' ') : j.error_description || ''; } catch {} throw Object.assign(new Error(t || `Lichess answered with an error (${r.status}).`), { status: r.status }); }
    return r;
  }
  const post = (path, body) => call(path, { method: 'POST', body }), act = p => p.catch(e => app.toast(e.message));
  // One JSON value a line. Lichess sends a blank line every few seconds, so a long silence means the connection is dead.
  async function stream(path, onLine, ctl, opt = {}) {
    let last = Date.now(); const dog = setInterval(() => { if (Date.now() - last > 25000) ctl.abort(); }, 3000);
    try {
      const r = await call(path, { ...opt, signal: ctl.signal }), rd = r.body.getReader(), dec = new TextDecoder(); let b = '';
      for (;;) { const { value, done } = await rd.read(); last = Date.now(); b += dec.decode(value, { stream: !done }); const ls = b.split('\n'); b = done ? '' : ls.pop(); for (const l of ls) if (l.trim()) onLine(JSON.parse(l)); if (done) return; }
    } finally { clearInterval(dog); }
  }

  /* ----- sign-in: OAuth with PKCE, so no password or secret passes through this site ----- */
  const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), rnd = () => b64(crypto.getRandomValues(new Uint8Array(32))), home = () => location.origin + '/';
  async function signIn() {
    const verifier = rnd(), state = rnd(); store.set('pkce', JSON.stringify({ verifier, state }));
    const code = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    location.href = HOST + '/oauth?' + form({ response_type: 'code', client_id: CLIENT, redirect_uri: home(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: code, state });
  }
  // Back from Lichess. Returns true when this page load is the end of a sign-in.
  function returned() {
    const q = new URLSearchParams(location.search); if (!q.has('state') || !(q.has('code') || q.has('error'))) return false;
    history.replaceState(null, '', '/#play'); let s = null; try { s = JSON.parse(store.get('pkce')); } catch {} store.set('pkce', null);
    if (q.has('error')) { setTimeout(() => app.toast('Sign-in was cancelled.')); return true; }
    if (!s || s.state !== q.get('state')) { setTimeout(() => app.toast('That sign-in did not match. Try again.')); return true; }
    busy = 'Signing you in…';
    post('/api/token', { grant_type: 'authorization_code', code: q.get('code'), code_verifier: s.verifier, redirect_uri: home(), client_id: CLIENT }).then(r => r.json()).then(r => { token = r.access_token; store.set('token', token); }).catch(e => app.toast(e.message)).finally(() => { busy = ''; connect(); });
    return true;
  }
  function signedOut() { token = me = null; store.set('token', null); events?.abort(); listening = null; stopSeek(); incoming.clear(); others.clear(); if (G) { G.closed = true; G.ctl?.abort(); G = null; free(); } app.panel(); }
  async function signOut() { try { await call('/api/token', { method: 'DELETE' }); } catch {} signedOut(); }
  async function connect() {
    if (!token || busy) return app.panel(); if (listening) return; const mine = listening = {}; busy = 'Connecting to Lichess…'; app.panel();
    while (token && !me && listening === mine) { try { me = await (await call('/api/account')).json(); } catch (e) { if (!token) { busy = ''; app.toast(e.message); return app.panel(); } busy = 'Lichess could not be reached. Trying again…'; app.panel(); await wait(e.slow ? 60000 : 5000); } }
    busy = ''; app.panel(); let back = 1000;
    while (token && listening === mine) {
      const t = Date.now(); events = new AbortController(); try { await stream('/api/stream/event', onEvent, events); } catch (e) { if (e.slow) back = 60000; }
      if (Date.now() - t > 20000) back = 1000; await wait(back); back = Math.min(back * 2, 60000);
    }
  }
  function onEvent(e) {
    const id = e.game?.gameId || e.game?.id;
    if (e.type === 'gameStart') { const ok = standard(e.game.variant?.key) && e.game.compat?.board !== false && e.game.speed !== 'correspondence'; if (ok && !playing()) { stopSeek(); return open(id); } if (G?.id !== id) others.set(id, e.game); if (expecting && !ok) stopSeek(); }
    else if (e.type === 'gameFinish') others.delete(id);
    else if (e.type === 'challenge') { if (e.challenge.challenger?.id !== me.id) incoming.set(e.challenge.id, e.challenge); }
    else if (e.type === 'challengeCanceled') incoming.delete(e.challenge.id);
    else if (e.type === 'challengeDeclined') { stopSeek(); app.toast(e.challenge.declineReason || 'Your challenge was declined.'); }
    app.panel();
  }

  /* ----- finding a game ----- */
  const clock = () => { const [m, i] = time.split('+').map(Number); return { m, i }; };
  function stopSeek() { const s = seek; seek = null; expecting = false; if (s) { s.done = true; s.abort(); } }
  async function hunt(label, path, body) {
    stopSeek(); const s = new AbortController(); s.label = label; seek = s; expecting = true; app.panel();
    try { await stream(path, l => { const id = l.id || l.challenge?.id; if (id) s.chal = id; if (l.done === 'declined') app.toast('Your challenge was declined.'); }, s, { method: 'POST', body }); if (seek === s) await wait(3000); }
    catch (e) { if (!s.done) app.toast(e.name === 'AbortError' ? 'The connection dropped. Try again.' : e.message); }
    if (seek === s) { seek = null; expecting = false; app.panel(); }
  }
  function find() { const { m, i } = clock(); if (m * 60 + i * 40 < 480) return app.toast('Lichess allows only 10 minutes or longer against strangers here.'); hunt('Looking for an opponent…', '/api/board/seek', { rated, time: m, increment: i }); }
  function friend(who) { const { m, i } = clock(); hunt(`Waiting for ${who} to accept…`, '/api/challenge/' + encodeURIComponent(who), { rated, keepAliveStream: true, 'clock.limit': m * 60, 'clock.increment': i }); }
  function cancel() { const id = seek?.chal; stopSeek(); if (id) act(post(`/api/challenge/${id}/cancel`)); app.panel(); }

  /* ----- a live game ----- */
  const chess = () => { const c = new Chess(G.fen), l = G.pending && G.moves.length === G.at ? [...G.moves, G.pending] : G.moves; for (let u of l) { if (/^e[18][ah][18]$/.test(u) && u[1] === u[3] && c.get(u.slice(0, 2))?.type === 'k') u = u.slice(0, 2) + (u[2] === 'h' ? 'g' : 'c') + u[3]; c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } return c; };
  const hold = () => { if (playing()) store.set('live', Date.now() + 60000); };
  setInterval(() => { if (!G) return; hold(); drawClocks(); }, 1000); setInterval(() => { if (playing() && G.clock && !$('v-live').hidden) drawClocks(); }, 200);
  const awake = async () => { try { if (playing() && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch {} }; document.addEventListener('visibilitychange', awake);
  function free() { store.set('live', null); lock?.release?.().catch(() => {}); lock = null; }
  async function open(id) {
    if (G?.id === id && !G.over) return; if (G) { G.closed = true; G.ctl?.abort(); }
    const g = G = { id, moves: [], names: {}, st: {}, my: 'w', path: `/api/board/game/${id}/` }; others.delete(id); noReport(); hold(); awake(); app.quiet(); app.show(); draw(); let back = 800;
    while (!g.closed && !g.over && token) {
      g.ctl = new AbortController(); const t = Date.now(); try { await stream(`/api/board/game/stream/${id}`, l => G === g && line(l), g.ctl); } catch (e) { if (e.status === 404) { g.closed = true; if (G === g) { G = null; free(); app.toast('That game is no longer there.'); app.leave(); } return; } if (e.slow) back = 60000; }
      if (g.over || g.closed) return; g.live = false; if (G === g) draw(); if (Date.now() - t > 20000) back = 800; await wait(back); back = Math.min(back * 2, 15000);
    }
  }
  function line(l) {
    if (l.type === 'gameFull') {
      const nm = p => p.aiLevel ? `Lichess computer, level ${p.aiLevel}` : `${p.title ? p.title + ' ' : ''}${p.name || 'Anonymous'}${p.rating ? ` (${p.rating}${p.provisional ? '?' : ''})` : ''}`;
      G.my = l.white.id === me.id ? 'w' : 'b'; G.fen = l.initialFen && l.initialFen !== 'startpos' ? l.initialFen : undefined; G.names = { w: nm(l.white), b: nm(l.black) }; G.plain = { w: l.white.name || nm(l.white), b: l.black.name || nm(l.black) }; G.elo = { w: l.white.rating, b: l.black.rating }; G.timed = !!l.clock; G.start = l.createdAt || Date.now(); G.live = true; state(l.state);
    } else if (l.type === 'gameState') state(l);
    else if (l.type === 'opponentGone') { G.gone = l.gone ? Date.now() + (l.claimWinInSeconds || 0) * 1000 : null; draw(); if (l.gone) { const g = G; setTimeout(() => G === g && draw(), (l.claimWinInSeconds || 0) * 1000 + 200); } }
  }
  function state(s) {
    const g = G, was = g.st?.status, l = s.moves ? s.moves.split(' ') : [], grew = l.length > g.moves.length; if (l.length !== g.moves.length || l.length !== g.at) if (g.pending && l.length !== g.at) g.pending = null; if (l.length !== g.moves.length) g.sure = false;
    g.moves = l; g.st = s; g.clock = g.timed ? { w: s.wtime, b: s.btime, at: performance.now() } : null;
    if (!['created', 'started'].includes(s.status)) {
      const won = s.winner && s.winner[0] === g.my, why = { mate: 'Checkmate.', resign: won ? 'Your opponent resigned.' : 'You resigned.', outoftime: 'Time ran out.', timeout: 'A player left.', stalemate: 'Stalemate.', aborted: 'The game was called off.', noStart: 'The game never started.', cheat: 'Lichess stopped the game.' }[s.status] || '';
      g.over = /aborted|noStart/.test(s.status) ? why : `${why} ${s.winner ? won ? 'You win!' : 'You lost this one.' : 'It is a draw.'}`.trim(); g.result = s.winner ? s.winner === 'white' ? '1-0' : '0-1' : /aborted|noStart/.test(s.status) ? '*' : '1/2-1/2'; g.pre = null; free(); g.ctl?.abort(); app.panel(); draw();
      if (was === 'started' && s.winner && (won || s.status !== 'resign')) app.ko({ kind: won ? 'win' : 'lose', title: won ? 'You win!' : 'You lose!', sub: why }); return;
    }
    if (g.pre && grew) { const c = chess(); if (c.turn() === g.my) { const m = c.moves({ verbose: true }).find(m => m.from + m.to === g.pre && (!m.promotion || m.promotion === 'q')); g.pre = null; if (m) return send(m.from + m.to + (m.promotion || '')); app.toast('Your premove was no longer possible.'); } }
    draw();
  }
  async function send(u) {
    const g = G; g.pending = u; g.at = g.moves.length; g.sure = false; draw();
    try { await post(g.path + 'move/' + u); } catch (e) { if (G !== g || g.pending !== u) return; g.pending = null; app.toast('That move did not go through. ' + e.message); g.ctl?.abort(); draw(); }
  }
  function onMove(u) { const c = chess(); if (c.turn() === G.my) send(u); else { G.pre = u; draw(); } }
  board.onCancel = () => { G.pre = null; draw(); };
  function drawClocks() {
    for (const [el, s] of [['lt', G.my === 'w' ? 'b' : 'w'], ['lm', G.my]]) {
      const c = G.clock, e = $(el).lastElementChild; if (!c) { e.textContent = ''; continue; } const run = !G.over && G.moves.length > 1 && G.turn === s, ms = Math.max(0, c[s] - (run ? performance.now() - c.at : 0)), t = Math.ceil(ms / 1000);
      e.textContent = ms < 10000 ? (ms / 1000).toFixed(1) : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; e.className = 'clock' + (run ? ' on' : '') + (ms < 30000 && !G.over ? ' low' : '');
    }
  }
  const noReport = () => { rep?.stop(); rep = peek = null; };
  // Made only once the game is over, when Lichess allows the engine again.
  function report() {
    if (rep || !G?.over || G.result === '*' || G.moves.length < 2) return rep; const x = G, c = new Chess(x.fen), pos = [{ fen: c.fen() }], their = x.my === 'w' ? 'b' : 'w';
    for (const u of x.moves) { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); pos.push({ fen: c.fen(), uci: u, san: m.san }); }
    rep = newReport({ pos, me: x.my, opp: { name: x.plain[their], elo: x.elo?.[their] }, res: x.result === '1/2-1/2' ? .5 : (x.result === '1-0') === (x.my === 'w') ? 1 : 0 }, { esc, live: () => G === x, practise: app.playFrom, draw: () => G === x && draw(), show: (i, uci, kind) => { peek = i == null ? null : { fen: pos[i].fen, uci, kind }; draw(); if (peek) scrollTo({ top: 0, behavior: 'smooth' }); } });
    if (app.reports()) setTimeout(() => G === x && rep?.run()); return rep;
  }
  function draw() {
    if (!G) return; const g = G, c = chess(), their = g.my === 'w' ? 'b' : 'w', l = c.history({ verbose: true }), last = l.at(-1); G.turn = c.turn();
    const mine = c.turn() === g.my, on = g.live && !g.over;
    if (g.over && peek) board.set({ fen: peek.fen, flip: g.my === 'b', arrows: [[peek.uci, '#0b8a5d']] }); else board.set({ fen: c.fen(), flip: g.my === 'b', last: last && last.from + last.to, move: on && mine && !g.pending, pre: on && !mine && app.premoves() && g.my, premove: g.pre });
    $('lt').firstElementChild.textContent = g.names[their] || 'Connecting…'; $('lm').firstElementChild.textContent = g.names[g.my] || ''; drawClocks();
    const b = (k, t, cls = '') => `<button data-l="${k}" class="${cls}">${t}</button>`, s = g.st, name = { w: 'w', b: 'b' }[their]; let h;
    if (g.over) h = `${rep?.note() || ''}<h2>${esc(g.over)}</h2><div class="row">${b('done', 'Play again', 'go')}</div>${report()?.html() || ''}${g.moves.length > 1 ? app.coaches('analyse') : ''}`;
    else {
      const note = s[name + 'draw'] ? 'Your opponent offers a draw.' : s[name + 'takeback'] ? 'Your opponent asks to take a move back.' : '';
      h = `<h2>${!g.live ? 'Connecting…' : mine ? 'Your move' : 'Their move'}</h2>${c.isCheck() ? '<p><b>Check!</b></p>' : ''}${note ? `<p><b>${note}</b></p>` : ''}<div class="row">${g.pre ? b('unpre', 'Cancel premove', 'go') : ''}${g.gone && Date.now() >= g.gone ? b('claim', 'Claim the win', 'go') : ''}${s[name + 'draw'] ? b('drawyes', 'Accept draw', 'go') + b('drawno', 'Decline') : ''}${s[name + 'takeback'] ? b('backyes', 'Allow it') + b('backno', 'Refuse') : ''}${!g.live ? '' : g.moves.length < 2 ? b('abort', 'Call the game off') : b('resign', g.sure ? 'Tap again to resign' : 'Resign') + (s[name + 'draw'] ? '' : b('offer', 'Offer a draw'))}</div>`;
    }
    const f = +(g.fen?.split(' ')[5] || 1), off = g.fen?.split(' ')[1] === 'b' ? 1 : 0;
    $('lp').innerHTML = h + (l.length ? `<p class="moves">${l.map((m, i) => { const k = i + off; return `${k % 2 ? i ? '' : `<span class="no">${f}...</span>` : `<span class="no">${f + k / 2}.</span>`}<span class="mv">${esc(m.san)}</span> `; }).join('')}</p>` : '') + (g.over ? '' : '<p class="dim">Coaches, hints and move ratings are off until the game ends, because Lichess doesn’t allow computer help.</p>');
  }
  function pgn() {
    const g = G, c = chess(), d = new Date(g.start).toISOString(), f = +(g.fen?.split(' ')[5] || 1), off = g.fen?.split(' ')[1] === 'b' ? 1 : 0, clean = s => s.replace(/["\\\]]/g, '');
    return `[Event "Lichess game"]\n[Site "https://lichess.org/${g.id}"]\n[White "${clean(g.plain.w)}"]\n[Black "${clean(g.plain.b)}"]\n[Result "${g.result}"]\n${['w', 'b'].map(s => g.elo?.[s] ? `[${s === 'w' ? 'White' : 'Black'}Elo "${g.elo[s]}"]\n` : '').join('')}[UTCDate "${d.slice(0, 10).replace(/-/g, '.')}"]\n[UTCTime "${d.slice(11, 19)}"]\n${g.fen ? `[SetUp "1"]\n[FEN "${g.fen}"]\n` : ''}\n${c.history().map((m, i) => { const k = i + off; return (k % 2 ? i ? '' : f + '... ' : f + k / 2 + '. ') + m; }).join(' ')} ${g.result}`;
  }

  /* ----- the "Play real people" screen ----- */
  function panel() {
    const site = `<div class="how one"><div><h3>Play on Chess.com</h3><p>Chess.com doesn’t let other apps play moves, so this opens their site. When you finish, come back and refresh to bring the game in.</p><div class="row"><a class="btn" href="https://www.chess.com/play/online" target="_blank" rel="noopener">Open Chess.com</a><button data-l="refresh">Refresh my games</button></div></div></div>`;
    if (busy) return `<p role="status">${esc(busy)}</p>${site}`;
    if (!me) return `<h3>Play on Lichess</h3><p>Play real people right here, on your own Lichess account. It is free, and this site never sees your password. There is no chat.</p><div class="row"><button class="go" data-l="signin">Sign in with Lichess</button><a class="btn" href="https://lichess.org/signup" target="_blank" rel="noopener">Create an account</a></div>${site}`;
    const who = c => esc(`${c.challenger?.name || 'Someone'}${c.challenger?.rating ? ` (${c.challenger.rating})` : ''}`);
    return `<div class="row"><b style="flex:1">${esc(me.username)} on Lichess</b><button data-l="signout">Sign out</button></div>${playing() ? '<div class="row"><button class="go" data-l="resume">Go to your game</button></div>' : ''}
${[...incoming.values()].map(c => `<div class="advice"><p><b>${who(c)} challenges you.</b> ${esc(c.timeControl?.show || c.speed || '')}, ${c.rated ? 'rated' : 'casual'}${standard(c.variant?.key) ? '' : ', ' + esc(c.variant.name)}</p><p class="row" style="margin:0">${standard(c.variant?.key) && c.speed !== 'correspondence' ? `<button class="go" data-l="accept" data-id="${esc(c.id)}">Accept</button>` : ''}<button data-l="decline" data-id="${esc(c.id)}">Decline</button></p></div>`).join('')}
${others.size ? `<p>You also have ${others.size === 1 ? 'a game' : others.size + ' games'} to play on <a href="https://lichess.org" target="_blank" rel="noopener">Lichess itself</a>.</p>` : ''}
${seek ? `<h3 role="status">${esc(seek.label)}</h3><p>Keep this page open. The game starts by itself.</p><div class="row"><button data-l="cancel">Cancel</button></div>` : `<label for="ltime">Time for each player</label><select id="ltime">${TIMES.map(([v, t]) => `<option value="${v}" ${v === time ? 'selected' : ''}>${t}</option>`).join('')}</select><label class="check"><input type="checkbox" id="lrated" ${rated ? 'checked' : ''}> Rated game</label><div class="row"><button class="go" data-l="find">Find an opponent</button></div><form id="lfriend"><label for="lname">Or challenge a friend on Lichess</label><div class="row"><input id="lname" placeholder="Lichess username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" value="${esc(name)}"><button>Challenge</button></div></form>`}${site}`;
  }
  const g1 = p => act(post(G.path + p)), acts = {
    signin: signIn, signout: () => playing() ? app.toast('Finish your game first.') : signOut(), find, cancel, resume: () => app.show(), refresh: app.refreshGames,
    accept: b => { if (playing()) return app.toast('Finish your game first.'); incoming.delete(b.dataset.id); expecting = true; act(post(`/api/challenge/${b.dataset.id}/accept`)); app.panel(); }, decline: b => { incoming.delete(b.dataset.id); act(post(`/api/challenge/${b.dataset.id}/decline`)); app.panel(); },
    unpre: () => board.onCancel(), claim: () => g1('claim-victory'), drawyes: () => g1('draw/yes'), drawno: () => g1('draw/no'), backyes: () => g1('takeback/yes'), backno: () => g1('takeback/no'), abort: () => g1('abort'), offer: () => act(post(G.path + 'draw/yes').then(() => app.toast('Draw offered.'))),
    resign: () => { if (!G.sure) { G.sure = true; return draw(); } g1('resign'); }, analyse: e => { app.setCoach(e.dataset.c); app.review(pgn(), G.my); }, done: () => { noReport(); G = null; app.leave(); }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) return acts[b.dataset.l](b); const r = e.target.closest('#lp [data-r]'); if (r) rep?.click(r); });
  document.addEventListener('change', e => { if (e.target.id === 'ltime') time = e.target.value; if (e.target.id === 'lrated') rated = e.target.checked; });
  document.addEventListener('input', e => { if (e.target.id === 'lname') name = e.target.value; });
  document.addEventListener('submit', e => { if (e.target.id !== 'lfriend') return; e.preventDefault(); const n = $('lname').value.trim(); if (n) friend(n); });
  return { panel, connect, returned, playing, has: () => !!G, redraw: draw, wasLive: () => !!token && liveNow() };
}
