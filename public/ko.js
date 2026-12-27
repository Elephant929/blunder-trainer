// The big finish when a game ends by checkmate: FINISH!, K.O., then the result. A tap or any key skips it.
import { duck } from './music.js';
import { audio } from './sound.js';
const buf = {}, STEP = [0, 1150, 3100, 6200], calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const load = (ac, f) => buf[f] ??= fetch(`sounds/${f}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ac.decodeAudioData(b)).catch(() => { delete buf[f]; return null; });
export const heard = []; // what the announcer said, for tests
let stopNow = null;
export const stopKo = () => stopNow?.();
// A deep hit: a falling tone with a burst of noise.
function boom(ac, out, at, big) {
  const o = ac.createOscillator(), g = ac.createGain(), len = big ? 1.1 : .5; o.frequency.setValueAtTime(big ? 150 : 210, at); o.frequency.exponentialRampToValueAtTime(32, at + len * .7); g.gain.setValueAtTime(.9, at); g.gain.exponentialRampToValueAtTime(.001, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len);
  const n = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = n; f.type = 'lowpass'; f.frequency.value = big ? 2600 : 1400; v.gain.value = big ? .7 : .4; s.connect(f).connect(v).connect(out); s.start(at);
}
// o: {kind: 'win' | 'lose' | 'watch', face: html of the character on show, title, sub, flawless, volume}. Resolves when it is over.
export function ko(o) {
  stopKo(); duck(STEP[3]);
  return new Promise(done => {
    const d = document.createElement('dialog'), slow = calm(), rnd = (a, b) => a + Math.random() * (b - a), quit = []; d.className = `ko ${o.kind}${slow ? ' calm' : ''}`; d.setAttribute('aria-label', `K.O. ${o.title}`);
    const bits = [...Array(slow ? 0 : 26)].map(() => { const a = rnd(0, 6.283), r = rnd(35, 85); return `<i class="shard" style="--x:${(Math.cos(a) * r).toFixed(1)}vmax;--y:${(Math.sin(a) * r).toFixed(1)}vmax;--r:${Math.round(rnd(-720, 720))}deg;--s:${rnd(10, 34).toFixed(0)}px"></i>`; }).join('');
    const rain = [...Array(slow || o.kind === 'lose' ? 0 : 44)].map((_, i) => `<i class="conf" style="left:${rnd(0, 100).toFixed(1)}%;--d:${(3.1 + rnd(0, 1.4)).toFixed(2)}s;--r:${Math.round(rnd(200, 1100))}deg;background:${['#ffcb3d', '#ff5d5d', '#4fd1ff', '#6be38a', '#fff'][i % 5]}"></i>`).join('');
    d.innerHTML = `<div class="kostage"><div class="korays"></div>${bits}<p class="kofin">FINISH!</p><p class="kobig"><b>K</b><b>.</b><b>O</b><b>.</b></p><div class="kores"><div class="koface">${o.face || ''}</div><h2>${esc(o.title)}</h2><p>${esc(o.sub || '')}</p></div><div class="koflash"></div>${rain}</div><button class="koskip">Skip</button>`;
    let over = false; const end = () => { if (over) return; over = true; stopNow = null; clearTimeout(timer); quit.forEach(f => { try { f(); } catch {} }); if (d.open) d.close(); d.remove(); done(); };
    stopNow = end; d.onclick = end; d.onclose = end; d.onkeydown = e => { if (!/^(Tab|Shift)$/.test(e.key)) { e.preventDefault(); end(); } };
    d.tabIndex = -1; document.body.append(d); d.showModal(); d.focus(); const timer = setTimeout(end, STEP[3]);
    const ac = o.volume && !document.hidden ? audio() : null; if (!ac) return;
    const out = ac.createGain(), t = ac.currentTime + .05; out.gain.value = o.volume; out.connect(ac.destination); quit.push(() => { out.gain.setTargetAtTime(0, ac.currentTime, .03); setTimeout(() => out.disconnect(), 300); });
    boom(ac, out, t); boom(ac, out, t + STEP[1] / 1000, true); boom(ac, out, t + STEP[2] / 1000);
    const call = async (f, ms) => { const b = await load(ac, f); if (!b || over) return; const s = ac.createBufferSource(); s.buffer = b; s.connect(out); s.start(Math.max(ac.currentTime, t + ms / 1000)); quit.push(() => s.stop()); if (heard.push(f) > 9) heard.shift(); };
    call('ko', STEP[1] + 60); call(o.kind === 'lose' ? 'you_lose' : o.kind === 'watch' ? 'winner' : o.flawless ? 'flawless_victory' : 'you_win', STEP[2] + 120);
  });
}
