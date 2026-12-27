// Record voices: your own recordings of what the bots and coaches say. They stay in this browser and win over the ready-made clips.
// A line with neither is read by the device's voice. The voices file is the same one Cat Chess saves, so it works in both apps.
import { hold } from './music.js';
import { SISTER } from './name.js';
import { VOICES, clips } from './voices.js';
import { BOTS } from './bots.js';
import { audio } from './sound.js';
import READY from './voices-ready.js';
const $ = id => document.getElementById(id), hash = s => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x >>> 0).toString(36); }, keyOf = (id, t) => `${id}-${hash(t)}`, ready = new Set(READY);
const WHEN = { iconic: 'Catchphrase', start: 'A new game', take: 'They take a piece', hurt: 'You take a piece', check: 'They give check', good: 'You play the best move', slip: 'You make a mistake', idle: 'Any quiet moment', back: 'You take a move back', evil: 'They turn evil', rage: 'While they are evil', win: 'They win', lose: 'They lose', draw: 'A draw' };
// What Cat Chess calls the characters both apps have.
const THEIRS = { uncle2: 'ged', ged: 'c-ged', ginger: 'evil-ginger', maisey: 'evil-maisey' }, OURS = Object.fromEntries(Object.entries(THEIRS).map(([a, b]) => [b, a])), APP = 'cat-chess-voices';
const linesOf = id => Object.keys(WHEN).filter(k => VOICES[id][k]).map(k => [k, [].concat(VOICES[id][k])]), all = id => linesOf(id).flatMap(([, l]) => l), nameOf = id => id === 'uncle2' ? 'Uncle Ged (bot)' : id === 'ged' ? 'Uncle Ged (coach)' : BOTS.find(b => b.id === id).name;

/* ---------- kept in this browser ---------- */
const mine = new Map(), heard = new Map(), count = id => all(id).filter(t => mine.has(keyOf(id, t)) || ready.has(keyOf(id, t))).length; let db = null;
const kept = new Promise(res => { try { const q = indexedDB.open('bt-voices', 1); q.onupgradeneeded = () => q.result.createObjectStore('v'); q.onerror = () => res(); q.onsuccess = () => { db = q.result; const c = db.transaction('v').objectStore('v').openCursor(); c.onerror = () => res(); c.onsuccess = () => { const r = c.result; if (!r) return res(); mine.set(r.key, r.value); r.continue(); }; }; } catch { res(); } });
const save = (key, wav) => new Promise((ok, no) => {
  if (!db) return no(new Error('This browser is not letting the app save recordings.')); const t = db.transaction('v', 'readwrite'), s = t.objectStore('v'); wav ? s.put(wav, key) : s.delete(key);
  t.oncomplete = () => { heard.delete(key); if (wav) mine.set(key, wav); else mine.delete(key); ok(); }; t.onerror = t.onabort = () => no(new Error('There is no room left to save this recording.'));
});

/* ---------- playing ---------- */
let src = null, turn = 0;
clips.stop = () => { turn++; try { src?.stop(); } catch {} src = null; };
async function clip(key) { if (!heard.has(key)) { const b = mine.has(key) ? mine.get(key).slice(0) : await fetch(`voices/${key}.mp3`).then(r => { if (!r.ok) throw new Error('no clip'); return r.arrayBuffer(); }); heard.set(key, await audio().decodeAudioData(b)); } return heard.get(key); }
// Plays the line's clip. Returns false when there is none, and calls otherwise() if it turns out not to play.
clips.has = (id, text) => mine.has(keyOf(id, text)) || ready.has(keyOf(id, text));
clips.say = (id, text, volume, otherwise, tone = 1) => {
  clips.stop(); const key = keyOf(id, text), t = turn; if (!mine.has(key) && !ready.has(key)) return false; const ac = audio(); if (!ac) return false;
  clip(key).then(b => { if (t !== turn) return; const g = ac.createGain(); src = ac.createBufferSource(); src.buffer = b; src.playbackRate.value = tone; g.gain.value = Math.min(1, volume * 1.2); src.connect(g).connect(ac.destination); src.start(); }).catch(() => { if (t === turn) otherwise?.(); }); return true;
};

/* ---------- recording ---------- */
let rec = null; // {key, mr, st, t, on, off}
// Cuts the silence off both ends, evens out the volume and makes a WAV, which every browser can play.
async function tidy(blob) {
  const a = await audio().decodeAudioData(await blob.arrayBuffer()), R = 24000, o = new OfflineAudioContext(1, Math.max(1, Math.ceil(a.duration * R)), R), s = o.createBufferSource(); s.buffer = a; s.connect(o.destination); s.start(); const d = (await o.startRendering()).getChannelData(0);
  let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); if (peak < .01) throw new Error('I didn’t hear anything. Check your microphone and try again.');
  const th = Math.max(.008, peak * .06); let i = 0, j = d.length - 1; while (Math.abs(d[i]) < th) i++; while (Math.abs(d[j]) < th) j--; i = Math.max(0, i - R * .06 | 0); j = Math.min(d.length, j + R * .12 | 0);
  const n = j - i, v = new DataView(new ArrayBuffer(44 + n * 2)), str = (p, t) => [...t].forEach((c, k) => v.setUint8(p + k, c.charCodeAt(0))), u32 = (p, x) => v.setUint32(p, x, true), u16 = (p, x) => v.setUint16(p, x, true);
  str(0, 'RIFF'); u32(4, 36 + n * 2); str(8, 'WAVEfmt '); u32(16, 16); u16(20, 1); u16(22, 1); u32(24, R); u32(28, R * 2); u16(32, 2); u16(34, 16); str(36, 'data'); u32(40, n * 2);
  for (let k = 0; k < n; k++) v.setInt16(44 + k * 2, d[i + k] / peak * .85 * 32767, true); return v.buffer;
}
const finish = () => { if (rec?.mr?.state === 'recording') rec.mr.stop(); };
function quit() { const r = rec; rec = null; hold(false); if (r) { clearTimeout(r.t); r.off = true; if (r.mr?.state === 'recording') r.mr.stop(); r.st?.getTracks().forEach(t => t.stop()); } clips.stop(); }

// app: {esc, volume}
export function initRecord(app) {
  const { esc } = app, dlg = $('dlg'), toast = m => { note = m; }; let note = '', who = 'kamilla', blocked = false, open = false;
  async function record(id, text) {
    quit(); note = ''; audio(); const key = keyOf(id, text), r = rec = { key }; hold(true); draw();
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('blocked'); r.st = await navigator.mediaDevices.getUserMedia({ audio: true }); if (r.off) return r.st.getTracks().forEach(t => t.stop());
      const parts = [], mr = r.mr = new MediaRecorder(r.st); mr.ondataavailable = e => parts.push(e.data);
      mr.onstop = async () => { clearTimeout(r.t); if (rec === r) hold(false); r.st.getTracks().forEach(t => t.stop()); if (r.off) return; try { await save(key, await tidy(new Blob(parts, { type: mr.mimeType }))); if (rec === r) clips.say(id, text, app.volume()); } catch (e) { toast(e.name === 'EncodingError' ? 'That recording was too short. Try again.' : e.message); } if (rec === r) rec = null; draw(); };
      mr.start(); blocked = false; r.on = true; r.t = setTimeout(finish, 12000); draw();
    } catch { if (r.off) return; rec = null; hold(false); blocked = true; draw(); }
  }
  function draw() {
    if (!open) return; const y = dlg.scrollTop, has = linesOf(who).some(([, l]) => l.some(t => ready.has(keyOf(who, t))));
    dlg.innerHTML = `<div class="dhead"><h3>Record voices</h3><button class="go" data-a="settings">Back</button>${note ? `<p class="vnote" role="status">${esc(note)}</p>` : ''}</div><p>Pick a character and tap Record. Read the line out loud, then tap Stop. The game plays your voice from then on.</p>${blocked ? '<p class="bad"><b>The microphone isn’t available.</b> Allow the microphone for this site in your browser, then tap Record again. If you opened this inside another app, open it in Chrome, Edge or Safari instead.</p>' : ''}
<label for="vwho">Character</label><select id="vwho">${Object.keys(VOICES).map(id => `<option value="${id}" ${id === who ? 'selected' : ''}>${esc(nameOf(id))}, ${count(id)} of ${all(id).length} lines done</option>`).join('')}</select><p class="dim" style="margin-top:8px">${has ? 'Lines marked “Built in” already have a voice. Record one again to replace it.' : who === 'kamilla' ? 'Lines you don’t record are read by your device’s voice.' : 'Until you record a line here, this character uses Kamilla’s recorded lines.'}</p>
${linesOf(who).map(([k, l]) => `<h3 class="vwhen">${WHEN[k]}</h3>${l.map((t, i) => { const key = keyOf(who, t), on = rec?.key === key, got = mine.has(key); return `<div class="vline"><p>${got ? '<b class="tone good" aria-label="Recorded">✓</b> ' : ''}${esc(t)}${!got && ready.has(key) ? ' <span class="dim">Built in</span>' : ''}</p><div class="row">${on ? `<button class="go" data-v="stop">${rec.on ? 'Stop' : 'Starting…'}</button>` : `<button data-v="rec" data-k="${k}" data-i="${i}">${got ? 'Record again' : 'Record'}</button>${got || ready.has(key) ? `<button data-v="play" data-k="${k}" data-i="${i}">Play</button>` : ''}${got ? `<button data-v="del" data-k="${k}" data-i="${i}">Delete</button>` : ''}`}</div></div>`; }).join('')}`).join('')}
<h3 class="vwhen">Your voices file</h3><p>Recordings stay in this browser. Save them as a file to keep them safe or to use them on another device. The file works here and in ${SISTER}, so you only record a character once.</p><div class="row"><button data-v="save" ${mine.size ? '' : 'disabled'}>Save my voices</button><button data-v="load">Load a voices file</button><input type="file" id="vfile" accept=".json,application/json" hidden></div>`;
    dlg.scrollTop = y; $('vwho').onchange = e => { quit(); who = e.target.value; note = ''; dlg.scrollTop = 0; draw(); }; $('vfile').onchange = e => load(e.target.files[0]);
  }
  const b64 = a => { let s = ''; const u = new Uint8Array(a); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  function download() {
    const list = []; for (const id in VOICES) for (const t of all(id)) { const w = mine.get(keyOf(id, t)); if (w) list.push({ id: THEIRS[id] || id, text: t, wav: b64(w) }); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: APP, clips: list })], { type: 'application/json' })); a.download = 'chess-voices.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  async function load(f) {
    if (!f) return; let n = 0;
    try {
      const o = JSON.parse(await f.text()); if (o.app !== APP || !Array.isArray(o.clips)) throw new Error('bad');
      for (const c of o.clips) { const id = OURS[c.id] || (Object.hasOwn(THEIRS, c.id) ? null : c.id); if (!Object.hasOwn(VOICES, id) || typeof c.wav !== 'string' || !all(id).includes(c.text)) continue; await save(keyOf(id, c.text), Uint8Array.from(atob(c.wav), x => x.charCodeAt(0)).buffer); n++; }
      toast(n ? `${n} recording${n === 1 ? '' : 's'} loaded.` : 'None of the characters in that file are in this app.');
    } catch (e) { toast(n ? e.message : 'That is not a voices file.'); } draw();
  }
  const acts = { stop: finish, rec: t => record(who, t), play: t => clips.say(who, t, app.volume()), del: async t => { try { await save(keyOf(who, t), null); } catch (e) { toast(e.message); } draw(); }, save: download, load: () => $('vfile').click() };
  dlg.addEventListener('click', e => { const b = open && e.target.closest('[data-v]'); if (b) acts[b.dataset.v](b.dataset.k && linesOf(who).find(([k]) => k === b.dataset.k)[1][b.dataset.i]); });
  const shut = () => { if (open) { open = false; quit(); } }; dlg.addEventListener('close', shut); addEventListener('visibilitychange', () => { if (document.hidden && rec) { quit(); draw(); } });
  return { shut, async open() { await kept; open = true; blocked = false; note = ''; dlg.scrollTop = 0; dlg.dataset.id = ''; draw(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; } };
}
