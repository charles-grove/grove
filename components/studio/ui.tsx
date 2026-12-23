'use client';
import { type ButtonHTMLAttributes, createContext, type FormHTMLAttributes, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { attempt, get, set, useGrove } from '@/lib/store';
import { markdown } from '@/lib/words';

const Busy = createContext(false);
function useBusy() {
  const [busy, setBusy] = useState(false), lock = useRef(false);
  return [busy, async (fn: () => unknown) => { if (lock.current) return; lock.current = true; setBusy(true); try { await attempt(fn); } finally { lock.current = false; setBusy(false); } }] as const;
}
/** A button that waits for its own work, and says so when it fails. */
export function Act({ onAct, disabled, className = 'btn', ...p }: { onAct: () => unknown } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const [busy, run] = useBusy(); return <button type="button" className={className} {...p} disabled={disabled || busy} onClick={() => run(onAct)} />;
}
export function Form({ onAct, children, ...p }: { onAct: () => unknown } & FormHTMLAttributes<HTMLFormElement>) {
  const [busy, run] = useBusy(); return <form {...p} onSubmit={e => { e.preventDefault(); run(onAct); }}><Busy.Provider value={busy}>{children}</Busy.Provider></form>;
}
export const Submit = ({ children, className = 'btn go', disabled }: { children: ReactNode; className?: string; disabled?: boolean }) => <button className={className} type="submit" disabled={useContext(Busy) || disabled}>{children}</button>;
export const Md = ({ text }: { text: string }) => <div className="md" dangerouslySetInnerHTML={{ __html: markdown(text) }} />;
export const Step = ({ children }: { children: ReactNode }) => <p className="step">{children}</p>;
export const Bad = ({ children }: { children: ReactNode }) => <p className="bad" role="alert">{children}</p>;
export const Title = ({ children, lead }: { children: ReactNode; lead: ReactNode }) => <><h1>{children}</h1><p className="lead">{lead}</p></>;
export function Copy({ text, id, className = 'btn', children = 'Copy' }: { text: string; id?: string; className?: string; children?: ReactNode }) {
  const [done, setDone] = useState(false); return <Act id={id} className={className} onAct={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Copied' : children}</Act>;
}

/** Loads what one screen needs, shows the last known version at once, and loads again when another device changed something. */
export function useData<T>(key: string, load: () => Promise<T>): [T | undefined, () => Promise<void>, string] {
  const { news, cache } = useGrove(), [error, setError] = useState(''), latest = useRef(load), n = useRef(0); latest.current = load;
  const again = useCallback(async () => { const at = ++n.current; try { const d = await latest.current(); if (at === n.current) { setError(''); set(s => ({ cache: { ...s.cache, [key]: d } })); } } catch (e) { if (at === n.current) setError((e as Error).message); } }, [key]);
  useEffect(() => { again(); return () => { n.current++; }; }, [again, news]);
  return [cache[key] as T, again, get().cache[key] ? '' : error];
}
export const Down = ({ message, title = 'Something is not working' }: { message: string; title?: string }) => <Title lead={message}>{title}</Title>;
