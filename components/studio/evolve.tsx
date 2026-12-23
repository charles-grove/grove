'use client';
import { type CSSProperties, useState } from 'react';
import { call, refresh, stream } from '@/lib/engine';
import { set, toast, useGrove } from '@/lib/store';
import type { Learning } from '@/lib/types';
import { plural, when } from '@/lib/words';
import { Act, Down, Title, useData } from './ui';

const LOOP = [['You correct', 'Edit an answer or say what was wrong.'], ['It studies', 'Half of your corrections go to the AI, which rewrites its own instructions.'], ['It takes an exam', 'Old and new both answer the other half, which the rewrite never saw.'], ['Best one stays', 'The new version goes live only if it scores higher and gets worse on nothing.']];
const STATUS = { live: 'in use', old: 'earlier', rejected: 'failed the exam' }, bar = (v: number) => ({ '--w': `${v * 100}%` }) as CSSProperties, pct = (v: number) => `${Math.round(v * 100)}%`;

export default function Evolve() {
  const { evo } = useGrove(), [E, again, error] = useData('evolve', () => call('GET', '/evolve') as Promise<Learning>), [at, setAt] = useState(0), [prog, setProg] = useState<{ text: string; bad?: boolean } | null>(null);
  if (!E) return error && <Down message={error} />;
  const t = E.tools.find(x => x.id === evo) ?? E.tools.toSorted((a, b) => b.lessons.length - a.lessons.length)[0], newest = t.playbooks[0], need = Math.max(0, E.min - t.lessons.length);
  const learn = async () => {
    setProg({ text: 'Starting' });
    try { const { result: r } = await stream(`/evolve/${t.id}`, {}, e => { if (e.type === 'step') { setProg({ text: e.text }); setAt(e.text.startsWith('Taking') ? 2 : 1); } }); toast(r.promoted ? `Version ${r.v} is now in use` : 'The new version was not better, so nothing changed'); setProg(null); await refresh(); await again(); }
    catch (e) { setProg({ text: e.message, bad: true }); }
  };
  const auto = async (on: boolean) => { await call('POST', `/evolve/${t.id}/auto`, { on }); await again(); toast(on ? 'It will learn by itself, within your daily limit' : 'Automatic learning is off'); };
  return <><Title lead="Grove improves the instructions the AI follows, using your corrections. It does not retrain the AI model itself, so you can read every change and undo it.">It rewrites itself. <em>Then it takes a test.</em></Title>
    <div className="loop">{LOOP.map(([a, b], i) => <button key={i} data-l={i} aria-pressed={i === at} onClick={() => setAt(i)}><b>{a}</b><span>{b}</span></button>)}</div>
    <div className="two"><div><label htmlFor="ev" style={{ marginTop: 0 }}>Tool</label><select id="ev" value={t.id} onChange={e => { set({ evo: e.target.value }); setProg(null); }}>{E.tools.map(x => <option key={x.id} value={x.id}>{x.name} ({plural(x.lessons.length, 'lesson')}, v{x.live})</option>)}</select>
      <div className="row" style={{ margin: '18px 0 6px' }}><Act className="btn go" id="learn" disabled={need > 0 || !!E.running} onAct={learn}>Learn now</Act><label className="switch"><input type="checkbox" id="auto" checked={!!t.auto} onChange={e => auto(e.target.checked).catch(x => toast(x.message))} />Learn by itself after every {E.min} new lessons</label></div>
      <p className={prog ? prog.bad ? 'bad' : 'step' : 'small'} id="prog" aria-live="polite">{prog?.text ?? (E.running ? `${E.tools.find(x => x.id === E.running)?.name} is learning now.` : need ? `${plural(need, 'more lesson')} needed. Correct this tool's answers in Studio.` : `This makes about ${t.calls} AI calls and counts toward today's limit.`)}</p>
      {newest.after != null && <><hr /><h2>Last exam: {newest.status === 'rejected' ? 'the new version was thrown away' : `version ${newest.v} won`}</h2><div className="exam"><span>Before</span><i style={bar(newest.before)} /><b>{pct(newest.before)}</b><span>After</span><i className="new" style={bar(newest.after)} /><b>{pct(newest.after)}</b></div><p>{newest.why}</p><p className="small">Checks passed across {plural(newest.detail.results.length, 'unseen lesson')}. That is a small test, so treat it as a sign, not a guarantee.</p></>}
      <hr /><h2>Versions</h2>{t.playbooks.map(p => <details key={p.v} className="ver"><summary>Version {p.v} · {STATUS[p.status]}</summary><pre>{p.text}</pre>{p.status !== 'live' && <Act data-v={p.v} onAct={async () => { await call('POST', `/evolve/${t.id}/use`, { v: p.v }); await refresh(); await again(); }}>Use this version</Act>}</details>)}</div>
      <div><h2>What you taught it</h2><ul className="list">{t.lessons.length ? t.lessons.toReversed().map(l => <li key={l.id}><span>{l.criteria.map((c, i) => <span key={i}>{i > 0 && <br />}{c}</span>)}<br /><span className="small">{l.from === 'edit' ? 'From your edit' : 'From your note'}, {when(l.at)}</span></span><Act className="link" data-x={l.id} onAct={async () => { await call('DELETE', `/lessons/${l.id}`); await again(); }}>Forget</Act></li>) : <li className="empty">No lessons yet. In Studio, choose "Fix it myself" or "Not right" on an answer.</li>}</ul></div></div></>;
}
