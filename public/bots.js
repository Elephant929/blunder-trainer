// Opponents. The engine lists the moves with their value, and each bot picks from that list the way a person of its level might.
import { Chess } from './chess.js';
import { engine, winPct } from './engine.js';
// spread: how readily it plays a worse move. cap: the most winning chances it gives away in one move, in points. mate: how often it sees a short mate.
// wrath: how it plays in evil mode, once the player has used up all three lives.
export const LIVES = 3;
export const BOTS = [
  // Tuned so that 250 points between two of them, or between Maisey and the engine's own 1320 setting, means about 4 wins in 5.
  { id: 'kamilla', wrath: { spread: 7.9, cap: 31, mate: .75, about: 900 }, name: 'Kamilla', cat: 'kamilla', level: 'Rated 250', rated: true, about: 'Moves fast and hopes for the best.', spread: 18.5, cap: 57, mate: .35 },
  { id: 'chloe', wrath: { elo: 1320 }, name: 'Chloe', cat: 'chloe', level: 'Rated 500', rated: true, about: 'Loves a capture, even a bad one.', spread: 13, cap: 44, mate: .5 },
  { id: 'ginger1', wrath: { elo: 1750 }, name: 'Ginger', cat: 'ginger', level: 'Rated 750', rated: true, about: 'Has a plan, then gets distracted.', spread: 9.3, cap: 35, mate: .68 },
  { id: 'maisey1', wrath: { elo: 1900 }, name: 'Maisey', cat: 'maisey', level: 'Rated 1000', rated: true, about: 'Careful, with a mistake or two in every game.', spread: 7, cap: 28, mate: .8 },
  { id: 'uncle1', wrath: { elo: 2150 }, name: 'Relaxed Uncle', uncle: 'relaxed', level: 'Rated 1450', about: 'Feet up, no hurry. Lets a few chances go by.', elo: 1450 },
  { id: 'uncle2', wrath: { elo: 2350 }, name: 'Uncle Ged', uncle: 'ged', level: 'Rated 1700', about: 'Sitting up straight now. Calm and solid.', elo: 1700 },
  { id: 'pip', wrath: { spread: 8.6, cap: 33, mate: .72, about: 800 }, name: 'Pip', piece: 'p', strength: 150, level: 'Beginner', about: 'Just learned the rules. Often leaves pieces hanging.', spread: 22, cap: 60, mate: .35 },
  { id: 'nora', wrath: { elo: 1500 }, name: 'Nora', piece: 'n', strength: 600, level: 'Casual', about: 'Knows the basics, but misses simple threats.', spread: 11, cap: 40, mate: .6 },
  { id: 'bram', wrath: { elo: 1850 }, name: 'Bram', piece: 'b', strength: 1100, level: 'Improver', about: 'Plays sensibly and slips a few times a game.', spread: 6, cap: 26, mate: .85 },
  { id: 'rosa', wrath: { elo: 2200 }, name: 'Rosa', piece: 'r', strength: 1250, level: 'Club player', about: 'Solid. Makes small errors, rarely big ones.', spread: 4.4, cap: 20, mate: 1 },
  // The coaches use Stockfish's own rating limit instead. style picks how they advise, in coaches.js.
  { id: 'ginger', wrath: { elo: 2700 }, name: 'Evil Ginger', cat: 'ginger', style: 'ginger', level: 'Rated 2000', evil: true, coach: true, elo: 2000, about: 'All attack. He recommends checks, captures and going for the king.' },
  { id: 'maisey', wrath: { elo: 2650 }, name: 'Evil Maisey', cat: 'maisey', style: 'maisey', level: 'Rated 1999', evil: true, coach: true, elo: 1999, about: 'Sneaky. She recommends quiet moves that go after a loose piece.' },
  { id: 'ged', wrath: { elo: 2700 }, name: 'Uncle Ged', uncle: 'ged', style: 'ged', deep: true, level: 'Rated 2000', coach: true, elo: 2000, about: 'Calm. He explains every move you make, and recommends moves that improve your position and put pressure on their pieces.' },
  // Retired, kept so that games saved against them still open.
  { id: 'mo', wrath: { elo: 1800 }, name: 'Coach Mo', piece: 'k', strength: 450, level: 'Easy game', coach: true, retired: true, spread: 14, cap: 45, mate: .5 },
  { id: 'vera', wrath: { elo: 2200 }, name: 'Coach Vera', piece: 'q', strength: 1150, level: 'Harder game', coach: true, retired: true, spread: 5.5, cap: 23, mate: .9 }
];
// The opponent as it is now: in evil mode it plays harder, and a coach stops helping.
export const as = (id, evil) => { const b = BOTS.find(b => b.id === id); return b && evil ? { ...b, ...b.wrath, level: `Evil mode, rated ${b.wrath.elo || b.wrath.about}`, name: /^Evil/.test(b.name) ? b.name : 'Evil ' + b.name, evil: true, coach: false, style: null } : b; };
// Its rating as a number. A bot that turned evil during the game counts as halfway between the two.
export const ratingOf = (id, evil) => { const b = BOTS.find(b => b.id === id), r = b.strength || +/\d+/.exec(b.level)[0]; return evil ? Math.round((r + (b.wrath.elo || b.wrath.about)) / 100) * 50 : r; };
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
