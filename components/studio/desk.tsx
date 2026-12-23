'use client';
import { type CSSProperties, type RefObject, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { call, newChat, openChat, openRun } from '@/lib/engine';
import { get, go, set, useGrove } from '@/lib/store';
import type { Learning, Proof, State } from '@/lib/types';
import { plural } from '@/lib/words';
import { Act, Down, Form, Submit, useData } from './ui';

type Counts = { days: number; lessons: number; receipts: number };
const THINGS: [string, string, (s: State, d: Counts) => string][] = [
  ['assistant', 'Assistant', s => plural(s.chats.length, 'chat')], ['studio', 'Studio', s => plural(s.tools.filter(t => !t.hidden).length, 'tool')], ['build', 'Build', s => plural(s.pages.length, 'page')],
  ['journal', 'Journal', (s, d) => plural(d.days, 'entry')], ['routines', 'Routines', s => plural(s.routines.length, 'routine')], ['memory', 'Memory', s => plural(s.docs.length, 'document')],
  ['evolve', 'Evolve', (s, d) => plural(d.lessons, 'lesson')], ['proof', 'Proof', (s, d) => plural(d.receipts, 'receipt')], ['settings', 'Settings', s => s.own ? 'Your key is on' : 'Key and apps'],
];
const THEMES = { day: ['#0d4a8f', '#7db6e3'], dusk: ['#4b2f52', '#e0a08a'], meadow: ['#0f5340', '#a5cb7c'], night: ['#070b16', '#29446f'] };
export const setTheme = (t: string) => { const k = t in THEMES ? t : 'day'; document.documentElement.dataset.theme = k; localStorage.setItem('grove-theme', k); };

/* Where people put things on their desk. Kept in this browser only. */
const spots = (): Record<string, [number, number]> => JSON.parse(localStorage.getItem('grove-desk') ?? '{}'), subs = new Set<() => void>(), tell = () => subs.forEach(f => f());
export const useMoved = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => localStorage.getItem('grove-desk') !== null, () => false);
export const tidy = () => { localStorage.removeItem('grove-desk'); tell(); };

/** Lets people move things around with a mouse or pen. Links keep working as links. */
function useDragging(area: RefObject<HTMLDivElement>, ready: boolean, moved: boolean) {
  const drag = useRef(false); // outlives a redraw, so the click that ends a drag never opens the app
  useLayoutEffect(() => {
    if (!ready) return; const all = [...area.current.querySelectorAll<HTMLAnchorElement>('.obj')]; if (!moved) for (const el of all) el.style.translate = ''; if (!matchMedia('(min-width:901px)').matches) return;
    const at = spots(), box = area.current.getBoundingClientRect(), fit = (r: DOMRect, [x, y]: number[]): [number, number] => [Math.max(box.left - r.left, Math.min(box.right - r.right, x)), Math.max(box.top - r.top, Math.min(box.bottom - r.bottom, y))];
    for (const el of all) {
      const k = el.hash.slice(1), old = el.style.translate; el.style.translate = ''; const r = el.getBoundingClientRect(); el.style.translate = old;
      let p: [number, number] = at[k] ? fit(r, at[k]) : [0, 0], from: number[] | null; const put = () => { el.style.translate = `${p[0]}px ${p[1]}px`; }; if (at[k]) put();
      el.onpointerdown = e => { if (e.button || e.pointerType === 'touch') return; from = [e.clientX - p[0], e.clientY - p[1], e.clientX, e.clientY]; drag.current = false; };
      el.onpointermove = e => { if (!from || !drag.current && Math.hypot(e.clientX - from[2], e.clientY - from[3]) < 6) return; if (!drag.current) { drag.current = true; el.setPointerCapture(e.pointerId); el.classList.add('drag'); } p = fit(r, [e.clientX - from[0], e.clientY - from[1]]); put(); };
      el.onpointerup = el.onpointercancel = () => { from = null; el.classList.remove('drag'); if (drag.current) { localStorage.setItem('grove-desk', JSON.stringify({ ...spots(), [k]: p })); tell(); } };
      el.onclick = e => { if (drag.current) { e.preventDefault(); drag.current = false; } };
    }
  }, [area, ready, moved]);
}

export default function Desk() {
  const { state, from } = useGrove(), moved = useMoved(), area = useRef<HTMLDivElement>(null), [d, , error] = useData('desk', () => Promise.all([call('GET', '/evolve'), call('GET', '/proof'), call('GET', '/journal')]) as Promise<[Learning, Proof, { days: unknown[] }]>);
  const [name, setName] = useState(() => localStorage.getItem('grove-name') ?? ''), [ask, setAsk] = useState(''), [theme, pickTheme] = useState(() => document.documentElement.dataset.theme), ready = !!d;
  useDragging(area, ready, moved);
  useEffect(() => { if (ready && from && get().view === 'home') area.current.querySelector<HTMLElement>(`.obj[href="#${from}"]`)?.focus({ preventScroll: true }); }, [ready, from]);
  if (!d) return error && <Down message={error} />;
  const [E, D, J] = d, counts = { days: J.days.length, lessons: E.tools.reduce((n, t) => n + t.lessons.length, 0), receipts: D.runs.length }, h = new Date().getHours(), wide = matchMedia('(min-width:901px)').matches;
  const learn = E.tools.filter(t => t.lessons.length).sort((a, b) => b.lessons.length - a.lessons.length).slice(0, 3), runs = state.runs.slice(0, 3), waiting = state.routines.filter(r => r.waiting);
  return <div className="home"><div ref={area}><div className="top"><img className="face" src="/img/island.webp" alt="" /><div><h1>Good {h < 4 || h > 17 ? 'evening' : h < 12 ? 'morning' : 'afternoon'},</h1> <input id="name" type="text" maxLength={24} autoComplete="off" aria-label="Your name" placeholder="your name" value={name} onChange={e => { setName(e.target.value); localStorage.setItem('grove-name', e.target.value.trim()); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /><p>This is your desk. Pick something up to use it{wide && ', or drag things where you like them'}.</p></div></div>
    <div className="objs">{THINGS.map(([k, n, sub], i) => <a key={k} className="obj" style={{ '--i': i } as CSSProperties} href={`#${k}`} draggable={false}><img src={`/img/desk/${k}.webp`} alt="" draggable={false} />{n}<small>{sub(state, counts)}</small></a>)}</div></div>
    <div className="wid"><section className="themes"><h2>Theme</h2><div>{Object.entries(THEMES).map(([k, [a, b]]) => <button key={k} data-th={k} aria-label={k[0].toUpperCase() + k.slice(1)} aria-pressed={k === theme} onClick={() => { setTheme(k); pickTheme(k); }}><i style={{ '--a': a, '--b': b } as CSSProperties} /></button>)}</div></section>
      <section><h2><label htmlFor="qk" style={{ all: 'unset' }}>Ask the assistant</label></h2><Form id="quick" onAct={() => { const t = ask.trim(); if (!t) return; newChat(); set({ ready: t }); go('assistant'); }}><textarea id="qk" required placeholder="Write a polite reply to my landlord" value={ask} onChange={e => setAsk(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }} /><Submit>Ask</Submit></Form></section>
      <div className="pair"><section><h2>AI cost today</h2><b className="big">${state.spend.used.toFixed(2)}</b><span className="small">{state.own ? 'on your own key' : `of $${state.spend.cap.toFixed(2)}`}</span></section><section><h2>To seal</h2><b className="big">{D.open}</b><span className="small">{D.open === 1 ? 'receipt' : 'receipts'} waiting</span></section></div>
      {waiting.length > 0 && <section><h2>Waiting for your yes</h2><ul>{waiting.map(r => <li key={r.id}><Act className="" data-c={r.chat} onAct={() => openChat(r.chat)}><img src="/img/desk/routines.webp" alt="" /><span><b>{r.name}</b><small>Open it to approve or refuse</small></span></Act></li>)}</ul></section>}
      <section><h2>Recent work</h2>{runs.length ? <ul>{runs.map(r => <li key={r.id}><button data-r={r.id} onClick={() => openRun(r.id)}><img src={`/img/desk/${r.tool === 'ui' ? 'build' : 'studio'}.webp`} alt="" /><span><b>{state.tools.find(t => t.id === r.tool)?.name ?? 'Deleted tool'}</b><small>{Object.values(r.input)[0]?.slice(0, 80)}</small></span></button></li>)}</ul> : <p className="small">Nothing yet. <a href="#studio">Try a tool in Studio</a></p>}</section>
      <section><h2>What Grove learned from you</h2>{learn.length ? <ul>{learn.map(t => <li key={t.id}><a href="#evolve" data-e={t.id} onClick={() => set({ evo: t.id })}><span><b>{t.name}</b><i className="lv" style={{ '--w': `${Math.min(100, t.lessons.length / E.min * 100)}%` } as CSSProperties} /><small>{t.lessons.length < E.min ? `${t.lessons.length} of ${E.min} lessons for an exam` : `${plural(t.lessons.length, 'lesson')}, version ${t.live}`}</small></span></a></li>)}</ul> : <p className="small">Correct an answer and its lesson shows up here.</p>}</section></div></div>;
}
