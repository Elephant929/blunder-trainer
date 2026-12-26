// The list of openings: every named line in lichess-org/chess-openings (public domain, CC0), plus a few known mainly from the internet.
// openings.txt has one per line: code|name|moves. The code is the ECO code, or * for an internet one, or ~ for a set-up played in any order against anything.
let book = null;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').toLowerCase();
// Other names people use for a line in the list.
const ALSO = { 'Amar Opening': 'ammonia opening', 'Bongcloud Attack': 'bongcloud opening meme', 'Italian Game: Two Knights Defense, Fried Liver Attack': 'fried liver', 'Sicilian Defense: Smith-Morra Gambit': 'morra', 'Hippopotamus Defense': 'hippo', 'Italian Game: Evans Gambit': 'evans', 'Blackmar-Diemer Gambit': 'bdg', 'Zukertort Opening: Tennison Gambit': 'icbm', 'Queen\'s Pawn Game: London System': 'london' };
export const POPULAR = ['Cow Opening', 'Alien Gambit', 'Martian Gambit', 'ICBM Gambit (Intercontinental Ballistic Missile)', 'Italian Game', 'Italian Game: Evans Gambit', 'Italian Game: Two Knights Defense, Fried Liver Attack', 'King\'s Gambit', 'Queen\'s Gambit', 'Queen\'s Pawn Game: London System', 'Ruy Lopez', 'Scotch Game', 'Danish Gambit', 'Vienna Gambit, with Max Lange Defense', 'Four Knights Game: Halloween Gambit', 'Sicilian Defense: Smith-Morra Gambit', 'Blackmar-Diemer Gambit', 'English Opening', 'Bongcloud Attack', 'Scholar\'s Mate',
  'Cow Opening, for Black', 'Petrov\'s Defense: Stafford Gambit', 'Englund Gambit: Main Line', 'Caro-Kann Defense', 'French Defense', 'Scandinavian Defense', 'Sicilian Defense: Najdorf Variation', 'Sicilian Defense: Dragon Variation', 'King\'s Indian Defense', 'Slav Defense', 'Queen\'s Gambit Declined', 'Queen\'s Gambit Accepted', 'Dutch Defense', 'Pirc Defense', 'Benko Gambit', 'Indian Defense: Budapest Gambit', 'Latvian Gambit', 'Italian Game: Two Knights Defense, Traxler Counterattack', 'Blackburne Shilling Gambit', 'Hippopotamus Defense', 'Fool\'s Mate'];
const SILLY = /cow opening|alien|martian|icbm|bongcloud|potato|shilling|fools mate|scholars mate|hippo|orangutan|drunken|monkeys bum|toilet|crab|halloween|fried fox|creepy|jerome|frankenstein|wayward queen|grob|lemming|crocodile|sodium|vulture|pterodactyl|amar opening|elephant|kangaroo|horsefly|raptor|snake|hammerschlag|barnes opening$|stafford|fishing pole|ware opening|global|double duck/;

export async function loadBook(text) {
  if (book) return book;
  text ??= await fetch('openings.txt').then(r => { if (!r.ok) throw new Error('openings'); return r.text(); });
  const root = { next: new Map(), n: 0 }, names = new Map();
  for (const row of text.split('\n')) {
    if (!row) continue; const [code, name, line] = row.split('|'), moves = line.split(' '); let at = root;
    if (code !== '~') { for (const m of moves) { at.n++; let to = at.next.get(m); if (!to) at.next.set(m, to = { next: new Map(), n: 0 }); at = to; } at.n++; if (!at.name || code === '*') at.name = name; }
    const old = names.get(name); if (!old) names.set(name, { code, name, moves, first: moves }); else { if (moves.length > old.moves.length) old.moves = moves; if (moves.length < old.first.length) old.first = moves; }
  }
  const list = [...names.values()];
  for (const o of list) { o.setup = o.code === '~'; o.gambit = /gambit/i.test(o.name); o.silly = SILLY.test(plain(o.name)); o.side = owner(o, names); o.find = plain(`${o.name} ${ALSO[o.name] || ''} ${o.code}`); }
  return book = { root, list, names };
}
// Whose opening it is. The last part of the name decides: a defence or counter is Black's, a gambit belongs to whoever offers it,
// and accepting or declining one is the other side's choice. Anything else belongs to the side that made the naming move.
const other = x => x === 'w' ? 'b' : 'w';
function owner(o, names) {
  if (/, for Black$/.test(o.name)) return 'b'; if (o.setup) return 'w';
  const by = x => x.first.length % 2 ? 'w' : 'b', name = o.name.replace(/, with .*/, ''), part = name.split(/[:,] /).at(-1), offers = n => by(names.get(n.slice(0, n.search(/gambit(?!.*gambit)/i) + 6)) || o);
  if (/counter|defen[sc]e(?! gambit)/i.test(part) && !/^anti-/i.test(part)) return 'b';
  if (/gambit/i.test(part)) return /(accepted|declined)$/i.test(part) ? other(offers(name)) : offers(name);
  if (/attack|system|mate|trap/i.test(part)) return by(o);
  if (/gambit/i.test(name)) return /declined/i.test(name) ? other(offers(name)) : offers(name);
  if (/^[^:]*defen[sc]e: ([^:]*, )?(Alapin|Exchange|Advance|Panov|Accelerated Panov|Closed|Nyezhmetdinov-Rossolimo|Moscow|Fantasy|Sämisch|Averbakh)/i.test(name) && !/^Semi-Slav/.test(name) || /^French Defense: Tarrasch/.test(name) || part === 'Four Knights Game') return 'w'; // what White picks against a defence
  return /defen[sc]e/i.test(name) ? 'b' : by(names.get(name.split(/[:,]/)[0]) || o);
}
// side: 'w' or 'b', or nothing for both. kind: 'popular', 'gambits', 'silly' or 'all'. Words in q may come in any order.
export function search({ list, names }, q, kind, side) {
  const w = plain(q).split(/\s+/).filter(Boolean), of = o => o && (!side || o.side === side); if (!w.length && kind === 'popular') return POPULAR.map(n => names.get(n)).filter(of);
  const l = list.filter(o => of(o) && (w.length || kind !== 'gambits' || o.gambit) && (w.length || kind !== 'silly' || o.silly) && w.every(x => o.find.includes(x)));
  return w.length ? l.sort((a, b) => !plain(a.name).startsWith(w[0]) - !plain(b.name).startsWith(w[0]) || a.name.length - b.name.length) : l;
}
// Where a run of moves (SAN) stands in the book: {node, name}. node is null once it has left the book; name is the last one passed.
export function locate({ root }, moves) { let node = root, name = ''; for (const m of moves) { node = node?.next.get(m); if (!node) break; if (node.name) name = node.name; } return { node: node || null, name }; }
// The known moves from there, most played in the book first: [{san, n, name}].
export const known = node => node ? [...node.next].map(([san, x]) => ({ san, n: x.n, name: x.name || '' })).sort((a, b) => b.n - a.n) : [];
// The moves to practise: the opening itself, and when that is short, what usually follows it.
export function lineOf(b, o, want = 10) { const l = [...o.moves]; if (o.setup) return l; let { node } = locate(b, l); while (l.length < want && node?.next.size) { const k = known(node)[0]; l.push(k.san); node = node.next.get(k.san); } return l; }
// The side's next move in this opening after `moves`, or null when the line is finished or they have gone their own way.
export function nextMove(o, line, moves, side, legal) {
  if (o.setup) { if ((moves.length % 2 ? 'b' : 'w') !== side || side !== o.side) return null; const left = o.moves.filter((_, i) => (i % 2 ? 'b' : 'w') === side), mine = moves.filter((_, i) => (i % 2 ? 'b' : 'w') === side); for (const m of mine) { const i = left.indexOf(m); if (i >= 0) left.splice(i, 1); } return left.find(m => legal.includes(m)) || null; }
  return moves.length < line.length && moves.every((m, i) => m === line[i]) ? line[moves.length] : null;
}
