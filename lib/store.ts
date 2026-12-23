// What every screen shares. Work in progress (a draft, a chat, a page being built) lives here, so moving between screens never loses it.
import { useSyncExternalStore } from 'react';
import type { Chat, Page, Picker, Routine, Run, State } from './types';

export interface Grove {
  view: string; from: string; state: State | null; down: string; news: number; toast: string; toasting: boolean; picker: Picker | null; cache: Record<string, unknown>;
  tool: string | null; draft: Record<string, Record<string, string>>; job: string; last: Run | null; run: { me?: AbortController; tool: string; text: string; step?: string; busy?: boolean; error?: string } | null; evo: string | null;
  chat: Chat | null; live: { text: string; step: string } | null; chatError: string; askDraft: string; ready: string;
  page: Page | null; wide: string; shot: string | null; brief: string; making: { me?: AbortController; step?: string; error?: string } | null;
  day: string | null; saved: { text: string; bad?: boolean } | null; rite: Partial<Routine> & Pick<Routine, 'name' | 'task' | 'time' | 'days'> | null;
}

const start: Grove = {
  view: 'home', from: '', state: null, down: '', news: 0, toast: '', toasting: false, picker: null, cache: {},
  tool: null, draft: {}, job: '', last: null, run: null, evo: null,
  chat: null, live: null, chatError: '', askDraft: '', ready: '',
  page: null, wide: '100%', shot: null, brief: '', making: null,
  day: null, saved: null, rite: null,
};
let s = start; const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const get = () => s;
export const set = (p: Partial<Grove> | ((s: Grove) => Partial<Grove>)) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; subs.forEach(f => f()); };
export const useGrove = () => useSyncExternalStore(sub, get, () => start);

let tt: ReturnType<typeof setTimeout>; export const toast = (m: string) => { clearTimeout(tt); set({ toast: m, toasting: true }); tt = setTimeout(() => set({ toasting: false }), 4200); };
/** Runs something a person asked for, and tells them if it did not work. */
export const attempt = async (fn: () => unknown) => { try { await fn(); } catch (x) { if (x.name !== 'AbortError') toast(x.shortMessage ?? x.message); } };
export const go = (view: string) => { location.hash = '#' + view; };
