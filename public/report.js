// The report after a game: a guess at the rating you played at, and your moves from brilliant to blunder.
import { evalAt, side, play } from './analysis.js';
import { engine, winPct } from './engine.js';
import { findPuzzles } from './tactics.js';
import { explain } from './coaches.js';
import { KINDS, bookNames, bookText, classify, gemText, isBad, isStart, legend, lookCloser, mark, trapText } from './kinds.js';
const MIN = 8;

// Winning chances lost per move, and the rating that usually goes with it. Fitted to 89 Chess.com games between players rated 100 to 1530, and Lichess tournament games above that.
const CURVE = [[0, 2800], [1, 2600], [2, 2200], [3, 1750], [3.6, 1450], [4.2, 1050], [4.8, 700], [5.6, 400], [7.2, 200], [10, 100]];
const byLoss = l => { for (let i = 1; i < CURVE.length; i++) { const [a, x] = CURVE[i - 1], [b, y] = CURVE[i]; if (l <= b) return x + (y - x) * (l - a) / (b - a); } return 100; };
// One game says little by itself, so who you played and the result count for more than the moves. In those games this came out about 230 points off a player's real rating on average.
export function guess(losses, opp, res) {
  if (losses.length < MIN) return null; const q = byLoss(losses.reduce((a, b) => a + b, 0) / losses.length), n = Math.min(1, losses.length / 20), w = (opp ? .3 : .5) * n;
  return Math.round(Math.max(100, Math.min(2800, w * q + (1 - w) * ((opp || 1000) + (res - .5) * 300))) / 50) * 50;
}

// d: {pos, me, opp: {name, elo}, res: 1 | .5 | 0, rated: {ply: {rate, loss, trick, more}}, brills, backs}. Moves missing from rated are checked here, and brills too. more: only the plain types were worked out so far.
// app: {esc, draw, show(ply, uci), live}. ply is the position a move was played from.
export function newReport(d, app) {
  const { esc } = app, { pos, me } = d, mine = pos.map((_, i) => i).filter(i => pos[i + 1] && side(pos[i].fen) === me), R = { ...d.rated }; let stage = 'idle', at = 0, kind = null, seen = null, brills = d.brills || null;
  const live = () => stage !== 'gone' && app.live(), num = i => `${pos[i].fen.split(' ')[5]}${side(pos[i].fen) === 'w' ? '.' : '...'} `, isBrill = i => brills?.some(f => f.ply === i && f.best[0].uci === f.played.uci), kindOf = i => isBrill(i) ? 'brilliant' : R[i]?.rate;
  const missed = () => (brills || []).filter(f => f.best[0].uci !== f.played.uci && R[f.ply]?.rate !== 'brilliant');
  async function run() {
    if (stage !== 'idle' && stage !== 'failed') return; stage = 'moves'; at = 0; app.draw(); const todo = mine.filter(i => R[i]?.loss == null || R[i].more); let was = null; const book = isStart(pos[0].fen) ? await bookNames(pos.slice(1).map(p => p.san)) : []; if (!live()) return;
    for (const i of todo) {
      let a = await evalAt(pos[i].fen, { ms: 160, mpv: 3, tag: 'rep' }), b = a && live() && await evalAt(pos[i + 1].fen, { ms: 160, mpv: 3, tag: 'rep' }); if (!live()) return; if (!a?.[0] || !b?.[0]) { stage = 'failed'; return app.draw(); }
      // A move that looks like a mistake is checked again for longer, before and after it.
      if (R[i]?.loss == null && winPct(a[0]) - (100 - winPct(b[0])) >= 9) { const x = await evalAt(pos[i].fen, { ms: 600, mpv: 3, tag: 'rep' }), y = x && live() && await evalAt(pos[i + 1].fen, { ms: 600, mpv: 3, tag: 'rep' }); if (!live()) return; if (x?.[0] && y?.[0]) { a = x; b = y; } }
      const at0 = { fen: pos[i].fen, uci: pos[i + 1].uci, after: pos[i + 1].fen, a, b }, more = await lookCloser({ ...at0, tag: 'rep' }); if (!live()) return;
      const k = classify({ ...at0, ...more, book: book[i], mate: b[0].mate === -0.5, last: pos[i].uci, before: was?.i === i - 2 ? was.now : null }), old = R[i]; was = { i, now: k.now };
      // The longer check decides how bad a move is. This one adds the finer types.
      const rate = !old?.rate || (isBad(old.rate) ? /miss|book/.test(k.rate) : /brilliant|great|tricky|book/.test(k.rate)) ? k.rate : old.rate; R[i] = { loss: old?.loss ?? k.loss, rate, trick: rate === 'tricky' ? trapText(k.trap) : rate === 'brilliant' && k.gem ? gemText(k.gem, pos[i + 1].san) : rate === 'book' ? bookText(k.book) : null }; at += .7 / todo.length; app.draw();
    }
    if (!brills) { stage = 'brills'; const from = at; app.draw(); const f = await findPuzzles(pos, me, { tag: 'rep', only: true, live, onMove: (i, n) => { at = from + (1 - from) * i / n; app.draw(); } }); if (!live()) return; brills = f || []; }
    stage = 'done'; app.draw();
  }
  const list = () => kind === 'missed' ? missed().map(f => [f.ply, f.best[0].uci, f.best[0].san]) : mine.filter(i => kindOf(i) === kind).map(i => [i, pos[i + 1].uci, pos[i + 1].san]);
  function moves() {
    const l = list(); return `<div class="repmoves"><p><b>${kind === 'missed' ? 'Brilliant moves you missed' : `Your ${KINDS[kind][1]}`}.</b> ${kind === 'missed' ? '' : KINDS[kind][4]} Tap one to see it on the board.</p><div class="row">${l.map(([i, , san]) => `<button data-r="move" data-i="${i}" aria-pressed="${i === seen}">${esc(num(i) + san)}</button>`).join('')}</div></div>`;
  }
  function say(i, uci, san) {
    const f = brills?.find(f => f.ply === i), t = explain(pos[i].fen, uci); if (kind === 'missed') return `You played ${f.played.san}. ${san} gives up a piece and comes out better.`; if (kind === 'brilliant') return R[i]?.trick || `${san} gives up a piece and comes out better. Hard to see, and you saw it.`;
    const l = Math.round(R[i].loss); return R[i].trick ? R[i].trick : kind === 'slip' || isBad(kind) ? `${san} cost you about ${l}% of your winning chances.` : t || `${san} keeps your position in good shape.`;
  }
  function html() {
    if (!mine.length || stage === 'gone') return ''; const head = '<h3>Your game report</h3>';
    if (stage === 'idle') return '<div class="row"><button data-r="run">Show my game report</button></div>';
    if (stage === 'failed') return `<div class="report">${head}<p>The engine stopped answering, so the report isn’t finished.</p><div class="row"><button data-r="run">Try again</button></div></div>`;
    if (stage === 'moves') return `<div class="report">${head}<p role="status">Checking your moves…</p><div class="bar"><i style="width:${at * 100}%"></i></div></div>`;
    const n = mine.length, elo = guess(mine.map(i => R[i].loss), d.opp.elo, d.res), miss = missed().length, count = k => mine.filter(i => kindOf(i) === k).length;
    return `<div class="report">${head}${elo ? `<p class="elo"><b>${elo.toLocaleString()}</b><span>You played like someone rated about ${elo.toLocaleString()} in this game.</span></p><p class="dim">A guess from one game. It goes by who you played${d.opp.elo ? ` (${esc(d.opp.name)}, ${d.opp.elo.toLocaleString()})` : ''}, the result and how good your moves were.${d.backs ? ` You took back ${d.backs === 1 ? 'a move' : `${d.backs} moves`}, so it may be a little high.` : ''}${d.helped ? ' You had recommended moves on, so it says less about your own level.' : ''}</p>` : `<p>This game was too short to guess a rating. Play at least ${MIN} moves.</p>`}
<div class="tally">${Object.keys(KINDS).map(k => { const c = count(k), wait = k === 'brilliant' && !brills; return `<button data-r="kind" data-k="${k}" aria-pressed="${kind === k}" ${c ? '' : 'disabled'}><span>${mark(k)}${KINDS[k][0].replace(' move', '')}</span><span class="bar"><i class="${k}" style="width:${c / n * 100}%"></i></span><b>${wait ? '…' : c}</b></button>`; }).join('')}</div>${brills ? '' : `<p class="dim" role="status">Looking for brilliant moves…</p>`}${miss ? `<div class="row"><button data-r="kind" data-k="missed" aria-pressed="${kind === 'missed'}">${miss === 1 ? 'A brilliant move you missed' : `${miss} brilliant moves you missed`}</button></div>` : ''}${kind ? moves() : ''}${legend()}</div>`;
  }
  // What the move on the board did, for the top of the panel.
  const note = () => { const s = seen != null && list().find(([i]) => i === seen); return s ? `<div class="advice" role="status"><p><b>${esc(num(s[0]) + s[2])}</b><br>${esc(say(...s))}</p><div class="row"><button class="go" data-r="here">Practise from here</button><button data-r="end">Back to the end of the game</button></div></div>` : ''; };
  const acts = {
    // The board shows the position before the move, so that is the first choice. After it is offered too.
    here: () => { const i = seen, after = { fen: pos[i + 1].fen, san: num(i) + pos[i + 1].san }; app.practise(after.fen, me, { fen: pos[i].fen, san: after.san, first: true }); },
    end: () => { seen = null; app.show(null); app.draw(); }, run, kind: b => { kind = kind === b.dataset.k ? null : b.dataset.k; seen = null; app.show(null); app.draw(); }, move: b => { seen = +b.dataset.i; const f = kind === 'missed' && brills.find(f => f.ply === seen); app.show(seen, f ? f.best[0].uci : pos[seen + 1].uci, f ? 'brilliant' : kindOf(seen)); app.draw(); } };
  return { html, note, run, kindOf, click: b => acts[b.dataset.r](b), stop: () => { stage = 'gone'; engine.cancel('rep'); } };
}
