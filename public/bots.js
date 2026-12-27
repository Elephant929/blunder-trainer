// Opponents. The engine lists the moves with their value, and each bot picks from that list the way a person of its level might.
import { Chess } from './chess.js';
import { engine, winPct } from './engine.js';
// spread: how readily it plays a worse move. cap: the most winning chances it gives away in one move, in points. mate: how often it sees a short mate.
// wrath: how it plays in evil mode, once the player has used up all three lives.
export const LIVES = 3;
export const BOTS = [
  // Tuned so that 250 points between two of them, or between Maisey and the engine's own 1320 setting, means about 4 wins in 5.
  { id: 'kamilla', wrath: { spread: 7.9, cap: 31, mate: .75, about: 900 }, name: 'Kamilla', person: 'kamilla', level: 'Rated 250', rated: true, about: 'Moves fast, hopes for the best and loves her knights.', spread: 18.5, cap: 57, mate: .35 },
  { id: 'olive', wrath: { spread: 7, cap: 28, mate: .8, about: 1000 }, name: 'Olive', cat: 'olive', level: 'Rated 400', rated: true, about: 'Shy. Hides his king, then forgets the rest.', spread: 14.6, cap: 48, mate: .45 },
  { id: 'lola', wrath: { spread: 7.4, cap: 29.5, mate: .78, about: 950 }, name: 'Lola', person: 'lola', level: 'Rated 450', rated: true, about: 'Dances all over the board with her queen.', spread: 13.8, cap: 46, mate: 0.47 },
  { id: 'chloe', wrath: { elo: 1320 }, name: 'Chloe', person: 'chloe', level: 'Rated 500', rated: true, about: 'Loves a capture, even a bad one.', spread: 13, cap: 44, mate: .5 },
  { id: 'finn', wrath: { spread: 6.6, cap: 27, mate: .82, about: 1050 }, name: 'Finn', person: 'finn', level: 'Rated 550', rated: true, about: 'Pushes his pawns and hopes for a new queen.', spread: 12.1, cap: 42, mate: 0.53 },
  { id: 'chin', wrath: { spread: 6.3, cap: 26, mate: .83, about: 1100 }, name: 'Chin', person: 'chin', level: 'Rated 600', rated: true, about: 'Leads with his chin. Brave first, careful later.', spread: 11.3, cap: 40, mate: .57 },
  { id: 'yuki', wrath: { elo: 1600 }, name: 'Yuki', person: 'yuki', level: 'Rated 700', rated: true, about: 'Quiet, with tricky knights.', spread: 9.9, cap: 36.5, mate: 0.64 },
  { id: 'ginger1', wrath: { elo: 1750 }, name: 'Ginger', cat: 'ginger', level: 'Rated 750', rated: true, about: 'Grabs pieces and wants a quick win. Long games bore him.', spread: 9.3, cap: 35, mate: .68 },
  { id: 'marco', wrath: { elo: 1700 }, name: 'Marco', person: 'marco', level: 'Rated 800', rated: true, about: 'Goes for your king. Runs out of steam in long games.', spread: 8.8, cap: 33.5, mate: 0.7 },
  { id: 'amara', wrath: { elo: 1800 }, name: 'Amara', person: 'amara', level: 'Rated 900', rated: true, about: 'Calm, with powerful rooks and good endgames.', spread: 7.9, cap: 31, mate: 0.75 },
  { id: 'maisey1', wrath: { elo: 1900 }, name: 'Maisey', cat: 'maisey', level: 'Rated 1000', rated: true, about: 'Careful, and much stronger in the endgame.', spread: 7, cap: 28, mate: .8 },
  { id: 'sven', wrath: { elo: 1950 }, name: 'Sven', person: 'sven', level: 'Rated 1100', rated: true, about: 'Starts slowly and gets better as the game goes on.', spread: 6.2, cap: 25.5, mate: 0.84 },
  { id: 'linh', wrath: { elo: 2000 }, name: 'Linh', person: 'linh', level: 'Rated 1200', rated: true, about: 'Loves a sharp game. Brilliant one day, reckless the next.', spread: 5.3, cap: 23, mate: 0.88 },
  { id: 'rufus', wrath: { elo: 2050 }, name: 'Rufus', cat: 'rufus', level: 'Rated 1250', rated: true, about: 'Trades everything he can, then plays the endgame.', spread: 4.9, cap: 22, mate: .9 },
  { id: 'uncle1', wrath: { elo: 2150 }, name: 'Relaxed Uncle', uncle: 'relaxed', level: 'Rated 1450', about: 'Feet up, no hurry. Lets a few chances go by.', elo: 1450 },
  { id: 'uncle2', wrath: { elo: 2350 }, name: 'Uncle Ged', uncle: 'ged', level: 'Rated 1700', about: 'Calm, solid and full of odd ideas, with a slip or two.', elo: 1700 },
  { id: 'pip', wrath: { spread: 8.6, cap: 33, mate: .72, about: 800 }, name: 'Pip', person: 'pip', strength: 150, level: 'Beginner', about: 'Just learned the rules. Often leaves pieces hanging.', spread: 22, cap: 60, mate: .35 },
  { id: 'nora', wrath: { elo: 1500 }, name: 'Nora', person: 'nora', strength: 600, level: 'Casual', about: 'Knows the basics, but misses simple threats.', spread: 11, cap: 40, mate: .6 },
  { id: 'bram', wrath: { elo: 1850 }, name: 'Bram', person: 'bram', strength: 1100, level: 'Improver', about: 'Plays sensibly and slips a few times a game.', spread: 6, cap: 26, mate: .85 },
  { id: 'rosa', wrath: { elo: 2200 }, name: 'Rosa', person: 'rosa', strength: 1250, level: 'Club player', about: 'Solid. Makes small errors, rarely big ones.', spread: 4.4, cap: 20, mate: 1 },
  // The coaches use Stockfish's own rating limit instead. style picks how they advise, in coaches.js.
  { id: 'ginger', wrath: { elo: 2700 }, name: 'Evil Ginger', cat: 'ginger', style: 'ginger', level: 'Rated 2000', evil: true, coach: true, elo: 2000, about: 'All attack. He takes everything, likes short games and gets bored in long endgames. He recommends checks and captures.' },
  { id: 'maisey', wrath: { elo: 2650 }, name: 'Evil Maisey', cat: 'maisey', style: 'maisey', level: 'Rated 1999', evil: true, coach: true, elo: 1999, about: 'Sneaky, and at her most powerful in the endgame. She recommends quiet moves that go after a loose piece.' },
  { id: 'ged', wrath: { elo: 2700 }, name: 'Uncle Ged', uncle: 'ged', style: 'ged', level: 'Rated 2000', coach: true, elo: 2000, about: 'Calm and good at everything. He looks for ideas out of the box, but slips now and then. He recommends moves that improve your position.' },
  { id: 'mittens', wrath: { elo: 2700 }, name: 'Mittens', cat: 'mittens', style: 'mittens', level: 'Rated 2000', coach: true, elo: 2000, about: 'Good all round. Some days he is the best of all, some days he is not. He recommends quiet moves that creep up on the king.' },
  { id: 'badminton', wrath: { elo: 2700 }, name: 'Badminton Chloe', person: 'badminton', style: 'badminton', level: 'Rated 2000', coach: true, elo: 2000, about: 'Loves her bishops, because they hit from far away. Weaker once they are gone. She recommends long shots that keep them running.' },
  // Retired, kept so that games saved against them still open.
  { id: 'mo', wrath: { elo: 1800 }, name: 'Coach Mo', piece: 'k', strength: 450, level: 'Easy game', coach: true, retired: true, spread: 14, cap: 45, mate: .5 },
  { id: 'vera', wrath: { elo: 2200 }, name: 'Coach Vera', piece: 'q', strength: 1150, level: 'Harder game', coach: true, retired: true, spread: 5.5, cap: 23, mate: .9 }
];
// The opponent as it is now: in evil mode it plays harder, and a coach stops helping.
export const as = (id, evil) => { const b = BOTS.find(b => b.id === id); return b && evil ? { ...b, ...b.wrath, level: `Evil mode, rated ${b.wrath.elo || b.wrath.about}`, name: /^Evil/.test(b.name) ? b.name : 'Evil ' + b.name, evil: true, coach: false, style: null } : b; };
// Its rating as a number. A bot that turned evil during the game counts as halfway between the two.
export const ratingOf = (id, evil) => { const b = BOTS.find(b => b.id === id), r = b.strength || +/\d+/.exec(b.level)[0]; return evil ? Math.round((r + (b.wrath.elo || b.wrath.about)) / 100) * 50 : r; };
// What each character is like at the board. like: moves they fancy, from 0 to about 2. power: rating points they gain or lose in this part of the game.
// form: how far their rating swings from one game to the next. slip: how often they simply miss something. often: how often a strong one follows its taste.
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, far = m => Math.max(Math.abs(m.from.charCodeAt(0) - m.to.charCodeAt(0)), Math.abs(m.from[1] - m.to[1]));
const piece = (p, n = .7) => m => m.piece === p ? n : 0, grab = m => (m.captured ? .6 + VAL[m.captured] * .1 : 0) + (/[+#]/.test(m.san) ? .5 : 0);
const GINGER = { like: grab, power: s => s.end ? -250 : s.move > 35 ? -150 : 40 }, MAISEY = { like: m => m.captured ? 0 : .2, power: s => s.end ? 500 : 80 }, GED = { like: (m, i) => i && !m.captured ? .7 : 0, often: .25, power: () => 60, slip: .015 };
const TRAITS = {
  ginger: GINGER, ginger1: GINGER, maisey: MAISEY, maisey1: MAISEY, ged: GED, uncle2: GED, mittens: { form: 250 },
  badminton: { like: m => m.piece === 'b' ? .8 + far(m) * .15 : 0, power: s => [-120, 60, 190][Math.min(2, s.bishops)] },
  kamilla: { like: piece('n', .4) }, chloe: { like: m => m.captured ? .3 : 0, power: () => -40 }, chin: { like: m => (/[+#]/.test(m.san) ? .5 : 0) + (m.piece !== 'p' && (m.color === 'w' ? m.to[1] > m.from[1] : m.to[1] < m.from[1]) ? .3 : 0) },
  olive: { like: m => /^O/.test(m.san) ? 2 : m.piece === 'k' ? .2 : 0 }, rufus: { like: m => m.captured && VAL[m.captured] >= VAL[m.piece] ? .9 : 0, power: s => s.end ? 200 : -40 }, uncle1: { like: m => m.captured ? 0 : .3 },
  lola: { like: piece('q', .6) }, finn: { like: piece('p') }, yuki: { like: m => m.piece === 'n' ? .8 : m.captured ? 0 : .2 }, marco: { like: m => /[+#]/.test(m.san) ? 1 : m.captured ? .2 : 0, power: s => s.end ? -150 : s.move < 25 ? 80 : 0 },
  amara: { like: piece('r'), power: s => s.end ? 200 : -30 }, sven: { power: s => s.move < 12 ? -100 : s.move < 30 ? 0 : 200 }, linh: { like: grab, form: 250 },
  pip: { like: piece('p', .5) }, nora: { like: piece('n') }, bram: { like: piece('b') }, rosa: { like: piece('r') }
};
// A new game's form, from -1 to 1. Everyone has good and bad days, some more than others.
export const newForm = (rnd = Math.random) => rnd() + rnd() - 1;
// The bot as it plays this move: how much its rating shifts, and which moves it fancies.
function mood(bot, fen, form = 0, rnd = Math.random) {
  const t = TRAITS[bot.id] || {}, [b, me, , , , no] = fen.split(' '), big = [...b].reduce((n, c) => n + (/[nbrq]/i.test(c) ? VAL[c.toLowerCase()] : 0), 0), s = { end: big <= 26, move: +no, bishops: (b.match(me === 'w' ? /B/g : /b/g) || []).length };
  return { like: t.like, shift: (t.power?.(s) || 0) + form * (t.form || 80) - (t.slip && rnd() < t.slip ? 700 : 0), often: t.often || .7 };
}
export function choose(bot, lines, rnd = Math.random, like = () => 0) {
  const l = lines.filter(Boolean), top = l[0], w = winPct(top);
  if (top.mate > 0 && top.mate <= 3 && rnd() < bot.mate) return top.pv[0];
  // When everything wins, the values are all alike, so it needs a push to finish the game.
  if (w > 96 && rnd() < .5 + bot.mate / 3) return top.pv[0];
  const ok = l.map((x, i) => ({ u: x.pv[0], i, d: w - winPct(x) })).filter(x => x.d <= bot.cap), sum = ok.reduce((s, x) => s + (x.p = Math.exp(like(x.u, x.i) - x.d / bot.spread)), 0);
  let r = rnd() * sum; for (const x of ok) if ((r -= x.p) <= 0) return x.u; return top.pv[0];
}
// form: from newForm(), the same for a whole game.
export async function botMove(bot, fen, form = 0, ms = 0) {
  const { like, shift, often } = mood(bot, fen, form), moves = new Map(new Chess(fen).moves({ verbose: true }).map(m => [m.from + m.to + (m.promotion || ''), m])), fancy = (u, i) => like && moves.has(u) ? like(moves.get(u), i) : 0;
  if (bot.elo) {
    const mate = [...moves].find(([, m]) => m.san.endsWith('#')); if (mate && Math.random() < .95) return mate[0]; // the limited engine often puts mate off
    const o = { ms: ms || 600, mpv: 5, tag: 'play', elo: Math.max(1320, Math.min(3100, bot.elo + Math.round(shift))) }, l = await engine.go(fen, o) || await engine.go(fen, o); if (!l) return;
    // Among moves about as good as the one picked, it often goes for the kind it likes.
    const pick = l.findIndex(x => x?.pv[0] === l.move); if (!like || pick < 0 || l[pick].mate > 0 || Math.random() > often) return l.move; const w = winPct(l[pick]);
    return l.map((x, i) => x && Math.abs(winPct(x) - w) <= 2 && x.pv[0] ? { u: x.pv[0], n: fancy(x.pv[0], i) } : null).filter(Boolean).reduce((a, b) => b.n > a.n ? b : a, { u: l.move, n: fancy(l.move, pick) }).u;
  }
  const n = moves.size, o = { ms: ms || 350, mpv: n, tag: 'play' }, l = await engine.go(fen, o) || await engine.go(fen, o), k = .72 ** (shift / 250);
  return l && choose({ ...bot, spread: bot.spread * k, cap: bot.cap * Math.sqrt(k) }, l, Math.random, fancy);
}
