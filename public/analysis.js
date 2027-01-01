// Finding mistakes, and working out which moves a puzzle should punish.
import { Chess } from './chess.js';
import { engine, winPct } from './engine.js';
export const side = fen => fen.split(' ')[1];
export const play = (fen, uci) => { const c = new Chess(fen); let m; try { m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; } return { fen: c.fen(), san: m.san, over: c.isGameOver(), mate: c.isCheckmate() }; };
export async function evalAt(fen, o) { const c = new Chess(fen); if (c.isCheckmate()) return [{ mate: -0.5, pv: [] }]; if (c.isGameOver()) return [{ cp: 0, pv: [] }]; return engine.go(fen, o); }
export const roomy = (legal, bad) => legal - bad >= legal * .3 && legal - bad > 2 || bad === 1 && legal > 1;
export const drop = d => d.wBest - d.wWrong;

// Puzzle data for a position and the wrong move played in it.
// `bad` lists every move that falls into about the same trouble: those losing at least half of what the wrong move lost.
// `few` is true when there are plenty of safe moves, so the flashcard is about avoiding a danger.
// Otherwise only a move or two holds, and the task is to find it.
export async function analyse(fen, wrong, tag) {
  const legal = new Chess(fen).moves({ verbose: true }), one = { uci: wrong.uci, san: wrong.san };
  const a = await evalAt(fen, { ms: 800, mpv: 3, tag }), b = a && await evalAt(wrong.fen, { ms: 600, tag }), all = b && await evalAt(fen, { ms: 1300, mpv: legal.length, tag }); if (!all) return null;
  const w = winPct(a[0]), ww = Math.min(w, 100 - winPct(b[0])), seen = new Set(), san = u => play(fen, u).san;
  const top = a.filter(l => l && l.pv[0] !== wrong.uci && !seen.has(l.pv[0]) && seen.add(l.pv[0]));
  const best = top.filter((l, i) => !i || w - winPct(l) < 4).map(l => ({ uci: l.pv[0], san: san(l.pv[0]) })), isBest = new Set(best.map(m => m.uci));
  const limit = Math.max(8, (w - ww) / 2), bad = [one];
  if (w - ww >= 8) for (const l of all) if (l && l.pv[0] !== wrong.uci && !isBest.has(l.pv[0]) && !bad.some(m => m.uci === l.pv[0]) && winPct(all[0]) - winPct(l) >= limit) bad.push({ uci: l.pv[0], san: san(l.pv[0]) });
  return { fen, wrong: one, best, bad, few: roomy(legal.length, bad.length), pv: top[0]?.pv.slice(0, 6) || [], refute: b[0].pv.slice(0, 5), wBest: +w.toFixed(1), wWrong: +ww.toFixed(1) };
}

// Checks one side's moves in a game. Returns the mistakes, or null if the engine stopped or live() turned false.
export async function findMistakes(pos, me, { ms = 180, min = 10, tag, book = [], live = () => true, evals = [], onMove = () => {}, onFound = () => {}, onClose = () => {} }) {
  const n = pos.length, found = [];
  for (let i = 0; i < n; i++) {
    if (evals[i]) continue; onMove(i, n);
    const e = await evalAt(pos[i].fen, { ms, tag }); if (!live() || !e) return null; evals[i] = e[0];
  }
  const cand = []; for (let i = 0; i < n - 1; i++) if (side(pos[i].fen) === me && winPct(evals[i]) - (100 - winPct(evals[i + 1])) >= min * .7) cand.push(i);
  for (const [k, i] of cand.entries()) {
    onClose(k, cand.length); const d = await analyse(pos[i].fen, pos[i + 1], tag); if (!live() || !d) return null;
    if (book[i] != null && drop(d) < 20) continue; // a known opening move, not a mistake of theirs
    if (drop(d) >= min && d.best.length) { const f = { ply: i, ...d, last: pos[i].uci || null }; found.push(f); onFound(f); }
  }
  return found;
}
