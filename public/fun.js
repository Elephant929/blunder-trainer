// Fun puzzles: short ones from other people's games. Five a day, endless play, a two-minute rush, and the ones you missed.
import { Chess } from './chess.js';
import { Board } from './board.js';
import { play, side } from './analysis.js';
import { BOTS } from './bots.js';
import { lineFor, speak, hush } from './voices.js';
import { chime } from './sound.js';
const $ = id => document.getElementById(id), GREEN = '#0b8a5d', wait = ms => new Promise(r => setTimeout(r, ms)), DAILY = 5, RUSH = 120;
const KIND = {
  m1: ['Checkmate in one', 'One move ends it. Find it!'], m2: ['Checkmate in two', 'Two moves and the king is done.'], fork: ['Two for one', 'Attack two things at once.'], pin: ['Stuck!', 'A piece is stuck. Use that.'], skew: ['Right through', 'Chase one piece and win the one behind it.'],
  disc: ['Surprise from behind', 'Move one piece and let another one strike.'], sac: ['Give to get', 'Let something go. It is worth it.'], trap: ['Nowhere to run', 'Trap a piece.'], free: ['Free lunch', 'Something is there for the taking.'], promo: ['Little pawn, big dream', 'A pawn wants to be a queen.'], pull: ['Pull it away', 'Get the defender out of the way.'], win: ['Win something', 'One move wins big. Which one?']
};
const FROM = { l: 'From a game on Lichess', g: 'From a GothamChess game on Chess.com', s: 'From a streamer’s game on Chess.com', b: 'From a game between players rated about 500' };
const COMBO = { 3: 'Triple!', 5: 'On fire!', 8: 'Unstoppable!', 12: 'Legendary!', 20: 'Are you a computer?' };
const themes = [['mateIn1', 'm1'], ['mateIn2', 'm2'], ['fork', 'fork'], ['skewer', 'skew'], ['doubleCheck', 'disc'], ['discoveredAttack', 'disc'], ['trappedPiece', 'trap'], ['sacrifice', 'sac'], ['pin', 'pin'], ['promotion', 'promo'], ['deflection', 'pull'], ['hangingPiece', 'free']];
// The puzzle in what Lichess sends: the position after a number of moves, and the moves that solve it.
export function fromLichess(x) {
  const c = new Chess(), l = x.game.pgn.split(' ').slice(0, x.puzzle.initialPly + 1); let m; for (const s of l) m = c.move(s);
  return { id: x.puzzle.id, fen: c.fen(), sol: x.puzzle.solution, r: x.puzzle.rating, k: themes.find(([t]) => x.puzzle.themes.includes(t))?.[1] || 'win', src: 'l', last: m.from + m.to };
}
const dayNo = (d = new Date()) => Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5);
let pack = null, loading = null;
const load = () => pack ? Promise.resolve(pack) : loading ??= fetch('puzzles.json').then(r => r.ok ? r.json() : Promise.reject(Error('Could not load the puzzles.'))).then(l => pack = l.map(([id, fen, sol, r, k, src, last]) => ({ id, fen, sol: sol.split(' '), r, k, src, last }))).finally(() => loading = null);
// Five for each day, the same for everyone: a warm-up, a beginners' game, a GothamChess game, a streamer's game or a trick, and a harder last one.
export function dailyFive(l, n) {
  const slots = [p => p.k === 'm1' && p.r < 900, p => p.src === 'b' && p.k !== 'm1', p => p.src === 'g', p => n % 2 ? p.src === 's' : /sac|trap|disc|promo|pull/.test(p.k) && p.r < 1300, p => p.src === 'l' && p.r >= 1200 && p.r < 1600 && p.sol.length === 3], out = [];
  for (const f of slots) { let c = l.filter(p => f(p) && !out.includes(p)); if (!c.length) c = l.filter(p => !out.includes(p)); out.push(c[(n * 7919) % c.length]); } return out;
}
// app: {esc, get() the saved progress, put(d), talk(), face(bot, big), go(hash), home(), seen(), setSeen(l)}
export function initFun(app) {
  const { esc } = app, board = new Board($('nb'), onTry); let s = null; // s: {mode, list, i, p, at, stage, missed, hint, combo, host, say, got, lives, end}
  const me = () => side(s.p.fen) === 'w' ? 'White' : 'Black', D = () => ({ level: 700, days: 0, best: 0, solved: 0, rush: 0, missed: [], ...app.get() }), put = o => app.put({ ...D(), ...o });
  const today = d => d.day === dayNo() ? d.stars || [] : [], streak = d => d.lastDone >= dayNo() - 1 ? d.days : 0;
  function menu() {
    const d = D(), st = today(d), k = streak(d), done = st.length >= DAILY;
    return `<div class="daily ${done ? 'done' : ''}"><div><h3>${done ? 'Today’s five are done!' : 'Today’s five'}</h3><p>${done ? 'New ones tomorrow. Keep going below for as long as you like.' : st.length ? 'You are part way through. Finish them to keep your streak.' : 'Five quick puzzles, new every day.'}</p><p class="stars" role="img" aria-label="${st.length} of ${DAILY} done">${[...Array(DAILY)].map((_, i) => `<span class="${st[i] === 1 ? 'gold' : st[i] === 0 ? 'grey' : ''}">★</span>`).join('')}</p>${done ? '' : `<button class="go" data-fun="daily">${st.length ? 'Carry on' : 'Play'}</button>`}</div><div class="flame ${k ? 'on' : ''}"><b>${k}</b><small>day streak</small></div></div>
<div class="modes three">${[['endless', 'Endless', `As many as you like. ${d.solved ? `${d.solved} solved so far` : 'They grow with you'}`], ['rush', 'Two-minute rush', d.rush ? `Your best is ${d.rush}` : 'How many can you solve?'], ['again', `Try again (${d.missed.length})`, 'The ones you missed']].map(([m, t, x]) => `<button data-fun="${m}" ${m === 'again' && !d.missed.length ? 'disabled' : ''}>${t}<small>${x}</small></button>`).join('')}</div>`;
  }
  // The next one for endless play and the rush: not seen lately and close to the player's level.
  function choose(level) {
    const seen = new Set(app.seen()), old = s.p?.k; let l = pack.filter(p => !seen.has(p.id)); if (l.length < 40) { app.setSeen([...seen].slice(-200)); l = pack; }
    const near = [...l].sort((a, b) => Math.abs(a.r - level) - Math.abs(b.r - level)).slice(0, 40), mix = near.filter(p => p.k !== old), c = mix.length ? mix : near;
    if (near.filter(p => Math.abs(p.r - level) < 200).length < 15) more(level); return c[Math.floor(Math.random() * c.length)];
  }
  // When few are left near this level, a fresh batch comes straight from Lichess.
  let asked = 0;
  async function more(level) {
    if (Date.now() - asked < 60e3) return; asked = Date.now();
    try { const r = await fetch(`https://lichess.org/api/puzzle/batch/mix?nb=30&difficulty=${level < 1100 ? 'easiest' : level < 1400 ? 'easier' : level < 1700 ? 'normal' : 'harder'}`); if (!r.ok) return; const have = new Set(pack.map(p => p.id)); for (const x of (await r.json()).puzzles) if (!have.has(x.puzzle.id) && x.puzzle.solution.length < 4) try { pack.push(fromLichess(x)); } catch {} } catch {}
  }
  async function start(mode) {
    stop(); const x = s = { mode, i: -1, combo: 0, got: 0, stage: 'load', list: [], lives: 3, level: mode === 'rush' ? Math.min(700, D().level) : 0 }; $('np').innerHTML = '<p>Getting the puzzles…</p>';
    try { await load(); } catch (e) { if (s === x) $('np').innerHTML = `<p class="bad" role="alert">${esc(e.message)}</p><div class="row"><button data-n="retry">Try again</button><button data-n="home">All puzzles</button></div>`; return; } if (s !== x) return;
    const d = D(); if (mode === 'daily') { x.list = dailyFive(pack, dayNo()); x.i = today(d).length - 1; if (x.i >= DAILY - 1) x.i = -1; }
    if (mode === 'again') { x.list = d.missed.map(id => pack.find(p => p.id === id)).filter(Boolean).sort(() => Math.random() - .5).slice(0, 10); if (!x.list.length) { put({ missed: [] }); return app.home(); } }
    if (mode === 'rush') { x.end = Date.now() + RUSH * 1000; x.timer = setInterval(() => { if (s !== x) return; const t = $('ntime'); if (t) { t.textContent = clock(); t.classList.toggle('low', left() < 11); } if (left() <= 0) finish(); }, 250); }
    next();
  }
  const left = () => Math.max(0, Math.ceil((s.end - Date.now()) / 1000)), clock = () => `${Math.floor(left() / 60)}:${String(left() % 60).padStart(2, '0')}`;
  function next() {
    hush(); s.i++; const p = s.mode === 'endless' || s.mode === 'rush' ? choose(s.level || D().level) : s.list[s.i]; if (!p) return finish();
    app.setSeen([...app.seen().filter(x => x !== p.id), p.id].slice(-1500)); const cast = BOTS.filter(b => !b.retired && b.id !== s.host?.id); s.host = cast[Math.floor(Math.random() * cast.length)];
    Object.assign(s, { p, at: 0, fen: p.fen, stage: 'ask', missed: false, hint: false, say: '', last: p.last }); draw(); if (s.mode !== 'rush') scrollTo(0, 0);
  }
  function talk(when) { const t = app.talk(), l = lineFor(s.host.id, when, false); s.say = l; if (t.voice && s.mode !== 'rush') speak(s.host.id, l, { volume: t.volume }); }
  function draw(msg = '') {
    const p = s.p, flip = side(p.fen) === 'b', [t, about] = KIND[p.k], over = s.stage === 'done', rush = s.mode === 'rush';
    board.set({ fen: s.fen, flip, move: s.stage === 'ask', last: s.last, hint: s.hint && s.stage === 'ask' && p.sol[s.at].slice(0, 2), arrows: s.shown ? [[s.shown, GREEN]] : [] });
    const top = rush ? `<span class="nchip" id="ntime">${clock()}</span><span class="nchip">${s.got} solved</span><span class="nhearts" role="img" aria-label="${s.lives} lives left">${[0, 1, 2].map(i => `<i class="${i < s.lives ? '' : 'lost'}">♥</i>`).join('')}</span>` : `<span class="nchip">${s.mode === 'endless' ? `${s.got} solved` : `${s.i + 1} of ${s.list.length}`}</span>${s.combo > 1 ? `<span class="nchip hot">${s.combo} in a row</span>` : ''}`;
    $('np').innerHTML = `<div class="ntop">${top}</div><div class="nhost">${app.face(s.host, 1)}<p class="bubble">${esc(s.say || about)}</p></div><h2>${msg || esc(t)}</h2>${over ? '' : `<p><b>${me()} to move.</b>${s.at && s.stage === 'ask' ? ' Keep going, one more!' : ''}</p>`}
<div class="row">${over ? `<button class="go" data-n="next">${s.mode !== 'endless' && s.i + 1 >= s.list.length ? 'See how I did' : 'Next puzzle'}</button><button data-n="on">Play on from here</button>` : `<button data-n="hint" ${s.hint ? 'disabled' : ''}>Hint</button><button data-n="show">Show me</button>`}<button data-n="home">${s.mode === 'endless' || rush ? 'Stop' : 'All puzzles'}</button></div><p class="dim">${p.src === 'l' ? `<a href="https://lichess.org/training/${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${FROM.l}</a>` : FROM[p.src]}</p>`;
  }
  // Remembers a miss so the puzzle comes back, and lowers the level a little.
  function miss() { if (s.missed) return; s.missed = true; s.combo = 0; const d = D(); put({ missed: [...d.missed.filter(x => x !== s.p.id), s.p.id].slice(-100), level: Math.max(400, d.level - 30) }); }
  async function onTry(uci) {
    if (s?.stage !== 'ask') return; const x = s, p = s.p, q = play(s.fen, uci); if (!q) return;
    if (!q.mate && uci !== p.sol[s.at]) {
      s.stage = 'wait'; miss(); chime(false); board.set({ fen: q.fen, flip: side(p.fen) === 'b', last: uci }); $('nb').classList.add('shake'); talk('slip'); await wait(750); $('nb').classList.remove('shake'); if (s !== x || s.p !== p) return;
      if (s.mode === 'rush') { if (!--s.lives) return finish(); return next(); } s.stage = 'ask'; return draw('Not that one. Look again!');
    }
    s.fen = q.fen; s.last = uci; s.hint = false; s.at++;
    if (q.mate || s.at >= p.sol.length) return right();
    s.stage = 'wait'; draw('Yes!'); await wait(550); if (s !== x || s.p !== p) return; const r = p.sol[s.at++]; s.fen = play(s.fen, r).fen; s.last = r; if (s.at >= p.sol.length) return right(); s.stage = 'ask'; draw('Yes!');
  }
  function right() {
    const x = s, p = s.p, clean = !s.missed; s.stage = 'done'; s.got++; const d = D(), up = { solved: d.solved + 1 }; if (clean) { s.combo++; up.level = Math.min(2400, d.level + 20); up.missed = d.missed.filter(i => i !== p.id); if (s.level) s.level += 35; } s.shown = null;
    if (s.mode === 'daily') Object.assign(up, record(d, clean)); put(up); chime(true, s.combo); burst(s.combo); if (Math.random() < .7 || clean) talk('good');
    draw(COMBO[s.combo] || (clean ? ['Got it!', 'Boom!', 'Lovely!', 'Too easy!', 'That’s the one!'][Math.floor(Math.random() * 5)] : 'There it is!'));
    if (s.mode === 'rush') setTimeout(() => { if (s === x && s.p === p && s.stage === 'done') next(); }, 650); else $('np').querySelector('[data-n=next]').focus({ preventScroll: true });
  }
  // One star for each of today's five, gold when solved first time. The fifth one adds a day to the streak.
  function record(d, clean) { const st = [...today(d), clean ? 1 : 0].slice(0, DAILY), n = dayNo(), o = { day: n, stars: st }; if (st.length === DAILY && d.lastDone !== n) { o.days = d.lastDone === n - 1 ? d.days + 1 : 1; o.lastDone = n; o.best = Math.max(d.best, o.days); } return o; }
  async function show() {
    if (s.stage !== 'ask') return; const x = s, p = s.p; miss(); s.stage = 'wait'; for (let i = s.at; i < p.sol.length; i++) { s.fen = play(s.fen, p.sol[i]).fen; s.last = p.sol[i]; board.set({ fen: s.fen, flip: side(p.fen) === 'b', last: s.last }); await wait(700); if (s !== x || s.p !== p) return; }
    if (s.mode === 'rush') { if (!--s.lives) return finish(); return next(); } s.stage = 'done'; if (s.mode === 'daily') put(record(D(), false)); draw('That is how it goes');
  }
  function burst(n) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const e = document.createElement('div'); e.className = 'nburst'; e.innerHTML = [...Array(Math.min(34, 14 + n * 3))].map((_, i) => { const a = Math.random() * 6.283, r = 60 + Math.random() * 130; return `<i style="--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;--r:${Math.round(Math.random() * 500)}deg;color:${['#ffcb3d', '#ff5d5d', '#4fd1ff', '#6be38a'][i % 4]}">★</i>`; }).join(''); $('nb').append(e); setTimeout(() => e.remove(), 1000);
  }
  function finish() {
    clearInterval(s.timer); const d = D(), m = s.mode; s.stage = 'over'; board.set({ fen: s.fen || new Chess().fen(), flip: s.p && side(s.p.fen) === 'b' }); let h;
    if (m === 'daily') { const st = today(d), g = st.filter(Boolean).length, k = streak(d); h = `<h2>${g === DAILY ? 'Perfect day!' : g > 2 ? 'Well played!' : 'All five done!'}</h2><p class="stars big" role="img" aria-label="${g} of ${DAILY} first time">${st.map(x => `<span class="${x ? 'gold' : 'grey'}">★</span>`).join('')}</p><p><b>${k} day${k === 1 ? '' : 's'} in a row.</b> ${k > 1 && k === d.best ? 'That is your best yet! ' : ''}Come back tomorrow for five new ones.</p>`; burst(12); }
    else if (m === 'rush') { const top = s.got > d.rush; if (top) { put({ rush: s.got }); burst(12); } h = `<h2>${top ? 'New record!' : s.lives ? 'Time is up!' : 'Out of lives!'}</h2><p>You solved <b>${s.got}</b>. ${top ? '' : `Your best is ${d.rush}.`}</p>`; }
    else h = `<h2>${d.missed.length ? 'Good practice!' : 'All cleared!'}</h2><p>${d.missed.length ? `${d.missed.length} still to beat.` : 'You have beaten every puzzle you once missed.'}</p>`;
    s.host ||= BOTS[0]; talk('lose'); $('np').innerHTML = `<div class="nhost">${app.face(s.host, 1)}<p class="bubble">${esc(s.say)}</p></div>${h}<div class="row">${m === 'rush' ? '<button class="go" data-n="retry">Go again</button><button data-n="endless">Endless puzzles</button>' : '<button class="go" data-n="endless">Keep going</button><button data-n="rush">Two-minute rush</button>'}<button data-n="home">All puzzles</button></div>`; if (m !== 'rush') chime(true, 6);
  }
  function stop() { if (s) clearInterval(s.timer); s = null; hush(); }
  const acts = { next, home: () => app.home(), hint: () => { s.hint = true; miss(); draw(); }, show, retry: () => start(s.mode), endless: () => start('endless'), rush: () => start('rush'), on: () => app.playFrom(s.fen, side(s.p.fen)) };
  $('np').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && s) acts[b.dataset.n](); });
  return { today: () => { const d = D(), st = today(d); return { stars: st, of: DAILY, streak: streak(d) }; }, menu, start, stop, active: () => !!s, redraw: () => { if (s?.p && /ask|done/.test(s.stage)) draw(); } };
}
