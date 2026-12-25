import { Chess, validateFen } from './chess.js';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const isFen = t => { t = t.trim(); if (!/^([rnbqkp1-8]+\/){7}[rnbqkp1-8]+\s+[wb]\b/i.test(t)) return null; const p = t.split(/\s+/); const f = [p[0], p[1], p[2] || '-', p[3] || '-', p[4] || '0', p[5] || '1'].join(' '); return validateFen(f).ok ? f : null; };
export const split = t => t.replace(/\r/g, '').split(/(?=\[Event\s+")/).map(s => s.trim()).filter(s => /\d\s*\.|\[\w+\s+"/.test(s));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export function head(pgn) {
  const h = {}; for (const m of pgn.matchAll(/\[(\w+)\s+"([^"]*)"\]/g)) h[m[1]] = m[2];
  const url = [h.Link, h.Site].find(u => /^https:\/\/(www\.)?(chess\.com|lichess\.org)\//.test(u || '')) || '';
  const eco = /\/openings\/([^/?]+)/.exec(h.ECOUrl || '');
  const key = h.UTCDate && h.UTCTime ? [h.White, h.Black, h.UTCDate, h.UTCTime].join('|').toLowerCase() : pgn;
  return { id: 'g-' + hash(key) + hash(key + '#'), white: h.White || 'White', black: h.Black || 'Black', result: h.Result || '', date: (h.UTCDate || h.Date || '').replace(/\./g, '-').replace(/-\?\?/g, '').replace(/^\?+$/, ''), time: h.UTCTime || '', url, opening: h.Opening || (eco ? decodeURIComponent(eco[1]).replace(/-/g, ' ') : ''), fen: h.FEN || '', pgn };
}
// Every position in the game: [{fen, uci, san}], where uci/san is the move that led there.
export function positions(pgn) {
  const h = head(pgn), c = new Chess(h.fen || START), out = [{ fen: c.fen() }];
  let t = pgn.replace(/\[\w+\s+"[^"]*"\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  for (let p; p !== t;) { p = t; t = t.replace(/\([^()]*\)/g, ' '); }
  t = t.replace(/\$\d+/g, ' ').replace(/\d+\s*\.(\s*\.\.|\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ');
  for (const w of t.split(/\s+/)) {
    const san = w.replace(/[!?]+$/, '').replace(/0-0-0/, 'O-O-O').replace(/0-0/, 'O-O'); if (!san) continue;
    let m; try { m = c.move(san); } catch { throw new Error(`Move ${Math.ceil(out.length / 2)} (“${w.slice(0, 20)}”) could not be read. Copy the PGN again from Chess.com and check that it is a standard chess game.`); }
    out.push({ fen: c.fen(), uci: m.from + m.to + (m.promotion || ''), san: m.san });
  }
  return out;
}
export const SAMPLE = `[Event "Sample game"]
[White "Sample opponent"]
[Black "You"]
[Result "1-0"]
[Opening "Philidor Defence, Légal's mate"]

1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0`;
