// The Settings window. Choices are kept in this browser only.
import { TRACKS, setMusic } from './music.js';
import { THEMES, setTheme, scene, themeOf } from './themes.js';
import { SETS, TINTS, BOARDS, boardColours, setBoard, setPieces } from './look.js';
import { setSound, moveSound } from './sound.js';
const $ = id => document.getElementById(id), sw = (l, d) => `conic-gradient(${d} 25%,${l} 0 50%,${d} 0 75%,${l} 0)`;
const TICKS = [['names', 'Show square names'], ['dots', 'Show where a piece can go'], ['last', 'Highlight the last move'], ['marks', 'Show the type of each move on the board, like !! or ?'], ['letters', 'Show letters on the cat pieces'], ['voice', 'Bots and coaches speak out loud'], ['text', 'Show what they say as text'], ['rep', 'Show a game report after every game'], ['kowin', 'K.O. finish when you win or watch a match'], ['kolose', 'K.O. finish when you lose'], ['pre', 'Premoves: choose your next move while you wait']];
const TEXT = { 100: 'Normal', 115: 'Large', 130: 'Extra large' }, FONTS = { plain: ['Normal', 'Rubik'], round: ['Playful', '"Comic Sans MS", "Comic Neue", "Chalkboard SE", casual, cursive'], book: ['Book', 'Georgia, "Noto Serif", serif'], type: ['Typewriter', '"Courier New", "Droid Sans Mono", monospace'] };
const DEF = { bg: 'sunset', tsize: '100', font: 'plain', voice: '1', text: '1', board: 'blue', pieces: 'classic', catw: 'cream', catb: 'charcoal', names: '1', dots: '1', last: '1', marks: '1', letters: '0', pre: '1', rep: '1', kowin: '1', kolose: '1', size: '100', vol: '80', music: '1', track: 'mix', mvol: '30' };

// app: {get, set, changed}
export function initSettings(app) {
  const get = k => app.get(k) || DEF[k], on = k => get(k) === '1', within = (k, a, b) => { const n = +get(k); return n >= a && n <= b ? n : +DEF[k]; };
  function use() {
    const r = document.documentElement; setTheme(get('bg')); setBoard(get('board')); setPieces(get('pieces'), on('letters'), get('catw'), get('catb')); setSound(within('vol', 0, 100) / 100, get('pieces') !== 'classic');
    setMusic({ on: on('music'), track: get('track'), volume: within('mvol', 0, 100) });
    r.style.setProperty('--tx', (TEXT[get('tsize')] ? get('tsize') : 100) / 100); r.style.setProperty('--font', (FONTS[get('font')] || FONTS.plain)[1]);
    r.style.setProperty('--pc', within('size', 80, 115) / 100); for (const k of ['names', 'dots', 'last', 'marks']) r.classList.toggle('no' + k, !on(k));
  }
  const put = (k, v) => { app.set(k, v); use(); };
  function open(at) {
    const d = $('dlg'), now = get('pieces'), bd = get('board'), own = bd.includes(','), [l0, d0] = boardColours(bd); d.dataset.id = '';
    d.innerHTML = `<div class="dhead"><h3>Settings</h3><button class="go" data-a="closedlg">Close</button></div><p class="dim">These are for this browser only.</p>
<fieldset id="setbg"><legend>Background</legend><div class="bgs">${[...Object.entries(THEMES), ['own', themeOf(/^#/.test(get('bg')) ? get('bg') : '#7a3ec8')]].map(([k, t]) => `<label><input type="radio" name="bg" value="${k}" ${k === get('bg') || k === 'own' && /^#/.test(get('bg')) ? 'checked' : ''}><img alt="" src="${scene(t)}">${t.name}</label>`).join('')}</div><div class="row" id="bgrow" ${/^#/.test(get('bg')) ? '' : 'hidden'}><label class="range">Pick a colour <input type="color" id="bgown" value="${/^#/.test(get('bg')) ? get('bg') : '#7a3ec8'}"></label></div></fieldset>
<fieldset><legend>Board</legend><div class="boards">${Object.entries(BOARDS).map(([k, [t, l, dk]]) => `<label><input type="radio" name="bset" value="${k}" ${k === bd ? 'checked' : ''}><i style="background:${sw(l, dk)}"></i>${t}</label>`).join('')}<label><input type="radio" name="bset" value="own" ${own ? 'checked' : ''}><i id="ownsw"></i>My own</label></div><div class="row" id="ownrow" ${own ? '' : 'hidden'}><label class="check"><input type="color" id="olt" value="${l0}"> Light squares</label><label class="check"><input type="color" id="odk" value="${d0}"> Dark squares</label></div></fieldset>
<fieldset><legend>Pieces</legend>${Object.entries(SETS).map(([k, [t, art]]) => `<label class="set"><input type="radio" name="pset" value="${k}" ${k === now ? 'checked' : ''}><span>${t}</span><span class="row6">${[...'wb'].map(s => [...'pnbrqk'].map((x, i) => `<img alt="" src="${art(s + x, i)}">`).join('')).join('')}</span></label>`).join('')}<div id="tints" ${now === 'cats' ? '' : 'hidden'}>${[['w', 'White’s cats'], ['b', 'Black’s cats']].map(([s, t]) => `<p>${t}</p><div class="boards">${Object.entries(TINTS[s]).map(([k, [n, f, m]]) => `<label><input type="radio" name="cat${s}" value="${k}" ${k === get('cat' + s) ? 'checked' : ''}><i style="background:linear-gradient(135deg,${f} 65%,${m} 0)"></i>${n}</label>`).join('')}</div>`).join('')}</div></fieldset>
<fieldset><legend>Text</legend><div class="pair"><label>Size<select id="stsize">${Object.entries(TEXT).map(([k, t]) => `<option value="${k}" ${k === get('tsize') ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Style<select id="sfont">${Object.entries(FONTS).map(([k, [t]]) => `<option value="${k}" ${k === get('font') ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div></fieldset>
<fieldset id="setmu"><legend>Music</legend><label class="check"><input type="checkbox" id="smu" ${on('music') ? 'checked' : ''}> Play music in the background</label><label>Track<select id="strack"><option value="mix" ${get('track') === 'mix' ? 'selected' : ''}>All songs, in a random order</option>${Object.entries(TRACKS).map(([k, [t]]) => `<option value="${k}" ${k === get('track') ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="range">Music volume<input type="range" id="smvol" min="0" max="100" step="5" value="${within('mvol', 0, 100)}"></label></fieldset>
<label class="range">Piece size<input type="range" id="ssize" min="80" max="115" step="5" value="${within('size', 80, 115)}"></label><label class="range">Sound volume<input type="range" id="svol" min="0" max="100" step="5" value="${within('vol', 0, 100)}"></label>
${TICKS.map(([k, t]) => `<label class="check"><input type="checkbox" data-set="${k}" ${on(k) ? 'checked' : ''}> ${t}</label>`).join('')}<h3 class="vwhen">K.O. finish</h3><div class="row"><button data-ko="win">Show me a win</button><button data-ko="lose">Show me a loss</button></div><h3 class="vwhen">Voices</h3><p>Give the bots and coaches your own voice.</p><div class="row"><button data-a="voices">Record voices</button></div><p class="dim">To cancel a premove, tap Cancel premove or an empty square.</p><div class="row"><button class="go" data-a="closedlg">Done</button><button id="sreset">Reset settings</button></div>`;
    if (!d.open) d.showModal(); d.scrollTop = 0; d.onclick = e => { if (e.target === d && $('sreset')) { const b = d.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) d.close(); } };
    const mine = () => { const v = [$('olt').value, $('odk').value]; $('ownsw').style.background = sw(...v); return v.join(); }; mine();
    const ownbg = () => { put('bg', $('bgown').value); d.querySelector('[name=bg][value=own]').nextElementSibling.src = scene(themeOf($('bgown').value)); };
    d.querySelectorAll('[name=bg]').forEach(x => x.onchange = () => { $('bgrow').hidden = x.value !== 'own'; x.value === 'own' ? ownbg() : put('bg', x.value); }); $('bgown').oninput = ownbg;
    d.querySelectorAll('[name=bset]').forEach(x => x.onchange = () => { $('ownrow').hidden = x.value !== 'own'; put('board', x.value === 'own' ? mine() : x.value); });
    for (const k of ['olt', 'odk']) $(k).oninput = () => put('board', mine());
    d.querySelectorAll('[name=pset]').forEach(x => x.onchange = () => { put('pieces', x.value); $('tints').hidden = x.value !== 'cats'; app.changed(); });
    for (const s of 'wb') d.querySelectorAll(`[name=cat${s}]`).forEach(x => x.onchange = () => { put('cat' + s, x.value); d.querySelectorAll('.set:has([value=cats]) img').forEach((e, i) => e.src = SETS.cats[1]((i < 6 ? 'w' : 'b') + 'pnbrqk'[i % 6])); app.changed(); });
    $('stsize').onchange = e => put('tsize', e.target.value); $('sfont').onchange = e => put('font', e.target.value);
    $('ssize').oninput = e => put('size', e.target.value); $('svol').oninput = e => put('vol', e.target.value); $('svol').onchange = () => moveSound('wp');
    $('smu').onchange = e => { put('music', e.target.checked ? '1' : '0'); app.changed(); }; $('strack').onchange = e => { $('smu').checked = true; put('music', '1'); put('track', e.target.value); app.changed(); }; $('smvol').oninput = e => put('mvol', e.target.value);
    d.querySelectorAll('[data-set]').forEach(x => x.onchange = () => { put(x.dataset.set, x.checked ? '1' : '0'); app.changed(); });
    d.querySelectorAll('[data-ko]').forEach(x => x.onclick = () => app.demo(x.dataset.ko));
    if (at === 'look') $('setbg').scrollIntoView({ block: 'nearest' });
    $('sreset').onclick = () => { for (const k in DEF) app.set(k, DEF[k]); use(); app.changed(); open(); };
  }
  return { music: { on: () => on('music'), flip: () => put('music', on('music') ? '0' : '1') }, open, use, reports: () => on('rep'), ko: k => on(k === 'lose' ? 'kolose' : 'kowin'), talk: () => ({ voice: on('voice'), text: on('text'), volume: within('vol', 0, 100) / 100 }) };
}
