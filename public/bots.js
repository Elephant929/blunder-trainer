// Opponents. The engine lists the moves with their value, and each bot picks from that list the way a person of its level might.
import { Chess } from './chess.js';
import { engine, winPct } from './engine.js';
// spread: how readily it plays a worse move. cap: the most winning chances it gives away in one move, in points. mate: how often it sees a short mate.
export const BOTS = [
  { id: 'pip', name: 'Pip', piece: 'p', level: 'Beginner', about: 'Just learned the rules. Often leaves pieces hanging.', spread: 22, cap: 60, mate: .35 },
  { id: 'nora', name: 'Nora', piece: 'n', level: 'Casual', about: 'Knows the basics, but misses simple threats.', spread: 11, cap: 40, mate: .6 },
  { id: 'bram', name: 'Bram', piece: 'b', level: 'Improver', about: 'Plays sensibly and slips a few times a game.', spread: 6, cap: 26, mate: .85 },
  { id: 'rosa', name: 'Rosa', piece: 'r', level: 'Club player', about: 'Solid. Makes small errors, rarely big ones.', spread: 4.4, cap: 20, mate: 1 },
  // These two use Stockfish's own rating limit instead.
  { id: 'maisey', name: 'Evil Maisey', piece: 'q', level: 'Rated 1999', evil: true, elo: 1999, about: 'She waits for one loose piece, then she pounces.' },
  { id: 'ginger', name: 'Evil Ginger', piece: 'k', level: 'Rated 2000', evil: true, elo: 2000, about: 'He is one point better than Maisey and never lets her forget it.' },
  { id: 'mo', name: 'Coach Mo', piece: 'k', level: 'Easy game', coach: true, about: 'Stops you after a mistake, explains it and lets you take it back.', spread: 14, cap: 45, mate: .5 },
  { id: 'vera', name: 'Coach Vera', piece: 'q', level: 'Harder game', coach: true, about: 'Coaches the same way, but plays a tighter game.', spread: 5.5, cap: 23, mate: .9 }
];
export function choose(bot, lines, rnd = Math.random) {
  const l = lines.filter(Boolean), top = l[0], w = winPct(top);
  if (top.mate > 0 && top.mate <= 3 && rnd() < bot.mate) return top.pv[0];
  // When everything wins, the values are all alike, so it needs a push to finish the game.
  if (w > 96 && rnd() < .5 + bot.mate / 3) return top.pv[0];
  const ok = l.map(x => ({ u: x.pv[0], d: w - winPct(x) })).filter(x => x.d <= bot.cap), sum = ok.reduce((s, x) => s + (x.p = Math.exp(-x.d / bot.spread)), 0);
  let r = rnd() * sum; for (const x of ok) if ((r -= x.p) <= 0) return x.u; return top.pv[0];
}
export async function botMove(bot, fen, ms = 350) {
  if (bot.elo) { const o = { ms: 600, tag: 'play', elo: bot.elo }; return (await engine.go(fen, o) || await engine.go(fen, o))?.move; }
  const n = new Chess(fen).moves().length, l = await engine.go(fen, { ms, mpv: n, tag: 'play' }) || await engine.go(fen, { ms, mpv: n, tag: 'play' });
  return l && choose(bot, l);
}
