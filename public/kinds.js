// The types of move, from brilliant to blunder: their names, colours and symbols, and how a move gets its type.
import { Chess } from './chess.js';
import { winPct } from './engine.js';
import { evalAt, play } from './analysis.js';
import { exchange, gives } from './tactics.js';
import { loadBook, locate } from './openings-book.js';
// [name, several of them, symbol, colour, what it means]
export const KINDS = {
  brilliant: ['Brilliant move', 'brilliant moves', '!!', '#12a79b', 'Gives up a piece, and it’s the best move or close to it.'],
  great: ['Great move', 'great moves', '!', '#4a86d8', 'The only good move, and you found it.'],
  best: ['Best move', 'best moves', '★', '#4f9a35', 'As good as anything the engine would play.'],
  good: ['Good move', 'good moves', '✓', '#7da65a', 'Solid. It keeps your chances.'],
  book: ['Book move', 'book moves', '≡', '#9a6b43', 'A known opening move that many players have used before you.'],
  tricky: ['Tricky move', 'tricky moves', '!?', '#a45be6', 'Not a bad move. It sets a trap or a hard question, and a wrong answer costs your opponent.'],
  slip: ['Inaccuracy', 'inaccuracies', '?!', '#efb51d', 'A little worse than it could be.'],
  mistake: ['Mistake', 'mistakes', '?', '#ee8630', 'Costs a good part of your chances.'],
  miss: ['Miss', 'misses', '×', '#f2688c', 'Your opponent slipped, and you didn’t punish it.'],
  blunder: ['Blunder', 'blunders', '??', '#d2322d', 'Throws a lot away: a piece, the game or a win.']
};
export const RATE = Object.fromEntries(Object.entries(KINDS).map(([k, x]) => [k, x[0]]));
export const isBad = k => /^(mistake|miss|blunder)$/.test(k);
export const mark = k => KINDS[k] ? `<i class="mk ${k}" aria-hidden="true">${KINDS[k][2]}</i>` : '';
export const legend = () => `<details class="legend"><summary>What do the move types mean?</summary>${Object.entries(KINDS).map(([k, x]) => `<p>${mark(k)}<span><b>${x[0]}.</b> ${x[4]}</span></p>`).join('')}</details>`;

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 1 };
const uniq = l => { const s = new Set(); return l.filter(x => x?.pv?.[0] && !s.has(x.pv[0]) && s.add(x.pv[0])); }, mover = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
// Does the move set a problem? after: the position it leads to, b: the engine's best replies there. Returns what makes it tricky, or null.
function trap(after, b, lure) {
  const c = new Chess(after), l = uniq(b); if (l.length < 2 || c.isCheck() || c.moves().length < 8) return null;
  const v = winPct(l[0]), best = mover(c, l[0].pv[0]); c.undo(); if (v > 66) return null;
  if (lure && best.to !== lure.sq) return { bait: lure.piece, sq: lure.sq, san: best.san };
  // Only one reply holds, and it isn't plain to see: not a simple capture. Most other replies hand over a good part of the game.
  const plain = best.promotion || best.captured && VAL[best.captured] >= VAL[best.piece], next = winPct(l[1]), third = l[2] ? winPct(l[2]) : 0;
  return !plain && v - next >= 7 && v - third >= 10 && 100 - third >= 45 ? { san: best.san } : null;
}
// Something the move left to be taken that looks free, though taking it goes wrong. Those captures are looked at one by one.
export async function findLure({ fen, uci, after, a, b, tag }) {
  if (!a?.[0] || !b?.[0]?.pv?.[0] || winPct(a[0]) - (100 - winPct(b[0])) >= 12) return null; const c = new Chess(after), v = winPct(b[0]); if (c.isCheck() || v > 66) return null;
  // What was already free before the move doesn't count.
  const flip = fen.split(' '); flip[1] = flip[1] === 'w' ? 'b' : 'w'; flip[3] = '-'; let was = null; try { was = new Chess(flip.join(' ')); if (new Chess(fen).isCheck()) was = null; } catch { /* no such position */ }
  const l = [...new Set(c.moves({ verbose: true }).filter(m => m.captured).map(m => m.to))].map(sq => ({ sq, n: exchange(c, sq) })).filter(x => x.n > 0 && !(was && x.sq !== uci.slice(2, 4) && exchange(was, x.sq) >= x.n)).sort((x, y) => y.n - x.n).slice(0, 2);
  for (const { sq } of l) {
    const m = c.moves({ verbose: true }).filter(m => m.to === sq && m.captured).sort((x, y) => VAL[x.piece] - VAL[y.piece])[0], u = m.from + m.to + (m.promotion || ''); if (b[0].pv[0].slice(2, 4) === sq) continue;
    const e = await evalAt(play(after, u).fen, { ms: 300, tag }); if (!e?.[0]) return null; if (v - (100 - winPct(e[0])) >= 8) return { sq, piece: m.captured };
  }
  return null;
}
// Brilliant follows chess.com's public definition: a good piece sacrifice that is the best move or nearly, that doesn't leave you in a bad
// position, and without which you wouldn't be completely winning anyway. Checkmeow Play has the same rule (played() in its src/coach.js).
// The move is judged from the position after it, because it can be missing from the engine's first three lines. Returns {gives, now, take}, or null.
export async function findGem({ fen, uci, after, a, b, tag }) {
  if (!a?.[0] || !b?.[0]?.pv?.[0]) return null; const g = gives(fen, uci, true), legal = new Chess(fen).moves().length, first = 100 - winPct(b[0]); if (!g || legal < 5 || first < 47 || winPct(a[0]) - first >= 5) return null;
  const d = uniq(await evalAt(fen, { ms: 900, mpv: 3, tag }) || []), e = d.length && await evalAt(after, { ms: 900, tag }); if (!e?.[0]) return null; const now = 100 - winPct(e[0]); if (now < 50 || winPct(d[0]) - now >= 2) return null;
  const plain = l => l.find(x => x.pv[0] !== uci && !gives(fen, x.pv[0], true)), safe = plain(d) || plain(uniq(await evalAt(fen, { ms: 900, mpv: legal, tag }) || [])); if (!safe || winPct(safe) >= 92) return null;
  // What happens if the piece is taken, also when that is not the best answer.
  const c = new Chess(after), t = c.moves({ verbose: true }).filter(m => m.to === g.sq && m.captured).sort((x, y) => VAL[x.piece] - VAL[y.piece])[0]; let take = null;
  if (t) { const m = c.move(t), k = c.isGameOver() ? null : await evalAt(c.fen(), { ms: 400, tag }), u = k?.[0]?.pv?.[0], r = u && mover(c, u); if (r) take = { san: m.san, reply: r.san, takes: r.captured }; }
  return { ...g, now: Math.round(now), take };
}
// The extra looks that need the engine: whether the move is brilliant, and whether it sets a trap.
export async function lookCloser(o) { const gem = await findGem(o); return { gem, lure: gem ? null : await findLure(o) }; }
// The opening each move of a game belongs to, for as long as the moves are in the book. sans: the moves from the normal starting position.
export async function bookNames(sans) { const b = await loadBook().catch(() => null), out = []; for (let i = 0; b && i < sans.length; i++) { const at = locate(b, sans.slice(0, i + 1)); if (!at.node) break; out.push(at.name); } return out; }
export const isStart = fen => !fen || fen.split(' ')[0] === new Chess().fen().split(' ')[0];
// Big mistakes stay mistakes, also when they have a name in the book.
export const BIG = 20;
// a: the engine's best moves before (best first), b: its best replies after. mate: the move gives checkmate.
// lure, gem: from lookCloser(). book: the opening's name if the move is in the book. last: the move played just before it. before: the winning chances of the same side after its own previous move, if known.
export function classify({ fen, uci, after, a, b, mate, last, before, lure, gem, book }) {
  const l = uniq(a), w = winPct(a[0]), now = 100 - winPct(b[0]), lost = w - now, i = l.findIndex(x => x.pv[0] === uci), top = mate || i >= 0 && i < 3 && w - winPct(l[i]) < 2, out = { loss: +Math.max(0, lost).toFixed(1), now: +now.toFixed(1) };
  const legal = new Chess(fen).moves().length, next = l[1] ? winPct(l[1]) : w;
  if (gem && !mate) return { ...out, rate: 'brilliant', gem }; const inBook = book != null && lost < BIG && !mate;
  if (top && !mate && !inBook) {
    const m = mover(new Chess(fen), uci), back = m.captured && (VAL[m.captured] >= VAL[m.piece] || last && last.slice(2, 4) === m.to);
    if (!i && legal > 4 && w - next >= 10 && next < 90 && w >= 35 && !back && !m.promotion) return { ...out, rate: 'great' };
  }
  if (lost < (lure ? 12 : 9) && !mate) { const t = trap(after, b, lure); if (t) return { ...out, rate: 'tricky', trap: t, top }; }
  if (inBook) return { ...out, rate: 'book', book };
  if (top) return { ...out, rate: 'best' }; if (lost < 5) return { ...out, rate: 'good' };
  // A miss: the chance was there because the other side went wrong, and you are still about as well off as before that.
  if (lost >= 10 && before != null && w - before >= 8 && now >= before - 6 || a[0].mate > 0 && a[0].mate < 4 && !(b[0].mate <= 0) && now >= 50) return { ...out, rate: 'miss' };
  return { ...out, rate: lost < 10 ? 'slip' : lost < 20 ? 'mistake' : 'blunder' };
}
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
export const gemText = (g, san) => `${san} leaves a ${NAME[g.piece]} on ${g.sq} to be taken. ${g.take ? `After ${g.take.san}, ${g.take.reply}${g.take.reply.includes('#') ? ' is checkmate' : g.take.takes ? ` takes the ${NAME[g.take.takes]}` : g.take.reply.includes('+') ? ' comes with check' : ' is strong'}.` : 'It is safer than it looks.'} Winning chances: about ${g.now}%.`;
export const bookText = name => `This move is in the opening book${name ? `: ${name}` : ''}.`;
export const trapText = (t, who = 'your opponent') => t.bait ? `The ${NAME[t.bait]} on ${t.sq} looks free, but taking it is a mistake. The right answer is ${t.san}.` : `Not a bad move: it asks ${who} a hard question. Only ${t.san} answers it well.`;
