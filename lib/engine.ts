// Talks to the engine, and keeps every open tab and device the same.
import { attempt, get, type Grove, go, set, toast } from './store';
import type { Chat, Routine, State, StreamEvent, Tool } from './types';
import { open, pick, sign } from './wallets';

const OFF = 'Cannot reach the Grove engine. Check that it is running.';
export const stored = (k: string) => sessionStorage.getItem(k) ?? localStorage.getItem(k), forget = () => { for (const s of [sessionStorage, localStorage]) s.removeItem('grove-key'); };
const heads = () => { const k = stored('grove-key'), h: Record<string, string> = { 'x-grove': '1', 'x-chain': localStorage.getItem('grove-chain') ?? '' }; if (k) { h['x-ai-key'] = k; h['x-ai-model'] = localStorage.getItem('grove-model') ?? ''; } return h; };
/** What this tab has already seen. A change made here does not count as news. */
let seen = '', streams = 0; const mine = (r: Response) => { const n = r.headers.get('x-rev'), [a, i] = seen.split(':'); if (n && n === `${a}:${+i + 1}`) seen = n; };

export async function call(method: string, path: string, body?: object, keepalive?: boolean): Promise<any> {
  let r: Response; try { r = await fetch('/api' + path, { method, headers: heads(), body: body && JSON.stringify(body), keepalive }); } catch { throw new Error(OFF); }
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw new Error(d?.error ?? OFF); mine(r); return d;
}
/** Runs a streaming request. Calls on(event) for each event and returns the last one. */
export async function stream(path: string, body: object | undefined, on: (e: StreamEvent) => void, signal?: AbortSignal): Promise<StreamEvent> {
  streams++;
  try {
    let r: Response; try { r = await fetch('/api' + path, { method: 'POST', headers: heads(), body: JSON.stringify(body ?? {}), signal }); } catch (e) { if (signal?.aborted) throw e; throw new Error(OFF); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? OFF);
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', end: StreamEvent;
    for (;;) { const { value, done } = await rd.read(); if (done) break; buf += value; let k; while ((k = buf.indexOf('\n\n')) >= 0) { const l = buf.slice(0, k); buf = buf.slice(k + 2); if (l.startsWith('data: ')) { end = JSON.parse(l.slice(6)); if (end.type === 'error') throw new Error(end.message); on(end); } } }
    if (!end || !['done', 'answer'].includes(end.type)) throw new Error('The connection dropped before the answer was finished. Try again.'); return end;
  } finally { streams--; }
}

export async function refresh() {
  const state: State = await call('GET', '/state'); seen = state.rev;
  set(s => { const r = state.runs.find(r => r.id === s.last?.id); return { state, down: '', last: r && (r.verdict || !s.last.verdict) ? r : s.last }; }); // an answer that was on its way before a verdict must not undo it
}
let syncing = false;
/** Looks for changes made on another tab or device. `news` tells the open screen to load its own data again. */
export async function sync(force?: boolean) {
  if (syncing || !get().state || document.hidden || streams) return; syncing = true;
  try { if (force === true || (await call('GET', '/rev')).rev !== seen) { await refresh(); set(s => ({ news: s.news + 1 })); } } catch { /* offline: next time */ } finally { syncing = false; }
}

/** The one AI job on screen. Starting another, or leaving it for something else, stops it. */
let job: AbortController; export const begin = () => (job = new AbortController()), stop = () => job?.abort();
/** Paints at most once per frame while text streams in. */
const frames = (paint: () => void) => { let due = 0; return { soon() { due ||= requestAnimationFrame(() => { due = 0; paint(); }); }, end() { cancelAnimationFrame(due); due = 0; } }; };

export const toolOf = (s: Grove): Tool | 'new' => s.tool === 'new' ? 'new' : s.state.tools.find(t => t.id === s.tool) ?? s.state.tools[0];
export async function runTool(tool: Tool, input: Record<string, string>) {
  const me = begin(); let text = '', step = 'Starting'; const paint = () => { if (get().run?.me === me) set({ run: { me, tool: tool.id, text, step, busy: true } }); }, f = frames(paint);
  set({ last: null, run: { me, tool: tool.id, text, step, busy: true } });
  try {
    const { run } = await stream('/run', { tool: tool.id, input }, e => { if (e.type === 'step') { step = e.text; f.soon(); } if (e.type === 'text') { text += e.text; f.soon(); } }, me.signal);
    f.end(); if (get().run?.me === me) set({ last: run, run: null }); await refresh();
  } catch (e) { f.end(); if (get().run?.me === me) set({ run: { tool: tool.id, text, error: me.signal.aborted ? 'Stopped.' : e.message } }); }
}
export function openRun(id: string) {
  const { state } = get(), r = state.runs.find(x => x.id === id), t = state.tools.find(x => x.id === r?.tool);
  if (!r) return toast('That result is older than your last 60. Download your data to see it.'); if (t?.hidden) return go('build'); if (!t) return toast('The tool that made this was deleted. Find it under Proof if you accepted it.');
  set(s => ({ last: r, run: null, tool: t.id, draft: { ...s.draft, [t.id]: { ...r.input } } }));
  if (get().view === 'studio') document.querySelector('.studio')?.scrollIntoView(); else go('studio');
}

/** Sends a message, or the answers to "May I do this?", and shows the reply as it is written. */
export async function turn(path: string, body: object, said?: string) {
  const me = begin(), now = get().chat; let own: Chat = { id: now?.id, ask: [], items: [...(now?.items ?? []), ...(said ? [{ kind: 'text' as const, who: 'user' as const, text: said }] : [])], me }, t = '', step = 'Thinking';
  const here = () => get().chat?.me === me, paint = () => { if (here()) set({ chat: own, live: { text: t, step } }); }, f = frames(paint), flush = () => { if (t) own = { ...own, items: [...own.items, { kind: 'text', who: 'assistant', text: t }] }; t = ''; };
  set({ chat: own, live: { text: t, step }, chatError: '' });
  try {
    const end = await stream(path, body, e => {
      if (e.type === 'chat') own = { ...own, id: e.id }; if (e.type === 'text') { t += e.text; step = ''; } if (e.type === 'step') step = e.text; if (e.type === 'tool') { flush(); step = e.label; }
      if (e.type === 'tool-done') { own = { ...own, items: [...own.items, { kind: 'tool', label: step, ok: e.ok, show: e.show }] }; step = 'Thinking'; } f.soon();
    }, me.signal);
    f.end(); if (here()) set({ chat: end.chat, live: null }); await refresh();
  } catch (e) { f.end(); flush(); if (here()) set({ chat: own, live: null, chatError: me.signal.aborted ? 'Stopped.' : e.message }); await refresh().catch(() => {}); }
  if (get().view === 'assistant' && !get().chat?.ask?.length) document.getElementById('msg')?.focus({ preventScroll: true });
}
export const newChat = () => { stop(); set({ chat: null, live: null, chatError: '' }); };
export const openChat = async (id: string) => { stop(); const chat = await call('GET', '/chats/' + id); set({ chat, live: null, chatError: '' }); go('assistant'); };

export async function makePage(body: object): Promise<boolean> {
  const me = begin(); set({ making: { me, step: 'Starting' } }); const mineStill = () => get().making?.me === me;
  try { const { page } = await stream('/pages', body, e => { if (e.type === 'step' && mineStill()) set({ making: { me, step: e.text } }); }, me.signal); if (mineStill()) set({ page, shot: null, brief: '', making: null }); await refresh(); return true; }
  catch (e) { if (mineStill()) set({ making: { error: me.signal.aborted ? 'Stopped. Nothing was changed.' : e.message } }); }
}

/** Runs one routine in the background. The page can be used, or left, while it works. */
export async function perform(x: Routine, due?: boolean) {
  const mark = (running: boolean) => set(s => ({ state: { ...s.state, routines: s.state.routines.map(r => r.id === x.id ? { ...r, running } : r) } })); mark(true);
  try { await stream(`/routines/${x.id}/run`, { due }, () => {}); toast(`"${x.name}" is ready`); } catch (e) { if (!(due && e.message === 'Not due.')) toast(`${x.name}: ${e.message}`); } finally { await refresh().catch(() => mark(false)); }
}
let chiming = false;
/** With their own key, a person's routines run from here, because the engine never keeps the key. */
export async function chime() {
  const { state } = get(); if (chiming || !state) return; chiming = true;
  try { if (state.own && !state.shared && state.ai.ok) for (const x of state.routines.filter(x => x.on && !x.running && x.next <= Date.now())) await perform(x, true); else if (!state.own && state.routines.some(x => x.on && x.next <= Date.now())) await refresh(); } catch { /* next time */ } finally { chiming = false; }
}

/** Links a wallet to this space, or opens the space it is already linked to. */
export async function signInWallet(skip?: string) {
  const done = await pick({ ...(skip && { skip }), use: async a => {
    const { message } = await call('POST', '/wallet/message', { address: a.from, chain: a.chain }), signature = await sign(a, message), r = await call('POST', '/wallet', { signature }); if (!r.other) return 'linked';
    const { state } = get(), bare = !state.wallets.length && !['docs', 'runs', 'chats', 'pages', 'routines', 'mcps'].some(k => state[k as 'docs'].length) && !(await call('GET', '/journal')).days.length;
    if (!bare && !confirm(`This wallet already opens another Grove space. Switch to it?${state.wallets.length ? '' : ' What is in this space has no wallet, so you would not be able to come back to it.'}`)) throw new Error('Nothing changed. You are still in this space.');
    await call('POST', '/wallet', { signature, open: true }); return 'opened';
  } });
  if (done === 'opened') return location.reload(); if (done) { await refresh(); toast('Connected. This wallet now opens your space'); }
}

/* The journal saves by itself. Saves run one after another, so an older one can never land last. */
type Patch = Record<string, string>; let entry: { day: string; dirty: Patch | null } | null = null, timer: ReturnType<typeof setTimeout>, queue: Promise<void> = Promise.resolve();
export const openEntry = (day: string) => { if (entry?.day !== day) entry = { day, dirty: null }; return entry; }, unsaved = () => !!entry?.dirty;
export function flush(last?: boolean) {
  clearTimeout(timer); if (!entry?.dirty) return queue; const own = entry, { day, dirty } = own; own.dirty = null;
  const send = () => call('POST', '/journal/' + day, dirty, last).then(() => { if (entry === own && !own.dirty) set({ saved: { text: 'Saved' } }); }, e => { own.dirty = { ...dirty, ...own.dirty }; set({ saved: { text: `Not saved. ${e.message}`, bad: true } }); });
  return queue = last ? send() : queue.then(send);
}
export const write = (patch: Patch) => { entry.dirty = { ...entry.dirty, ...patch }; set({ saved: { text: 'Saving' } }); clearTimeout(timer); timer = setTimeout(() => flush(), 600); };

export const VIEWS = ['home', 'assistant', 'studio', 'build', 'journal', 'routines', 'memory', 'evolve', 'proof', 'settings'];
const wanted = () => { const k = location.hash.slice(1); return VIEWS.includes(k) ? k : 'home'; };
let booted = false;
export async function boot() {
  if (booted) return; booted = true; const joining = new URLSearchParams(location.search).has('connect');
  if (joining || !location.hash) history.replaceState(null, '', location.pathname + (location.hash || '#home')); set({ view: wanted() });
  addEventListener('hashchange', async e => { const from = new URL(e.oldURL).hash.slice(1); if (from === 'journal') await flush(); set({ view: wanted(), from }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]') && get().view !== 'home' && !(e.target as Element).closest('input,textarea,select')) go('home'); });
  addEventListener('pagehide', () => flush(true)); for (const n of ['focus', 'online']) addEventListener(n, () => sync()); document.addEventListener('visibilitychange', () => sync());
  addEventListener('storage', e => { if (['grove-key', 'grove-model', 'grove-chain'].includes(e.key)) sync(true); });
  try { await refresh(); } catch (e) { if (/look like/.test(e.message)) { forget(); return location.reload(); } return set({ down: e.message }); }
  chime(); setInterval(chime, 30000); setInterval(() => sync(), 10000); if (joining && !get().state.wallets.length) attempt(() => signInWallet('Continue without a wallet'));
}
