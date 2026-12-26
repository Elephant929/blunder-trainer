// Each coach recommends a sound move in its own style: the engine lists the moves, the coach picks its favourite among the good ones.
import { Chess, SQUARES } from './chess.js';
import { winPct } from './engine.js';
export const RATE = { best: 'Best move', good: 'Good move', slip: 'Small slip', mistake: 'Mistake', blunder: 'Blunder' };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const dist = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a[1] - b[1]));

// What a move does, worked out from the board, so a coach never claims something that isn't there.
function look(fen, uci) {
  const c = new Chess(fen), me = c.turn(), foe = me === 'w' ? 'b' : 'w', sees = sq => SQUARES.filter(s => c.attackers(s, me).includes(sq)), was = sees(uci.slice(0, 2)), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  const pieces = c.board().flat().filter(p => p?.color === foe), king = pieces.find(p => p.type === 'k').square;
  // An enemy piece the moved piece now attacks, that is undefended or worth more.
  const target = pieces.filter(p => p.type !== 'k' && c.attackers(p.square, me).includes(m.to) && (!c.attackers(p.square, foe).length || VAL[p.type] > VAL[m.promotion || m.piece])).sort((a, b) => VAL[b.type] - VAL[a.type])[0];
  // Enemy pieces it presses on that it didn't before, and how many more squares it covers.
  const now = sees(m.to), press = pieces.filter(p => p.type !== 'k' && now.includes(p.square) && !was.includes(p.square)).sort((a, b) => VAL[b.type] - VAL[a.type]);
  const home = me === 'w' ? '1' : '8';
  return { uci, piece: m.piece, far: dist(m.from, m.to), san: m.san, mate: c.isCheckmate(), check: c.isCheck(), take: m.captured, target, press, scope: m.piece === 'k' ? 0 : now.length - was.length, castle: /^O/.test(m.san), out: /[nb]/.test(m.piece) && m.from[1] === home && m.to[1] !== home, centre: m.piece === 'p' && /^[de][45]$/.test(m.to), closer: dist(m.from, king) - dist(m.to, king), near: dist(m.to, king) <= 3 };
}
const COACH = {
  ginger: {
    like: f => (f.check ? 5 : 0) + (f.take ? 4 : 0) + (f.near ? 2 : 0) + f.closer * .5,
    say: f => f.check ? 'Check! Give the king no rest.' : f.take ? `Take the ${NAME[f.take]}. Grab first, ask later.` : f.near ? 'Get close to the king. That is where games end.' : f.closer > 0 ? 'Forward! Bring it towards the king.' : 'Not my usual pounce, but it is a strong move.',
    ouch: 'Ha! My turn to attack.'
  },
  maisey: {
    like: f => (f.target ? 4 + VAL[f.target.type] * .3 : 0) - (f.check ? 1 : 0) - (f.take ? 1 : 0),
    say: f => f.take ? `Take the ${NAME[f.take]} while they are looking the other way.` : f.target ? `It sneaks up on the ${NAME[f.target.type]} on ${f.target.square}. See if they notice.` : f.check ? 'A little check, just to annoy them.' : 'Quiet and sneaky. Wait for them to slip.',
    ouch: 'Purr. I was waiting for that.'
  },
  mittens: {
    like: f => (f.near ? 3 : 0) + (f.check || f.take ? 0 : 2) + Math.min(2, f.press.length) + Math.max(-1, Math.min(2, f.scope * .3)),
    say: f => { const p = f.press[0]; return f.check ? 'A tiny tap on the king. Check.' : f.take ? `Take the ${NAME[f.take]}. Softly.` : f.near ? 'One soft paw closer to the king.' : p ? `It leans on the ${NAME[p.type]} on ${p.square}. Now keep leaning.` : f.scope > 0 ? 'It covers more squares. Fewer places for them to hide.' : 'A quiet little move. They will not even worry.'; },
    ouch: 'Aww. That will hurt in a minute.'
  },
  badminton: {
    like: f => (f.piece === 'b' ? 2 + f.far * .5 : 0) + (f.check ? 3 : 0) + (f.target ? 3 + VAL[f.target.type] * .2 : 0) + Math.min(2, f.press.length) * 1.5 + (f.out ? 2 : 0),
    say: f => { const p = f.press[0]; return f.check ? 'Smash! Check, and the king has to run.' : f.target ? `Drop shot! The ${NAME[f.target.type]} on ${f.target.square} has to move.` : f.piece === 'b' && f.far > 1 ? 'A long shot with the bishop. Hit them from the back of the court.' : f.take ? `Kill shot. Take the ${NAME[f.take]}.` : p ? `Play it at the ${NAME[p.type]} on ${p.square} and make them run.` : f.out ? 'Quick feet! Get this piece into the rally.' : f.castle ? 'Back to the middle of the court. King safe, ready for the next shot.' : 'Keep the rally going. Good shot, good position.'; },
    ouch: 'Out! That one landed over the line.'
  },
  ged: {
    like: f => (f.castle ? 5 : 0) + Math.min(2, f.press.length) * 2 + (f.out ? 2 : 0) + (f.centre ? 1 : 0) + Math.max(-2, Math.min(4, f.scope * .5)),
    say: f => {
      const p = f.press[0], on = p && `puts pressure on the ${NAME[p.type]} on ${p.square}`;
      return f.castle ? 'Your king gets safe and your rook joins in. A better position in one move.' : p && f.scope > 0 ? `This improves your piece and ${on}.` : p ? `This ${on}. Make them defend it.` : f.take ? `Take the ${NAME[f.take]}, calmly. Then look at what improved.` : f.scope > 0 ? 'This improves your position. The piece covers more of the board from there.' : 'No rush. A calm move that keeps your position in good shape.';
    },
    ouch: 'Careful. Let’s look at that one again.'
  }
};
// What a move achieves, in plain words, or '' when nothing stands out.
export function explain(fen, uci) {
  const f = look(fen, uci), p = f.press[0];
  const l = [f.castle && 'gets the king safe and brings the rook in', f.take && `takes the ${NAME[f.take]}`, f.check && 'gives check', p && `puts pressure on the ${NAME[p.type]} on ${p.square}`, f.out && 'brings a piece into play', f.centre && 'takes space in the middle', !f.castle && !f.out && f.scope > 2 && 'gives the piece more squares'].filter(Boolean).slice(0, 2);
  return l.length ? `${f.san} ${l.join(' and ')}.` : '';
}
export const ouch = style => COACH[style]?.ouch || '';
// lines: the engine's list, best first. Only moves within 5 points of the best are ever recommended.
export function advise(style, fen, lines) {
  const l = lines.filter(Boolean), w = winPct(l[0]), k = COACH[style];
  const f = (l[0].mate > 0 ? l.slice(0, 1) : l.filter(x => w - winPct(x) < 5)).map((x, i) => ({ ...look(fen, x.pv[0]), i }));
  const best = f.sort((a, b) => k.like(b) - k.like(a) || a.i - b.i)[0];
  return { uci: best.uci, san: best.san, text: best.mate ? 'That is checkmate. Finish it!' : l[0].mate > 0 ? 'There is a forced checkmate here, and this starts it.' : k.say(best) };
}
// Rates a move. fen: before it. p: the move played, from play(). a, b: the engine's lines before and after. who: who replies, by name, or 'you'.
export function judge(fen, uci, p, a, b, who) {
  const list = a.filter(Boolean), w = winPct(list[0]), lost = w - (100 - winPct(b[0])), top = list[0].pv[0], r = {}, whose = who === 'you' ? 'their' : 'your';
  r.rate = p.mate || list.slice(0, 3).some(l => w - winPct(l) < 2 && l.pv[0] === uci) ? 'best' : lost < 5 ? 'good' : lost < 10 ? 'slip' : lost < 20 ? 'mistake' : 'blunder';
  r.loss = +Math.max(0, lost).toFixed(1); const fine = r.rate === 'best' || r.rate === 'good', plan = explain(fen, fine ? uci : top); if (plan) r.plan = plan; if (fine) return r;
  const c = new Chess(fen), mv = u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); r.better = mv(top).san; c.undo(); mv(uci);
  const u = b[0].pv[0]; if (!u) return r; r.reply = b[0].pv.slice(0, 5); const t = mv(u);
  r.why = b[0].mate > 0 ? (b[0].mate === 1 ? `It lets ${who} give checkmate with ${t.san}.` : `It lets ${who} force checkmate in ${b[0].mate}, starting with ${t.san}.`) : t.captured ? `It lets ${who} take ${whose} ${NAME[t.captured]} with ${t.san}.` : `It lets ${who} play ${t.san}${c.isCheck() ? ', with check' : ''}.`;
  return r;
}
