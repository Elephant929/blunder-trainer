// The sound of a move: a soft knock with the classic pieces, a real cat with the cat ones. Nothing loads until the first tap.
let ac = null, volume = .8, cats = false; const buf = {}, FILES = ['hiss', ...[1, 2, 3, 4, 5, 6].map(n => 'meow' + n)], PITCH = { p: 1.2, n: .93, b: 1.06, r: .87, q: .98, k: .8 };
export const played = []; // the last few sounds, for tests
function load() { if (ac && cats && volume) for (const f of FILES) if (!(f in buf)) { buf[f] = null; fetch(`sounds/${f}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ac.decodeAudioData(b)).then(d => buf[f] = d).catch(() => delete buf[f]); } }
function wake() { if (!volume) return; if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); load(); } if (ac.state !== 'running') ac.resume().catch(() => {}); }
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, wake, true);
// For recording and playing voices, whatever the sound volume is.
export function audio() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); load(); } if (ac.state !== 'running') ac.resume().catch(() => {}); return ac; }
export function setSound(v, meow) { volume = v; cats = meow; load(); }
export function moveSound(p, take) {
  if (!volume || !ac || document.hidden) return;
  const name = cats ? take ? 'hiss' : 'meow' + ('pnbrqk'.indexOf(p[1]) + 1) : take ? 'take' : 'move'; if (played.push(name) > 20) played.shift();
  const g = ac.createGain(), t = ac.currentTime; g.connect(ac.destination);
  if (cats) { if (!buf[name]) return; const s = ac.createBufferSource(); s.buffer = buf[name]; s.playbackRate.value = PITCH[p[1]] * (p[0] === 'w' ? 1 : .88); g.gain.value = volume; s.connect(g); s.start(); return; }
  const o = ac.createOscillator(), len = take ? .13 : .08; o.type = 'triangle'; o.frequency.setValueAtTime(take ? 300 : 420, t); o.frequency.exponentialRampToValueAtTime(take ? 90 : 160, t + len);
  g.gain.setValueAtTime(volume * .6, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); o.start(t); o.stop(t + len);
}
// A bright little tune for a solved puzzle, higher with every one in a row, and a soft low note for a miss.
export function chime(ok, n = 1) {
  if (!volume || document.hidden) return; const c = audio(); if (!c) return; const t = c.currentTime, up = 2 ** (Math.min(n, 12) / 12);
  (ok ? [523, 659, 784] : [196, 165]).forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), at = t + i * .085; o.type = ok ? 'triangle' : 'sine'; o.frequency.value = f * (ok ? up : 1); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(volume * .35, at + .01); g.gain.exponentialRampToValueAtTime(.001, at + .28); o.connect(g).connect(c.destination); o.start(at); o.stop(at + .3); });
}
