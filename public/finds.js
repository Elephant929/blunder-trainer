// Playing the puzzles found in your games: the best move, or a brilliant one you could have played.
import { Board } from './board.js';
import { play, side } from './analysis.js';
import { tellStory } from './story.js';
const GREEN = '#0b8a5d', RED = '#d9232c', $ = id => document.getElementById(id);

// app: {esc, num, lineHtml, source, get, save, back, bots, play, playFrom}
export function initFinds(app) {
  const { esc } = app, board = new Board($('fb'), onTry); let q = [], cur = null, story = null; // cur: {id, f, stage, missed, hint}
  const flip = () => side(cur.f.fen) === 'b', me = () => flip() ? 'Black' : 'White';
  function start(ids) { q = [...ids]; next(); }
  function next() { story?.stop(); story = null; let f; do { const id = q.shift(); f = id && app.get(id); cur = f ? { id, f, stage: 'ask' } : null; } while (!f && q.length); if (!cur) return app.back(); ask(); scrollTo(0, 0); }
  function ask(msg = '') {
    story?.stop(); story = null;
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
    const top = `<h2>${!uci ? `The ${brill ? 'brilliant' : 'best'} move is ${esc(b.san)}` : brill ? `Brilliant! ${esc(san)}` : `${esc(san)} is the best move`}</h2>`, foot = `<div class="row"><button ${brill ? '' : 'class="go"'} data-f="next">${q.length ? 'Next puzzle' : 'Finish'}</button><button data-f="again">Try it again</button>${f.type === 'best' ? '' : '<button data-f="on">Play on from here</button>'}${q.length ? '<button data-f="back">All puzzles</button>' : ''}</div>${app.source(f)}`;
    if (brill && u === b.uci) story = tellStory({ root: $('fp'), board, f, flip: flip(), esc, top, foot });
    else $('fp').innerHTML = `${top}${app.lineHtml('f', 'How it goes', f.fen, f.pv)}<p>${same ? 'You found it in the game too. Well played.' : `In the game you played <b>${esc(f.played.san)}</b>.`}</p><p>Next best move: ${Math.round(f.next)}% chance to win. ${esc(b.san)}: ${Math.round(f.w)}%.</p>${foot}`;
    app.save(id, { ...f, tries: (f.tries || 0) + 1, solved: f.solved || !!uci && !cur.missed });
  }
  const acts = { play: () => app.play(cur.f.fen, $('fbot').value, me() === 'White' ? 'w' : 'b', cur.id), on: () => app.playFrom(play(cur.f.fen, cur.f.best[0].uci).fen, flip() ? 'b' : 'w'), hint: () => { cur.hint = true; ask(); }, show: () => done(), next, again: () => { cur = { id: cur.id, f: app.get(cur.id) || cur.f }; ask(); }, back: () => app.back() };
  $('fp').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b && cur) acts[b.dataset.f](); });
  return { start, board, flip, active: () => !!cur, stop: () => { cur = null; q = []; story?.stop(); story = null; } };
}
