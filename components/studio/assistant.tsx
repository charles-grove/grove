'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { call, newChat, openChat, openRun, stop, turn } from '@/lib/engine';
import { get, set, toast, useGrove } from '@/lib/store';
import type { Chat, Item } from '@/lib/types';
import { Act, Bad, Form, Md, Step, Submit } from './ui';

const IDEAS = ['Check whether this message is a scam, then write a polite reply:', 'Find the cancellation terms in my documents and draft the letter', 'Build a landing page for my coffee shop, warm and a little retro', 'Research the best budget laptops this month and compare three'];

function Line({ item: i }: { item: Item }) {
  if (i.kind === 'tool') return <p className={`did ${i.ok === false ? 'no' : ''}`}>{i.label}{i.ok === false && ' (did not work)'}{i.show?.page && <> <a href="#build" data-page={i.show.page} onClick={() => set({ page: { id: i.show.page } })}>Open {i.show.name}</a></>}{i.show?.run && <> <button className="link" data-run={i.show.run} onClick={() => openRun(i.show.run)}>Open and judge</button></>}</p>;
  if (i.who === 'user') return <div className="me">{i.text}</div>;
  const src = [...new Map(i.src?.filter(s => /^https?:/.test(s.url)).map(s => [s.url, s])).values()];
  return <><Md text={i.text} />{src.length > 0 && <p className="small src">Sources: {src.map((s, n) => <span key={s.url}>{n > 0 && ', '}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.title.slice(0, 60)}</a></span>)}</p>}</>;
}

/** Nothing outside the chat changes until the person says yes here. */
function Approve({ chat }: { chat: Chat }) {
  const [yes, setYes] = useState<Record<string, boolean>>({}), [always, setAlways] = useState<Record<string, boolean>>({});
  return <div className="judge" id="ok"><b>May I do this?</b>{chat.ask.map(a => <fieldset key={a.id} data-a={a.id}><legend>{a.label}</legend><pre className="mono">{JSON.stringify(a.input, null, 2)}</pre><div className="row">{[true, false].map(v => <label key={String(v)} className="switch"><input type="radio" name={a.id} value={v ? 1 : 0} checked={yes[a.id] === v} onChange={() => setYes({ ...yes, [a.id]: v })} />{v ? 'Yes' : 'No'}</label>)}{a.mcp && <label className="switch"><input type="checkbox" checked={!!always[a.id]} onChange={e => setAlways({ ...always, [a.id]: e.target.checked })} />Always allow this one</label>}</div></fieldset>)}
    <Act className="btn go" id="decide" onAct={() => { if (chat.ask.some(a => !(a.id in yes))) return toast('Choose yes or no for each step.'); return turn(`/chats/${chat.id}/decide`, { yes, always }); }}>Continue</Act></div>;
}

export default function Assistant() {
  const { state, chat, live, chatError, askDraft, ready, news } = useGrove(), log = useRef<HTMLDivElement>(null), items = chat?.items ?? [], send = async (t: string) => { set({ askDraft: '' }); await turn('/chat', { chat: get().chat?.id, text: t }, t); };
  useEffect(() => { if (ready) { set({ ready: '' }); send(ready); } }, [ready]);
  useEffect(() => { const own = get().chat; if (news && own?.id && !get().live) call('GET', '/chats/' + own.id).then(c => { if (get().chat === own) set({ chat: c }); }, () => {}); }, [news]);
  useLayoutEffect(() => { log.current.scrollTop = log.current.scrollHeight; }, [chat, live, chatError]);
  return <div className="talk"><aside><button className="btn" id="fresh" onClick={() => { newChat(); document.getElementById('msg').focus(); }}>New chat</button><ul>{state.chats.map(c => <li key={c.id}><Act className="" data-chat={c.id} aria-pressed={c.id === chat?.id} onAct={() => openChat(c.id)}>{c.title}</Act></li>)}</ul></aside>
    <div className="room"><div id="log" ref={log} aria-live="polite">{items.length || live || chatError ? <>{items.map((i, n) => <Line key={n} item={i} />)}{live?.text && <Md text={live.text} />}{live?.step && <Step>{live.step}</Step>}{chatError && <Bad>{chatError}</Bad>}{!live && chat?.ask?.length > 0 && <Approve key={chat.ask[0].id} chat={chat} />}</>
      : <><h1>What should I <em>take off your hands?</em></h1><ul className="ideas">{IDEAS.map(i => <li key={i}><button onClick={() => { set({ askDraft: i }); document.getElementById('msg').focus(); }}>{i}</button></li>)}</ul></>}</div>
      <Form id="say" onAct={async () => { const t = askDraft.trim(); if (t) await send(t); }}><label className="vh" htmlFor="msg">Message</label><textarea id="msg" required placeholder="What do you need done?" value={askDraft} onChange={e => set({ askDraft: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }} /><Submit disabled={!!live}>Send</Submit>{live && <button className="btn" type="button" id="halt" onClick={stop}>Stop</button>}</Form>
      <p className="small">Can use Studio, your documents, Build, the web{state.mcps.length > 0 && ` and ${state.mcps.map(m => m.name).join(', ')}`}. {state.local && <a href="#settings">Connect apps</a>}</p></div></div>;
}
