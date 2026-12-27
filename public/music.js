// Background music. It starts after the first tap, because browsers allow no sound before that, and stops while the page is hidden.
// Both apps use this file and the same tracks. All tracks are CC0 (public domain), from Freesound.
export const TRACKS = {
  easy: ['Easy going', 'Seth_Makes_Sounds', 691837], kitty: ['Kitten and yarn', 'Venus17', 840648], town: ['Little town', 'SciCodeDev', 442911], piano: ['Calm piano', 'Seth_Makes_Sounds', 679738],
  bossa: ['Bossa café', 'caboodle.tools', 883494], pixel: ['Pixel adventure', 'edtijo', 240376], epic: ['Epic battle', 'Bertsz', 545459]
};
export const MUSIC = { on: true, track: 'mix', volume: 30 }; // the settings to start with; the track 'mix' plays them all in turn
const IDS = Object.keys(TRACKS), files = {}; let base = 'music/', want = { on: false, track: 'easy', volume: 0 }, el = null, ac = null, gain = null, now = null, tapped = false, held = false, quiet = 0, timer, bag = [], last = null;
export const playing = () => el && !el.paused ? now : null;
const loud = () => { const v = (want.volume / 100) ** 1.6 * (Date.now() < quiet ? .25 : 1); if (gain) gain.gain.setTargetAtTime(v, ac.currentTime, .12); else if (el) el.volume = v; };
// The whole file is fetched first, so that it can repeat on every phone. On iPhones only a gain node can change the volume.
const fetched = id => files[id] ||= fetch(`${base}${id}.mp3`).then(r => r.ok ? r.blob() : Promise.reject(new Error('missing'))).then(b => URL.createObjectURL(b)).catch(e => { delete files[id]; throw e; });
function setup() {
  el = new Audio(); el.onended = () => { now = null; update(); }; const A = window.AudioContext || window.webkitAudioContext;
  if (A) try { ac = new A(); gain = ac.createGain(); gain.gain.value = 0; ac.createMediaElementSource(el).connect(gain); gain.connect(ac.destination); } catch { ac = gain = null; }
}
function next() { if (!bag.length) bag = IDS.filter(x => x !== last).sort(() => Math.random() - .5); return last = bag.pop(); }
async function update() {
  const go = want.on && want.volume > 0 && tapped && !held && !document.hidden; if (!go) { el?.pause(); return; }
  if (!el) setup(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); loud();
  const mix = want.track === 'mix', id = mix ? now && IDS.includes(now) ? now : next() : want.track; el.loop = !mix;
  if (id !== now) { now = id; el.pause(); try { const url = await fetched(id); if (now !== id) return; el.src = url; } catch { if (now === id) now = null; return; } return update(); }
  if (el.src && el.paused) el.play().catch(() => { tapped = false; });
}
const tap = () => { if (!tapped || ac && ac.state !== 'running') { tapped = true; update(); } };
for (const e of ['pointerup', 'keydown']) addEventListener(e, tap, true); document.addEventListener('visibilitychange', () => update());
// o: {on, track, volume 0 to 100, base: the folder of the tracks}
export function setMusic(o) { if (o.base) base = o.base; const was = want.track; want = { ...want, ...o }; if (!TRACKS[want.track] && want.track !== 'mix') want.track = MUSIC.track; if (want.track === 'mix' && was !== 'mix') { bag = []; } update(); if (el) loud(); }
// Softer for a while, so that a voice can be heard.
export function duck(ms) { quiet = Math.max(quiet, Date.now() + ms); loud(); clearTimeout(timer); timer = setTimeout(loud, quiet - Date.now() + 30); }
// Silent while something is being recorded.
export function hold(v) { held = v; update(); }
