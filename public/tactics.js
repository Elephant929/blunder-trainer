// Finds two kinds of puzzle in a game: positions with one clearly best move, and brilliant moves, meaning sound sacrifices.
import { Chess } from './chess.js';
import { winPct } from './engine.js';
import { side, play, evalAt } from './analysis.js';
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const take = (c, m) => c.move({ from: m.from, to: m.to, promotion: m.promotion });

// What the side to move wins on one square if both sides keep taking there with their cheapest piece.
export function exchange(c, sq) {
  const m = c.moves({ verbose: true }).filter(m => m.to === sq && m.captured).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0]; if (!m) return 0;
  take(c, m); const g = VAL[m.captured] - exchange(c, sq); c.undo(); return Math.max(0, g);
}
// The piece a move gives up, or null. It counts when the reply wins at least two pawns' worth more than the move took.
// wide: a piece given to a pawn for two pawns counts too, like a knight or bishop that breaks open the king's pawns.
export function gives(fen, uci, wide) {
  const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); if (c.isGameOver()) return null;
  const got = m.captured ? VAL[m.captured] : 0; let top = null;
  for (const sq of new Set(c.moves({ verbose: true }).filter(m => m.captured && m.captured !== 'p').map(m => m.to))) { const n = exchange(c, sq), pawn = wide && c.moves({ verbose: true }).some(m => m.to === sq && m.captured && m.piece === 'p'); if (n - got >= (pawn ? 1 : 2) && (!top || n > top.n)) top = { n, sq, piece: c.get(sq).type }; }
  return top && { piece: top.piece, sq: top.sq };
}
const NAMES = { p: ['pawn', 'pawns'], n: ['knight', 'knights'], b: ['bishop', 'bishops'], r: ['rook', 'rooks'], q: ['queen', 'queens'] };
const list = o => { const l = Object.entries(o).filter(([, n]) => n > 0).map(([t, n]) => n > 1 ? `${['', '', 'two', 'three', 'four'][n] || n} ${NAMES[t][1]}` : `a ${NAMES[t][0]}`); return l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0] || ''; };
const count = (c, s) => { const o = { q: 0, r: 0, b: 0, n: 0, p: 0 }; for (const x of c.board().flat()) if (x && x.color === s && x.type !== 'k') o[x.type]++; return o; };
// Follows a line to where the taking stops. Returns {ucis, mate, won, lost, points}, with what the side that starts gains and gives up.
export function outcome(fen, ucis) {
  const c = new Chess(fen), me = c.turn(), them = me === 'w' ? 'b' : 'w', a = count(c, me), b = count(c, them), done = []; let end = null;
  for (const u of ucis) {
    try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; } done.push(u);
    if (c.isCheckmate()) return { ucis: done, mate: c.turn() !== me };
    const calm = !c.isCheck() && ![...new Set(c.moves({ verbose: true }).filter(m => m.captured).map(m => m.to))].some(sq => exchange(c, sq) > 0);
    if (calm || !end) end = { n: done.length, x: count(c, me), y: count(c, them) };
  }
  if (!end) return null;
  const won = {}, lost = {}; let points = 0;
  for (const t in a) { const w = b[t] - end.y[t], l = a[t] - end.x[t], k = Math.min(w, l); won[t] = w - Math.max(0, k); lost[t] = l - Math.max(0, k); points += (w - l) * VAL[t]; }
  return { ucis: done.slice(0, end.n), won: list(won), lost: list(lost), points };
}
const uniq = l => { const s = new Set(); return l.filter(x => x?.pv?.[0] && !s.has(x.pv[0]) && s.add(x.pv[0])); };

// Looks at one side's moves. Returns [{type:'best'|'brill', ...}], or null if the engine stopped or live() turned false.
// 'back' puzzles are about losing positions: either one move turns the game around, or (out: true) you play it out against a bot.
export async function findPuzzles(pos, me, { tag, live = () => true, onMove = () => {}, only } = {}) {
  const n = pos.length, found = []; let was = null, out = null; // was: winning chances at this side's last turn
  for (let i = 0; i < n - 1; i++) {
    if (side(pos[i].fen) !== me || i < 6) continue; onMove(i, n);
    const { fen } = pos[i], legal = new Chess(fen).moves().length; if (legal < 5) continue;
    const quick = await evalAt(fen, { ms: 170, mpv: 3, tag }); if (!live() || !quick) return null;
    const q = uniq(quick), w = winPct(q[0]), before = was; was = w; if (q.length < 2) continue;
    if (!only && !out && i >= 10 && w >= 6 && w <= 28) out = { type: 'back', out: true, ply: i, fen, last: pos[i].uci || null, best: [{ uci: q[0].pv[0], san: play(fen, q[0].pv[0]).san }], pv: q[0].pv.slice(0, 7), played: { uci: pos[i + 1].uci, san: pos[i + 1].san }, w: +w.toFixed(1), next: +winPct(q[1]).toFixed(1) };
    if (w < 32) continue;
    const near = q.filter(l => w - winPct(l) < 3), sac = near.find(l => gives(fen, l.pv[0])), gap = w - winPct(q[1]);
    if (only && !(sac && w >= 50)) continue;
    if (!(sac && w >= 50) && gap < (before != null && before <= 30 ? 7 : 9)) continue;
    const deep = await evalAt(fen, { ms: 900, mpv: 3, tag }); if (!live() || !deep) return null;
    const d = uniq(deep), v = winPct(d[0]), next = d[1] ? winPct(d[1]) : 0, prev = pos[i].uci, best = d[0].pv[0], played = pos[i + 1];
    const base = l => ({ ply: i, fen, last: prev || null, best: [{ uci: l.pv[0], san: play(fen, l.pv[0]).san }], pv: l.pv.slice(0, 7), played: { uci: played.uci, san: played.san }, w: +v.toFixed(1), next: +next.toFixed(1) });
    // Brilliant: gives up a piece, is as good as anything else, and the game wasn't already won without it.
    const b = d.find(l => v - winPct(l) < 2 && gives(fen, l.pv[0])), plain = l => uniq(l).find(x => !gives(fen, x.pv[0])); let safe = plain(d);
    // Every top move leaves something to be taken: search all moves for the best one that doesn't.
    if (b && !safe) { const all = await evalAt(fen, { ms: 900, mpv: legal, tag }); if (!live() || !all) return null; safe = plain(all); }
    const other = safe ? winPct(safe) : 100;
    const again = b && found.some(f => f.type === 'brill' && f.best[0].uci === b.pv[0]); // the same idea a move later
    if (again) continue;
    if (b && v >= 55 && next < 95 && other < 92 && v - other >= 5) { found.push({ type: 'brill', ...base(b), gives: gives(fen, b.pv[0]), other: +other.toFixed(1) }); continue; }
    if (only) continue;
    // Taking straight back, or making a queen, is too easy to be a puzzle.
    const back = prev && best.slice(2, 4) === prev.slice(2, 4) && VAL[new Chess(fen).get(best.slice(2, 4))?.type];
    if (before != null && before <= 30 && v >= 45 && v - next >= 8) { found.push({ type: 'back', before: +before.toFixed(1), ...base(d[0]) }); continue; }
    if (v >= 35 && v - next >= 10 && !back && best[4] !== 'q') found.push({ type: 'best', ...base(d[0]) });
  }
  return out ? [...found, out] : found;
}
