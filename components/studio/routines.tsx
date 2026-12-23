'use client';
import { call, openChat, perform } from '@/lib/engine';
import { type Grove, set, toast, useGrove } from '@/lib/store';
import type { Routine } from '@/lib/types';
import { when } from '@/lib/words';
import { Act, Form, Submit, Title } from './ui';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WEEK = [1, 2, 3, 4, 5, 6, 0], FRESH: Grove['rite'] = { name: '', task: '', time: '07:00', days: [1, 2, 3, 4, 5] };
const EXAMPLES = [{ name: 'Morning brief', task: 'Find the most important news from the last day about small business and AI. Five short points, each with its source, then one thing worth doing today.', time: '07:00', days: [1, 2, 3, 4, 5] }, { name: 'Price watch', task: 'Look up the current price of the Sony WH-1000XM6 at three well-known stores. Tell me the cheapest one and whether it changed.', time: '18:00', days: [0, 1, 2, 3, 4, 5, 6] }, { name: 'Sunday review', task: 'Search my documents for open promises and deadlines. List what is due in the next seven days, most urgent first.', time: '19:00', days: [0] }];
const often = (d: number[]) => d.length === 7 ? 'Every day' : d.join() === '1,2,3,4,5' ? 'Weekdays' : d.join() === '0,6' ? 'Weekends' : WEEK.filter(x => d.includes(x)).map(x => DAYS[x]).join(', ');
const next = (t: number) => new Date(t).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }), focus = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
const keep = ({ routines }: { routines: Routine[] }) => set(s => ({ state: { ...s.state, routines } }));

function Row({ x }: { x: Routine }) {
  const remove = async () => { if (!confirm(`Delete "${x.name}"?`)) return; keep(await call('DELETE', '/routines/' + x.id)); set(s => ({ rite: s.rite?.id === x.id ? null : s.rite })); };
  return <li className="rite"><span><b>{x.name}</b><br /><span className="small">{often(x.days)} at {x.time}. {x.running ? 'Running now' : x.on ? `Next: ${next(x.next)}` : 'Off'}</span>{x.error ? <><br /><span className="small bad">Last run: {x.error}</span></> : x.last ? <><br /><span className="small">Last run: {when(x.last)}</span></> : null}</span>
    <div className="row">{x.chat && <Act className={`btn${x.waiting ? ' go' : ''}`} data-c={x.chat} onAct={() => openChat(x.chat)}>{x.waiting ? 'Needs your yes' : 'Read it'}</Act>}<button className="link" data-now={x.id} disabled={x.running} onClick={() => perform(x)}>Run now</button><button className="link" data-ed={x.id} onClick={() => { set({ rite: { id: x.id, name: x.name, task: x.task, time: x.time, days: x.days } }); focus('rn'); }}>Change</button><Act className="link" data-on={x.id} onAct={async () => keep(await call('POST', '/routines/' + x.id, { on: !x.on }))}>{x.on ? 'Turn off' : 'Turn on'}</Act><Act className="link" data-del={x.id} onAct={remove}>Delete</Act></div></li>;
}

export default function Routines() {
  const { state, rite } = useGrove(), r = rite ?? FRESH, change = (p: object) => set({ rite: { ...r, ...p } });
  const submit = async () => { const { id, ...body } = r; keep(await call('POST', '/routines' + (id ? '/' + id : ''), { ...body, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })); set({ rite: null }); toast(id ? 'Saved' : 'Added. Use "Run now" to try it'); };
  return <><Title lead="A routine gives the assistant a job at a set time. It can use the web, your documents and your connected apps. Anything that changes something still waits for your yes.">Set it once. <em>It just gets done.</em></Title>
    <div className="two"><div><h2>{r.id ? 'Change this routine' : 'New routine'}</h2>{!r.id && <div className="row" style={{ marginTop: 10 }}>{EXAMPLES.map((x, i) => <button key={i} className="btn" type="button" data-i={i} onClick={() => { set({ rite: x }); focus('rt'); }}>{x.name}</button>)}</div>}
      <Form id="rf" onAct={submit}><label htmlFor="rn">Name</label><input type="text" id="rn" required maxLength={60} placeholder="Morning brief" value={r.name} onChange={e => change({ name: e.target.value })} /><label htmlFor="rt">What should it do?</label><textarea id="rt" required maxLength={8000} placeholder="Find the most important news about my field and give me five short points" value={r.task} onChange={e => change({ task: e.target.value })} />
        <label htmlFor="rh">Time</label><input type="time" id="rh" required value={r.time} onChange={e => change({ time: e.target.value })} /><fieldset className="days"><legend>Days</legend>{WEEK.map(d => <label key={d}><input type="checkbox" value={d} checked={r.days.includes(d)} onChange={e => change({ days: (e.target.checked ? [...r.days, d] : r.days.filter((x: number) => x !== d)).sort() })} /><span>{DAYS[d]}</span></label>)}</fieldset>
        <div className="row"><Submit>{r.id ? 'Save changes' : 'Add routine'}</Submit>{r.id && <button className="btn" type="button" id="rc" onClick={() => set({ rite: null })}>Cancel</button>}</div></Form></div>
      <div><h2>Your routines</h2><p className="small">{state.own && !state.shared ? 'They run on your own key while Grove is open in a browser tab. A missed one runs as soon as you open Grove again.' : 'They run while the Grove engine is on. A missed one runs as soon as it starts again.'}</p><ul className="list">{state.routines.length ? state.routines.map(x => <Row key={x.id} x={x} />) : <li className="empty">No routines yet. Pick one of the examples to start.</li>}</ul></div></div></>;
}
