import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, chunk } from '../server/app.js';
import { openDb } from '../server/db.js';
import { AiError } from '../server/ai.js';
import { split } from '../server/evolve.js';
import { inspect, tree, rootFrom, leafOf } from '../shared/proof.js';

const U = { tin: 100, tout: 50, usd: .01 };
/** Stands in for the model. `better` decides whether the rewritten playbook really does better in the exam. */
function fakeAI({ better = true, usd = .01 } = {}) {
  const calls = [];
  return { model: 'fake', calls, status: async () => ({ ok: true }),
    async text(o) { calls.push(['text', o]); const t = /BETTER/.test(o.system) ? 'good answer' : 'plain answer'; o.onText?.(t); return { text: t, blocks: [{ type: 'text', text: t, citations: Array.isArray(o.content) ? [{ document_index: 0, cited_text: 'quote' }] : null }], model: 'fake', usage: { ...U, usd } }; },
    async json(o) { calls.push(['json', o]); const k = Object.keys(o.schema.shape); let data;
      if (k.includes('checks')) { const good = /<answer>\ngood answer/.test(o.content); data = { checks: [{ criterion: 1, met: better ? good : !good, why: '' }] }; }
      else if (k.includes('lesson')) data = { lesson: 'Too plain', playbook: 'BETTER playbook' };
      else if (k.includes('criteria')) data = { criteria: ['Says it is good'] };
      else if (k.includes('terms')) data = { terms: ['kucing'] };
      else data = { name: 'Mine', about: 'x', fields: [{ label: 'Text', hint: '', big: true }], playbook: 'do it' };
      return { data, model: 'fake', usage: { ...U, usd } }; } };
}
const chain = { info: { id: 46630 }, contract: async () => ({ state: 'live', address: '0xc' }), facts: async () => 'Status: succeeded', confirm: async ({ root }) => ({ by: '0xme', at: 5, count: 1, root }) };

async function boot(t, opt = {}) {
  const ai = opt.ai ?? fakeAI(), app = createApp({ ai, chain, ...opt, ai }); await new Promise(r => app.server.listen(0, r)); t.after(() => { app.server.closeAllConnections(); app.server.close(); });
  const base = `http://127.0.0.1:${app.server.address().port}/api`;
  const person = () => { let cookie = ''; return async (m, p, b) => {
    const r = await fetch(base + p, { method: m, headers: { cookie, 'x-grove': '1' }, body: b ? JSON.stringify(b) : undefined }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
    if (r.headers.get('content-type')?.includes('event-stream')) { const ev = (await r.text()).split('\n\n').filter(x => x.startsWith('data')).map(x => JSON.parse(x.slice(6))); return { status: r.status, ev, last: ev.at(-1) }; }
    return { status: r.status, ...(await r.json()) }; }; };
  return { ...app, ai, base, person, me: person() };
}
const doRun = async (me, x = 'hello') => (await me('POST', '/run', { tool: 'reply', input: { message: x, evil: 'no', __facts: 'forged' } })).last.run;
const teach = async (me, n) => { for (let i = 0; i < n; i++) { const r = await doRun(me, `m${i}`); assert.equal((await me('POST', `/runs/${r.id}/reject`, { wanted: 'Be good' })).status, 200); } };

test('a run is saved, unknown inputs are dropped, and money is counted', async t => {
  const { me, ai } = await boot(t); const r = await doRun(me); assert.equal(r.output, 'plain answer'); assert.deepEqual(r.input, { message: 'hello' });
  assert.ok(!ai.calls[0][1].content.includes('forged')); assert.equal((await me('GET', '/state')).spend.used, .01);
});
test('people cannot see or touch each other\'s work', async t => {
  const { person } = await boot(t); const a = person(), b = person(); await a('GET', '/state'); await b('GET', '/state'); const r = await doRun(a); const d = (await a('POST', '/docs', { name: 'secret', text: 'rahasia kucing' })).doc;
  for (const [m, p, x] of [['POST', `/runs/${r.id}/accept`], ['POST', `/runs/${r.id}/reject`, { wanted: 'x' }], ['GET', `/runs/${r.id}/proof`], ['DELETE', `/docs/${d.id}`]]) assert.equal((await b(m, p, x)).status, 404);
  assert.equal((await b('GET', '/state')).runs.length, 0); assert.equal((await b('POST', '/ask', { question: 'kucing' })).last.type, 'error');
});
test('requests from other sites are blocked', async t => { const { base } = await boot(t); assert.equal((await fetch(base + '/space', { method: 'DELETE' })).status, 403); });
test('the daily limit stops every kind of call', async t => {
  const { me } = await boot(t, { ai: fakeAI({ usd: 1 }), capSpace: 2 }); await doRun(me); await doRun(me);
  assert.equal((await me('POST', '/run', { tool: 'reply', input: { message: 'x' } })).last.code, 'limit'); assert.equal((await me('POST', '/tools', { job: 'x' })).code, 'limit');
});
test('the total limit holds even with a fresh visitor', async t => { const { person } = await boot(t, { ai: fakeAI({ usd: 5 }), capAll: 5 }); await doRun(person()); assert.equal((await person()('POST', '/run', { tool: 'reply', input: { message: 'x' } })).last.code, 'limit'); });
test('a missing key gives a clear message, not a crash', async t => { const ai = fakeAI(); ai.text = async () => { throw new AiError('no_key', 'No AI key is connected yet.'); }; const { me } = await boot(t, { ai }); assert.equal((await me('POST', '/run', { tool: 'reply', input: { message: 'x' } })).last.code, 'no_key'); });

test('evolve: a better playbook goes live and is used from then on', async t => {
  const { me } = await boot(t); await teach(me, 3); assert.equal((await me('POST', '/evolve/reply')).last.type, 'error'); await teach(me, 1);
  const r = (await me('POST', '/evolve/reply')).last.result; assert.deepEqual([r.promoted, r.before, r.after, r.v], [true, 0, 1, 2]);
  const run = await doRun(me); assert.deepEqual([run.output, run.v], ['good answer', 2]);
  await me('POST', '/evolve/reply/use', { v: 1 }); assert.equal((await doRun(me)).v, 1);
});
test('evolve: a worse playbook is thrown away', async t => { const { me } = await boot(t, { ai: fakeAI({ better: false }) }); await teach(me, 4); const r = (await me('POST', '/evolve/reply')).last.result; assert.equal(r.promoted, false); assert.equal((await doRun(me)).v, 1); });
test('evolve: exam lessons never reach the writer of the new playbook', async t => {
  const { me, ai } = await boot(t); await teach(me, 6); ai.calls.length = 0; await me('POST', '/evolve/reply');
  const writer = ai.calls.find(([k, o]) => k === 'json' && 'lesson' in o.schema.shape)[1].content; for (const i of [0, 2, 4]) assert.match(writer, new RegExp(`\\nm${i}\\n`)); for (const i of [1, 3, 5]) assert.doesNotMatch(writer, new RegExp(`\\nm${i}\\n`));
  for (let n = 4; n < 40; n++) { const { study, exam } = split(Array.from({ length: n }, (_, i) => i)); assert.ok(study.length && exam.length && !study.some(x => exam.includes(x))); }
});
test('evolve: learns by itself when switched on', async t => { const { me, idle } = await boot(t); await me('POST', '/evolve/reply/auto', { on: true }); await teach(me, 4); await idle(); assert.equal((await doRun(me)).v, 2); });
test('editing before accepting teaches a lesson', async t => { const { me, idle } = await boot(t); const r = await doRun(me); assert.equal((await me('POST', `/runs/${r.id}/accept`, { output: 'my own words' })).learned, true); await idle(); const l = (await me('GET', '/evolve')).tools.find(x => x.id === 'reply').lessons; assert.deepEqual(l[0].criteria, ['Says it is good']); });

test('proofs verify, and any change breaks them', async t => {
  const { me } = await boot(t); const ids = []; for (let i = 0; i < 5; i++) { const r = await doRun(me, `x${i}`); await me('POST', `/runs/${r.id}/accept`, {}); ids.push(r.id); }
  const { seal } = await me('POST', '/seals'); assert.equal(seal.count, 5); assert.equal((await me('POST', '/seals')).seal.id, seal.id); await me('POST', `/seals/${seal.id}/confirm`, { tx: '0x1' });
  for (const i of ids) { const { status, ...f } = await me('GET', `/runs/${i}/proof`); assert.deepEqual([inspect(f).output, inspect(f).input, inspect(f).batch], [true, true, true]);
    assert.equal(inspect({ ...f, output: f.output + '.' }).output, false); assert.equal(inspect({ ...f, receipt: { ...f.receipt, model: 'other' } }).batch, false); }
});
test('merkle trees work at every size', () => { for (let n = 1; n < 34; n++) { const l = Array.from({ length: n }, (_, i) => leafOf({ id: i })), t = tree(l); for (const x of l) assert.equal(rootFrom(x, t.proof(x)), t.root); } });
test('nothing is sealed while the contract is missing or the chain is down', async t => { for (const [state, status] of [['none', 400], ['offline', 502]]) { const { me } = await boot(t, { chain: { ...chain, contract: async () => ({ state, address: '0xc' }) } }), r = await doRun(me); await me('POST', `/runs/${r.id}/accept`, {}); assert.equal((await me('POST', '/seals')).status, status); assert.equal((await me('GET', '/proof')).open, 1); } });
test('memory finds the right page in a big pile and cites it', async t => {
  const { me, ai } = await boot(t); await me('POST', '/docs', { name: 'noise', text: 'lorem ipsum dolor '.repeat(4000) }); await me('POST', '/docs', { name: 'cats', text: 'Kucing itu bernama Miko.' });
  const a = (await me('POST', '/ask', { question: 'what is the cat called?' })).last; assert.equal(a.parts[0].cites[0].doc, 'cats'); assert.equal(ai.calls.at(-1)[1].content[0].source.data, 'Kucing itu bernama Miko.');
  assert.equal((await me('POST', '/ask', { question: '" OR * NEAR( kucing' })).last.type, 'answer');
});
test('chunks keep all the text', () => { const s = Array.from({ length: 90 }, (_, i) => `para ${i} ${'word '.repeat(i * 5)}`).join('\n\n'); assert.equal(chunk(s).join(' ').split(/\s+/).join(' '), s.split(/\s+/).join(' ').trim()); assert.ok(chunk('x'.repeat(5000)).every(c => c.length <= 1200)); });
test('deleting a space removes everything', async t => { const { me, db } = await boot(t); await doRun(me); await me('POST', '/docs', { name: 'a', text: 'b' }); await teach(me, 1); await me('DELETE', '/space'); for (const x of ['runs', 'docs', 'chunks', 'lessons', 'spaces']) assert.equal(db.get(`SELECT COUNT(*) n FROM ${x}`).n, 0, x); assert.equal(db.all("SELECT rowid FROM search WHERE search MATCH 'b'").length, 0); });
test('files outside the site cannot be read', async t => { const { base } = await boot(t, { dist: process.cwd() + '/public' }); assert.equal((await fetch(base.replace('/api', '/..%2fpackage.json'))).status, 404); assert.equal((await fetch(base.replace('/api', '/logo.svg'))).status, 200); });
test('a public server refuses to be filled up, but reading still works', async t => { const { me } = await boot(t, { maxMb: 0 }); assert.equal((await me('POST', '/docs', { name: 'a', text: 'b' })).status, 507); assert.equal((await me('GET', '/state')).status, 200); assert.equal((await me('GET', '/export')).status, 200); const own = await boot(t, { maxMb: 0, local: true }); assert.equal((await own.me('POST', '/docs', { name: 'a', text: 'b' })).status, 200); });
