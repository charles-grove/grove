'use client';
import { useState } from 'react';
import { call, openRun, refresh, runTool, stop, toolOf } from '@/lib/engine';
import { set, toast, useGrove } from '@/lib/store';
import type { Run, Tool } from '@/lib/types';
import { Act, Bad, Copy, Form, Md, Step, Submit, Title } from './ui';

function Result({ run: r }: { run: Run }) {
  const [mode, setMode] = useState<'edit' | 'no' | ''>(''), [text, setText] = useState(r.output), [wish, setWish] = useState(''), back = <button type="button" className="btn" id="back" onClick={() => setMode('')}>Cancel</button>;
  const judge = async (what: 'accept' | 'reject', body: object) => { const { run } = await call('POST', `/runs/${r.id}/${what}`, body); set({ last: run }); setMode(''); await refresh(); }, accept = () => judge('accept', mode === 'edit' ? { output: text } : {});
  return <>{mode === 'edit' ? <><label htmlFor="ed" style={{ marginTop: 0 }}>Make it right</label><textarea id="ed" autoFocus style={{ minHeight: 320 }} value={text} onChange={e => setText(e.target.value)} /></> : <Md text={r.output} />}
    <div className="judge">{r.verdict === 'accepted' ? <><b className="good">Accepted{r.edited && ' with your edits'}.</b> <span className="small">A receipt was made. {r.edited && 'Your edits became a lesson.'}</span><div className="row"><Copy id="copy" text={r.output} /><a className="btn" href="#proof">See the receipt</a></div></>
      : mode === 'edit' ? <><span className="small">What you change here teaches the tool.</span><div className="row"><Act className="btn go" id="acc" onAct={accept}>Save and accept</Act>{back}</div></>
      : mode === 'no' ? <><label htmlFor="wish" style={{ marginTop: 0 }}>What should it have done? One wish per line.</label><textarea id="wish" autoFocus placeholder="Keep it under five sentences" value={wish} onChange={e => setWish(e.target.value)} /><div className="row"><Act className="btn go" id="rej" onAct={() => judge('reject', { wanted: wish })}>Teach it</Act>{back}</div></>
      : r.verdict === 'rejected' ? <><b>Lesson saved.</b> <span className="small">See what it learned under Evolve.</span><div className="row"><a className="btn" href="#evolve">Open Evolve</a></div></>
      : <><b>Is this right?</b><div className="row"><Act className="btn go" id="acc" onAct={accept}>Accept</Act><button type="button" className="btn" id="edit" onClick={() => setMode('edit')}>Fix it myself</button><button type="button" className="btn" id="no" onClick={() => setMode('no')}>Not right</button><Copy id="copy" text={r.output} /></div></>}</div></>;
}

function Maker() {
  const { job } = useGrove();
  return <><h2>Make your own tool</h2><p className="small">Say what job it should do. Grove writes the form and the instructions.</p><Form id="make" onAct={async () => { toast('Designing your tool'); const { tool } = await call('POST', '/tools', { job }); await refresh(); set({ tool: tool.id, job: '' }); }}><label htmlFor="job">What should it do?</label><textarea id="job" required maxLength={3000} placeholder="For example: turn my product notes into three short posts in Indonesian" value={job} onChange={e => set({ job: e.target.value })} /><div className="row"><Submit>Make the tool</Submit></div></Form></>;
}

function Bench({ tool }: { tool: Tool }) {
  const { draft, run, last } = useGrove(), mine = draft[tool.id] ?? {}, now = run?.tool === tool.id ? run : null;
  const change = (key: string) => ({ id: key, value: mine[key] ?? '', onChange: (e: { target: { value: string } }) => set(s => ({ draft: { ...s.draft, [tool.id]: { ...s.draft[tool.id], [key]: e.target.value } } })) });
  const remove = async () => { if (!confirm(`Delete "${tool.name}" and everything it learned?`)) return; await call('DELETE', `/tools/${tool.id}`); set({ tool: null, last: null }); await refresh(); };
  return <><h2>{tool.name}</h2><p className="small">{tool.about}</p>
    <Form id="run" onAct={() => runTool(tool, Object.fromEntries(tool.fields.map(f => [f.key, mine[f.key] ?? ''])))}>{tool.fields.map((f, i) => <div key={f.key}><label htmlFor={f.key}>{f.label}</label>{f.big ? <textarea {...change(f.key)} required={!i} style={i ? { minHeight: 90 } : undefined} placeholder={f.hint} /> : <input type="text" {...change(f.key)} required={!i} placeholder={f.hint} />}</div>)}
      <div className="row"><Submit disabled={now?.busy}>Do it</Submit>{now?.busy && <button className="btn" type="button" id="stop" onClick={stop}>Stop</button>}{tool.id.startsWith('my-') && <Act className="link" id="deltool" onAct={remove}>Delete this tool</Act>}</div></Form>
    {now ? <div className="out" id="out">{now.text ? <Md text={now.text} /> : now.step && <Step>{now.step}</Step>}{now.error && <Bad>{now.error}</Bad>}</div> : last?.tool === tool.id && <div className="out" id="out"><Result key={last.id} run={last} /></div>}</>;
}

export default function Tools() {
  const s = useGrove(), { state } = s, tool = toolOf(s), making = tool === 'new', groups: [string, Tool[]][] = Object.entries(Object.groupBy(state.tools.filter(t => !t.hidden), t => t.group));
  const go = (id: string) => { stop(); set({ tool: id, last: null, run: null }); };
  return <><Title lead="Each tool does one thing well. Correct it when it misses, and it gets better at your version of that job.">Pick a job. <em>Get it done.</em></Title>
    <label className="pick">Tool<select id="pick" value={making ? 'new' : tool.id} onChange={e => go(e.target.value)}>{groups.map(([g, l]) => <optgroup key={g} label={g}>{l.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>)}<option value="new">Make your own tool</option></select></label>
    <div className="studio"><div className="tools">{groups.map(([g, l]) => <div key={g}><h3>{g}</h3>{l.map(t => <button key={t.id} data-t={t.id} aria-pressed={t === tool} onClick={() => go(t.id)}>{t.name}{t.v > 1 && <span className="n">v{t.v}</span>}</button>)}</div>)}<h3>New</h3><button data-t="new" aria-pressed={making} onClick={() => go('new')}>Make your own tool</button></div>
      <div className="desk">{making ? <Maker /> : <Bench key={tool.id} tool={tool} />}</div></div>
    <hr /><h2>Recent work</h2><ul className="list" id="recent">{state.runs.length ? state.runs.slice(0, 12).map(r => <li key={r.id}><span><b>{state.tools.find(t => t.id === r.tool)?.name ?? 'Deleted tool'}</b><br /><span className="small">{Object.values(r.input)[0]?.slice(0, 110)}</span></span><span className="small">{r.verdict === 'accepted' ? 'Accepted' : r.verdict === 'rejected' ? 'Corrected' : 'Not judged'}</span><button className="link" data-open={r.id} onClick={() => openRun(r.id)}>Open</button></li>) : <li className="empty">Nothing yet. Your finished jobs show up here.</li>}</ul></>;
}
