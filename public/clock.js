// One player's clock beside the board. ms: time left, run: whether it is ticking, over: the game has ended.
export function showClock(el, ms, run, over) {
  if (ms == null) { el.textContent = ''; return; } ms = Math.max(0, ms); const t = Math.ceil(ms / 1000);
  el.textContent = ms > 72e5 ? `${Math.round(ms / 36e5)} hours` : ms < 10000 ? (ms / 1000).toFixed(1) : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; el.className = 'clock' + (run ? ' on' : '') + (ms < 30000 && !over ? ' low' : '');
}
