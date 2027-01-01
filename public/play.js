// A full game against a bot or a coach, with every move of yours rated as you play it.
import { Chess } from './chess.js';
import { Board } from './board.js';
import P from './pieces.js';
import { engine, winPct } from './engine.js';
import { play, side, evalAt, analyse } from './analysis.js';
import { NAME } from './name.js';
import { advise, explain, ouch, judge } from './coaches.js';
import { KINDS, RATE, bookNames, isBad, isStart, lookCloser, mark, legend } from './kinds.js';
import { loadBook, locate, known } from './openings-book.js';
import { cat, uncle } from './cats.js';
import { person } from './people.js';
import { flag } from './flags.js';
import { newReport } from './report.js';
import { showClock } from './clock.js';
import { BOTS, LIVES, as, ratingOf, botMove, newForm } from './bots.js';
import { lineFor, speak, hush, chatty } from './voices.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));

// app: {esc, toast, key, player, lineHtml, showLine, saveCard, hasCard, review, go}
export function initPlay(app) {
  const { esc } = app; let g = null; // {bot, me, moves:[{uci,san,rate,better,why}], stage, over}
  const board = new Board($('pb'), onMove), chess = () => { const c = new Chess(g.fen); for (const m of g.moves) c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); return c; };
  const bot = () => as(g.bot, g.evil), live = x => g === x;
  // Explanations are kept for the last move only, so a long game stays small.
  const store = () => { settle(); if (g.moves.length || g.lives < LIVES) app.save(g.id, { clock: g.clock, lives: g.lives, evil: g.evil, fen: g.fen, from: g.from, open: g.open, real: g.real, helped: g.helped, form: g.form, bot: g.bot, me: g.me, over: g.over, start: g.start, at: Date.now(), moves: g.moves.map((m, i) => i < g.moves.length - 2 ? { uci: m.uci, san: m.san, rate: m.rate, loss: m.loss, saved: m.saved } : m) }); };
  const valid = s => { try { if (!BOTS.some(b => b.id === s.bot) || !/^[wb]$/.test(s.me) || !s.moves.every(m => !m.rate || RATE[m.rate])) return false; const c = new Chess(s.fen); for (const m of s.moves) c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); return true; } catch { return false; } };
  // An optional clock, {ms, w, b}. It starts after the first move and runs while someone has to move, not while a move is rated or explained.
  const mover = () => (g.moves.length + off(g)) % 2 ? 'b' : 'w', runs = () => g.clock && !$('v-play').hidden && !g.over && !g.err && g.moves.length && /^(you|bot)$/.test(g.stage) ? mover() : null, clockOf = s => g.clock[s] - (g.run === s ? performance.now() - g.tick : 0);
  function settle() { if (!g?.clock) return; if (g.run) g.clock[g.run] = Math.max(0, clockOf(g.run)); g.run = runs(); g.tick = performance.now(); }
  function drawClocks() {
    for (const id of ['pt', 'pm']) $(id).hidden = !g?.clock; if (!g?.clock) return;
    for (const [id, s] of [['pt', g.me === 'w' ? 'b' : 'w'], ['pm', g.me]]) { $(id).firstElementChild.textContent = s === g.me ? app.player() || 'You' : bot().name; showClock($(id).lastElementChild, clockOf(s), g.run === s, g.over); }
  }
  setInterval(() => {
    if (!g?.clock || !g.run) return; if (clockOf(g.run) > 0) return drawClocks(); const lost = g.run === g.me; engine.cancel('play'); settle();
    g.over = lost ? `You ran out of time. ${bot().name} wins.` : `You win on time! ${bot().name} was too slow.`; g.stage = 'over'; g.pre = null; say(lost ? 'win' : 'lose'); store(); draw();
  }, 200);
  addEventListener('pagehide', () => { if (g?.clock && g.run) store(); });
  let solo = false; // opened from Coach or Online in the menu, so only that is shown
  const list = () => Object.entries(app.games()).filter(([, s]) => valid(s)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  const face = (b, big) => `<span class="face${b.cat || b.uncle || b.person ? ' cat' : ''}${b.evil ? ' evil' : b.coach ? ' coach' : ''}${big ? ' big' : ''}"><img alt="" src="${b.person ? person(b.person, b.evil) : b.uncle ? uncle(b.uncle, b.evil) : b.cat ? cat(b.cat, b.evil) : P['w' + b.piece]}">${flag(b.id)}</span>`;

  // Says something in character. Sure moments always get a line, the rest only now and then.
  function say(when, chance = 1) {
    const t = app.talk(), n = g.moves.length; if (!t.text && !t.voice || chance < 1 && (n - (g.said ?? -9) < 3 || Math.random() > chance)) return;
    const text = lineFor(g.bot, when, g.evil); if (!text) return; g.said = n; g.say = text; if (t.voice) speak(g.bot, text, { evil: g.evil, volume: t.volume });
  }
  // Shown when any game ends: tap a coach to go through the game with them.
  const coachPick = (attr, act) => `<h3 class="after">Go through this game with a coach</h3><p class="dim">You get one coach per game, so choose well. They are all equally strong.</p><div class="pickcoach">${BOTS.filter(b => b.style).map(b => `<button data-${attr}="${act}" data-c="${b.id}">${face(b)}<small>${b.name}</small></button>`).join('')}</div>`;
  // The report on a finished game. It starts by itself unless that is switched off in Settings.
  let rep = null, peek = null; // peek: the move from the report shown on the board, {fen, uci}
  const noReport = () => { rep?.stop(); rep = peek = null; };
  function report() {
    if (rep) return rep; const x = g, c = new Chess(g.fen), pos = [{ fen: c.fen() }], rated = {}; g.moves.forEach((m, i) => { c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); pos.push({ fen: c.fen(), uci: m.uci, san: m.san }); if (m.rate) rated[i] = { rate: m.rate, loss: m.loss, trick: m.trick }; });
    rep = newReport({ pos, me: g.me, opp: { name: bot().name, elo: ratingOf(g.bot, g.evil) }, res: /^You (win|turned)/.test(g.over) ? 1 : /^Draw/.test(g.over) ? .5 : 0, rated, backs: LIVES - g.lives, helped: g.helped }, { esc, live: () => live(x), practise: app.playFrom, draw: () => { if (live(x) && g.over) drawPanel(); }, show: (i, uci, kind) => { peek = i == null ? null : { fen: pos[i].fen, uci, kind }; draw(); if (peek) scrollTo({ top: 0, behavior: 'smooth' }); } });
    if (app.reports()) setTimeout(() => live(x) && rep?.run()); return rep;
  }
  // Your newest rated move keeps its symbol until the piece is taken or you move again.
  const tagged = c => { const m = g.moves.at(-1)?.rate ? g.moves.at(-1) : g.moves.at(-2), sq = m?.rate && m.uci.slice(2, 4); return sq && c.get(sq)?.color === g.me ? [sq, m.rate] : null; };
  let sure = null; // the saved game whose Delete button was tapped once
  function load() {
    engine.cancel('play'); noReport(); hush(); g = null; sure = null; const old = app.games();
    if (Array.isArray(old.moves)) { app.clear(); if (valid(old) && old.moves.length) app.save('p' + old.start, { ...old, at: old.start }); }
    const id = app.current(), s = id && app.games()[id]; if (s && valid(s)) g = { lives: LIVES, ...s, id, stage: 'idle' }; draw();
  }
  // A saved game carries on only when the player opens this view, so the engine isn't loaded for nothing.
  function show() {
    if (g?.stage !== 'idle') return; const m = g.moves.at(-1);
    if (!g.over && bot().coach && m && chess().turn() !== g.me && isBad(m.rate)) { g.stage = 'pause'; return draw(); }
    if (g.over) { g.stage = 'over'; return draw(); } next();
  }
  function enter(x) { engine.cancel('play'); noReport(); g = x; x.clock &&= { ...x.clock }; x.run = null; x.lives ??= LIVES; x.form ??= newForm(); app.setCurrent(x.id); app.moved(); scrollTo(0, 0); }
  function start(id, me, ms) { const t = Date.now(); enter({ ...(ms && { clock: { ms, w: ms, b: ms } }), id: 'p' + t, bot: id, me: me === 'r' ? (Math.random() < .5 ? 'w' : 'b') : me, moves: [], stage: 'you', over: null, start: t }); say('start'); draw(); next(); }
  // Takes over from any position, against any opponent.
  function startFrom(fen, id, me, from, open, real) { const t = Date.now(); enter({ id: 'p' + t, fen, from, open, real, bot: id, me, moves: [], stage: 'idle', over: null, start: t }); say('start'); draw(); }
  const options = () => ['Bots', 'Coaches'].map(t => `<optgroup label="${t}">${BOTS.filter(b => !b.retired && !!b.coach === (t === 'Coaches')).map(b => `<option value="${b.id}" ${b.id === 'maisey1' ? 'selected' : ''}>${b.name} (${b.level})</option>`).join('')}</optgroup>`).join('');
  // The same opponent and colour again, from the first move, with all three lives back.
  function reset() { const { id, bot, me, fen, from, open, real, clock } = g; engine.cancel('play'); app.save(id, null); if (fen) startFrom(fen, bot, me, from, open, real), next(); else start(bot, me, clock?.ms); app.toast('Match reset. All your lives are back.'); }
  function leave() { engine.cancel('play'); noReport(); hush(); if (g.over) app.save(g.id, null); else store(); g = null; myCoach = null; choosing = false; app.setCurrent(null); draw(); scrollTo(0, 0); }
  function drawSaved() {
    const L = list(), when = t => { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
    $('psaved').innerHTML = L.length ? `<h3>Your unfinished games</h3>${L.map(([id, s]) => { const b = as(s.bot, s.evil); return `<div class="bot saved">${face(b)}<span><b>${b.name}</b><small>You play ${s.me === 'w' ? 'White' : 'Black'}. ${s.over ? 'Finished' : `Move ${Math.floor((s.moves.length + off(s)) / 2) + first(s)}`}, last played ${when(s.at || s.start)}.</small></span><div class="row"><button class="go" data-p="resume" data-id="${esc(id)}">${s.over ? 'See the result' : `Continue your match against ${b.name}`}</button><button class="bad" data-p="del" data-id="${esc(id)}">${sure === id ? 'Tap again to delete' : 'Delete'}</button></div></div>`; }).join('')}<h3 style="margin-top:22px">New game</h3>` : '';
  }
  function draw(line) {
    settle(); drawClocks(); $('v-play').classList.toggle('pick', !g);
    if (!g) { board.set({ fen: new Chess().fen(), flip: false }); return drawPick(); }
    const c = chess(), last = g.moves.at(-1); if (peek) { board.set({ fen: peek.fen, flip: g.me === 'b', badge: peek.kind && [peek.uci.slice(2, 4), peek.kind], arrows: [[peek.uci, KINDS[peek.kind]?.[3] || '#0b8a5d']] }); return drawPanel(); }
    board.set({ fen: c.fen(), flip: g.me === 'b', last: last?.uci, badge: tagged(c), move: g.stage === 'you' && !g.over && c.turn() === g.me, hint: g.hint, pre: !g.over && /rate|bot/.test(g.stage) && c.turn() !== g.me && app.premoves() && g.me, premove: g.pre, arrows: g.stage !== 'you' || g.over ? [] : g.advice ? [[g.advice[0].uci, '#0b8a5d']] : g.recs && app.recs() ? g.recs.map((r, i) => [r.uci, i ? '#3f63c9' : '#0b8a5d']).reverse() : [] });
    drawPanel();
  }
  function analyseList() {
    const G = app.recent(); return `<h3 style="margin-top:18px">Pick a game</h3>${G.length ? G.map(x => `<button class="item" data-p="analyse" data-id="${esc(x.id)}"><span><b>${esc(x.white)} – ${esc(x.black)}</b><small>${esc(x.info)}</small></span></button>`).join('') : '<p>Get your Chess.com games first, or paste one in.</p>'}<div class="row"><button data-p="othergame" ${G.length ? '' : 'class="go"'}>${G.length ? 'Another game' : 'Get my games'}</button></div>`;
  }
  // The coach waiting for you: a random one each time, until you tap the picture and choose.
  const COACHES = BOTS.filter(b => b.style); let myCoach = null, choosing = false;
  const coachCard = own => { const b = COACHES.find(b => b.id === myCoach) || COACHES[Math.floor(Math.random() * COACHES.length)]; myCoach = b.id;
    return `<div class="coachcard"><button class="swap" data-p="swap" aria-expanded="${choosing}" aria-label="Change coach. Now ${b.name}.">${face(b, 1)}<small>Change</small></button><div><h3>${own ? b.name : `Play against a coach: ${b.name}`}</h3><p class="dim">${b.level}. ${b.about}</p>${own ? '' : `<button class="go" data-p="playcoach">Play ${b.name}</button>`}</div>${choosing ? `<div class="pickcoach">${COACHES.map(k => `<button data-p="mycoach" data-c="${k.id}" aria-pressed="${k.id === b.id}">${face(k)}<small>${k.name}</small></button>`).join('')}<button data-p="mycoach" data-c=""><span class="face dice">?</span><small>Surprise me</small></button></div>` : ''}${own ? `<input type="radio" name="bot" value="${b.id}" checked hidden>` : ''}</div>`; };
  const again = () => { const y = scrollY, c = $('pcol')?.value, bot = document.querySelector('[name=bot]:checked')?.value; drawPick(); if (c) $('pcol').value = c; const r = tab === 'bots' && bot && document.querySelector(`[name=bot][value="${bot}"]`); if (r) r.checked = true; scrollTo(0, y); };
  let tab = null; // 'bots', 'coaches', 'people' or 'analyse'
  function drawPick() {
    const last = BOTS.find(b => b.id === app.last() && !b.retired); tab ||= 'bots';
    const an = tab === 'analyse', ppl = tab === 'people', L = BOTS.filter(b => !b.retired && !!b.coach === (tab !== 'bots')), on = (an && L.find(b => b.id === app.coach()) || L.find(b => b === last) || L.find(b => b.id === 'nora') || L[0]).id;
    const card = b => `<label class="bot"><input type="radio" name="bot" value="${b.id}" ${b.id === on ? 'checked' : ''}>${face(b)}<span><b>${b.name}</b><small>${b.level}. Evil mode ${b.wrath.elo || b.wrath.about}</small><small>${b.about}</small></span></label>`, pick = (t, label, small) => `<button data-p="tab" data-t="${t}" aria-pressed="${tab === t}">${label}<small>${small}</small></button>`;
    $('pp').innerHTML = `<h2>${solo ? ppl ? 'Play online' : 'Play a coach' : 'Play a game'}</h2><div id="psaved"></div><div class="modes" ${solo ? 'hidden' : ''}>${pick('bots', 'Play against bots', 'Or a coach, from easy to strong')}${pick('coaches', 'Play against coaches', 'A random one, or the one you choose')}${pick('people', 'Play real people', 'Blitz, Rapid or Daily')}${pick('openings', 'Play any opening', 'Every opening and gambit, with the moves')}${pick('watch', 'Watch a match', 'Any two bots or coaches')}${pick('replay', 'Replay your games', 'All or part of a past game, against a bot')}${pick('analyse', 'Analyse with a coach', 'Go through any game, move by move')}</div>${ppl ? `<div id="clubtop">${app.clubTop()}</div><div id="duel">${app.duel()}</div><div id="club">${app.club()}</div><div id="people">${app.people()}</div>` : ''}<p ${ppl ? 'hidden' : ''}>${an ? 'Pick one coach, then a game. That coach stays with the game, and they are all equally strong.' : tab === 'bots' ? 'Each move you make is rated straight away.' : 'Each move is rated. After a mistake, your coach explains it and lets you take it back. Ask for advice on any move.'}</p>${tab === 'bots' ? coachCard() + '<h3 class="orbot">Or choose a bot</h3>' : ''}${ppl ? '' : tab === 'coaches' ? coachCard(true) : L.map(card).join('')}${an ? analyseList() : ''}<div class="row startbar" ${an || ppl ? 'hidden' : ''}><select id="pcol" aria-label="Your colour"><option value="w">I play White</option><option value="b">I play Black</option><option value="r">Random colour</option></select><button class="go" data-p="start">Start game</button></div>`; drawSaved();
  }
  function drawPanel() {
    const b = bot(), mv = [...g.moves].reverse().find(m => m.rate), think = g.stage === 'bot' ? 'is thinking…' : g.stage === 'rate' ? 'Rating your move…' : g.stage === 'pause' ? '' : g.over ? '' : 'Your move.';
    let h = `<div class="vs">${face(b, 1)}<div><h2>${b.name}</h2><p class="dim">${b.level}${think ? `. ${g.stage === 'bot' ? `${b.name} ` : ''}${think}` : ''}</p></div></div>${g.say && app.talk().text ? `<p class="bubble">${esc(g.say)}</p>` : ''}`;
    if (!g.over) h += g.evil ? `<p class="bad"><b>Evil mode.</b> No lives left, no take-backs and no mercy.</p>` : `<p class="lives" role="img" aria-label="${g.lives} of ${LIVES} lives left">${[...Array(LIVES)].map((_, i) => `<span class="${i < g.lives ? '' : 'lost'}">♥</span>`).join('')}<span class="dim">${g.lives === 1 ? 'Last life. Use it and the evil side comes out.' : 'Each take-back costs a life.'}</span></p>`;
    if (g.err) h += `<p class="bad">${g.err}</p><div class="row"><button class="go" data-p="retry">Try again</button></div>`;
    if (g.over) h = (rep?.note() || '') + h + summary();
    else {
      if (mv && g.stage !== 'rate') h += `<div class="rate ${mv.rate}" role="status"><b>${mark(mv.rate)}${RATE[mv.rate]}: ${esc(mv.san)}</b>${mv.trick ? `<p>${esc(mv.trick)}</p>` : ''}${mv.why && (b.coach || g.why) ? `<p>${b.coach && isBad(mv.rate) && ouch(b.style) ? ouch(b.style) + ' ' : ''}${esc(mv.why)}${mv.better ? ` Better was ${esc(mv.better)}.` : ''}${mv.plan ? ' ' + esc(mv.plan) : ''}</p>` : mv.plan ? `<p>${esc(mv.plan)}</p>` : ''}${mv.why && !b.coach && !g.why ? '<button data-p="why">Why?</button>' : ''}</div>`;
      h += realBox() + recBox();
      if (g.stage === 'pause') h += `<div class="row"><button class="go" data-p="takeback">Take it back (1 life)</button><button data-p="playon">Play on</button><button data-p="leave">Leave for later</button></div>${mv.reply?.length ? app.lineHtml('p', 'What happens', chess().fen(), mv.reply) : ''}`;
      else h += `${g.stage === 'you' && g.advice ? `<div class="advice">${g.advice.map(a => { const k = BOTS.find(b => b.id === a.by); return `<div>${face(k)}<p><b>${k.name}: ${esc(a.san)}</b><br>${esc(a.text)}</p></div>`; }).join('')}</div>` : ''}<div class="row">${b.style && g.stage === 'you' && !g.advice ? '<button class="go" data-p="advice">Ask for advice</button>' : ''}${b.coach && g.stage === 'you' && !g.advice ? `<button data-p="hint" ${g.hint ? 'disabled' : ''}>Hint</button>` : ''}${g.stage === 'you' && !g.evil && canUndo() ? '<button data-p="takeback">Take back (1 life)</button>' : ''}${g.pre ? `<button class="go" data-p="unpre">Cancel premove</button>` : ''}<button data-p="resign">${g.sure ? 'Tap again to resign' : 'Resign'}</button><button data-p="reset">${g.wipe ? 'Tap again to reset' : 'Reset match'}</button><button data-p="leave">Leave for later</button></div>`;
      h += moveList();
    }
    $('pp').innerHTML = h;
  }
  // Games can start from any position: its move number, and 1 when Black moves first.
  const first = s => +(s.fen?.split(' ')[5] || 1), off = s => s.fen?.split(' ')[1] === 'b' ? 1 : 0, no = (s, i) => { const k = i + off(s); return k % 2 ? (i ? '' : first(s) + '...') : first(s) + k / 2 + '.'; };
  function moveList() {
    let h = ''; g.moves.forEach((m, i) => { h += `${no(g, i) && `<span class="no">${no(g, i)}</span>`}<span class="mv ${m.rate || ''}" ${m.rate ? `title="${RATE[m.rate]}"` : ''}>${m.rate && !/^(best|good|book)$/.test(m.rate) ? mark(m.rate) : ''}${esc(m.san)}</span> `; }); return h ? `<p class="moves">${h}</p>${g.over ? '' : legend()}` : '';
  }
  function summary() {
    const bad = g.moves.filter(m => isBad(m.rate) && !m.saved).length;
    return `<h3>${esc(g.over)}</h3>${report().html()}<div class="row">${bad ? `<button class="go" data-p="tocards" ${g.saving ? 'disabled' : ''}>${g.saving || `Add ${bad === 1 ? 'the mistake' : `${bad} mistakes`} to training`}</button>` : ''}<button data-p="again">${g.fen ? 'Try this position again' : `Play ${as(g.bot).name} again`}</button>${g.fen && app.analysing() ? '<button data-p="analysis">Back to the analysis</button>' : ''}<button data-p="new" ${bad ? '' : 'class="go"'}>New game</button></div>${g.moves.length > 1 ? coachPick('p', 'review') : ''}${moveList()}`;
  }
  function ended(c) {
    if (c.isCheckmate()) return c.turn() === g.me ? `${bot().name} wins by checkmate.` : 'You win by checkmate!';
    if (c.isStalemate()) return 'Draw by stalemate.'; if (c.isThreefoldRepetition()) return 'Draw: the same position came up three times.'; if (c.isInsufficientMaterial()) return 'Draw: neither side can give mate.'; return c.isDraw() ? 'Draw: 50 moves without a capture or pawn move.' : null;
  }
  // Your last move, and the reply to it if there was one. Three of these a game; the third turns the opponent evil.
  const canUndo = () => g.lives > 0 && g.moves.length > (chess().turn() === g.me ? 1 : 0);
  function takeBack() {
    if (!/you|pause/.test(g.stage) || !canUndo()) return; engine.cancel('play'); g.moves.length -= chess().turn() === g.me ? 2 : 1; g.lives--; g.pre = null; g.why = false;
    if (!g.lives) { const was = bot().name; g.evil = true; app.toast(`That was your last life. ${bot().name === was ? `${was} shows no mercy now` : `${was} has turned evil`}!`); } say(g.lives ? 'back' : 'evil'); store(); next();
  }
  // Games that start from an opening can recommend moves: the engine's best, with what they do and the known opening they lead to.
  let book = null;
  async function recommend() {
    if (!g.open || !app.recs() || g.stage !== 'you') return; const x = g, n = g.moves.length, a = await g.before, bk = await (book ||= loadBook().catch(() => (book = null))); if (!live(x) || g.moves.length !== n || g.stage !== 'you' || !a?.[0]) return;
    const c = chess(), fen = c.fen(), at = bk && locate(bk, [...g.open.moves, ...g.moves.map(m => m.san)]), k = at ? known(at.node) : [], best = winPct(a[0]), seen = new Set();
    const l = a.filter(y => y?.pv?.[0] && best - winPct(y) < 5 && !seen.has(y.pv[0]) && seen.add(y.pv[0])).slice(0, 3).map(y => ({ uci: y.pv[0], san: play(fen, y.pv[0]).san }));
    // A named move the engine likes less is still worth knowing, so one is added and marked as such.
    const more = l.some(r => k.some(y => y.san === r.san)) ? null : k.find(y => y.name && c.moves().includes(y.san)); if (more) { const m = c.move(more.san); c.undo(); l.push({ uci: m.from + m.to + (m.promotion || ''), san: m.san, side: true }); }
    g.recs = l.map(r => { const y = k.find(y => y.san === r.san); return { ...r, name: y?.name && y.name !== at.name ? y.name : '', text: explain(fen, r.uci).replace(r.san + ' ', '').replace(/^./, x => x.toUpperCase()) || 'Keeps your position in good shape.' }; }); g.helped = true; draw();
  }
  const recBox = () => !g.open || g.stage !== 'you' ? '' : `<div class="recs"><label class="check"><input type="checkbox" data-p="recs" ${app.recs() ? 'checked' : ''}> Recommend moves</label>${!app.recs() ? '' : !g.recs ? '<p class="dim">Looking for the best moves…</p>' : g.recs.map((r, i) => `<p><b class="${i ? '' : 'first'}">${esc(r.san)}</b> ${r.side ? 'A known move here, though the engine likes others more. ' : i ? '' : 'The best move. '}${esc(r.text)}${r.name ? ` <span class="dim">Leads to the ${esc(r.name)}.</span>` : ''}</p>`).join('')}</div>`;
  // Replaying one of your own games: whether the first n moves are the same as in the real one.
  const asReal = n => g.moves.slice(0, n).every((m, i) => m.uci === g.real.moves[i]);
  function realBox() {
    if (!g.real) return ''; const n = g.moves.length, i = g.moves.findIndex((m, i) => m.uci !== g.real.moves[i]);
    if (i < 0) return `<p class="dim">Replaying ${esc(g.real.name)}. ${n ? n >= g.real.moves.length ? 'The real game ended here.' : 'The same as the real game so far.' : ''}</p>`;
    if (!g.real.moves[i]) return '<p class="dim">Past the end of the real game now.</p>'; const c = new Chess(g.fen); for (const m of g.moves.slice(0, i)) c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
    const you = c.turn() === g.me, san = play(c.fen(), g.real.moves[i]).san; return `<p class="dim">${n - i < 3 ? `In the real game, ${you ? 'you' : 'they'} played <b>${esc(san)}</b> instead of ${esc(g.moves[i].san)}. ` : ''}This is a new game from here.</p>`;
  }
  // Moves the game on: finish it, let the bot play, or get ready to rate your next move.
  async function next() {
    const x = g, c = chess(), over = ended(c); g.hint = null; g.err = null; g.advice = g.recs = null;
    if (over) { g.over = over; g.stage = 'over'; if (g.from && /^You win/.test(over)) { g.over = 'You turned it around and won by checkmate!'; app.solved(g.from); } const won = /^You (win|turned)/.test(g.over), bye = () => say(won ? 'lose' : /^Draw/.test(g.over) ? 'draw' : 'win'); store();
      if (!c.isCheckmate()) { bye(); return draw(); }
      hush(); g.say = null; draw(); await wait(450); if (!live(x)) return;
      const b = bot(), flawless = won && g.moves.length > 15 && g.lives === LIVES && !g.moves.some(m => isBad(m.rate));
      await app.ko(won ? { kind: 'win', face: face(b, 1), title: flawless ? 'Flawless victory!' : 'You win!', sub: flawless ? `Not one mistake against ${b.name}.` : `${b.name} is knocked out.`, flawless } : { kind: 'lose', face: face(b, 1), title: 'You lose!', sub: `${b.name} wins by knockout.` });
      if (live(x) && g.over) { bye(); draw(); } return;
    }
    if (c.turn() === g.me) { g.stage = 'you'; g.before = evalAt(c.fen(), bot().style ? { ms: 1500, mpv: 8, tag: 'play' } : { ms: 500, mpv: 3, tag: 'play' });
      if (!g.pre) { draw(); return recommend(); }
      const m = c.moves({ verbose: true }).find(m => m.from + m.to === g.pre && (!m.promotion || m.promotion === 'q')); g.pre = null;
      if (m && app.premoves()) return onMove(m.from + m.to + (m.promotion || '')); app.toast('Your premove was no longer possible.'); draw(); return recommend(); }
    g.stage = 'bot'; draw(); const [u] = await Promise.all([g.real?.same && g.real.moves[g.moves.length] && asReal(g.moves.length) ? g.real.moves[g.moves.length] : botMove(bot(), c.fen(), g.form), wait(g.moves.length ? 700 : 300)]); if (!live(x) || g.over) return;
    if (!u) { g.err = 'The engine stopped answering.'; return draw(); }
    g.moves.push({ uci: u, san: play(c.fen(), u).san }); g.why = false; const s = g.moves.at(-1).san; if (g.say && g.moves.length - g.said > 5) g.say = null; if (!/#/.test(s)) say(/\+/.test(s) ? 'check' : /x/.test(s) ? 'take' : 'idle', /[+x]/.test(s) ? .55 : chatty(g.bot)); store(); next();
  }
  board.onCancel = () => { g.pre = null; draw(); };
  async function onMove(uci) {
    if (g.stage !== 'you') { g.pre = uci; return draw(); }
    const x = g, c = chess(), fen = c.fen(), p = play(fen, uci), m = { uci, san: p.san }; g.moves.push(m); g.stage = 'rate'; g.hint = null; g.sure = g.wipe = false; store(); draw();
    let a = await g.before; if (!live(x)) return; a ||= await evalAt(fen, { ms: 500, mpv: 3, tag: 'play' });
    const b = p.mate ? [{ mate: -0.5, pv: [] }] : await evalAt(p.fen, { ms: bot().style ? 1000 : 600, mpv: 3, tag: 'play' }); if (!live(x) || g.over) return;
    const more = a && b && !p.over ? await lookCloser({ fen, uci, after: p.fen, a, b, tag: 'play' }) : {}; if (isStart(g.fen) && g.moves.length < 40) more.book = (await bookNames(g.moves.map(m => m.san)))[g.moves.length - 1]; if (!live(x) || g.over) return;
    if (a && b) rate(m, a, b, p, more); store(); if (!p.over) { const slip = isBad(m.rate); if (/x/.test(p.san) && !slip) say('hurt', .5); else if (slip) say('slip', .5); else if (/best|great|brilliant|tricky/.test(m.rate) && g.moves.length > 8) say('good', .2); }
    if (bot().coach && isBad(m.rate)) { g.stage = 'pause'; g.pre = null; return draw(); } next();
  }
  function rate(m, a, b, p, more) { const r = judge(chess2(), m.uci, p, a, b, bot().name, { last: g.moves.at(-2)?.uci, before: g.moves.at(-3)?.now, ...more }); if (!bot().style) delete r.plan; Object.assign(m, r); }
  async function counsel(ids) {
    const x = g, n = g.moves.length, a = await g.before; if (!live(x) || g.moves.length !== n || g.stage !== 'you') return; if (!a?.[0]) return app.toast('The engine stopped answering. Try again.');
    g.advice = ids.map(id => ({ by: id, ...advise(BOTS.find(b => b.id === id).style, chess().fen(), a) })); draw();
  }
  // The position before move m, which is always the last move played when it is rated.
  function chess2() { const c = chess(); c.undo(); return c.fen(); }
  async function toCards() {
    const x = g, c = new Chess(g.fen); let n = 0, done = 0; const todo = g.moves.filter(m => isBad(m.rate) && !m.saved).length;
    for (const [i, m] of g.moves.entries()) {
      const fen = c.fen(), last = g.moves[i - 1]?.uci || null; c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
      if (!isBad(m.rate) || m.saved) continue;
      g.saving = `Adding ${++done} of ${todo}…`; draw(); const d = await analyse(fen, { uci: m.uci, san: m.san, fen: c.fen() }, 'play'); if (!live(x)) return;
      if (d?.best.length) { app.saveCard({ ...d, last }, { id: 'p-' + g.start, white: 'White', black: 'Black', date: date(), url: '', opening: '', opp: bot().name }, g.me); m.saved = 1; n++; }
    }
    g.saving = null; store(); draw(); app.toast(n ? `${n} puzzle${n === 1 ? '' : 's'} added.` : 'The engine stopped answering. Try again.', n ? 'Train' : null, () => app.go('train'));
  }
  const date = () => { const d = new Date(g.start); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  function pgn() {
    const me = app.player() || 'You', b = bot().name, d = date().replace(/-/g, '.'), t = new Date(g.start).toTimeString().slice(0, 8), c = chess(), res = c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : /^You win/.test(g.over) ? (g.me === 'w' ? '1-0' : '0-1') : /^Draw/.test(g.over) ? '1/2-1/2' : g.me === 'w' ? '0-1' : '1-0';
    return `[Event "${NAME} game"]\n[White "${g.me === 'w' ? me : b}"]\n[Black "${g.me === 'w' ? b : me}"]\n[Result "${res}"]\n[UTCDate "${d}"]\n[UTCTime "${t}"]\n${g.fen ? `[SetUp "1"]\n[FEN "${g.fen}"]\n` : ''}\n${g.moves.map((m, i) => (no(g, i) && no(g, i) + ' ') + m.san).join(' ')} ${res}`;
  }
  const acts = {
    reset: () => { if (g.wipe || !g.moves.length) return reset(); g.wipe = true; drawPanel(); },
    start: () => { const id = document.querySelector('[name=bot]:checked')?.value || 'nora'; app.setLast(id); start(id, $('pcol').value); }, new: () => leave(), again: () => reset(), leave: () => { const n = g.moves.length; leave(); if (n) app.toast('Match saved. You can continue it from the Play page.'); },
    resume: b => { const s = app.games()[b.dataset.id]; if (s && valid(s)) { enter({ ...s, id: b.dataset.id, stage: 'idle' }); draw(); show(); } }, del: b => { const id = b.dataset.id; if (sure !== id) sure = id; else { sure = null; app.save(id, null); app.toast('Game deleted.'); } drawSaved(); },
    analysis: () => { leave(); app.go('add'); }, recs: b => { app.setRecs(b.checked); draw(); if (b.checked && !g.recs) recommend(); }, why: () => { g.why = true; drawPanel(); }, playon: () => next(), takeback: takeBack, retry: () => next(),
    unpre: () => board.onCancel(),
    analyse: b => { app.setCoach(document.querySelector('[name=bot]:checked').value); app.open(b.dataset.id); }, othergame: () => { app.setCoach(document.querySelector('[name=bot]:checked').value); app.go('add'); },
    swap: () => { choosing = !choosing; again(); document.querySelector('.swap')?.focus({ preventScroll: true }); }, mycoach: b => { const now = myCoach; if (b.dataset.c) myCoach = b.dataset.c; else do myCoach = COACHES[Math.floor(Math.random() * COACHES.length)].id; while (myCoach === now); choosing = false; again(); document.querySelector('.swap')?.focus({ preventScroll: true }); }, playcoach: () => { app.setLast(myCoach); start(myCoach, $('pcol').value); },
    tab: b => { if (b.dataset.t === 'openings') return app.go('open'); if (b.dataset.t === 'watch') return app.go('watch'); if (b.dataset.t === 'replay') return app.replay(); tab = b.dataset.t; solo = false; const y = scrollY; drawPick(); scrollTo(0, y); if (tab === 'people') app.connect(); },
    advice: () => counsel([bot().id]),
    hint: async () => { const x = g, n = g.moves.length, a = await g.before; if (a && live(x) && g.moves.length === n) { g.hint = a[0].pv[0].slice(0, 2); draw(); } },
    resign: () => { if (!g.sure) { g.sure = true; return drawPanel(); } engine.cancel('play'); g.over = `You resigned. ${bot().name} wins.`; g.stage = 'over'; g.sure = false; say('win'); store(); draw(); }, tocards: () => g.saving || toCards(), review: b => { app.setCoach(b.dataset.c); app.review(pgn(), g.me); }
  };
  $('pp').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) return acts[b.dataset.p](b); const r = e.target.closest('[data-r]'); if (r) rep?.click(r); });
  const pick = t => { if (g) leave(); tab = t; solo = t !== 'bots'; drawPick(); if (t === 'people') app.connect(); };
  return { pick, shown: () => { settle(); drawClocks(); }, startClock: (id, ms) => { app.setLast(id); solo = false; start(id, 'r', ms); }, tab: () => g ? null : tab, unfinished: () => { const x = list().find(([, s]) => !s.over); return x && { id: x[0], ...x[1] }; }, resume: id => acts.resume({ dataset: { id } }), load, show, people: () => { if (g) leave(); tab = 'people'; drawPick(); }, panel: () => { const e = $('people'), f = e?.contains(document.activeElement) && document.activeElement.id; if (e) { e.innerHTML = app.people(); if (f) $(f)?.focus(); } }, park: () => { if (g && !g.over) leave(); }, redraw: () => { if (!app.talk().voice) hush(); if (g && !app.premoves()) g.pre = null; if (g && /rate|bot/.test(g.stage)) draw(); else if (g && g.stage !== 'idle') drawPanel(); }, startFrom, options, face, coachPick, refresh: () => { if (!g && $('psaved')) { if (tab === 'analyse' && $('v-play').offsetParent && !$('pp').querySelector('[data-p=analyse]') && app.recent().length) drawPick(); else drawSaved(); } }, stop: () => { engine.cancel('play'); noReport(); hush(); g = null; }, board, flip: () => g?.me === 'b' };
}
