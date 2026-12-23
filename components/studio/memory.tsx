'use client';
import { useState } from 'react';
import { begin, call, refresh, stream } from '@/lib/engine';
import { toast, useGrove } from '@/lib/store';
import { markdown, plural } from '@/lib/words';
import { Act, Bad, Form, Md, Step, Submit, Title } from './ui';

type Cite = { doc: string; quote: string }; type Answer = { step?: string; text?: string; error?: string; html?: string; src?: Cite[]; open?: number };
/** Puts a numbered button after every claim that has a source. */
function cited(parts: { text: string; cites: Cite[] }[]): Answer {
  const src: Cite[] = [], text = parts.map(p => p.text + p.cites.map(c => { let i = src.findIndex(x => x.doc === c.doc && x.quote === c.quote); if (i < 0) i = src.push(c) - 1; return `<button class="cite" data-c="${i}" aria-label="Source ${i + 1}">${i + 1}</button>`; }).join('')).join('');
  return { html: markdown(text, { FORBID_TAGS: ['img', 'style', 'form', 'input'], ADD_ATTR: ['data-c'] }), src };
}
const base64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
async function add(files: File[]) {
  let n = 0; for (const f of files) { toast(`Adding ${f.name}`); try { if (f.size > 10e6) throw new Error('it is over 10 MB'); await call('POST', '/docs', { name: f.name.slice(0, 200), ...(/\.pdf$/i.test(f.name) ? { pdf: await base64(f) } : { text: await f.text() }) }); n++; } catch (e) { toast(`${f.name}: ${e.message}`); await new Promise(r => setTimeout(r, 1500)); } }
  if (n) { toast(`Added ${plural(n, 'document')}`); await refresh(); }
}

export default function Memory() {
  const { state } = useGrove(), [question, setQuestion] = useState(''), [a, setA] = useState<Answer | null>(null), [over, setOver] = useState(false), [name, setName] = useState(''), [text, setText] = useState(''), quote = a?.src?.[a.open];
  const ask = async () => { let t = ''; setA({ step: 'Starting' }); try { const { parts } = await stream('/ask', { question }, e => { if (e.type === 'step') setA({ step: e.text }); if (e.type === 'text') setA({ text: t += e.text }); }, begin().signal); setA(cited(parts)); refresh(); } catch (e) { setA({ error: e.message }); } };
  return <><Title lead="Add notes, contracts, manuals or PDFs. Answers come only from them, and every claim links to the exact words.">Ask your own papers. <em>See the source.</em></Title>
    <div className="two"><div><Form id="ask" onAct={ask}><label htmlFor="q" style={{ marginTop: 0 }}>Your question</label><textarea id="q" required maxLength={2000} style={{ minHeight: 90 }} placeholder="When does my lease end, and how do I cancel?" value={question} onChange={e => setQuestion(e.target.value)} /><div className="row"><Submit>Ask</Submit></div></Form>
      {a && <div className="out" id="ans">{a.step && <Step>{a.step}</Step>}{a.text && <Md text={a.text} />}{a.error && <Bad>{a.error}</Bad>}{a.html && <><div className="md" onClick={e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]'); if (b) setA({ ...a, open: +b.dataset.c }); }} dangerouslySetInnerHTML={{ __html: a.html }} /><div id="src" aria-live="polite">{quote ? <div className="quote"><b>{quote.doc}</b><p>{quote.quote}</p></div> : a.src.length > 0 && <p className="small" style={{ marginTop: 14 }}>{plural(a.src.length, 'source')}. Select a number to read the original words.</p>}</div></>}</div>}</div>
      <div><h2>Your documents</h2><label className={`drop ${over ? 'on' : ''}`} id="drop" onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>Drop files here or choose them<br /><span className="small">PDF, TXT, Markdown or CSV</span><input className="vh" type="file" id="file" multiple accept=".pdf,.txt,.md,.csv,.json" onChange={e => { const f = [...e.target.files]; e.target.value = ''; add(f); }} /></label>
        <details><summary className="link">Paste text instead</summary><Form id="paste" onAct={async () => { await call('POST', '/docs', { name, text }); setName(''); setText(''); await refresh(); }}><label htmlFor="dn">Name</label><input type="text" id="dn" required maxLength={200} value={name} onChange={e => setName(e.target.value)} /><label htmlFor="dt">Text</label><textarea id="dt" required value={text} onChange={e => setText(e.target.value)} /><div className="row"><Submit className="btn">Add</Submit></div></Form></details>
        <ul className="list">{state.docs.length ? state.docs.map(d => <li key={d.id}><span><b>{d.name}</b><br /><span className="small">{d.chars.toLocaleString()} characters</span></span><Act className="link" data-del={d.id} aria-label={`Remove ${d.name}`} onAct={async () => { await call('DELETE', `/docs/${d.id}`); await refresh(); }}>Remove</Act></li>) : <li className="empty">No documents yet.</li>}</ul></div></div></>;
}
