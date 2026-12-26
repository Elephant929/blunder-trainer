// Stockfish in a worker, one search at a time.
export const winPct = s => s.mate != null ? (s.mate > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * s.cp)) - 1);
let worker, state = 'off', queue = [], cur = null, waiters = [];
export const engine = {
  blocked: null,
  get failed() { return state === 'failed'; },
  start() {
    if (state === 'ready') return Promise.resolve(true);
    if (state === 'failed') return Promise.resolve(false);
    return new Promise(res => {
      waiters.push(res);
      if (state === 'loading') return;
      state = 'loading';
      const t = setTimeout(() => fail('timeout'), 90000);
      try {
        worker = new Worker('stockfish-18-lite-single.js');
        worker.onerror = e => fail(e.message);
        worker.onmessage = e => {
          const l = String(e.data);
          if (l === 'uciok') worker.postMessage('isready');
          else if (l === 'readyok' && state === 'loading') { clearTimeout(t); state = 'ready'; waiters.splice(0).forEach(f => f(true)); pump(); }
          else line(l);
        };
        worker.postMessage('uci');
      } catch (e) { fail(e.message); }
      function fail(m) { clearTimeout(t); console.error('engine', m); state = 'failed'; waiters.splice(0).forEach(f => f(false)); cur?.res(null); cur = null; queue.splice(0).forEach(q => q.res(null)); }
    });
  },
  // With elo, the engine plays at that rating, and the array's `move` is the move it picks.
  // Resolves to [{cp|mate, pv:[uci]}] from the side to move, or null if cancelled or unavailable.
  async go(fen, { ms = 300, mpv = 1, tag = '', elo = 0 } = {}) {
    // blocked is set by the app: no computer help while a live game against a person is on.
    if (this.blocked?.() || !await this.start() || this.blocked?.()) return null;
    return new Promise(res => { const q = { fen, ms, mpv, tag, elo, res }, i = queue.findIndex(x => x.tag !== 'play'); tag === 'play' && i >= 0 ? queue.splice(i, 0, q) : queue.push(q); // a live game goes ahead of a scan
      pump(); });
  },
  stopAll() { for (const t of new Set([cur?.tag, ...queue.map(q => q.tag)])) if (t != null) this.cancel(t); },
  cancel(tag) {
    queue = queue.filter(q => q.tag !== tag || (q.res(null), false));
    if (cur?.tag === tag && !cur.dead) { cur.dead = true; worker.postMessage('stop'); }
  }
};
function pump() {
  if (cur || state !== 'ready' || !queue.length) return;
  cur = queue.shift(); cur.out = [];
  worker.postMessage('setoption name MultiPV value ' + cur.mpv);
  worker.postMessage('setoption name UCI_LimitStrength value ' + !!cur.elo);
  if (cur.elo) worker.postMessage('setoption name UCI_Elo value ' + cur.elo);
  worker.postMessage('position fen ' + cur.fen);
  worker.postMessage('go movetime ' + cur.ms);
  // A phone can kill the engine in the background. Start a fresh one rather than wait for ever.
  const c = cur; c.t = setTimeout(() => { if (cur !== c) return; worker.terminate(); state = 'off'; cur = null; c.res(null); if (queue.length) engine.start(); }, cur.ms + 20000);
}
function line(l) {
  if (!cur) return;
  if (l.startsWith('bestmove')) { const c = cur; cur = null; clearTimeout(c.t); c.out.move = l.split(' ')[1]; c.res(c.dead || !c.out[0] ? null : c.out); return pump(); }
  if (/(upper|lower)bound/.test(l)) return;
  const m = /multipv (\d+) .*?score (cp|mate) (-?\d+).*? pv (.+)$/.exec(l);
  if (m) cur.out[m[1] - 1] = { [m[2]]: +m[3], pv: m[4].trim().split(' ') };
}
