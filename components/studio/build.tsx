'use client';
import { useEffect, useRef, useState } from 'react';
import { call, makePage, refresh, stop } from '@/lib/engine';
import { get, set, toast, useGrove } from '@/lib/store';
import type { Page, PageVersion } from '@/lib/types';
import { jpeg, save, when } from '@/lib/words';
import { Act, Form, Submit, Title } from './ui';

const CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data: blob:; font-src data:; media-src data: blob:">';
/** The page runs in a sealed frame: no network, and no access to Grove or the person's key. */
const sealed = (h: string) => /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, x => x + CSP) : h.replace(/<!doctype html>/i, x => x + CSP);
const SIZES = [['375px', 'Phone'], ['768px', 'Tablet'], ['100%', 'Desktop']];

const Halt = () => { const { making } = useGrove(); return making?.step && <button className="btn" type="button" id="halt" onClick={stop}>Stop</button>; };
const Progress = () => { const { making } = useGrove(); return making && <p className={making.error ? 'bad' : 'step'} id="bs">{making.error ?? making.step}</p>; };

function Judge({ page, version: v }: { page: Page; version: PageVersion }) {
  const [wish, setWish] = useState(''), judge = async (what: string, body: object) => { await call('POST', `/runs/${v.run}/${what}`, body); const p = await call('GET', '/pages/' + page.id); set({ page: { ...p, at: page.at } }); await refresh(); };
  return <div className="judge">{v.verdict === 'accepted' ? <><b className="good">Accepted.</b> <span className="small">The receipt is under Proof.</span></> : v.verdict === 'rejected' ? <><b>Lesson saved.</b> <span className="small">Your taste is teaching the builder. See Evolve.</span></>
    : <><b>Is this your taste?</b><div className="row"><Act className="btn go" id="yes" onAct={() => judge('accept', {})}>Accept</Act></div><label htmlFor="want">Or teach it for next time</label><textarea id="want" style={{ minHeight: 80 }} placeholder="Use warmer colours and fewer boxes" value={wish} onChange={e => setWish(e.target.value)} /><div className="row"><Act id="teach" onAct={() => judge('reject', { wanted: wish })}>Teach it</Act></div></>}</div>;
}

function Editor({ page }: { page: Page }) {
  const { wide, making } = useGrove(), [change, setChange] = useState(''), v = page.versions.find(x => x.v === page.at) ?? page.versions.at(-1);
  return <><div className="bar"><h2>{page.name}</h2><label className="vh" htmlFor="ver">Version</label><select id="ver" value={v.v} onChange={e => set({ page: { ...page, at: +e.target.value } })}>{page.versions.toReversed().map(x => <option key={x.v} value={x.v}>Version {x.v}{x.change && `: ${x.change.slice(0, 40)}`}</option>)}</select><div className="row" role="group" aria-label="Screen size">{SIZES.map(([w, n]) => <button key={w} className="btn" data-w={w} aria-pressed={w === wide} onClick={() => set({ wide: w })}>{n}</button>)}</div><button className="btn" id="dl" onClick={() => save(`${page.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'page'}.html`, v.html, 'text/html')}>Download HTML</button><button className="link" id="leave" onClick={() => set({ page: null, making: null })}>All pages</button></div>
    <div className="make"><div className="frame"><iframe id="pv" title={`Preview of ${page.name}`} sandbox="allow-scripts" style={{ width: wide }} srcDoc={sealed(v.html)} /></div><div className="side"><Form id="chg" onAct={async () => { if (await makePage({ page: page.id, change })) setChange(''); }}><label htmlFor="ch" style={{ marginTop: 0 }}>Change something</label><textarea id="ch" required placeholder="Make the title bigger and add opening hours" value={change} onChange={e => setChange(e.target.value)} /><p className="small">Changes start from the newest version.</p><div className="row"><Submit disabled={!!making?.step}>Change it</Submit><Halt /></div></Form><Progress /><Judge key={v.v} page={page} version={v} /></div></div></>;
}

function Brief() {
  const { state, brief, shot, making } = useGrove(), [file, setFile] = useState('');
  const picture = async (f?: File) => { if (!f) return; try { set({ shot: await jpeg(f, 1568) }); setFile(f.name); } catch { toast('That picture could not be opened.'); } };
  return <><Title lead="Describe a page or an app screen, or add a picture of a style you like. You get working code you can keep changing and download.">Say what you want. <em>Watch it get built.</em></Title>
    <div className="two"><div><Form id="mk" onAct={() => makePage({ brief, image: shot ?? undefined })}><label htmlFor="bf" style={{ marginTop: 0 }}>What should it be?</label><textarea id="bf" required maxLength={20000} placeholder="A booking page for a small barbershop in Bandung. Services, prices, and a form to pick a time." value={brief} onChange={e => set({ brief: e.target.value })} /><label className="drop" id="pic"><span id="pn">{shot ? `${file || 'Picture'} added. Choose another` : 'Add a picture for the style (optional)'}</span><input style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} type="file" id="im" accept="image/*" onChange={e => picture(e.target.files[0])} /></label><div className="row"><Submit disabled={!!making?.step}>Build it</Submit><Halt /></div></Form><Progress /></div>
      <div><h2>Your pages</h2><ul className="list">{state.pages.length ? state.pages.map(p => <li key={p.id}><span><b>{p.name}</b><br /><span className="small">{when(p.at)}</span></span><button className="link" data-o={p.id} onClick={() => set({ page: { id: p.id } })}>Open</button><Act className="link" data-d={p.id} onAct={async () => { if (!confirm('Delete this page and its versions?')) return; await call('DELETE', '/pages/' + p.id); await refresh(); }}>Delete</Act></li>) : <li className="empty">No pages yet.</li>}</ul></div></div></>;
}

export default function Build() {
  const { page, news } = useGrove(), id = page?.id, first = useRef(true);
  useEffect(() => { const own = get().page; if (!id || own.versions && first.current) { first.current = false; return; } first.current = false; call('GET', '/pages/' + id).then(p => { if (get().page?.id === id) set(s => ({ page: { ...p, at: s.page.at } })); }, e => { if (!own.versions) { set({ page: null }); toast(e.message); } }); }, [id, news]);
  return page ? page.versions && <Editor key={page.id} page={page} /> : <Brief />;
}
