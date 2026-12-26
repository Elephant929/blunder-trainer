// A full game against a bot or a coach, with every move of yours rated as you play it.
import { Chess } from './chess.js';
import { Board } from './board.js';
import P from './pieces.js';
import { engine, winPct } from './engine.js';
import { play, side, evalAt, analyse } from './analysis.js';
import { BOTS, botMove } from './bots.js';
const RATE = { best: 'Best move', good: 'Good move', slip: 'Small slip', mistake: 'Mistake', blunder: 'Blunder' }, NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));

// app: {esc, toast, key, player, lineHtml, showLine, saveCard, hasCard, review, go}
export function initPlay(app) {
  const { esc } = app; let g = null; // {bot, me, moves:[{uci,san,rate,better,why}], stage, over}
  const board = new Board($('pb'), onMove), chess = () => { const c = new Chess(); for (const m of g.moves) c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); return c; };
  const bot = () => BOTS.find(b => b.id === g.bot), live = x => g === x, mineCount = r => g.moves.filter(m => m.rate === r).length;
  const store = () => { try { g ? localStorage.setItem(app.key('play'), JSON.stringify({ bot: g.bot, me: g.me, moves: g.moves, over: g.over, start: g.start })) : localStorage.removeItem(app.key('play')); } catch {} };
  const face = (b, big) => `<span class="face${b.coach ? ' coach' : b.evil ? ' evil' : ''}${big ? ' big' : ''}"><img alt="" src="${P[(b.evil ? 'b' : 'w') + b.piece]}"></span>`;

  function load() {
    engine.cancel('play'); g = null; let s; try { s = JSON.parse(localStorage.getItem(app.key('play'))); } catch {}
    try { if (s && BOTS.some(b => b.id === s.bot) && /^[wb]$/.test(s.me)) { g = { ...s, stage: s.over ? 'over' : 'idle' }; chess(); } } catch { g = null; }
    draw();
  }
  // A saved game carries on only when the player opens this view, so the engine isn't loaded for nothing.
  const show = () => { if (g?.stage === 'idle') next(); };
  function start(id, me) { engine.cancel('play'); g = { bot: id, me: me === 'r' ? (Math.random() < .5 ? 'w' : 'b') : me, moves: [], stage: 'you', over: null, start: Date.now() }; store(); draw(); scrollTo(0, 0); next(); }
  function draw(line) {
    $('v-play').classList.toggle('pick', !g);
    if (!g) { board.set({ fen: new Chess().fen(), flip: false }); return drawPick(); }
    const c = chess(), last = g.moves.at(-1);
    board.set({ fen: c.fen(), flip: g.me === 'b', last: last?.uci, move: g.stage === 'you' && !g.over && c.turn() === g.me, hint: g.hint });
    drawPanel();
  }
  function drawPick() {
    const card = b => `<label class="bot"><input type="radio" name="bot" value="${b.id}" ${b.id === (app.last() || 'nora') ? 'checked' : ''}>${face(b)}<span><b>${b.name}</b><small>${b.level}</small><small>${b.about}</small></span></label>`;
    $('pp').innerHTML = `<h2>Play a game</h2><p>Each move you make is rated straight away.</p><h3>Bots</h3>${BOTS.filter(b => !b.coach && !b.evil).map(card).join('')}<h3 style="margin-top:18px">Evil bots</h3>${BOTS.filter(b => b.evil).map(card).join('')}<h3 style="margin-top:18px">Coaches</h3>${BOTS.filter(b => b.coach).map(card).join('')}<div class="row"><select id="pcol" aria-label="Your colour"><option value="w">I play White</option><option value="b">I play Black</option><option value="r">Random colour</option></select><button class="go" data-p="start">Start game</button></div>`;
  }
  function drawPanel() {
    const b = bot(), mv = [...g.moves].reverse().find(m => m.rate), think = g.stage === 'bot' ? 'is thinking…' : g.stage === 'rate' ? 'Rating your move…' : g.stage === 'pause' ? '' : g.over ? '' : 'Your move.';
    let h = `<div class="vs">${face(b, 1)}<div><h2>${b.name}</h2><p class="dim">${b.level}${think ? `. ${g.stage === 'bot' ? `${b.name} ` : ''}${think}` : ''}</p></div></div>`;
    if (g.err) h += `<p class="bad">${g.err}</p><div class="row"><button class="go" data-p="retry">Try again</button></div>`;
    if (g.over) h += summary();
    else {
      if (mv && g.stage !== 'rate') h += `<div class="rate ${mv.rate}" role="status"><b>${RATE[mv.rate]}: ${esc(mv.san)}</b>${mv.why && (b.coach || g.why) ? `<p>${esc(mv.why)}${mv.better ? ` Better was ${esc(mv.better)}.` : ''}</p>` : ''}${mv.why && !b.coach && !g.why ? '<button data-p="why">Why?</button>' : ''}</div>`;
      if (g.stage === 'pause') h += `<div class="row"><button class="go" data-p="takeback">Take it back</button><button data-p="playon">Play on</button></div>${mv.reply?.length ? app.lineHtml('p', 'What happens', chess().fen(), mv.reply) : ''}`;
      else h += `<div class="row">${b.coach && g.stage === 'you' ? `<button data-p="hint" ${g.hint ? 'disabled' : ''}>Hint</button>` : ''}<button data-p="resign">${g.sure ? 'Tap again to resign' : 'Resign'}</button></div>`;
      h += moveList();
    }
    $('pp').innerHTML = h;
  }
  function moveList() {
    let h = ''; g.moves.forEach((m, i) => { h += `${i % 2 ? '' : `<span class="no">${i / 2 + 1}.</span>`}<span class="mv ${m.rate || ''}" ${m.rate ? `title="${RATE[m.rate]}"` : ''}>${esc(m.san)}</span> `; }); return h ? `<p class="moves">${h}</p>` : '';
  }
  function summary() {
    const n = g.moves.filter(m => m.rate).length, bad = g.moves.filter(m => /mistake|blunder/.test(m.rate) && !m.saved).length;
    return `<h3>${esc(g.over)}</h3>${n ? `<div class="tally">${Object.keys(RATE).map(r => `<span>${RATE[r]}</span><div class="bar"><i class="${r}" style="width:${mineCount(r) / n * 100}%"></i></div><b>${mineCount(r)}</b>`).join('')}</div>` : ''}<div class="row">${bad ? `<button class="go" data-p="tocards" ${g.saving ? 'disabled' : ''}>${g.saving || `Add ${bad === 1 ? 'the mistake' : `${bad} mistakes`} to training`}</button>` : ''}<button data-p="new" ${bad ? '' : 'class="go"'}>New game</button>${g.moves.length > 1 ? '<button data-p="review">Step through it</button>' : ''}</div>${moveList()}`;
  }
  function ended(c) {
    if (c.isCheckmate()) return c.turn() === g.me ? `${bot().name} wins by checkmate.` : 'You win by checkmate!';
    if (c.isStalemate()) return 'Draw by stalemate.'; if (c.isThreefoldRepetition()) return 'Draw: the same position came up three times.'; if (c.isInsufficientMaterial()) return 'Draw: neither side can give mate.'; return c.isDraw() ? 'Draw: 50 moves without a capture or pawn move.' : null;
  }
  // Moves the game on: finish it, let the bot play, or get ready to rate your next move.
  async function next() {
    const x = g, c = chess(), over = ended(c); g.hint = null; g.err = null;
    if (over) { g.over = over; g.stage = 'over'; store(); return draw(); }
    if (c.turn() === g.me) { g.stage = 'you'; g.before = evalAt(c.fen(), { ms: 500, mpv: 3, tag: 'play' }); return draw(); }
    g.stage = 'bot'; draw(); const [u] = await Promise.all([botMove(bot(), c.fen()), wait(g.moves.length ? 700 : 300)]); if (!live(x) || g.over) return;
    if (!u) { g.err = 'The engine stopped answering.'; return draw(); }
    g.moves.push({ uci: u, san: play(c.fen(), u).san }); g.why = false; store(); next();
  }
  async function onMove(uci, san) {
    const x = g, c = chess(), fen = c.fen(), p = play(fen, uci), m = { uci, san: p.san }; g.moves.push(m); g.stage = 'rate'; g.hint = null; g.sure = false; draw();
    let a = await g.before; if (!live(x)) return; a ||= await evalAt(fen, { ms: 500, mpv: 3, tag: 'play' });
    const b = p.mate ? [{ mate: -0.5, pv: [] }] : await evalAt(p.fen, { ms: 450, tag: 'play' }); if (!live(x) || g.over) return;
    if (a && b) rate(m, a, b, p); store();
    if (bot().coach && /mistake|blunder/.test(m.rate)) { g.stage = 'pause'; return draw(); } next();
  }
  function rate(m, a, b, p) {
    const w = winPct(a[0]), lost = w - (100 - winPct(b[0])), top = a.filter(Boolean).filter(l => w - winPct(l) < 2).some(l => l.pv[0] === m.uci);
    m.rate = p.mate || top || a[0].pv[0] === m.uci ? 'best' : lost < 5 ? 'good' : lost < 10 ? 'slip' : lost < 20 ? 'mistake' : 'blunder';
    if (m.rate === 'best' || m.rate === 'good') return;
    m.better = play(chess2(m), a[0].pv[0])?.san; const r = b[0].pv[0], c = new Chess(p.fen), who = bot().name; if (!r) return; m.reply = b[0].pv.slice(0, 5);
    const t = c.move({ from: r.slice(0, 2), to: r.slice(2, 4), promotion: r[4] });
    m.why = b[0].mate > 0 ? (b[0].mate === 1 ? `It lets ${who} give checkmate with ${t.san}.` : `It lets ${who} force checkmate in ${b[0].mate}, starting with ${t.san}.`) : t.captured ? `It lets ${who} take your ${NAMES[t.captured]} with ${t.san}.` : `It lets ${who} play ${t.san}${c.isCheck() ? ', with check' : ''}.`;
  }
  // The position before move m, which is always the last move played when it is rated.
  function chess2() { const c = chess(); c.undo(); return c.fen(); }
  async function toCards() {
    const x = g, c = new Chess(); let n = 0, done = 0; const todo = g.moves.filter(m => /mistake|blunder/.test(m.rate) && !m.saved).length;
    for (const [i, m] of g.moves.entries()) {
      const fen = c.fen(), last = g.moves[i - 1]?.uci || null; c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
      if (!/mistake|blunder/.test(m.rate) || m.saved) continue;
      g.saving = `Adding ${++done} of ${todo}…`; draw(); const d = await analyse(fen, { uci: m.uci, san: m.san, fen: c.fen() }, 'play'); if (!live(x)) return;
      if (d?.best.length) { app.saveCard({ ...d, last }, { id: 'p-' + g.start, white: 'White', black: 'Black', date: date(), url: '', opening: '', opp: bot().name }, g.me); m.saved = 1; n++; }
    }
    g.saving = null; store(); draw(); app.toast(n ? `${n} flashcard${n === 1 ? '' : 's'} added.` : 'The engine stopped answering. Try again.', n ? 'Train' : null, () => app.go('train'));
  }
  const date = () => { const d = new Date(g.start); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  function pgn() {
    const me = app.player() || 'You', b = bot().name, d = date().replace(/-/g, '.'), t = new Date(g.start).toTimeString().slice(0, 8), c = chess(), res = c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : /^Draw/.test(g.over) ? '1/2-1/2' : g.me === 'w' ? '0-1' : '1-0';
    return `[Event "Blunder trainer game"]\n[White "${g.me === 'w' ? me : b}"]\n[Black "${g.me === 'w' ? b : me}"]\n[Result "${res}"]\n[UTCDate "${d}"]\n[UTCTime "${t}"]\n\n${g.moves.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m.san).join(' ')} ${res}`;
  }
  const acts = {
    start: () => { const id = document.querySelector('[name=bot]:checked')?.value || 'nora'; app.setLast(id); start(id, $('pcol').value); }, new: () => { engine.cancel('play'); g = null; store(); draw(); scrollTo(0, 0); },
    why: () => { g.why = true; drawPanel(); }, playon: () => next(), takeback: () => { g.moves.pop(); store(); next(); }, retry: () => next(),
    hint: async () => { const x = g, n = g.moves.length, a = await g.before; if (a && live(x) && g.moves.length === n) { g.hint = a[0].pv[0].slice(0, 2); draw(); } },
    resign: () => { if (!g.sure) { g.sure = true; return drawPanel(); } engine.cancel('play'); g.over = `You resigned. ${bot().name} wins.`; g.stage = 'over'; g.sure = false; store(); draw(); }, tocards: () => g.saving || toCards(), review: () => app.review(pgn(), g.me)
  };
  $('pp').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) acts[b.dataset.p](); });
  return { load, show, stop: () => { engine.cancel('play'); g = null; }, board, flip: () => g?.me === 'b' };
}
