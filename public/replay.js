// Play one of your own games again, all of it or from any move, against a bot or a coach.
import { positions } from './pgn.js';
import { mini } from './board.js';
const $ = id => document.getElementById(id), DAY = 10;
// app: {esc, games() newest first with .me and .info, options(), last(), play(), toast, opened()}
export function initReplay(app) {
  const { esc } = app; let q = '', shown = DAY, cur = null; // cur: {g, pos, k, me}
  const d = () => $('dlg');
  function list() {
    const all = app.games(), L = all.filter(g => !q || [g.white, g.black, g.info].join(' ').toLowerCase().includes(q)), e = $('rglist'); if (!e) return;
    e.innerHTML = L.slice(0, shown).map(g => `<button class="item" data-g="${esc(g.id)}"><span><b>${esc(g.white)} – ${esc(g.black)}</b><small>${esc(g.info)}</small></span></button>`).join('') + (L.length > shown ? '<button data-more>Show more</button>' : '') || `<p>${all.length ? 'No game matches that.' : 'Get your Chess.com games first, or paste one in.'}</p>`;
  }
  function open() {
    cur = null; shown = DAY; const e = d(); e.dataset.id = '';
    e.innerHTML = `<div class="dhead"><h3>Replay your games</h3><button data-a="closedlg">Close</button></div><p>Pick a game to play again, all of it or just a part.</p><input id="rq" type="search" placeholder="Search by player, opening or date" aria-label="Search your games" value="${esc(q)}"><div id="rglist"></div>${app.games().length ? '' : '<div class="row"><button class="go" data-get>Get my games</button></div>'}`;
    list(); $('rq').oninput = x => { q = x.target.value.toLowerCase().trim(); shown = DAY; list(); }; wire(); if (!e.open) e.showModal(); e.scrollTop = 0;
  }
  const label = k => { const { pos } = cur; if (!k) return 'From the first move'; const [, s, , , , n] = pos[k].fen.split(' '); return `After ${s === 'b' ? n + '.' : n - 1 + '...'} ${pos[k].san}`; };
  function show() {
    const { pos, k, me } = cur; $('rboard').innerHTML = mini(pos[k].fen, me === 'b'); $('rwhere').textContent = `${label(k)}. ${pos[k].fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move.`; $('rgk').value = k;
  }
  function pick(g) {
    let pos; try { pos = positions(g.pgn); } catch (e) { return app.toast(e.message); } if (pos.length < 2) return app.toast('That game has no moves in it.');
    cur = { g, pos, k: 0, me: g.me || 'w' }; const n = pos.length - 2, at = f => Math.min(n, f), e = d(), parts = [['The whole game', 0], ...(n > 24 ? [['After the opening', 20]] : []), ...(n > 50 ? [['The middle', at(Math.round(n / 2))]] : []), ...(n > 12 ? [['The last 10 moves', n - 19 > 0 ? n - 19 : 0]] : [])];
    e.innerHTML = `<div class="dhead"><h3>${esc(g.white)} – ${esc(g.black)}</h3><button data-back>Back</button></div><div id="rboard"></div><p id="rwhere" role="status" style="text-align:center"></p><div class="rstep"><button data-step="-1" aria-label="One move back">‹</button><input type="range" id="rgk" min="0" max="${n}" value="0" aria-label="Where to start"><button data-step="1" aria-label="One move on">›</button></div>
<div class="chiprow">${parts.map(([t, k]) => `<button data-k="${k}">${t}</button>`).join('')}</div><label for="rbot">Play against</label><select id="rbot">${app.options()}</select><label for="rme" style="margin-top:12px">You play</label><select id="rme"><option value="w">White</option><option value="b" ${cur.me === 'b' ? 'selected' : ''}>Black</option></select>
<label class="check"><input type="checkbox" id="rsame" checked> They play the moves from the real game until you play something different</label><div class="row"><button class="go" data-go>Start</button></div>`;
    const l = [...$('rbot').options].find(o => o.value === app.last()); if (l) l.selected = true; $('rgk').oninput = x => { cur.k = +x.target.value; show(); }; $('rme').onchange = x => { cur.me = x.target.value; show(); }; e.scrollTop = 0; show();
  }
  function wire() {
    d().onclick = x => {
      const b = x.target.closest('button'), s = b?.dataset; if (!s || !$('rglist') && !cur) return;
      if (s.g) pick(app.games().find(g => g.id === s.g)); else if ('more' in s) { shown += 20; list(); } else if ('get' in s) { d().close(); app.get(); }
      else if ('back' in s) open(); else if (cur && s.step) { cur.k = Math.max(0, Math.min(cur.pos.length - 2, cur.k + +s.step)); show(); } else if (cur && s.k) { cur.k = +s.k; show(); }
      else if (cur && 'go' in s) { const { pos, k, g } = cur, bot = $('rbot').value, me = $('rme').value, line = pos.slice(k + 1).map(p => p.uci), same = $('rsame').checked; d().onclick = null; d().close(); app.play(pos[k].fen, bot, me, { moves: line, same, name: `${g.white} – ${g.black}` }); }
    };
  }
  return { open };
}
