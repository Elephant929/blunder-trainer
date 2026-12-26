// Explains a brilliant move: the idea, the process move by move on the board, and the outcome. Continue plays on for as long as there is something to see.
import { Chess } from './chess.js';
import { engine, winPct } from './engine.js';
import { play, side, evalAt } from './analysis.js';
import { outcome } from './tactics.js';
import { explain } from './coaches.js';
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }, V = 'pnbrqk', GREEN = '#0b8a5d', RED = '#d9232c', TAG = 'story', MOST = 60;
const mv = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

// f: a brilliant from tactics.js. top and foot: the caller's own HTML around the explanation. Returns {stop}.
export function tellStory({ root, board, f, flip, esc, top = '', foot = '' }) {
  engine.cancel(TAG); const first = f.best[0], gave = f.gives ? NAME[f.gives.piece] || 'pawn' : '', same = f.played.uci === first.uci;
  let line = f.pv, at = 0, taken = false, mate = 0, answer = null, was = null, w = f.w, busy = false, touched = false, dead = false, end = ''; const live = () => !dead && root.isConnected && root.querySelector('#sbox');
  const fens = () => { const l = [f.fen]; for (const u of line) { const p = play(l.at(-1), u); if (!p) break; l.push(p.fen); } return l; };
  line = outcome(f.fen, line)?.ucis || line.slice(0, 1); let pos = fens();
  const text = i => {
    const u = line[i], p = play(pos[i], u); if (p.mate) return `${p.san} is checkmate.`;
    if (i === 1 && f.gives && u.slice(2, 4) === f.gives.sq) return `${p.san} takes your ${gave}.`;
    return (explain(pos[i], u) || `${p.san}.`) + (i || !gave ? '' : ` You let the ${gave} on ${f.gives.sq} go.`);
  };
  const over = () => new Chess(pos.at(-1)).isGameOver();
  function result() {
    const o = outcome(f.fen, line); if (!o) return ''; const n = Math.round(w);
    const s = o.mate ? 'Checkmate. You win the game.' : mate ? `You can force checkmate in ${mate} ${mate > 1 ? 'moves' : 'move'}, whatever they play.` : o.points > 0 ? `You win ${o.won}${o.lost ? ` for ${o.lost}` : ''}.` : o.points < 0 ? `You have given ${o.lost}${o.won ? ` for ${o.won}` : ''}, but your pieces are so active that it is worth it.` : 'You get back everything you gave, and your position is better.';
    return `<b>${s}</b> ${o.mate ? '' : `At the end of these moves, your chance to win is ${n}%.`}`;
  }
  function idea() {
    const l = [];
    if (gave) l.push(`${esc(first.san)} offers the ${gave} on ${f.gives.sq}. It looks like a mistake, and that is the trap.`);
    if (answer) l.push(answer.take ? `Taking it is their best try, and you are still better.` : `If they take it, you follow up with ${esc(answer.then || 'the moves below')}. Their best answer is to say no with ${esc(answer.san)}, and you still have a ${Math.round(f.w)}% chance to win.`);
    l.push(same ? 'You found it in the game. Well played.' : `In the game you played <b>${esc(f.played.san)}</b>${was == null ? '' : `, which gave you a ${Math.round(was)}% chance to win`}. ${esc(first.san)} gives you ${Math.round(f.w)}%${f.other != null ? `, and the best move without giving anything up gives ${Math.round(f.other)}%` : ''}.`);
    return l.map(x => `<p>${x}</p>`).join('');
  }
  function show() {
    if (!at) board.set({ fen: f.fen, flip, last: f.last, arrows: [...same ? [] : [[f.played.uci, RED]], [first.uci, GREEN]] }); else board.set({ fen: pos[at], flip, last: line[at - 1] });
  }
  function draw() {
    if (!live()) return; const last = at === line.length, done = last && (over() || line.length >= MOST);
    root.querySelector('#sbox').innerHTML = `<div class="say" role="status">${at ? `<p><b>${at % 2 ? 'You' : 'They'}:</b> ${esc(text(at - 1))}</p>` : '<p>Tap Continue to play it through, one move at a time.</p>'}${last && at ? `<p>${result()}</p>` : ''}${end ? `<p class="dim">${end}</p>` : ''}</div><div class="row"><button data-s="back" ${at ? '' : 'disabled'}>Back</button><button class="go" data-s="on" ${done || busy ? 'disabled' : ''}>${busy ? 'Thinking…' : last ? 'Keep going' : 'Continue'}</button></div>`;
    root.querySelector('#stext').innerHTML = `<h3>The idea</h3>${idea()}<h3>The process</h3>${taken ? '<p class="dim">This is what happens if they take it.</p>' : ''}<ol class="story">${line.map((u, i) => `<li><button data-s="go" data-i="${i + 1}" class="${i + 1 === at ? 'on' : ''}"><b>${i % 2 ? 'They' : 'You'}</b><span>${esc(text(i))}</span></button></li>`).join('')}</ol><h3>The outcome</h3><p class="end">${result()}</p>`;
  }
  // The saved line is short: look further, and follow what happens if they take the piece, since that is the point of the move.
  async function deepen() {
    const a = play(f.fen, first.uci), c = new Chess(a.fen), eat = f.gives && c.moves({ verbose: true }).filter(m => m.to === f.gives.sq && m.captured).sort((a, b) => V.indexOf(a.piece) - V.indexOf(b.piece))[0], e = eat && eat.from + eat.to + (eat.promotion || '');
    const r = await evalAt(a.fen, { ms: 700, tag: TAG }); if (!live() || !r?.[0]?.pv[0]) return; let pv = r[0].pv, m = r[0].mate < 0 ? -r[0].mate + 1 : 0, t = false, then = null, say = { san: play(a.fen, pv[0]).san, take: pv[0] === e };
    if (e && pv[0] !== e) { const x = play(a.fen, e).fen, q = await evalAt(x, { ms: 900, tag: TAG }); if (!live()) return; if (q?.[0]?.pv[0] && winPct(q[0]) >= f.w - 5) { pv = [e, ...q[0].pv]; m = q[0].mate > 0 ? q[0].mate + 1 : 0; t = true; then = play(x, q[0].pv[0]).san; } else say = null; }
    const g = same ? null : await evalAt(play(f.fen, f.played.uci).fen, { ms: 400, tag: TAG }); if (!live()) return; if (g?.[0]) was = 100 - winPct(g[0]);
    answer = say && { ...say, then };
    if (!touched) { mate = m; taken = t; line = outcome(f.fen, [first.uci, ...pv.slice(0, m ? 13 : 10)]).ucis; pos = fens(); await rate(); if (!live()) return; }
    draw();
  }
  async function rate() { const x = pos.at(-1), r = over() ? null : await evalAt(x, { ms: 300, tag: TAG }); if (r?.[0]) { const v = winPct(r[0]); w = side(x) === side(f.fen) ? v : 100 - v; } }
  async function further() {
    busy = true; draw(); const r = await evalAt(pos.at(-1), { ms: 700, tag: TAG }); if (!live()) return; busy = false;
    if (!r?.[0]?.pv.length) { end = 'The engine stopped answering. Try again.'; return draw(); }
    const v = winPct(r[0]); w = side(pos.at(-1)) === side(f.fen) ? v : 100 - v; mate = 0; line = [...line, ...r[0].pv.slice(0, 6)]; pos = fens(); line = line.slice(0, pos.length - 1); if (over()) end = ''; await rate(); if (!live()) return; at++; show(); draw();
  }
  const acts = { on: () => { if (busy) return; end = ''; if (at === line.length) return further(); at++; show(); draw(); }, back: () => { end = ''; if (at) at--; show(); draw(); }, go: b => { end = ''; at = +b.dataset.i; show(); draw(); } };
  const click = e => { const b = e.target.closest('[data-s]'); if (b && !dead) { touched = true; acts[b.dataset.s](b); } }; root.addEventListener('click', click);
  root.innerHTML = `${top}<div id="sbox"></div><div id="stext"></div>${foot}`; show(); draw(); deepen();
  return { stop() { dead = true; root.removeEventListener('click', click); engine.cancel(TAG); } };
}
