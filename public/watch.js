// Watch any two bots or coaches play each other.
import { Chess } from './chess.js';
import { Board } from './board.js';
import { as, botMove, BOTS, newForm } from './bots.js';
import { lineFor, speak, hush, chatty } from './voices.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), SPEED = { slow: ['Slow', 2800], normal: ['Normal', 1500], fast: ['Fast', 300] }, NAME = { w: 'White', b: 'Black' };

// app: {esc, face, options, coachPick, setCoach, review(pgn, me), playFrom, talk, blocked, back, get, set}
export function initWatch(app) {
  const { esc } = app, board = new Board($('wb'), () => {}); let m = null, pick = { w: 'chin', b: 'ginger1', we: false, be: false }, speed = 'normal';
  try { const p = JSON.parse(app.get('watch')); if (['w', 'b'].every(s => BOTS.some(b => b.id === p[s] && !b.retired))) pick = p; } catch {} if (SPEED[app.get('wspeed')]) speed = app.get('wspeed');
  const bot = s => as(pick[s], pick[s + 'e']), game = () => { const c = new Chess(); for (const x of m.moves) c.move(x); return c; }, other = s => s === 'w' ? 'b' : 'w';
  // Two of the same character are told apart by colour.
  const name = s => bot(s).name + (bot('w').name === bot('b').name ? ` (${NAME[s]})` : ''), level = b => b.level.replace(/^Evil mode, r/, 'R');

  function show() { draw(); }
  function pause() { if (m) { m.on = false; m.run = null; } hush(); }
  function stop() { pause(); m = null; }
  function start() { const p = {}; for (const s of 'wb') { p[s] = $('wsel' + s).value; p[s + 'e'] = $('wevil' + s).checked; } pick = p; app.set('watch', JSON.stringify(p)); begin(); }
  function begin() { hush(); m = { moves: [], says: {}, said: 0, form: { w: newForm(), b: newForm() }, over: null, on: true }; say('w', 'start', 1); draw(); scrollTo(0, 0); run(); }
  function say(s, when, chance) {
    const t = app.talk(), n = m.moves.length; if (!t.text && !t.voice || chance < 1 && (n - m.said < 4 || Math.random() > chance)) return;
    const text = lineFor(pick[s], when, pick[s + 'e']); if (!text) return; m.said = n; m.says = { s, text }; if (t.voice) speak(pick[s], text, { evil: pick[s + 'e'], volume: t.volume });
  }
  async function run() {
    const x = m, r = x.run = {}; m.err = '';
    while (m === x && x.run === r && !x.over) { if (!await turn(x, r)) return; if (!x.on) return; }
  }
  async function turn(x, r) {
    const c = game(), s = c.turn(), t = Date.now(), u = app.blocked() ? null : await botMove(bot(s), c.fen(), x.form[s]); if (m !== x || x.run !== r) return false;
    if (!u) { x.on = false; x.err = app.blocked() ? 'Finish your live game first.' : 'The engine stopped answering.'; draw(); return false; }
    if (x.on) await wait(Math.max(0, SPEED[speed][1] - (Date.now() - t))); if (m !== x || x.run !== r) return false;
    const v = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); x.moves.push(v.san); if (x.says.text && x.moves.length - x.said > 5) x.says = {};
    if (c.isGameOver()) {
      x.on = false; const mate = c.isCheckmate(); x.result = mate ? s === 'w' ? '1-0' : '0-1' : '1/2-1/2';
      x.over = mate ? `${name(s)} wins by checkmate!` : c.isStalemate() ? 'Draw by stalemate.' : c.isThreefoldRepetition() ? 'Draw: the same position came up three times.' : c.isInsufficientMaterial() ? 'Draw: neither side can give mate.' : 'Draw: 50 moves without a capture or pawn move.'; if (mate) { hush(); x.says = {}; draw(); await wait(450); if (m !== x || x.run !== r) return false; await app.ko({ kind: 'watch', face: app.face(bot(s), 1), title: `${name(s)} wins!`, sub: `${name(s === 'w' ? 'b' : 'w')} is knocked out.` }); if (m !== x || x.run !== r) return false; }
      say(s, mate ? 'win' : 'draw', 1);
    } else say(s, /\+/.test(v.san) ? 'check' : v.captured ? 'take' : 'idle', v.captured || /\+/.test(v.san) ? .6 : chatty(pick[s]) + .1);
    draw(); return true;
  }
  const speeds = () => `<label for="wspeed">Speed</label><select id="wspeed">${Object.entries(SPEED).map(([k, [t]]) => `<option value="${k}" ${k === speed ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  function draw() {
    const c = m ? game() : new Chess(), last = m && c.history({ verbose: true }).at(-1); $('v-watch').classList.toggle('pick', !m);
    board.set({ fen: c.fen(), last: last && last.from + last.to }); $('wt').hidden = $('wm').hidden = !m;
    if (!m) {
      const side = s => `<div class="wside"><div id="wf${s}">${app.face(bot(s), 1)}</div><div><label for="wsel${s}">${NAME[s]}</label><select id="wsel${s}">${app.options()}</select><label class="check"><input type="checkbox" id="wevil${s}" ${pick[s + 'e'] ? 'checked' : ''}> Evil mode</label></div></div>`;
      $('wp').innerHTML = `<button data-w="back">‹ Play</button><h2 style="margin-top:14px">Watch a match</h2><p>Pick any two bots or coaches and watch them play.</p>${side('w')}${side('b')}${speeds()}<div class="row"><button class="go" data-w="start">Start the match</button><button data-w="random">Surprise me</button></div>`; for (const s of 'wb') $('wsel' + s).value = pick[s]; return;
    }
    for (const [el, s] of [['wt', 'b'], ['wm', 'w']]) $(el).innerHTML = `<b>${esc(name(s))}</b><span>${esc(level(bot(s)))}</span>`;
    const b = (k, t, cls = '') => `<button data-w="${k}" class="${cls}">${t}</button>`, says = m.says.text && app.talk().text ? `<div class="wsay">${app.face(bot(m.says.s))}<p class="bubble">${esc(m.says.text)}</p></div>` : '';
    $('wp').innerHTML = `<h2>${m.over ? esc(m.over) : `${esc(name('w'))} against ${esc(name('b'))}`}</h2>${m.err ? `<p class="bad">${m.err}</p>` : ''}${says}${m.over ? `<div class="row">${b('again', 'Watch again', 'go')}${b('swap', 'Swap colours')}${b('new', 'New match')}</div>` : `<p class="dim" role="status">${m.on ? `${esc(name(c.turn()))} is thinking…` : 'Paused.'}</p><div class="row">${m.on ? b('pause', 'Pause', 'go') : b('play', m.moves.length ? 'Carry on' : 'Play', 'go') + b('step', 'Next move')}${b('take', 'Take over from here')}${b('new', 'New match')}</div>${speeds()}`}${m.over && m.moves.length > 1 ? app.coachPick('w', 'review') : ''}${m.moves.length ? `<p class="moves">${m.moves.map((x, i) => `${i % 2 ? '' : `<span class="no">${i / 2 + 1}.</span>`}<span class="mv">${esc(x)}</span> `).join('')}</p>` : ''}`;
  }
  function pgn() { const d = new Date().toISOString(); return `[Event "Bot match"]\n[White "${name('w')}"]\n[Black "${name('b')}"]\n[Result "${m.result}"]\n[UTCDate "${d.slice(0, 10).replace(/-/g, '.')}"]\n[UTCTime "${d.slice(11, 19)}"]\n\n${m.moves.map((x, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + x).join(' ')} ${m.result}`; }
  const acts = {
    start, back: () => app.back(), again: begin, swap: () => { pick = { w: pick.b, b: pick.w, we: pick.be, be: pick.we }; begin(); }, new: () => { stop(); draw(); scrollTo(0, 0); },
    random: () => { const l = BOTS.filter(b => !b.retired).map(b => b.id), a = l[Math.random() * l.length | 0]; let z = a; while (z === a) z = l[Math.random() * l.length | 0]; pick = { w: a, b: z, we: Math.random() < .25, be: Math.random() < .25 }; draw(); },
    pause: () => { pause(); draw(); }, play: () => { m.on = true; draw(); run(); }, step: () => { if (!m.run) run().finally(() => { if (m && !m.on) m.run = null; }); },
    take: () => { pause(); draw(); app.playFrom(game().fen(), game().turn()); }, review: b => { app.setCoach(b.dataset.c); app.review(pgn(), 'w'); }
  };
  $('wp').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b) acts[b.dataset.w](b); });
  $('wp').addEventListener('change', e => { const id = e.target.id; if (id === 'wspeed') { speed = e.target.value; app.set('wspeed', speed); } else if (/^(wsel|wevil)[wb]$/.test(id)) { const s = id.at(-1); pick = { ...pick, [s]: $('wsel' + s).value, [s + 'e']: $('wevil' + s).checked }; $('wf' + s).innerHTML = app.face(bot(s), 1); } });
  return { show, stop: pause, redraw: () => { if (m) draw(); } };
}
