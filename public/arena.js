// Playing anyone on Checkmeow: Blitz, Rapid or Daily. The game server belongs to the sister app, so players of both apps meet.
// It pairs players, keeps the clock and checks every move. A player is a secret key kept in this browser and one of 32 cats:
// nothing to sign up for and no chat. Who wants to can add a profile and friends (club.js). The engine is off during a game, as it is on Lichess.
import { Chess } from './chess.js';
import { Board } from './board.js';
import { newReport } from './report.js';
import { showClock } from './clock.js';
import { setLive } from './lichess.js';
import { NAME, SISTER } from './name.js';
import { KITTIES, kitty, kittyName } from './kitties.js';
export const SERVER = 'https://cat-chess.team-feedback.workers.dev', $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), any = l => l[Math.floor(Math.random() * l.length)];
const store = { get: k => { try { return localStorage.getItem('bt-arena:' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('bt-arena:' + k, v); } catch {} } };
const TYPES = { blitz: { n: 'Blitz', t: '5 minutes each', ms: 3e5 }, rapid: { n: 'Rapid', t: '10 minutes each', ms: 6e5 }, daily: { n: 'Daily', t: 'A day for each move' } };
const WHY = { mate: 'Checkmate.', stalemate: 'Stalemate.', material: 'Neither side can give mate.', repetition: 'The same position came up three times.', fifty: 'Fifty moves without a capture.', agreed: 'You agreed on a draw.', time: 'Time ran out.', left: 'A player left.', aborted: 'Game called off. Nobody lost.' };

// app: {esc, toast, premoves, ko, reports, playFrom, player, coaches, setCoach, review, options, bot(id, clock), busy, quiet, show, leave, changed, club}
export function initArena(app) {
  const { esc } = app, board = new Board($('mb'), onMove), them = () => g.my === 'w' ? 'b' : 'w';
  let pid = store.get('pid'), cat = store.get('cat'), type = store.get('type'), ids = [], list = [], hunt = null, bots = false, g = null, rep = null, peek = null, lock = null;
  if (!/^[0-9a-f]{32}$/.test(pid)) store.set('pid', pid = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''));
  if (!KITTIES.includes(cat)) store.set('cat', cat = any(KITTIES)); if (!Object.hasOwn(TYPES, type)) type = 'rapid';
  try { const l = JSON.parse(store.get('games')); if (Array.isArray(l)) ids = l.filter(x => typeof x === 'string'); } catch {}
  const setIds = l => { ids = l.slice(0, 30); store.set('games', JSON.stringify(ids)); }, keep = id => setIds([id, ...ids.filter(x => x !== id)]), forget = id => { setIds(ids.filter(x => x !== id)); list = list.filter(x => x.id !== id); };
  // A Daily game can be left and opened again. Blitz and Rapid have to be finished first.
  const on = () => !!g && !g.over, playing = () => on() && !g.daily;

  /* ----- the server ----- */
  async function post(op, body) {
    let r; try { r = await fetch(`${SERVER}/api/play/${op}`, { method: 'POST', body: JSON.stringify({ pid, cat, ...body }), signal: AbortSignal.timeout(15000) }); } catch { throw new Error('The game server could not be reached. Check your connection.'); }
    if (!r.ok) throw new Error('The game server did not answer. Try again in a minute.'); return r.json();
  }
  // One connection to a game. It reconnects by itself until close().
  function connect(id, hear) {
    const k = { closed: false, up: false, ws: null, last: 0 }; let back = 600;
    k.send = m => { if (k.up) k.ws.send(JSON.stringify(m)); return k.up; }; k.close = () => { k.closed = true; k.up = false; k.ws?.close(); }; k.poke = () => { if (!k.closed && Date.now() - k.last > 12000) k.drop?.(); };
    (async () => {
      while (!k.closed) {
        const code = await new Promise(res => {
          const ws = k.ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}/api/play/socket?id=${id}`); let first = true; k.last = Date.now();
          const end = c => { clearInterval(t); if (k.ws === ws) k.up = false; res(c); }; k.drop = () => { ws.onmessage = null; ws.close(); end(0); }; // a dead connection can take minutes to say that it closed
          const t = setInterval(() => { if (Date.now() - k.last > 26000) k.drop(); else if (ws.readyState === 1) ws.send('ping'); }, 9000);
          ws.onopen = () => { if (k.closed) return ws.close(); k.up = true; ws.send(JSON.stringify({ t: 'hi', pid })); }; ws.onclose = e => end(e.code || 0);
          ws.onmessage = e => { k.last = Date.now(); if (e.data === 'pong' || k.closed) return; back = 600; hear(JSON.parse(e.data), first); first = false; };
        });
        if (k.closed) return; const gone = code === 4003 || code === 4004; hear({ t: gone ? 'gone' : 'down' }); if (gone) return; await wait(back); back = Math.min(back * 2, 15000);
      }
    })();
    return k;
  }

  /* ----- finding someone ----- */
  const taken = () => playing() || app.busy() ? (app.toast('Finish your live game first.'), true) : false;
  async function find() {
    if (taken()) return; stop(); const h = hunt = { type, at: Date.now(), id: null, link: null }; draw();
    const ask = async () => { const { game } = await post('find', { type: h.type, game: h.id }); if (hunt !== h || game === h.id) return; h.link?.close(); h.id = game; h.link = connect(game, s => hear(h, s)); };
    try { await ask(); } catch (e) { if (hunt === h) { hunt = null; draw(); app.toast(e.message); } return; }
    if (hunt !== h) return;
    if (h.type === 'daily') { keep(h.id); await wait(1500); if (hunt === h) { hunt = null; h.link.close(); app.toast('You are on the list. The game shows up here when someone joins.'); refresh(); } return; }
    // Asking again keeps you on the list, and finds anyone who came at the same moment.
    while (hunt === h) { await wait(7000); if (hunt === h) { draw(); await ask().catch(() => {}); } }
  }
  function hear(h, s) { if (hunt !== h) return; if (s.t === 'state') { hunt = null; h.link.close(); keep(s.id); open(s.id); } else if (s.t === 'declined' || h.dare && s.t === 'gone') { hunt = null; h.link.close(); forget(h.id); draw(); app.toast(`${h.dare || 'Your friend'} can’t play right now.`); } else if (s.t === 'gone') h.id = null; }
  // Asks a friend for a game.
  async function dare(name, k) {
    if (taken()) return; stop(); try {
      const r = await post('challenge', { name, type: k }); if (r.error) { app.toast('You can only invite friends.'); return app.club.load(); } keep(r.game);
      if (k === 'daily') { app.toast(`${name} gets your invitation. The game shows up here when they accept.`); return refresh(); }
      const h = hunt = { type: k, at: Date.now(), id: r.game, dare: name, link: null }; h.link = connect(r.game, s => hear(h, s)); draw(); $('duel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      setTimeout(() => { if (hunt === h) { stop(); forget(h.id); draw(); app.toast(`${name} did not answer.`); } }, 24e4);
    } catch (e) { app.toast(e.message); }
  }
  function stop() { const h = hunt; hunt = null; if (h?.link) { if (!h.keep) h.link.send({ t: 'cancel' }); setTimeout(() => h.link.close(), 300); } }
  const linkTo = id => `${location.origin}/?game=${id}`;
  function waitFor(id, type) { if (hunt) stop(); const h = hunt = { type, id, invite: linkTo(id), link: null }; h.link = connect(id, s => hear(h, s)); draw(); }
  async function invite() { if (taken()) return; stop(); try { const { game } = await post('invite', { type }); keep(game); waitFor(game, type); } catch (e) { app.toast(e.message); } }
  // Opened from a friend's link.
  async function accept(id) {
    app.leave(); try {
      const { result } = await post('join', { game: id }); if (result === 'ok') { keep(id); return open(id); }
      app.toast({ own: 'This is your own link. Send it to a friend.', full: 'Someone else has already taken this game.' }[result] || 'This invitation has run out. Ask for a new link.'); refresh();
    } catch (e) { app.toast(e.message); }
  }

  /* ----- a game ----- */
  // The name and picture of a side: the profile, or else the cat.
  const nameOf = c => g.s.who?.[c]?.name || kittyName(g.s.cats[c]), faceOf = c => g.s.who?.[c] ? app.club.face(g.s.who[c]) : `<img alt="" src="${kitty(g.s.cats[c])}">`;
  const chess = () => { const c = new Chess(); for (const u of g.pending ? [...g.moves, g.pending] : g.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return c; };
  const awake = async () => { try { if (playing() && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch {} };
  const free = () => { setLive(false); lock?.release?.().catch(() => {}); lock = null; }, noReport = () => { rep?.stop(); rep = peek = null; };
  setInterval(() => { if (on()) setLive(true); }, 1000); setInterval(() => { if (g?.clock && !$('v-match').hidden) drawClocks(); }, 200);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; hunt?.link?.poke(); g?.link.poke(); awake(); if (ids.length && $('duel')?.offsetParent) refresh(); });
  function drop() { if (!g) return; const x = g; g = null; clearTimeout(x.timer); x.link.close(); noReport(); free(); }
  function open(id) {
    if (g?.id === id && !g.over) return app.show(); stop(); drop(); app.quiet();
    const x = g = { id, moves: [], my: 'w', live: false }; x.link = connect(id, (s, first) => { if (g === x) update(s, first); }); setLive(true); app.show(); draw();
  }
  function update(s, first) {
    if (s.t === 'gone') { forget(g.id); if (g.over) return; drop(); app.toast('That game is no longer there.'); return app.leave(); }
    if (s.t === 'down') { g.live = false; return drawGame(); } if (s.t !== 'state') return;
    const l = s.moves ? s.moves.split(' ') : [], grew = l.length > g.moves.length, fresh = !g.s, was = g.over; g.s = s; g.my = s.you; g.type = s.type; g.daily = s.type === 'daily'; g.live = true;
    // A move that is on its way stays on the board. After a reconnection it may have been lost, so it is sent again.
    if (g.pending && !s.no && !s.over && l.length === g.moves.length) { if (first) g.link.send({ t: 'move', u: g.pending, n: l.length }); g.moves = l; return drawGame(); }
    if (g.pending && s.no) app.toast('That move did not go through.'); g.pending = null; if (l.length !== g.moves.length) g.sure = false; g.moves = l; g.clock = { ...s.clock, at: performance.now() };
    if (fresh) awake();
    if (s.over && !was) {
      const w = s.over.winner, won = w === g.my, why = s.over.why === 'resign' ? won ? 'Your opponent resigned.' : 'You resigned.' : WHY[s.over.why] || ''; g.off = s.over.why === 'aborted'; g.pre = null; forget(g.id); free();
      g.over = g.off ? why : `${why} ${w ? won ? 'You win!' : 'You lost this one.' : 'It is a draw.'}`; g.result = g.off ? '*' : w ? w === 'w' ? '1-0' : '0-1' : '1/2-1/2'; drawGame(); app.changed();
      if (!fresh && w && (won || s.over.why !== 'resign')) app.ko({ kind: won ? 'win' : 'lose', title: won ? 'You win!' : 'You lose!', sub: why });
    }
    if (s.next) { keep(s.next); return open(s.next); }
    clearTimeout(g.timer); if (s.away != null && !g.daily && !s.over) { const x = g, from = Date.now() - s.away; g.away = () => Date.now() - from; g.timer = setTimeout(function again() { if (g !== x || x.over) return; drawGame(); if (x.away() < 45200) x.timer = setTimeout(again, 45200 - x.away()); }, Math.max(50, 9000 - s.away)); } else g.away = null;
    if (g.pre && grew && !g.over) { const c = chess(); if (c.turn() === g.my) { const m = c.moves({ verbose: true }).find(m => m.from + m.to === g.pre && (!m.promotion || m.promotion === 'q')); g.pre = null; if (m) return send(m.from + m.to + (m.promotion || '')); app.toast('Your premove was no longer possible.'); } }
    drawGame();
  }
  function send(u) {
    const now = performance.now(); if (g.clock) { if (!g.daily && g.moves.length > 1) g.clock[g.my] -= now - g.clock.at; g.clock.at = now; }
    g.pending = u; g.sure = false; g.link.send({ t: 'move', u, n: g.moves.length }); drawGame();
  }
  function onMove(u) { if (chess().turn() === g.my) send(u); else { g.pre = u; drawGame(); } }
  board.onCancel = () => { g.pre = null; drawGame(); };
  function drawClocks() {
    for (const [el, s] of [['mt', them()], ['mm', g.my]]) { const c = g.clock, run = !g.over && (g.daily || g.moves.length > 1) && g.turn === s; showClock($(el).lastElementChild, !c || g.daily && !run ? null : c[s] - (run ? performance.now() - c.at : 0), run, g.over); }
  }
  // Made only once the game is over.
  function report() {
    if (rep || !g.over || g.off || g.moves.length < 2) return rep; const x = g, c = new Chess(), pos = [{ fen: c.fen() }], w = g.s.over.winner;
    for (const u of g.moves) { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); pos.push({ fen: c.fen(), uci: u, san: m.san }); }
    rep = newReport({ pos, me: g.my, opp: { name: nameOf(them()) }, res: w ? +(w === g.my) : .5 }, { esc, live: () => g === x, practise: app.playFrom, draw: () => g === x && drawGame(), show: (i, uci, kind) => { peek = i == null ? null : { fen: pos[i].fen, uci, kind }; drawGame(); if (peek) scrollTo({ top: 0, behavior: 'smooth' }); } });
    if (app.reports()) setTimeout(() => g === x && rep?.run()); return rep;
  }
  const b = (k, t, cls = '') => `<button data-q="${k}" class="${cls}">${t}</button>`;
  function drawGame() {
    if (!g) return; const c = chess(), l = c.history({ verbose: true }), last = l.at(-1), s = g.s, mine = c.turn() === g.my, go = g.live && !g.over; g.turn = c.turn();
    if (g.over && peek) board.set({ fen: peek.fen, flip: g.my === 'b', badge: peek.kind && [peek.uci.slice(2, 4), peek.kind], arrows: [[peek.uci, '#0b8a5d']] }); else board.set({ fen: c.fen(), flip: g.my === 'b', last: last && last.from + last.to, move: go && mine && !g.pending, pre: go && !mine && app.premoves() && g.my, premove: g.pre });
    const name = (side, you) => s ? `${faceOf(side)}${esc(nameOf(side))}${you ? ' (you)' : ''}` : you ? 'You' : 'Connecting…'; $('mt').firstElementChild.innerHTML = name(them()); $('mm').firstElementChild.innerHTML = name(g.my, true); drawClocks();
    let h;
    if (g.over) h = `${rep?.note() || ''}<h2>${esc(g.over)}</h2><div class="row">${g.off || g.moves.length < 2 ? '' : s.again === g.my ? '<button disabled>Waiting for a rematch…</button>' : b('rematch', s.again ? 'Yes, play again' : 'Rematch', 'go')}${b('done', 'Find another game', g.off ? 'go' : '')}${s.who?.[them()] && app.club.me && !app.club.isFriend(s.who[them()].name) ? b('befriend', `Add ${esc(s.who[them()].name)} as a friend`) : ''}</div>${report()?.html() || ''}${g.moves.length > 1 && !g.off ? app.coaches('analyse') : ''}`;
    else {
      const early = g.moves.length < 2, away = g.away?.() || 0, note = !g.live ? '' : s.draw === them() ? 'Your opponent offers a draw.' : away > 8000 ? 'Your opponent has lost the connection.' : early && mine && !g.daily ? 'Make your first move within 30 seconds.' : '';
      h = `<h2>${!g.live ? s ? 'Reconnecting…' : 'Connecting…' : mine ? 'Your move' : 'Their move'}</h2>${c.isCheck() ? '<p><b>Check!</b></p>' : ''}${note ? `<p><b>${note}</b></p>` : ''}<div class="row">${g.pre ? b('unpre', 'Cancel premove', 'go') : ''}${!g.live ? '' : `${away >= 45000 && !early ? b('claim', 'Claim the win', 'go') : ''}${s.draw === them() ? b('draw', 'Accept draw', 'go') + b('nodraw', 'Decline') : ''}${early ? b('abort', 'Call the game off') : b('resign', g.sure ? 'Tap again to resign' : 'Resign') + (s.draw ? '' : b('offer', 'Offer a draw'))}`}${g.daily ? b('later', 'Back to my games') : ''}</div>`;
    }
    $('mp').innerHTML = h + (l.length ? `<p class="moves">${l.map((m, i) => `${i % 2 ? '' : `<span class="no">${1 + i / 2}.</span>`}<span class="mv">${esc(m.san)}</span> `).join('')}</p>` : '') + (g.over ? '' : '<p class="dim">Coaches, hints and move ratings are off until the game ends, so it’s fair for both of you.</p>');
  }
  function pgn() {
    const d = new Date().toISOString(), me = (app.player() || 'You').replace(/["\\\]]/g, ''), n = { [g.my]: me, [them()]: nameOf(them()) };
    return `[Event "${NAME} ${TYPES[g.type].n} game"]\n[White "${n.w}"]\n[Black "${n.b}"]\n[Result "${g.result}"]\n[UTCDate "${d.slice(0, 10).replace(/-/g, '.')}"]\n[UTCTime "${d.slice(11, 19)}"]\n\n${chess().history().map((m, i) => (i % 2 ? '' : `${1 + i / 2}. `) + m).join(' ')} ${g.result}`;
  }

  /* ----- the top of the Online page ----- */
  async function refresh() {
    if (ids.length) try { list = (await post('games', { ids })).games; const have = new Set(list.map(x => x.id)); setIds(ids.filter(id => have.has(id))); } catch {} else list = []; draw(); app.changed();
  }
  const left = ms => ms > 36e5 ? `${Math.round(ms / 36e5)} hours` : `${Math.max(1, Math.round(ms / 6e4))} min`, OVER = { won: 'You won', lost: 'You lost', drew: 'A draw', aborted: 'Called off' };
  function row(x) {
    if (x.wait) return `<div class="item"><span><b>${TYPES[x.type].n}</b><small>Waiting for ${x.invite ? 'your friend' : 'someone to join'}</small></span>${x.invite ? `<button data-q="link" data-id="${esc(x.id)}">Link</button>` : ''}<button data-q="cancel" data-id="${esc(x.id)}">Cancel</button></div>`;
    return `<div class="item">${x.who ? app.club.face(x.who) : `<span class="face cat"><img alt="" src="${kitty(x.foe)}"></span>`}<span class="gn"><b>${esc(x.who?.name || kittyName(x.foe))}</b><small>${TYPES[x.type].n}. ${x.over ? OVER[x.over] : `${x.mine ? 'Your turn' : 'Their turn'}, ${left(x.left)} left`}</small></span><button data-q="open" data-id="${esc(x.id)}" class="${x.mine ? 'go' : ''}">${x.over ? 'See it' : 'Open'}</button></div>`;
  }
  function html() {
    const h = hunt, late = h && !h.invite && Date.now() - h.at > 13000, rows = list.filter(x => x.id !== h?.id && x.id !== g?.id);
    const pick = `<div class="modes three">${Object.entries(TYPES).map(([k, x]) => `<button data-q="type" data-t="${k}" aria-pressed="${k === type}">${x.n}<small>${x.t}</small></button>`).join('')}</div>`, botRow = `<label for="abot">Which bot or coach?</label><select id="abot">${app.options()}</select><p class="dim">${(h?.type || type) === 'daily' ? 'They answer straight away, so there is no clock.' : 'You both get the same clock.'}</p><div class="row"><button class="go" data-q="bot">Start the game</button></div>`;
    return `<h3>Play anyone on Checkmeow</h3>` + (h?.invite ? `<div class="advice"><p><b>Send this link to a friend</b></p><p>The game starts when they open it. ${h.type === 'daily' ? 'You can close the app in the meantime.' : 'Keep this page open.'}</p><input id="alink" readonly aria-label="Link for your friend" value="${esc(h.invite)}"><p class="row" style="margin:0">${b('share', navigator.share ? 'Share the link' : 'Copy the link', 'go')}${b('stop', 'Cancel')}</p></div>`
      : h?.dare ? `<div class="advice" role="status"><p><b>Waiting for ${esc(h.dare)}…</b></p><p>The ${TYPES[h.type].n} game starts when they accept. Keep this page open.</p><p class="row" style="margin:0">${b('stop', 'Cancel')}</p></div>`
      : h ? `<div class="advice" role="status"><p><b>Looking for a ${TYPES[h.type].n} game…</b></p><p>${late ? 'Nobody else is looking right now. You can keep waiting, or play a bot with the same clock.' : 'It starts by itself when someone else wants the same game. Keep this page open.'}</p><p class="row" style="margin:0">${late ? b('bots', 'Play a bot instead', 'go') : ''}${b('stop', 'Cancel')}</p></div>${bots ? botRow : ''}`
      : `<p>Free and with no chat. You also meet people who use ${SISTER}.</p>${pick}<div class="row">${b('find', 'Find an opponent', 'go')}${b('invite', 'Invite with a link')}${b('bots', 'Play a bot')}</div>${bots ? botRow : ''}`)
      + (app.club.me ? '' : `<div class="item"><span class="face cat"><img alt="" src="${kitty(cat)}"></span><span class="gn"><b>${esc(kittyName(cat))}</b><small>This is how others see you</small></span>${h ? '' : b('cat', 'Change')}</div>`) + (rows.length ? `<h3>Your games</h3>${rows.map(row).join('')}` : '');
  }
  function draw() { const e = $('duel'); if (!e) return; const f = e.contains(document.activeElement) && document.activeElement, v = $('abot')?.value, at = f && (f.id ? `#${f.id}` : `[data-q="${f.dataset.q}"]${f.dataset.t ? `[data-t="${f.dataset.t}"]` : ''}`); e.innerHTML = html(); if (v && $('abot')) $('abot').value = v; if (at) e.querySelector(at)?.focus({ preventScroll: true }); }
  const act = m => { if (!g.link.send(m)) app.toast('The connection dropped. Try again in a moment.'); };
  const acts = {
    type: b => { type = b.dataset.t; store.set('type', type); draw(); }, find, invite, stop: () => { const id = hunt?.id; stop(); if (id) forget(id); draw(); }, bots: () => { bots = !bots; draw(); },
    bot: () => { if (taken()) return; const t = hunt?.type || type, id = $('abot').value; stop(); bots = false; app.bot(id, TYPES[t].ms); },
    cat: () => { store.set('cat', cat = any(KITTIES.filter(c => c !== cat))); draw(); }, open: b => { if (!taken()) open(b.dataset.id); }, link: b => { const x = list.find(x => x.id === b.dataset.id); if (x) waitFor(x.id, x.type); },
    cancel: b => { const id = b.dataset.id, k = connect(id, s => { if (s.t === 'wait') k.send({ t: 'cancel' }); else if (s.t === 'gone') { k.close(); forget(id); draw(); } else if (s.t === 'state') { k.close(); refresh(); } }); },
    share: async () => { const url = hunt.invite, x = TYPES[hunt.type]; try { if (navigator.share) await navigator.share({ title: NAME, text: `Play me at chess! ${x.n}, ${x.t.toLowerCase()}.`, url }); else { await navigator.clipboard.writeText(url); app.toast('Link copied.'); } } catch (e) { if (e.name !== 'AbortError') { $('alink')?.select(); app.toast('Copy the link from the box.'); } } },
    unpre: () => board.onCancel(), claim: () => act({ t: 'claim' }), draw: () => act({ t: 'draw' }), nodraw: () => act({ t: 'nodraw' }), abort: () => act({ t: 'abort' }), befriend: () => app.club.add(g.s.who[them()].name), offer: () => { act({ t: 'draw' }); app.toast('Draw offered.'); }, rematch: () => act({ t: 'rematch' }),
    resign: () => { if (!g.sure) { g.sure = true; return drawGame(); } act({ t: 'resign' }); }, later: () => app.leave(), done: () => app.leave(), analyse: b => { app.setCoach(b.dataset.c); app.review(pgn(), g.my); }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b && !b.disabled) return acts[b.dataset.q](b); const r = e.target.closest('#mp [data-r]'); if (r) rep?.click(r); });
  // Joins from a link, goes back into a running Blitz or Rapid game after the page was closed, and gets the list of Daily ones.
  async function boot() {
    const q = new URLSearchParams(location.search), id = q.get('game'); if (id) { q.delete('game'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash); return accept(id); }
    if (!ids.length) return; await refresh(); const x = list.find(x => !x.over && !x.wait && x.type !== 'daily'); if (x && !g && !app.busy()) open(x.id);
  }
  return { post, TYPES, dare, accept, taken, draw, boot, html, refresh, playing, on, has: () => !!g, redraw: drawGame, away: () => { if (g && !playing()) { drop(); refresh(); } }, turns: () => list.filter(x => x.mine && !x.over).length };
}
