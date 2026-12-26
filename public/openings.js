// Play any opening: a list of every opening and gambit, the moves with what each one does, and practice against a bot or moving both sides.
import { Chess } from './chess.js';
import { Board } from './board.js';
import { piece } from './look.js';
import { engine, winPct } from './engine.js';
import { evalAt } from './analysis.js';
import { explain } from './coaches.js';
import { loadBook, search, locate, known, nextMove, lineOf } from './openings-book.js';
const $ = id => document.getElementById(id), GREEN = '#0b8a5d', TAG = 'open', KINDS = [['popular', 'Popular'], ['gambits', 'Gambits'], ['silly', 'Silly and online'], ['all', 'All']];
const wait = ms => new Promise(f => setTimeout(f, ms)), uciOf = m => m.from + m.to + (m.promotion || '');

// app: {esc, bots, last, play, back, blocked, toast}
export function initOpenings(app) {
  const { esc } = app, board = new Board($('ob'), onMove); let book = null, side = null, kind = 'popular', q = '', shown = 30, s = null; // s: {o, line, me, mode, at, moves, ...}
  const game = (moves = s.moves) => { const c = new Chess(); for (const m of moves) c.move(m); return c; }, hist = moves => game(moves).history({ verbose: true });
  const sideName = x => x === 'w' ? 'White' : 'Black', turn = n => n % 2 ? 'b' : 'w', no = i => i % 2 ? '' : i / 2 + 1 + '.', what = (c, san) => { const m = c.move(san), fen = m.before; c.undo(); return explain(fen, uciOf(m)) || `${san}.`; };

  async function show() {
    if (app.blocked()) { $('op').innerHTML = '<h2>Play any opening</h2><p>Finish your live game first. Lichess doesn’t allow opening help while you play.</p>'; return board.set({ fen: new Chess().fen() }); }
    if (!book) { board.set({ fen: new Chess().fen() }); $('op').innerHTML = '<h2>Play any opening</h2><p>Getting the list…</p>'; try { book = await loadBook(); } catch { $('op').innerHTML = '<h2>Play any opening</h2><p class="bad">The list didn’t load. Check your connection.</p><div class="row"><button class="go" data-o="reload">Try again</button></div>'; return; } }
    s ? draw() : drawList();
  }
  function drawList() {
    engine.cancel(TAG); s = null; $('v-open').classList.add('pick'); board.set({ fen: new Chess().fen() });
    if (!side) return drawSides(); const t = sideName(side), n = search(book, '', 'all', side).length;
    $('op').innerHTML = `<button data-o="sides">‹ White or Black</button><h2 style="margin-top:14px">Openings to play for ${t}</h2><label for="oq">Search ${n.toLocaleString()} openings</label><input id="oq" type="search" autocomplete="off" placeholder="${side === 'w' ? 'Cow, Alien Gambit, London…' : 'Caro-Kann, Stafford, Sicilian…'}" value="${esc(q)}"><div class="chipbar">${KINDS.map(([k, t]) => `<button data-o="kind" data-k="${k}" aria-pressed="${k === kind}">${t}</button>`).join('')}</div><div id="olist"></div>`;
    drawRows(); $('oq').oninput = e => { q = e.target.value; shown = 30; drawRows(); };
  }
  function drawSides() {
    const card = (x, t) => `<button data-o="side" data-side="${x}"><img alt="" src="${piece(x + 'k')}"><span><b>Openings to play for ${t}</b><small>${search(book, '', 'all', x).length.toLocaleString()} openings and gambits</small></span></button>`;
    $('op').innerHTML = `<h2>Play any opening</h2><p>Which side do you want to play? You get every move and what it does. Then practise it against a bot, or move both sides yourself.</p><div class="sides">${card('w', 'White')}${card('b', 'Black')}</div><label for="oq" style="margin-top:18px">Or search all ${book.list.length.toLocaleString()} openings</label><input id="oq" type="search" autocomplete="off" placeholder="Cow, Alien Gambit, Sicilian…" value="${esc(q)}"><div id="olist"></div>`;
    drawRows(); $('oq').oninput = e => { q = e.target.value; shown = 30; drawRows(); };
  }
  function drawRows() {
    if (!side && !q.trim()) return $('olist').innerHTML = ''; const l = search(book, q, kind, side), txt = o => o.moves.map((m, i) => (no(i) && no(i) + ' ') + m).join(' ');
    $('olist').innerHTML = l.slice(0, shown).map(o => `<button class="item" data-o="open" data-n="${esc(o.name)}"><span><b>${esc(o.name)}</b><small>${esc(txt(o))}</small></span>${side ? '' : `<span class="n">${sideName(o.side)}</span>`}</button>`).join('') + (l.length > shown ? `<button data-o="more">Show more (${l.length - shown} left)</button>` : '') || elsewhere();
  }
  // Nothing on this side: say so, and offer the other side when it is there.
  function elsewhere() { if (!side) return '<p>Nothing found. Try fewer letters.</p>'; const n = search(book, q, 'all', side === 'w' ? 'b' : 'w').length, t = sideName(side === 'w' ? 'b' : 'w'); return `<p>Nothing found for ${sideName(side)}.${n ? '' : ' Try fewer letters.'}</p>${n ? `<div class="row"><button class="go" data-o="swap">See ${n} for ${t}</button></div>` : ''}`; }
  function open(o) { s = { o, line: lineOf(book, o), me: o.side, mode: 'learn', at: 0, moves: [], hints: true, surprise: true }; $('v-open').classList.remove('pick'); draw(); scrollTo(0, 0); }
  function setMode(mode) { engine.cancel(TAG); Object.assign(s, { mode, at: 0, moves: [], note: '', tip: null, off: null, ended: null, busy: false, own: 0, run: {} }); draw(); if (mode === 'bot') go(); if (mode === 'both') look(); }

  const steps = (moves, on, act) => `<ol class="omoves">${moves.map((m, i) => `${i % 2 ? '' : `<li><span class="no">${no(i)}</span>`}<button ${act ? `data-o="${act}" data-i="${i + 1}"` : 'disabled'} class="${i + 1 === on ? 'on' : ''} ${i < on ? 'past' : ''}">${esc(m)}</button>${i % 2 || i === moves.length - 1 ? '</li>' : ''}`).join('')}</ol>`;
  function draw() {
    const { o, line, me, mode } = s, tabs = [['learn', 'See the moves'], ['bot', 'Practise against a bot'], ['both', 'Move both sides']];
    const c = mode === 'learn' ? game(line.slice(0, s.at)) : game(), h = c.history({ verbose: true }), last = h.at(-1) && uciOf(h.at(-1)); let arrows = [], body = '', move = false, next;
    if (mode === 'learn') {
      const san = line[s.at]; if (san) { const m = c.move(san); arrows = [[uciOf(m), GREEN]]; c.undo(); } const at = locate(book, line.slice(0, s.at)).name;
      body = `<div class="say">${s.at ? `<p><b>${who(s.at - 1) === 'you' ? 'You' : 'They'} played:</b> ${esc(what(game(line.slice(0, s.at - 1)), line[s.at - 1]))}</p>` : ''}${san ? `<p><b>Next, ${who(s.at)}:</b> ${esc(what(c, san))}</p>` : `<p><b>That is the opening.</b> Now try it yourself.</p>`}${at && s.at && at !== o.name ? `<p class="dim">So far: ${esc(at)}</p>` : ''}</div><div class="row two"><button data-o="prev" ${s.at ? '' : 'disabled'}>Back</button>${san ? '<button class="go" data-o="next">Next move</button>' : '<button class="go" data-o="mode" data-m="bot">Practise it</button>'}</div>
<div class="advice test"><h3>Test it against a bot</h3><label for="obot3">A full game with recommended moves, starting right after the ${/gambit/i.test(o.name) ? 'gambit' : 'opening'}</label><div class="row"><select id="obot3">${app.bots()}</select><button class="go" data-o="test">Play</button></div></div>
<h3>All the moves</h3>${steps(line, s.at, 'goto')}${line.length > o.moves.length ? `<p class="dim">${esc(o.name)} is the first ${o.moves.length} move${o.moves.length > 1 ? 's' : ''} by both sides. The rest is what usually comes next.</p>` : ''}${o.setup ? `<p class="dim">${sideName(o.side)}’s moves work in almost any order, against almost anything. The other side’s moves here are only an example.</p>` : ''}<p class="dim" id="odds">${s.odds || ''}</p>`;
      if (!s.odds) odds();
    } else if (mode === 'bot') {
      move = !s.busy && !s.ended && c.turn() === me; next = move && s.tip; if (next && s.hints) arrows = [[next.uci, GREEN]];
      body = `<div class="say" role="status">${s.note ? `<p>${s.note}</p>` : ''}${s.ended ? '' : s.busy ? '<p>The bot is moving…</p>' : next ? (s.hints ? `<p><b>Your move:</b> ${esc(next.text)}</p>` : '<p><b>Your move.</b> What does this opening play here?</p>') : '<p>Looking for your best move…</p>'}</div>${s.ended ? `<label for="obot2">Keep playing from here against</label><select id="obot2">${app.bots()}</select><div class="row"><button class="go" data-o="play">Keep playing</button><button data-o="again">Practise again</button></div>` : `<div class="row"><button data-o="hints">${s.hints ? 'Hide the moves' : 'Show me the move'}</button><button data-o="again">Start over</button></div>`}<label class="check"><input type="checkbox" id="osur" ${s.surprise ? 'checked' : ''}> The bot sometimes plays something else</label>${steps(s.moves, s.moves.length)}`;
    } else {
      move = !c.isGameOver(); const { node, name } = locate(book, s.moves), k = known(node), mine = nextMove(o, line, s.moves, c.turn(), c.moves()); next = mine; if (mine) { const m = c.move(mine); arrows = [[uciOf(m), GREEN]]; c.undo(); }
      const L = k.slice(0, s.all ? 99 : 8), t = sideName(c.turn());
      body = `<div class="say" role="status"><p><b>${esc(name || 'Start')}</b></p><p>${c.isCheckmate() ? 'Checkmate.' : mine ? `${t} to move. In this opening: ${esc(what(c, mine))}` : node ? `${t} to move. You have gone your own way, but these moves are known too.` : s.best?.at === s.moves.join(' ') ? `${t} to move. No named opening from here. A good move: ${esc(what(c, s.best.san))}` : `${t} to move. No named opening from here.`}</p></div><div class="row"><button data-o="undo" ${s.moves.length ? '' : 'disabled'}>Take back</button><button data-o="again">Start over</button><button data-o="play1">Play on from here</button></div>${L.length ? `<h3>What ${t} can play</h3>${L.map(x => `<button class="item" data-o="pick" data-san="${esc(x.san)}"><span><b>${esc(x.san)}</b><small>${esc(x.name || 'Leads to other openings')}</small></span><span class="n">${x.san === mine ? 'This opening' : ''}</span></button>`).join('')}${k.length > L.length ? `<button data-o="allk">Show all ${k.length}</button>` : ''}` : ''}${steps(s.moves, s.moves.length, 'cut')}`;
    }
    board.set({ fen: c.fen(), flip: me === 'b', last, move, arrows });
    $('op').innerHTML = `<button data-o="list">‹ ${side ? `Openings for ${sideName(side)}` : 'All openings'}</button><h2 style="margin-top:14px">${esc(o.name)}</h2><div class="chipbar">${tabs.map(([k, t]) => `<button data-o="mode" data-m="${k}" aria-pressed="${k === mode}">${t}</button>`).join('')}</div>${body}<div ${o.setup ? 'hidden' : ''}><label for="ome2" style="margin-top:14px">You play</label><select id="ome2"><option value="w">White</option><option value="b" ${me === 'b' ? 'selected' : ''}>Black</option></select></div>`;
    for (const e of [$('obot2'), $('obot3')]) { const o = e?.querySelector(`[value="${app.last()}"]`); if (o) o.selected = true; } $('ome2').onchange = e => { s.me = e.target.value; s.odds = ''; setMode(s.mode); }; const x = $('osur'); if (x) x.onchange = e => s.surprise = e.target.checked;
  }
  // The opening's position to start a real game from. Lines that end the game start a little earlier.
  const ready = () => { const l = s.o.setup ? [...s.line] : s.line.slice(0, s.o.moves.length); while (l.length && game(l).isGameOver()) l.pop(); return l; };
  const who = i => turn(i) === s.me ? 'you' : 'they';
  // An honest word on how good the opening is for you, from the engine.
  async function odds() {
    const x = s, me = s.me, c = game(s.line.slice(0, s.o.moves.length)); if (c.isGameOver()) { s.odds = 'This line ends in checkmate, so it only works if the other side makes a mistake.'; return draw(); }
    const r = await evalAt(c.fen(), { ms: 500, tag: TAG }); if (s !== x || !r?.[0] || s.me !== me) return; const v = winPct(r[0]), n = Math.round(c.turn() === me ? v : 100 - v);
    s.odds = `The engine gives ${sideName(me)} a ${n}% chance here. ${n < 40 ? 'It is a surprise weapon: fun, but risky against someone who knows the answer.' : n < 60 ? 'That is a sound opening.' : 'That is a good position for you.'}`; const e = $('odds'); if (e) e.textContent = s.odds;
  }

  /* ---------- against a bot ---------- */
  // The best move for you: this opening's own, or else the book's, or else the engine's.
  async function tip() {
    const c = game(), side = c.turn(), own = nextMove(s.o, s.line, s.moves, side, c.moves()), k = known(locate(book, s.moves).node); let san = own || !s.o.setup && k[0]?.san, x = s, run = s.run;
    if (!san) { const r = await evalAt(c.fen(), { ms: 500, tag: TAG }); if (s !== x || s.run !== run) return null; if (!r?.[0]?.pv[0]) return null; const u = r[0].pv[0]; san = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san; c.undo(); }
    const m = c.move(san); c.undo(); return { san, uci: uciOf(m), own: !!own, text: what(c, san), also: k.map(y => y.san) };
  }
  async function go() {
    const x = s, run = s.run, live = () => s === x && s.run === run, c = game();
    if (c.isGameOver()) return end(c.isCheckmate() ? c.turn() === s.me ? 'Checkmate. They win this time.' : 'Checkmate! You win.' : 'The game is a draw.');
    const { name } = locate(book, s.moves), on = s.o.setup ? nextMove(s.o, s.line, s.moves, s.me, c.moves()) || c.turn() !== s.me && s.moves.length < s.line.length : nextMove(s.o, s.line, s.moves, c.turn(), c.moves());
    if (!on && (s.off == null || s.o.setup) && s.moves.length) { if (s.off == null) return end(`<b>You played the ${esc(s.o.name)}!</b>`); }
    if (s.off != null && s.own >= 4) return end(`<b>Good.</b> They left the ${esc(s.o.name)}, and you found good answers. You are in: ${esc(name || 'your own game')}.`);
    if (c.turn() === s.me) { s.busy = false; s.tip = null; draw(); const t = await tip(); if (!live()) return; if (!t) return end('The engine stopped answering, so practice ends here.'); s.tip = t; return draw(); }
    s.busy = true; draw(); await wait(600); if (!live()) return;
    const k = known(locate(book, s.moves).node), own = s.o.setup ? null : nextMove(s.o, s.line, s.moves, c.turn(), c.moves()), other = k.filter(y => y.san !== own); let san = own;
    // Now and then the bot tries another known move, more often one of the common ones.
    if (own && s.surprise && s.off == null && other.length && s.moves.length > 1 && Math.random() < .22) san = weighted(other);
    if (!san) san = s.o.setup && k.length ? weighted(k) : null;
    if (!san) { const r = await evalAt(c.fen(), { ms: 350, mpv: 3, tag: TAG }); if (!live()) return; const l = (r || []).filter(y => y?.pv[0] && winPct(r[0]) - winPct(y) < 6), u = l[Math.floor(Math.random() * l.length)]?.pv[0]; san = u ? c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san : c.moves()[0]; if (u) c.undo(); }
    const m = c.move(san); s.moves.push(m.san); const at = locate(book, s.moves).name;
    if (own && san !== own) { s.off = s.moves.length; s.own = 0; s.note = `<b>Surprise!</b> They played ${esc(san)} instead of ${esc(own)}.${at && at !== name ? ` That is the ${esc(at)}.` : ''} Here is what to do.`; } else s.note = `They played ${esc(san)}.`;
    go();
  }
  function weighted(l) { let r = Math.random() * l.reduce((a, y) => a + y.n, 0); for (const y of l) if ((r -= y.n) <= 0) return y.san; return l[0].san; }
  function end(text) { s.busy = false; s.tip = null; s.ended = true; s.note = text; draw(); }
  function onMove(uci, san) {
    if (s.mode === 'both') { s.moves.push(san); s.all = false; draw(); return look(); }
    const t = s.tip, x = s, run = s.run; if (!t) { draw(); return app.toast('One moment, still looking.'); }
    // On the opening's own path only its move counts. After a surprise, any known move is fine too.
    if (san === t.san || !t.own && t.also.includes(san) || s.o.setup && s.o.moves.includes(san) && !s.moves.includes(san)) { s.moves.push(san); s.own++; s.note = ''; s.tip = null; return go(); }
    s.note = `<b class="bad">Not ${esc(san)}.</b> ${t.own ? `The ${esc(s.o.name)} plays ${esc(t.san)} here.` : `${esc(t.san)} is better here.`}`; const c = game(); c.move(san); board.set({ fen: c.fen(), flip: s.me === 'b', last: uci }); setTimeout(() => { if (s === x && s.run === run) draw(); }, 900);
  }
  // Moving both sides past the end of the book: ask the engine for a good move.
  async function look() { const x = s, n = s.moves.length; engine.cancel(TAG); const c = game(); if (locate(book, s.moves).node?.next.size || c.isGameOver()) return; const r = await evalAt(c.fen(), { ms: 500, tag: TAG }); if (s !== x || s.mode !== 'both' || s.moves.length !== n || !r?.[0]?.pv[0]) return; const u = r[0].pv[0]; s.best = { at: s.moves.join(' '), san: c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san }; draw(); }

  const acts = {
    reload: show, sides: () => { side = null; q = ''; kind = 'popular'; drawList(); scrollTo(0, 0); }, side: b => { side = b.dataset.side; shown = 30; drawList(); scrollTo(0, 0); }, swap: () => { side = side === 'w' ? 'b' : 'w'; shown = 30; drawList(); }, kind: b => { kind = b.dataset.k; shown = 30; const y = scrollY; drawList(); scrollTo(0, y); }, more: () => { shown += 60; drawRows(); }, open: b => open(book.names.get(b.dataset.n)), list: () => { drawList(); scrollTo(0, 0); },
    mode: b => setMode(b.dataset.m), next: () => { s.at++; draw(); }, prev: () => { s.at--; draw(); }, goto: b => { s.at = +b.dataset.i; draw(); },
    hints: () => { s.hints = !s.hints; draw(); }, again: () => setMode(s.mode), undo: () => { s.moves.pop(); draw(); look(); }, cut: b => { s.moves.length = +b.dataset.i; draw(); look(); }, pick: b => { s.moves.push(b.dataset.san); s.all = false; draw(); look(); }, allk: () => { s.all = true; draw(); },
    test: () => { const l = ready(); app.play(game(l).fen(), $('obot3').value, s.me, null, { name: s.o.name, moves: l }); }, play: () => app.play(game().fen(), $('obot2').value, s.me, null, { name: s.o.name, moves: [...s.moves] }), play1: () => app.playFrom(game().fen(), s.me)
  };
  $('op').addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (b) acts[b.dataset.o](b); });
  return { show, stop: () => { engine.cancel(TAG); if (s) { s.run = {}; if (s.mode !== 'learn') setMode2(); } } };
  // Leaving in the middle of practice: it starts again when you come back.
  function setMode2() { Object.assign(s, { mode: 'learn', at: 0, moves: [], note: '', tip: null, off: null, ended: null, busy: false }); }
}
