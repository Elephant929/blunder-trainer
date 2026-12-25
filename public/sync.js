// Talks to /api. State per player: {token, since, pending: {"kind/id": 1}}
const K = p => `bt:${p}:sync`;
export const state = p => { try { return JSON.parse(localStorage.getItem(K(p))) || {}; } catch { return {}; } };
export const setState = (p, s) => { try { s ? localStorage.setItem(K(p), JSON.stringify(s)) : localStorage.removeItem(K(p)); } catch {} };
export async function call(op, body) {
  let r; try { r = await fetch('/api/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw Object.assign(new Error('You seem to be offline. Try again when you are connected.'), { code: 'offline' }); }
  let d = {}; try { d = await r.json(); } catch {}
  if (r.ok && d) return d;
  const text = { wrong_pin: 'That PIN does not match this username.', locked: `Too many wrong PINs. Try again in ${d.minutes} minutes.`, taken: 'Someone just made a deck with that username.', full: 'This online deck is full. Delete some puzzles first.' }[d.error] || 'The online deck did not answer. Try again in a minute.';
  throw Object.assign(new Error(text), { code: d.error || 'server' });
}
// Slow hash, so a leaked database does not give PINs away.
export async function pinKey(user, pin) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('blunder-trainer:' + user), iterations: 300000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
