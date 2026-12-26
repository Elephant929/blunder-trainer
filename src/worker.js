// Online decks. The site itself is static; only /api/* reaches this code.
import { DurableObject } from 'cloudflare:workers';

const KINDS = ['cards', 'games', 'done', 'play', 'finds', 'fun'], MAX_ITEM = 32000, MAX_ITEMS = 8000, MAX_CHANGES = 200, TRIES = 8, LOCK = 15 * 60e3;
const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const isKey = k => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const text = await req.text(); if (text.length > 2e6) return json({ error: 'too_big' }, 413);
    let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad_request' }, 400); }
    const user = typeof body?.user === 'string' ? body.user.toLowerCase() : '';
    if (!/^[a-z0-9_-]{2,40}$/.test(user)) return json({ error: 'bad_user' }, 400);
    const deck = env.DECKS.get(env.DECKS.idFromName(user));
    const op = { '/api/login': 'login', '/api/sync': 'sync', '/api/pin': 'pin', '/api/logout': 'logout' }[path];
    if (!op) return json({ error: 'not_found' }, 404);
    const { status, ...out } = await deck[op](body); return json(out, status);
  }
};

export class Deck extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; }
  // Tables are made only when a deck is created, so guessing usernames stores nothing.
  exists() { return this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'account'").toArray().length > 0; }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }

  // `key` is the PIN after slow hashing in the browser. The PIN itself is never sent.
  async login({ key, create }) {
    if (!isKey(key)) return { status: 400, error: 'bad_request' };
    if (!this.exists()) {
      if (!create) return { status: 404, error: 'no_deck' };
      const salt = random(), hash = await sha(salt + key);
      if (this.exists()) return { status: 409, error: 'taken' };
      this.sql.exec('CREATE TABLE account (salt TEXT, hash TEXT, fails INTEGER, until INTEGER)');
      this.sql.exec('CREATE TABLE tokens (hash TEXT PRIMARY KEY, used INTEGER)');
      this.sql.exec('CREATE TABLE items (kind TEXT, id TEXT, data TEXT, seq INTEGER, PRIMARY KEY (kind, id))');
      this.sql.exec('CREATE INDEX items_seq ON items (seq)');
      this.sql.exec('INSERT INTO account VALUES (?, ?, 0, 0)', salt, hash);
      return { status: 200, created: true, token: await this.token() };
    }
    const a = this.one('SELECT * FROM account'), now = Date.now();
    if (a.until > now) return { status: 429, error: 'locked', minutes: Math.ceil((a.until - now) / 60e3) };
    // Counted before the check, so guesses sent at the same time are all counted.
    const n = a.fails + 1; this.sql.exec('UPDATE account SET fails = ?, until = ?', n >= TRIES ? 0 : n, n >= TRIES ? now + LOCK : 0);
    if (await sha(a.salt + key) !== a.hash) return { status: 403, error: 'wrong_pin' };
    this.sql.exec('UPDATE account SET fails = 0, until = 0');
    return { status: 200, token: await this.token() };
  }
  async token() {
    const t = random(); this.sql.exec('INSERT INTO tokens VALUES (?, ?)', await sha(t), Date.now());
    this.sql.exec('DELETE FROM tokens WHERE hash NOT IN (SELECT hash FROM tokens ORDER BY used DESC LIMIT 30)'); return t;
  }
  async allowed(token) {
    if (!isKey(token) || !this.exists()) return null; const h = await sha(token), t = this.one('SELECT used FROM tokens WHERE hash = ?', h);
    if (!t) return null; if (Date.now() - t.used > 864e5) this.sql.exec('UPDATE tokens SET used = ? WHERE hash = ?', Date.now(), h); return h;
  }

  // Saves the changes, then returns everything newer than `since`. data null marks a deleted item.
  async sync({ token, since = 0, changes = [] }) {
    if (!await this.allowed(token)) return { status: 401, error: 'signed_out' };
    if (!Number.isInteger(since) || !Array.isArray(changes) || changes.length > MAX_CHANGES) return { status: 400, error: 'bad_request' };
    const rows = [];
    for (const c of changes) {
      const data = c?.data == null ? null : JSON.stringify(c.data);
      if (!KINDS.includes(c?.kind) || typeof c.id !== 'string' || !/^[\w-]{1,60}$/.test(c.id) || data?.length > MAX_ITEM) return { status: 400, error: 'bad_request' };
      rows.push([c.kind, c.id, data]);
    }
    let seq = this.one('SELECT max(seq) AS m FROM items').m || 0;
    if (rows.length) {
      if (this.one('SELECT count(*) AS n FROM items').n + rows.length > MAX_ITEMS) return { status: 507, error: 'full' };
      this.ctx.storage.transactionSync(() => { for (const r of rows) this.sql.exec('INSERT INTO items VALUES (?, ?, ?, ?) ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data, seq = excluded.seq', ...r, ++seq); });
    }
    const items = this.sql.exec('SELECT kind, id, data, seq FROM items WHERE seq > ? ORDER BY seq LIMIT 1000', since).toArray();
    return { status: 200, items: items.map(i => ({ kind: i.kind, id: i.id, data: i.data && JSON.parse(i.data) })), seq: items.at(-1)?.seq ?? since, more: items.length === 1000 };
  }
  // A new PIN signs out every other browser.
  async pin({ token, key }) {
    const h = await this.allowed(token); if (!h) return { status: 401, error: 'signed_out' }; if (!isKey(key)) return { status: 400, error: 'bad_request' };
    const salt = random(); this.sql.exec('UPDATE account SET salt = ?, hash = ?, fails = 0, until = 0', salt, await sha(salt + key)); this.sql.exec('DELETE FROM tokens WHERE hash != ?', h); return { status: 200 };
  }
  async logout({ token }) { const h = await this.allowed(token); if (h) this.sql.exec('DELETE FROM tokens WHERE hash = ?', h); return { status: 200 }; }
}
