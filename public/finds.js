// Playing the puzzles found in your games: the best move, or a brilliant one you could have played.
import { Board } from './board.js';
import { play, side, evalAt } from './analysis.js';
import { outcome } from './tactics.js';
import { explain } from './coaches.js';
import { engine, winPct } from './engine.js';
import { Chess } from './chess.js';
const NAME = { n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }, GREEN = '#0b8a5d', RED = '#d9232c', $ = id => document.getElementById(id);

// app: {esc, num, lineHtml, source, get, save, back, bots, play, playFrom}
export function initFinds(app) {
  const { esc } = app, board = new Board($('fb'), onTry); let q = [], cur = null; // cur: {id, f, stage, missed, hint}
  const flip = () => side(cur.f.fen) === 'b', me = () => flip() ? 'Black' : 'White';
  function start(ids) { q = [...ids]; next(); }
  function next() { let f; do { const id = q.shift(); f = id && app.get(id); cur = f ? { id, f, stage: 'ask' } : null; } while (!f && q.length); if (!cur) return app.back(); ask(); scrollTo(0, 0); }
  function ask(msg = '') {
    const { f } = cur, brill = f.type === 'brill', back = f.type === 'back'; cur.stage = 'ask'; if (f.out) return takeOver(); board.set({ fen: f.fen, flip: flip(), move: true, last: f.last, hint: cur.hint && f.best[0].uci.slice(0, 2) });
    $('fp').innerHTML = `<h2>${brill ? 'What could you do that is brilliant?' : back ? 'Turn it around' : 'Find the best move'}</h2><p><b>${me()} to move.</b> ${brill ? 'There is a brilliant move here. It lets a piece go, and it is worth it.' : back ? `You were losing, with a ${Math.round(f.before)}% chance to win. Then your opponent slipped. One move gets you back in the game.` : 'One move is clearly better than the rest.'}</p>${msg}<div class="row"><button data-f="hint" ${cur.hint ? 'disabled' : ''}>Hint</button><button data-f="show">Show me</button><button data-f="back">All puzzles</button></div>${app.source(f)}${q.length ? `<p class="dim">${q.length} more after this one.</p>` : ''}`;
  }
  function takeOver() {
    const { f } = cur; board.set({ fen: f.fen, flip: flip(), last: f.last });
    $('fp').innerHTML = `<h2>Win from a losing position</h2><p><b>You are ${me()}.</b> You were losing here, with a ${Math.round(f.w)}% chance to win. Take over and turn it around.</p><label for="fbot">Play against</label><select id="fbot">${app.bots()}</select><div class="row"><button class="go" data-f="play">Play from here</button>${q.length ? '<button data-f="next">Skip</button>' : ''}<button data-f="back">All puzzles</button></div>${app.source(f)}`;
  }
  function onTry(uci) {
    const { f } = cur, p = play(f.fen, uci); if (!p || cur.stage !== 'ask') return;
    if (p.mate || f.best.some(b => b.uci === uci)) return done(p, uci);
    const x = cur; cur.stage = 'miss'; cur.missed = true; board.set({ fen: p.fen, flip: flip(), last: uci });
    $('fp').querySelector('h2').nextElementSibling.innerHTML = `<b class="bad">${esc(p.san)} is not the one${uci === f.played.uci ? '. You played it in the game too' : ''}.</b>`;
    setTimeout(() => { if (cur === x && x.stage === 'miss') ask(`<p class="bad" role="status">Not ${esc(p.san)}. Look again.</p>`); }, 1100);
  }
  function done(p, uci) {
    const { f, id } = cur, b = f.best[0], brill = f.type === 'brill', san = p?.san || b.san, u = uci || b.uci, same = f.played.uci === b.uci; cur.stage = 'done';
    board.set({ fen: f.fen, flip: flip(), arrows: [...same ? [] : [[f.played.uci, RED]], [u, GREEN]] });
    const why = brill && f.gives ? `<p>It lets the ${NAME[f.gives.piece]} on ${f.gives.sq} be taken, and ${me()} still comes out better. </p>` : '';
    $('fp').innerHTML = `<h2>${!uci ? `The ${brill ? 'brilliant' : 'best'} move is ${esc(b.san)}` : brill ? `Brilliant! ${esc(san)}` : `${esc(san)} is the best move`}</h2>${why}${brill ? `<div id="story">${story(f, f.pv)}</div>` : app.lineHtml('f', 'How it goes', f.fen, f.pv)}<p>${same ? 'You found it in the game too. Well played.' : `In the game you played <b>${esc(f.played.san)}</b>.`}</p><p>${brill ? 'Best without giving anything up' : 'Next best move'}: ${Math.round(brill ? f.other : f.next)}% chance to win. ${esc(b.san)}: ${Math.round(f.w)}%.</p><div class="row"><button class="go" data-f="next">${q.length ? 'Next puzzle' : 'Finish'}</button><button data-f="again">Try it again</button>${f.type === 'back' ? '<button data-f="on">Play on from here</button>' : ''}${q.length ? '<button data-f="back">All puzzles</button>' : ''}</div>${app.source(f)}`;
    if (brill) deeper(cur);
    app.save(id, { ...f, tries: (f.tries || 0) + 1, solved: f.solved || !!uci && !cur.missed });
  }
  // The process, move by move, and the outcome. mate: the engine sees a forced mate, in that many moves.
  function story(f, pv, mate, taken) {
    const o = outcome(f.fen, pv); if (!o) return ''; app.lineHtml('f', '', f.fen, o.ucis); let at = f.fen;
    const steps = o.ucis.map((u, i) => {
      const p = play(at, u), mine = !(i % 2), bait = i === 1 && f.gives && u.slice(2, 4) === f.gives.sq, text = p.mate ? `${p.san} is checkmate.` : bait ? `${p.san} takes your ${NAME[f.gives.piece] || 'pawn'}.` : explain(at, u) || `${p.san}.`; at = p.fen;
      return `<li><button data-a="ply" data-k="f" data-i="${i + 1}"><b>${mine ? 'You' : 'They'}</b><span>${esc(text)}${i === 0 && f.gives ? ` You let the ${NAME[f.gives.piece] || 'pawn'} on ${f.gives.sq} go.` : ''}</span></button></li>`;
    }).join('');
    const w = Math.round(f.w), end = o.mate ? 'Checkmate. You win.' : mate ? `You can force checkmate in ${mate} ${mate > 1 ? 'moves' : 'move'}, whatever they play.` : o.points > 0 ? `You win ${o.won}${o.lost ? ` for ${o.lost}` : ''}.` : o.points < 0 ? `You have given ${o.lost}${o.won ? ` for ${o.won}` : ''}, and your attack is worth more.` : 'You get back everything you gave, and your position is better.';
    return `<h3>The process</h3>${taken ? '<p class="dim">They can say no, but this is what happens if they take it.</p>' : ''}<ol class="story line">${steps}</ol><button data-f="watch">Watch it</button><h3>The outcome</h3><p class="end"><b>${end}</b> ${taken ? `If they say no, you still have a ${w}% chance to win.` : o.mate ? '' : `Your chance to win is ${w}%.`}</p>`;
  }
  // The saved line is short. Look further, and show what happens if they take the piece, since that is the point of the move.
  async function deeper(x) {
    const { f } = x, first = f.best[0].uci, at = play(f.fen, first).fen, live = () => cur === x && x.stage === 'done' && !x.watched;
    const c = new Chess(at), V = 'pnbrqk', eat = f.gives && c.moves({ verbose: true }).filter(m => m.to === f.gives.sq && m.captured).sort((a, b) => V.indexOf(a.piece) - V.indexOf(b.piece))[0], e = eat && eat.from + eat.to + (eat.promotion || '');
    const l = await evalAt(at, { ms: 700, tag: 'story' }); if (!live() || !l?.[0]) return; let pv = l[0].pv, mate = l[0].mate < 0 ? -l[0].mate + 1 : 0, taken = false;
    if (e && pv[0] !== e) { const r = await evalAt(play(at, e).fen, { ms: 900, tag: 'story' }); if (!live()) return; if (r?.[0] && winPct(r[0]) >= f.w - 5) { pv = [e, ...r[0].pv]; mate = r[0].mate > 0 ? r[0].mate + 1 : 0; taken = true; } }
    const most = mate ? 13 : 10; if ($('story')) $('story').innerHTML = story(f, [first, ...pv.slice(0, most)], mate, taken);
  }
  function watch() { const x = cur, l = [...$('story').querySelectorAll('li button')]; x.watched = true; clearInterval(timer); let i = 0; board.set({ fen: x.f.fen, flip: flip() }); timer = setInterval(() => { if (cur !== x || x.stage !== 'done' || !l[i]?.isConnected) return clearInterval(timer); l[i++].click(); if (i === l.length) clearInterval(timer); }, 1200); }
  let timer = 0;
  $('fp').addEventListener('click', e => { if (e.isTrusted && e.target.closest('.story')) { clearInterval(timer); cur.watched = true; } });
  const acts = { watch, play: () => app.play(cur.f.fen, $('fbot').value, me() === 'White' ? 'w' : 'b', cur.id), on: () => app.playFrom(play(cur.f.fen, cur.f.best[0].uci).fen, flip() ? 'b' : 'w'), hint: () => { cur.hint = true; ask(); }, show: () => done(), next, again: () => { cur = { id: cur.id, f: app.get(cur.id) || cur.f }; ask(); }, back: () => app.back() };
  $('fp').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b && cur) acts[b.dataset.f](); });
  return { start, board, flip, active: () => !!cur, stop: () => { cur = null; q = []; clearInterval(timer); engine.cancel('story'); } };
}
