import { Chess } from './chess.js';
import { piece, onPieces } from './look.js';
import { moveSound } from './sound.js';
import { KINDS } from './kinds.js';
const F = 'abcdefgh', NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const read = fen => { const o = {}; fen.split(' ')[0].split('/').forEach((row, r) => { let c = 0; for (const ch of row) if (+ch) c += +ch; else o[F[c++] + (8 - r)] = (ch < 'a' ? 'w' : 'b') + ch.toLowerCase(); }); return o; };
const xy = (sq, flip) => { const x = F.indexOf(sq[0]), y = 8 - sq[1]; return flip ? [7 - x, 7 - y] : [x, y]; };
export const mini = (fen, flip) => `<div class="mini">${Object.entries(read(fen)).map(([s, p]) => { const [x, y] = xy(s, flip); return `<img alt="" src="${piece(p, F.indexOf(s[0]))}" style="left:${x * 12.5}%;top:${y * 12.5}%">`; }).join('')}</div>`;
// Every square a piece could reach on some board, for premoves: what stands in the way may have moved by then.
function reach(p, s) {
  const x = F.indexOf(s[0]), y = +s[1], out = [], add = (a, b) => a >= 0 && a < 8 && b > 0 && b < 9 && out.push(F[a] + b), up = p[0] === 'w' ? 1 : -1, home = p[0] === 'w' ? 1 : 8;
  const line = ds => { for (const [a, b] of ds) for (let i = 1; i < 8; i++) add(x + a * i, y + b * i); }, R = [[1, 0], [-1, 0], [0, 1], [0, -1]], B = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  if (p[1] === 'p') { add(x, y + up); add(x - 1, y + up); add(x + 1, y + up); if (y === home + up) add(x, y + 2 * up); }
  if (p[1] === 'n') for (const [a, b] of [[1, 2], [2, 1]]) for (const i of [1, -1]) for (const j of [1, -1]) add(x + a * i, y + b * j);
  if (p[1] === 'k') { for (const [a, b] of [...R, ...B]) add(x + a, y + b); if (s === 'e' + home) { add(6, home); add(2, home); } }
  if ('rq'.includes(p[1])) line(R); if ('bq'.includes(p[1])) line(B); return out.map(to => ({ from: s, to }));
}
export class Board {
  constructor(el, onMove) {
    this.el = el; this.onMove = onMove; this.pcs = {}; this.sel = null;
    el.innerHTML = '<div class="sqs"></div><b class="badge" hidden></b><svg viewBox="0 0 8 8" aria-hidden="true"></svg>';
    onPieces(() => { for (const s in this.pcs) this.pcs[s].src = piece(this.pcs[s].p, this.pcs[s].i); });
    this.g = el.firstChild; this.svg = el.lastChild;
    this.g.addEventListener('click', e => { if (e.detail === 0) this.tap(e.target.closest('button')?.dataset.s); });
    this.g.addEventListener('pointerdown', e => {
      const s = e.target.closest('button')?.dataset.s; if (!s || !(this.o?.move || this.o?.pre)) return;
      if (this.sel && this.targets(this.sel).includes(s)) return this.try(this.sel, s);
      const was = this.sel === s; this.pick(this.legal[s] ? s : null);
      if (!this.sel) { if (this.o.premove) this.onCancel?.(); return; }
      e.preventDefault(); this.g.setPointerCapture(e.pointerId); this.drag = { s, was, x: e.clientX, y: e.clientY };
    });
    this.g.addEventListener('pointermove', e => {
      const d = this.drag; if (!d) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      d.on = true; const b = el.getBoundingClientRect(), im = this.pcs[d.s]; if (!im) return;
      im.classList.add('drag'); im.style.transform = `translate(${(e.clientX - b.left) / b.width * 800 - 50}%,${(e.clientY - b.top) / b.height * 800 - 50}%) scale(var(--pc, 1))`;
    });
    const up = e => {
      const d = this.drag; if (!d) return; this.drag = null;
      if (!d.on) { if (d.was) this.pick(null); return; }
      const b = el.getBoundingClientRect(); let x = Math.floor((e.clientX - b.left) / b.width * 8), y = Math.floor((e.clientY - b.top) / b.height * 8);
      if (this.o.flip) { x = 7 - x; y = 7 - y; }
      const im = this.pcs[d.s], to = F[x] + (8 - y); im?.classList.remove('drag');
      if (e.type === 'pointerup' && this.targets(d.s).includes(to)) this.try(d.s, to); else if (im) this.place(im, d.s);
    };
    this.g.addEventListener('pointerup', up); this.g.addEventListener('pointercancel', up);
  }
  place(im, s) { const [x, y] = xy(s, this.o.flip); im.style.transform = `translate(${x * 100}%,${y * 100}%) scale(var(--pc, 1))`; }
  targets(s) { return (this.legal[s] || []).map(m => m.to); }
  tap(s) { if (!s || !(this.o?.move || this.o?.pre)) return; if (this.sel && this.targets(this.sel).includes(s)) this.try(this.sel, s); else this.pick(this.legal[s] && this.sel !== s ? s : null); }
  pick(s) { this.sel = s; this.paint(); }
  try(from, to) {
    const ms = this.legal[from].filter(m => m.to === to), done = m => { this.sel = null; this.onMove(m.from + m.to + (m.promotion || ''), m.san); };
    if (ms.length === 1) return done(ms[0]);
    const d = document.createElement('div'); d.className = 'promo';
    for (const m of ms) { const b = document.createElement('button'); b.setAttribute('aria-label', 'Promote to ' + NAMES[m.promotion]); b.innerHTML = `<img alt="" src="${piece(m.color + m.promotion)}">`; b.onclick = () => { d.remove(); done(m); }; d.append(b); }
    d.onclick = e => { if (e.target === d) { d.remove(); this.set(this.o); } };
    this.el.append(d);
  }
  // o: {fen, flip, move:bool, last:uci, arrows:[[uci,color]], hint:square, badge:[square, kind], pre:'w'|'b' to let that side premove, premove:uci}
  set(o) {
    const was = this.o, keep = (this.o?.pre) && this.sel, held = keep && this.drag, im0 = keep && this.pcs[keep], flipped = !this.o || !!this.o.flip !== !!o.flip; this.o = o; this.sel = null; this.drag = null; this.el.querySelector('.promo')?.remove();
    this.legal = {}; if (o.move) for (const m of new Chess(o.fen).moves({ verbose: true })) (this.legal[m.from] ||= []).push(m);
    if (o.pre) for (const [s, p] of Object.entries(read(o.fen))) if (p[0] === o.pre) this.legal[s] = reach(p, s);
    if (flipped) {
      let h = ''; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const f = F[o.flip ? 7 - x : x], r = o.flip ? y + 1 : 8 - y; h += `<button data-s="${f + r}" class="${(x + y) % 2 ? 'd' : ''}">${x ? '' : `<i class="r">${r}</i>`}${y < 7 ? '' : `<i class="f">${f}</i>`}</button>`; }
      this.g.innerHTML = h;
    }
    const now = read(o.fen), old = this.pcs, next = {}, left = [];
    for (const s in old) if (now[s] === old[s].p) { next[s] = old[s]; delete now[s]; } else left.push(old[s]);
    // One move on from the last position: let it be heard.
    const came = Object.keys(now); if (was && !flipped && o.last && o.last !== was.last && came.length && came.length < 3 && left.length && now[o.last.slice(2, 4)]) moveSound(now[o.last.slice(2, 4)], left.length > came.length);
    for (const s in now) {
      const i = left.findIndex(e => e.p === now[s]); let im = left.splice(i, i < 0 ? 0 : 1)[0];
      if (!im) { im = new Image(); im.alt = ''; im.p = now[s]; im.i = F.indexOf(s[0]); im.src = piece(im.p, im.i); this.el.insertBefore(im, this.svg); }
      next[s] = im;
    }
    left.forEach(e => e.remove()); this.pcs = next; for (const s in next) { next[s].classList.remove('drag'); this.place(next[s], s); }
    this.svg.innerHTML = (o.arrows || []).map(([u, c]) => {
      const [a, b] = xy(u.slice(0, 2), o.flip), [x, y] = xy(u.slice(2, 4), o.flip), L = Math.hypot(x - a, y - b), t = Math.atan2(y - b, x - a) * 180 / Math.PI;
      return `<path transform="translate(${a + .5} ${b + .5}) rotate(${t})" d="M.15-.08H${L - .42}V-.25L${L - .02} 0L${L - .42} .25V.08H.15Z" fill="${c}" opacity=".88"/>`;
    }).join('');
    // The symbol for the type of a move, on the corner of its square. The squares take its colour while it is the last move.
    const [sq, kind] = o.badge || [], K = KINDS[kind], tag = this.el.querySelector('.badge'); tag.hidden = !K; this.el.classList.toggle('kind', !!K && o.last?.slice(2, 4) === sq);
    if (K) { const [x, y] = xy(sq, o.flip); tag.textContent = K[2]; tag.className = 'badge ' + kind; tag.setAttribute('role', 'img'); tag.setAttribute('aria-label', K[0]); tag.style.left = Math.min(94, (x + 1) * 12.5) + '%'; tag.style.top = Math.max(5, y * 12.5) + '%'; this.el.style.setProperty('--k', K[3]); }
    // A piece picked up for a premove stays in hand when the other side moves.
    if (keep && this.legal[keep] && this.pcs[keep] === im0) { this.sel = keep; this.drag = held; }
    this.paint();
  }
  paint() {
    const o = this.o, last = o.last ? [o.last.slice(0, 2), o.last.slice(2, 4)] : [], t = this.sel ? this.targets(this.sel) : [];
    for (const b of this.g.children) {
      const s = b.dataset.s, p = this.pcs[s]?.p, c = b.classList;
      c.toggle('last', last.includes(s)); c.toggle('sel', s === this.sel); c.toggle('hint', s === o.hint); c.toggle('pre', !!o.premove && (s === o.premove.slice(0, 2) || s === o.premove.slice(2, 4))); c.toggle('to', t.includes(s)); c.toggle('cap', !!p && t.includes(s)); c.toggle('mv', !!this.legal[s]);
      b.setAttribute('aria-label', s + (p ? `, ${p[0] === 'w' ? 'white' : 'black'} ${NAMES[p[1]]}` : ''));
    }
  }
}
