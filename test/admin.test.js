import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createApp } from '../server/app.js'; import { openDb } from '../server/db.js';
const CA = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grove-admin-'));
fs.writeFileSync(path.join(dir, 'index.html'), '<div class="ca"><b>CA</b><span>Will be posted here at launch</span></div>'); fs.writeFileSync(path.join(dir, 'admin.html'), 'panel');
const chain = { info: { id: 4663, name: 'Test' }, token: async a => ({ state: a === CA ? 'token' : 'none', name: 'Demo', symbol: 'DEMO' }) }, ai = { status: async () => ({ ok: false }) };
async function up(db, adminPassword = 'correct horse') {
  const app = createApp({ db, ai, chain, dist: dir, adminPassword, secure: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${app.server.address().port}`; let jar = '';
  const go = async (p, body, h = { 'x-grove': '1' }) => { const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { cookie: jar, ...h }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c?.startsWith('grove_admin')) jar = c.split(';')[0]; const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { s: r.status, d, c }; };
  return { go, forget: () => { jar = ''; }, end: () => { app.server.closeAllConnections(); app.server.close(); } };
}
test('only the owner can publish the contract address, and it lands in the page', async () => {
  const a = await up(openDb(':memory:'));
  assert.deepEqual((await a.go('/api/ca')).d, { ca: '' }); assert.equal((await a.go('/api/admin')).d.in, false); assert.equal((await a.go('/admin')).d, 'panel');
  assert.equal((await a.go('/api/admin/ca', { ca: CA })).s, 401); assert.equal((await a.go('/api/admin/check', { ca: CA })).s, 401); assert.equal((await a.go('/api/admin/login', { password: 'correct horse' }, {})).s, 403);
  const l = await a.go('/api/admin/login', { password: 'correct horse' }); assert.equal(l.s, 200); assert.match(l.c, /HttpOnly; SameSite=Strict; Secure/);
  assert.equal((await a.go('/api/admin/check', { ca: CA })).d.symbol, 'DEMO');
  for (const bad of ['0x123', '<script>', CA.replace('5aA', '5aa'), null]) assert.equal((await a.go('/api/admin/ca', { ca: bad })).s, 400, String(bad));
  assert.equal((await a.go('/api/admin/ca', { ca: CA.toLowerCase() })).d.ca, CA); assert.deepEqual((await a.go('/api/ca')).d, { ca: CA });
  assert.match((await a.go('/')).d, new RegExp(`<code id="ca">${CA}</code><button id="cacopy"`));
  assert.equal((await a.go('/api/admin/ca', { ca: '' })).d.log.length, 2); assert.match((await a.go('/')).d, /Will be posted/);
  await a.go('/api/admin/logout', {}); assert.equal((await a.go('/api/admin/ca', { ca: CA })).s, 401); a.end();
});
test('guessing locks the panel, also after a restart, but not someone already signed in', async () => {
  const db = openDb(':memory:'), a = await up(db); await a.go('/api/admin/login', { password: 'correct horse' }); const b = await up(db);
  for (let i = 0; i < 5; i++) assert.equal((await b.go('/api/admin/login', { password: String(i) })).s, 401);
  assert.equal((await b.go('/api/admin/login', { password: 'correct horse' })).s, 429); const c = await up(db); assert.equal((await c.go('/api/admin/login', { password: 'correct horse' })).s, 429);
  assert.equal((await a.go('/api/admin/ca', { ca: CA })).s, 200);
  const till = () => JSON.parse(db.get("SELECT v FROM settings WHERE k='admin_miss'").v), first = till().till - Date.now(); db.run("UPDATE settings SET v=? WHERE k='admin_miss'", JSON.stringify({ n: 5, till: 0 })); await c.go('/api/admin/login', { password: 'no' }); assert.ok(till().till - Date.now() > first * 1.9);
  const d = await up(db, 'another'); assert.equal((await d.go('/api/admin')).d.in, false); for (const x of [a, b, c, d]) x.end();
});
test('the panel stays off without a password', async () => { const a = await up(openDb(':memory:'), ''); assert.equal((await a.go('/api/admin')).d.on, false); assert.equal((await a.go('/api/admin/login', { password: '' })).s, 403); a.end(); });
