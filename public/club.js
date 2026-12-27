// Your profile and your friends, shared with the sister app and kept on its server (server/people.js there).
// Strangers see a username and a ready-made picture. Your own photo only goes to friends you have accepted. There are no messages.
import { SERVER } from './arena.js';
import { SISTER } from './name.js';
const $ = id => document.getElementById(id);
const WHY = { shape: 'Use 3 to 16 letters or numbers, without spaces.', digits: 'Please leave out long numbers.', rude: 'Please pick a kinder name.', taken: 'Someone already has that name. Try another one.', photo: 'That picture did not work. Try another one.', pic: 'Pick a picture first.', many: 'That is a lot at once. Try again later.', nobody: 'Nobody has that username. Check the spelling.', self: 'That is you!', already: 'You are friends already.', full: 'A friends list holds up to 100 people.', gone: 'That request is no longer there.', code: 'That code did not work. Codes last 10 minutes.', not_friends: 'You can only invite friends.', no_profile: 'Make a profile first.' };

// app: {esc, toast, arena(), changed(), open()}
export function initClub(app) {
  const { esc } = app, arena = () => app.arena(), photos = new Map(), told = new Set(), answered = new Set(); // photos: name -> {v, url}
  let D = { me: null }, faces = [], view = null, form = null, on = false, pick = null, menu = null, code = null, offer = null, last = 0; const draft = { cfn: '', ccin: '' };
  const act = async (op, body = {}) => { try { const r = await arena().post(op, body); if (r.error) { app.toast(WHY[r.error] || 'That did not work. Try again in a minute.'); return null; } if ('me' in r) take(r); return r; } catch (e) { app.toast(e.message); return null; } };
  const pic = k => `${SERVER}/faces/${encodeURIComponent(k)}.svg`, face = p => `<img class="pf" alt="" src="${esc(photos.get(p.name)?.url || pic(p.pic))}">`;
  const okPhoto = u => /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u);
  function take(r) {
    if (r.dares) r.dares = r.dares.filter(d => !answered.has(d.game)); D = r; const now = [...(D.friends || []), ...(D.me ? [D.me] : [])]; for (const n of photos.keys()) if (!now.some(p => p.name === n && p.photo)) photos.delete(n);
    for (const p of now) if (p.photo && photos.get(p.name)?.v !== p.photo) { photos.set(p.name, { ...photos.get(p.name), v: p.photo }); arena().post('photo', { name: p.name }).then(x => { if (okPhoto(x.photo) && photos.has(p.name)) { photos.set(p.name, { v: x.v, url: x.photo }); draw(); arena().redraw(); app.changed(); } }).catch(() => photos.delete(p.name)); }
    for (const d of D.dares || []) if (!told.has(d.game)) { told.add(d.game); if (!arena().on()) app.toast(`${d.name} wants to play ${arena().TYPES[d.type].n}.`, 'Answer', () => app.open()); }
    draw(); app.changed();
  }
  async function load() { last = Date.now(); try { take(await arena().post('me', {})); } catch {} }
  // Looks for requests and invitations now and then, while the page is open and there is a profile.
  setInterval(() => { if (on && D.me && !document.hidden && Date.now() - last > 20000) load(); }, 5000); document.addEventListener('visibilitychange', () => { if (on && D.me && !document.hidden && Date.now() - last > 5000) load(); });

  async function edit() {
    form = { name: D.me?.name || '', pic: D.me?.pic || null, photo: undefined, url: D.me?.photo ? photos.get(D.me.name)?.url : null }; view = 'edit'; menu = null; draw(); $('club')?.scrollIntoView({ block: 'start' });
    if (!faces.length) try { faces = (await (await fetch(`${SERVER}/faces/index.json`)).json()).filter(f => /^[\w-]+$/.test(f.k)); } catch { app.toast('The pictures could not be loaded. Check your connection.'); }
    if (form) { const F = faces.filter(f => f.g === 'Funny'); form.pic ||= F[Math.floor(Math.random() * F.length)]?.k; draw(); }
  }
  // Redraws a chosen photo as a small square. That also leaves out hidden details, such as where it was taken.
  async function shrink(file) {
    const url = URL.createObjectURL(file); try {
      const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'), s = Math.min(im.naturalWidth, im.naturalHeight), x = c.getContext('2d'); c.width = c.height = 160; x.fillStyle = '#fff'; x.fillRect(0, 0, 160, 160); x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 160, 160);
      for (const q of [.85, .6, .35]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 38000) return u; }
    } catch {} finally { URL.revokeObjectURL(url); } return null;
  }

  const b = (k, t, cls = '') => `<button type="button" data-u="${k}" class="${cls}">${t}</button>`, fr = (op, n, t, cls = '') => `<button data-u="friend" data-op="${op}" data-n="${esc(n)}" class="${cls}">${t}</button>`;
  const row = (p, sub, buttons, big) => `<div class="item pal${big ? ' big' : ''}">${face(p)}<span class="gn"><b>${esc(p.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${buttons}</div>`;
  // What needs an answer, at the very top of the Online page.
  function top() {
    const T = arena().TYPES; return (offer ? `<div class="advice"><div>${face(offer)}<p><b>Use the profile ${esc(offer.name)} here?</b><br>${D.me ? `It replaces ${esc(D.me.name)} in this app.` : 'Only say yes if this is you.'}</p></div><p class="row" style="margin:0">${b('yes', 'Yes, that’s me', 'go')}${b('no', 'No')}</p></div>` : '')
      + (D.dares || []).map(d => `<div class="advice"><div>${face(d)}<p><b>${esc(d.name)} wants to play ${T[d.type].n}</b><br>${T[d.type].t}</p></div><p class="row" style="margin:0"><button class="go" data-u="play" data-id="${esc(d.game)}">Play</button><button data-u="decline" data-id="${esc(d.game)}">Not now</button></p></div>`).join('');
  }
  function html() {
    if (!on) return ''; const m = D.me, T = arena().TYPES;
    if (view === 'edit') return `<h3>${m ? 'Change your profile' : 'Make your profile'}</h3><form id="cform"><div class="item pal big">${form.url || form.pic ? `<img class="pf" alt="Your picture" src="${esc(form.url || pic(form.pic))}">` : '<span class="pf"></span>'}<div class="gn"><label for="cname">Username</label><input id="cname" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(form.name)}" placeholder="For example PawMaster"></div></div><p class="dim">Use a nickname, not your full real name. Everyone you play can see it.</p>
<div class="row">${b('own', form.url ? 'Choose another photo' : 'Use my own photo')}${form.url ? b('nophoto', 'Remove my photo') : ''}</div><input type="file" id="cfile" accept="image/*" hidden><p class="dim">Only friends you have accepted see your own photo. Everyone else sees the picture you pick below.</p><div class="row"><button class="go">Save</button>${b('back', 'Cancel')}</div></form>
${['Funny', 'Bots', 'Cats'].map(g => `<h3>${g}</h3><div class="faces">${faces.filter(f => f.g === g).map(f => `<button data-u="pic" data-k="${f.k}" aria-pressed="${f.k === form.pic}" aria-label="${esc(f.n)}" title="${esc(f.n)}"><img alt="" loading="lazy" src="${pic(f.k)}"></button>`).join('')}</div>`).join('')}${m ? `<div class="row">${b('erase', menu === 'erase' ? 'Really delete it? Friends go too' : 'Delete my profile', 'bad')}</div>` : ''}`;
    if (!m) return view === 'code' ? `<h3>Use a profile you already have</h3><p>In the app where you made it, open Online and tap “Use my profile on another device”. Type the code here.</p><form id="ccode" class="row"><input id="ccin" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code" value="${esc(draft.ccin)}"><button class="go">Use it</button>${b('back', 'Back')}</form>`
      : `<h3>Your profile and friends</h3><p>Pick a username and a picture, then add your friends and challenge them. It works in ${SISTER} too.</p><div class="row">${b('edit', 'Make my profile', 'go')}${b('code', 'I have one already')}</div>`;
    const F = D.friends, online = F.filter(f => f.on).length;
    return `<h3>Your profile</h3>${row(m, `This is what others see${m.photo ? '. Only friends see your photo' : ''}`, b('edit', 'Change'), true)}${D.asks.length ? `<h3>Friend requests</h3>${D.asks.map(p => row(p, '', fr('yes', p.name, 'Accept', 'go') + fr('no', p.name, 'No'))).join('')}` : ''}<h3>Friends${F.length ? ` (${online} online)` : ''}</h3>`
      + F.map(p => row(p, p.on ? '<i class="onl"></i>Online' : 'Not here now', `<button class="${p.on ? 'go' : ''}" data-u="ask" data-n="${esc(p.name)}" aria-expanded="${pick === p.name}">Play</button><button data-u="more" data-n="${esc(p.name)}" aria-expanded="${menu === p.name}" aria-label="More about ${esc(p.name)}">More</button>`) + (pick === p.name ? `<div class="row under">${Object.entries(T).map(([k, t]) => `<button data-u="dare" data-n="${esc(p.name)}" data-t="${k}">${t.n}</button>`).join('')}</div>` : '') + (menu === p.name ? `<div class="row under">${fr('remove', p.name, 'Remove friend')}${fr('block', p.name, 'Block')}</div>` : '')).join('')
      + `${F.length ? '' : `<p>No friends yet. Ask for their username, or give them yours: <b>${esc(m.name)}</b></p>`}<form id="cadd" class="row"><input id="cfn" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Friend’s username" placeholder="Friend’s username" value="${esc(draft.cfn)}"><button>Add friend</button></form>`
      + (D.sent.length ? `<h3>Waiting for an answer</h3>${D.sent.map(p => row(p, '', fr('cancel', p.name, 'Cancel'))).join('')}` : '')
      + (code ? `<div class="advice"><p>Your code: <b class="code">${code.slice(0, 4)} ${code.slice(4)}</b></p><p>In ${SISTER} or on your other device, open Online, tap “I have one already” and type it. It works once, for 10 minutes. Don’t give it to anyone else.</p></div>` : `<div class="row">${b('getcode', 'Use my profile on another device')}</div>`)
      + (D.blocked.length ? `<details><summary>Blocked (${D.blocked.length})</summary>${D.blocked.map(n => `<div class="item"><span>${esc(n)}</span>${fr('unblock', n, 'Unblock')}</div>`).join('')}</details>` : '');
  }
  // Only what changed is put on the page again, and typing carries on where it was.
  function draw() {
    for (const [id, h] of [['clubtop', top()], ['club', html()]]) {
      const e = $(id); if (!e || e.now === h) continue; const f = e.contains(document.activeElement) && document.activeElement, d = f && !f.id && f.dataset, at = f && (f.id ? '#' + f.id : d.u && '[data-u="' + d.u + '"]' + ['n', 'k', 't', 'op'].filter(k => d[k]).map(k => `[data-${k}="${CSS.escape(d[k])}"]`).join('')), caret = f?.selectionStart;
      e.innerHTML = h; e.now = h; const n = at && e.querySelector(at); if (n) { n.focus({ preventScroll: true }); if (caret != null && n.setSelectionRange) n.setSelectionRange(caret, caret); }
    }
  }
  async function add(name) { if (!name) return; const r = await act('friend', { op: 'ask', name }); if (!r) return; draft.cfn = ''; draw(); app.toast(r.did === 'friends' ? `You and ${name} are friends now.` : `Request sent. You are friends once ${name} accepts.`); arena().redraw(); }
  // Asks before taking over a profile, so a link from someone else can't quietly sign you in as them.
  async function look(c, quiet) {
    let r; try { r = await arena().post('use', { code: c, look: true }); } catch (e) { if (!quiet) app.toast(e.message); return; }
    if (r.error) { if (!quiet) app.toast(WHY[r.error] || WHY.code); return; } if (r.same) return; offer = { code: c, name: r.name, pic: r.pic }; if (quiet) app.open(); draw(); $('clubtop')?.scrollIntoView({ block: 'center' });
  }
  const done = () => { view = form = menu = null; }, acts = {
    edit, code: () => { view = 'code'; draw(); $('ccin').focus(); }, back: () => { done(); draw(); }, own: () => $('cfile').click(), nophoto: () => { form.photo = form.url = null; draw(); }, pic: d => { form.pic = d.k; draw(); },
    getcode: async () => { const r = await act('code'); if (r) { code = r.code; draw(); setTimeout(() => { code = null; draw(); }, 6e5); } },
    erase: async () => { if (menu !== 'erase') { menu = 'erase'; return draw(); } if (await act('erase')) { done(); app.toast('Your profile is gone.'); draw(); arena().draw(); } },
    yes: async () => { const o = offer; offer = null; if (await act('use', { code: o.code })) { done(); app.toast(`You are ${D.me?.name} here too.`); arena().draw(); } draw(); }, no: () => { offer = null; draw(); },
    friend: async d => { menu = null; const r = await act('friend', { op: d.op, name: d.n }); if (r && d.op === 'yes') app.toast(`You and ${d.n} are friends now.`); draw(); }, ask: d => { menu = null; pick = pick === d.n ? null : d.n; draw(); }, more: d => { pick = null; menu = menu === d.n ? null : d.n; draw(); },
    dare: d => { pick = null; draw(); arena().dare(d.n, d.t); }, play: d => { if (arena().taken()) return; answered.add(d.id); D.dares = D.dares.filter(x => x.game !== d.id); draw(); arena().accept(d.id); }, decline: d => act('decline', { game: d.id })
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (b) acts[b.dataset.u](b.dataset); });
  document.addEventListener('input', e => { if (e.target.id === 'cname' && form) form.name = e.target.value; if (e.target.id in draft) draft[e.target.id] = e.target.value; });
  document.addEventListener('change', async e => { if (e.target.id !== 'cfile') return; const f = e.target.files[0]; if (!f) return; const u = await shrink(f); if (!u) return app.toast(WHY.photo); if (form) { form.photo = form.url = u; draw(); } });
  document.addEventListener('submit', async e => {
    const id = e.target.id; if (!/^(cform|ccode|cadd)$/.test(id)) return; e.preventDefault(); if (id === 'cadd') return add(draft.cfn.trim()); if (id === 'ccode') return draft.ccin.trim() && look(draft.ccin);
    if (!await act('profile', { name: form.name.trim(), pic: form.pic, ...(form.photo !== undefined && { photo: form.photo }) })) return; done(); app.toast(`You are ${D.me.name} now.`); draw(); arena().draw(); $('club')?.scrollIntoView({ block: 'nearest' });
  });
  // The link to the other app takes the profile along, with a code that works once. If that takes too long, it opens without it.
  async function travel(url) { let c = null; if (on && D.me) try { c = (await Promise.race([arena().post('code', {}), new Promise(r => setTimeout(r, 1500))]))?.code; } catch {} location.href = url + (c ? '#profile=' + c : ''); }
  const boot = async c => { on = true; draw(); await load(); if (c) look(c, true); };
  return { boot, load, draw, html, top, face, add, look, travel, edit, chip: () => !on ? '' : `<button class="mine" data-h="me">${D.me ? `${face(D.me)}<b>${esc(D.me.name)}</b>` : `<img class="pf" alt="" src="${pic('fun-cool')}"><b>Make your profile</b>`}</button>`, isFriend: n => !!D.friends?.some(f => f.name === n), get me() { return D.me; }, get tag() { return D.dares?.length ? `${D.dares[0].name} wants to play!` : D.asks?.length ? 'Friend request' : ''; } };
}
