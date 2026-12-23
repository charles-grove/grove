// Two devices on one space in Chrome: what one does shows up on the other, and nothing half-typed is lost.
import { chromium } from 'playwright-core'; import assert from 'node:assert/strict';
import { createApp } from '../server/app.js'; import { createChain } from '../server/chain.js';
const U = { tin: 1, tout: 1, usd: .01 }, errors = [], base = 'http://127.0.0.1:8792', nap = ms => new Promise(r => setTimeout(r, ms));
const ai = { model: 'stand-in', own: false, status: async () => ({ ok: true }), text: async () => ({ text: 'Halo dari server.', blocks: [], model: 'stand-in', usage: U }), json: async () => ({ data: { criteria: ['short'] }, usage: U }), chat: async () => ({ content: [{ type: 'text', text: 'Jawaban sinkron.' }], stop: 'end_turn', usage: U }) };
const app = createApp({ ai, chains: [createChain({ chainId: 4663 }), createChain({ chainId: 46630 })], dist: 'dist' }); await new Promise(r => app.server.listen(8792, '127.0.0.1', r));
const b = await chromium.launch({ channel: 'chrome' });
const device = async cookies => { const c = await b.newContext({ viewport: { width: 1280, height: 860 } }); if (cookies) await c.addCookies(cookies); const p = await c.newPage(); p.setDefaultTimeout(14000); p.on('pageerror', e => errors.push(e.message)); return p; };
const go = async (p, v) => { await p.click(`nav [href="#${v}"]`); await p.waitForFunction(v => document.body.dataset.view === v, v); await nap(150); }, look = p => p.evaluate(() => { dispatchEvent(new Event('focus')); });
const api = (p, m, u, d) => p.evaluate(async ([m, u, d]) => { const r = await fetch('/api' + u, { method: m, headers: { 'x-grove': '1' }, body: d && JSON.stringify(d) }); const t = await r.text(); return r.headers.get('content-type').includes('event') ? JSON.parse(t.trim().split('\n\n').filter(l => l.startsWith('data')).at(-1).slice(6)) : JSON.parse(t); }, [m, u, d]);
try {
  const a = await device(); await a.goto(base + '/app.html'); await a.waitForSelector('.obj'); const z = await device(await a.context().cookies()); await z.goto(base + '/app.html'); await z.waitForSelector('.obj');

  await go(z, 'memory'); await api(a, 'POST', '/docs', { name: 'Kontrak rumah', text: 'x' }); await z.waitForSelector('text=Kontrak rumah'); console.log('memory arrives by itself ok');
  await z.fill('#q', 'pertanyaan belum selesai'); await api(a, 'POST', '/docs', { name: 'Dokumen kedua', text: 'y' }); await look(z); await nap(600); assert.equal(await z.inputValue('#q'), 'pertanyaan belum selesai'); await z.fill('#q', ''); await z.evaluate(() => document.activeElement.blur()); await look(z); await z.waitForSelector('text=Dokumen kedua'); console.log('half-typed text is kept, news comes after ok');

  await go(z, 'studio'); const { run } = await api(a, 'POST', '/run', { tool: 'reply', input: { message: 'Pindah jam rapat' } }); await look(z); await z.waitForSelector('#recent >> text=Pindah jam rapat'); await go(z, 'proof'); await api(a, 'POST', `/runs/${run.id}/accept`, {}); await look(z); await z.waitForSelector('text=1 receipt waiting to be sealed'); console.log('studio and proof ok');

  await api(a, 'POST', '/journal/' + new Date().toLocaleDateString('sv'), { text: 'Ditulis di HP' }); await go(z, 'journal'); await z.waitForFunction(() => document.querySelector('#entry')?.value === 'Ditulis di HP'); await api(a, 'POST', '/journal/' + new Date().toLocaleDateString('sv'), { text: 'Ditambah lagi' }); await z.evaluate(() => document.activeElement.blur()); await look(z); await z.waitForFunction(() => document.querySelector('#entry')?.value === 'Ditambah lagi'); console.log('journal ok');

  const { chat } = await api(a, 'POST', '/chat', { text: 'Halo' }); await go(z, 'assistant'); await look(z); await z.click(`[data-chat="${chat.id}"]`); await z.waitForSelector('text=Jawaban sinkron.'); await api(a, 'POST', '/chat', { chat: chat.id, text: 'Pesan dari perangkat satu' }); await look(z); await z.waitForSelector('text=Pesan dari perangkat satu'); console.log('assistant ok');

  await go(z, 'routines'); await api(a, 'POST', '/routines', { name: 'Kabar pagi', task: 'news', time: '07:00', days: [0, 1, 2, 3, 4, 5, 6], tz: 'Asia/Jakarta' }); await look(z); await z.waitForSelector('.rite:has-text("Kabar pagi")'); app.db.run('UPDATE routines SET next=1'); await app.tick(); await look(z); await z.waitForSelector('.rite:has-text("Last run")'); console.log('routine run by the server shows up ok');

  let draws = 0; await z.exposeFunction('drew', () => draws++); await z.evaluate(() => new MutationObserver(() => window.drew()).observe(document.querySelector('#view'), { childList: true })); await look(z); await nap(400); await look(z); await nap(400); assert.equal(draws, 0, 'no redraw when nothing changed'); console.log('quiet when nothing changed ok');
  console.log('page errors:', errors.length ? errors : 'none');
} finally { await b.close(); app.server.closeAllConnections(); app.server.close(); }
