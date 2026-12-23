// The owner's panel at /admin. It does one thing: publish the token's contract address on the front page.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getAddress, isAddress } from 'viem';
import { now } from './db.js';

const FREE = 5, FIRST = 15 * 60e3, DAY = 864e5, STAY = 30 * DAY;
const hash = s => createHash('sha256').update(String(s)).digest('hex'), same = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function createAdmin({ db, password = '', secure = false, chain }) {
  db.raw.exec('CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  const get = (k, or) => { const r = db.get('SELECT v FROM settings WHERE k=?', k); return r ? JSON.parse(r.v) : or; };
  const set = (k, v) => db.run('INSERT INTO settings VALUES (?,?) ON CONFLICT DO UPDATE SET v=excluded.v', k, JSON.stringify(v));
  const ca = () => get('ca', ''), cookie = (t, age) => `grove_admin=${t}; Path=/api/admin; Max-Age=${age}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
  /** A session is tied to the password, so changing the password signs everyone out. */
  const inside = req => { const t = req.headers.cookie?.match(/(?:^|;\s*)grove_admin=([a-f0-9]{64})/)?.[1], h = t && hash(t + password); return !!password && !!h && get('admin_in', []).some(x => x.h === h && x.till > now()); };
  /**
   * The limit counts every visitor together, because a short password could otherwise be guessed from many addresses at once.
   * It survives a restart. After five misses the door closes for 15 minutes, then twice as long for each further miss, up to a day.
   */
  function login(given, res) {
    if (!password) fail(403, 'The admin panel is off. Set GROVE_ADMIN_PASSWORD on the server.');
    const m = get('admin_miss', { n: 0, till: 0 }); if (m.till > now()) fail(429, `Too many wrong tries. Try again in ${Math.ceil((m.till - now()) / 60e3)} minutes.`);
    if (typeof given !== 'string' || !same(given, password)) { const n = m.n + 1; set('admin_miss', { n, till: n < FREE ? 0 : now() + Math.min(DAY, FIRST * 2 ** (n - FREE)) }); fail(401, n < FREE ? `Wrong password. ${FREE - n} ${FREE - n === 1 ? 'try' : 'tries'} left.` : 'Wrong password. The panel is locked for a while.'); }
    const t = randomBytes(32).toString('hex'); set('admin_miss', { n: 0, till: 0 }); set('admin_in', [...get('admin_in', []).filter(x => x.till > now()).slice(-9), { h: hash(t + password), till: now() + STAY }]); res.setHeader('Set-Cookie', cookie(t, STAY / 1000));
  }
  const address = v => { v = String(v ?? '').trim(); if (!isAddress(v, { strict: false })) fail(400, 'That is not a contract address. It is 0x followed by 40 characters.'); if (/[A-F]/.test(v.slice(2)) && /[a-f]/.test(v.slice(2)) && !isAddress(v)) fail(400, 'This address has a typo: its capital letters do not add up. Copy it again.'); return getAddress(v); };
  const view = () => ({ in: true, ca: ca(), log: get('ca_log', []) });
  return {
    ca,
    /** Handles /api/ca and /api/admin. Returns what to send as JSON. */
    async handle(method, path, req, res, readBody) {
      if (method === 'GET' && path === '/api/ca') return { ca: ca() };
      if (method === 'GET' && path === '/api/admin') return inside(req) ? view() : { in: false, on: !!password };
      if (method !== 'POST') fail(404, 'Not found.');
      if (path === '/api/admin/login') { login((await readBody(req)).password, res); return view(); }
      if (!inside(req)) fail(401, 'Sign in first.');
      if (path === '/api/admin/logout') { set('admin_in', []); res.setHeader('Set-Cookie', cookie('', 0)); return { in: false, on: true }; }
      if (path === '/api/admin/check') { const a = address((await readBody(req)).ca); return { ca: a, ...await chain.token(a) }; }
      if (path === '/api/admin/ca') { const b = await readBody(req), a = b.ca === '' ? '' : address(b.ca); if (a !== ca()) { set('ca', a); set('ca_log', [{ ca: a, at: now() }, ...get('ca_log', [])].slice(0, 20)); } return view(); }
      fail(404, 'Not found.');
    },
    /** Puts the address into the front page before it is sent, so it is there even without JavaScript. */
    page(html) { const a = ca(); return a ? html.replace(/(<div class="ca">.*?<\/b>)<span>[^<]*<\/span>/, (_, start) => `${start}<code id="ca">${a}</code><button id="cacopy" type="button" aria-label="Copy the contract address">Copy</button>`) : html; },
  };
}
