'use client';
import { useEffect, useRef, useState } from 'react';
import { call, forget, refresh, signInWallet, stored } from '@/lib/engine';
import { get, toast, useGrove } from '@/lib/store';
import { plural, save, who } from '@/lib/words';
import { Act, Form, Submit, Title } from './ui';

function KeyForm() {
  const { state } = useGrove(), had = stored('grove-key'), [key, setKey] = useState(''), [remember, setRemember] = useState(() => !!localStorage.getItem('grove-key') || !had), [model, setModel] = useState(() => localStorage.getItem('grove-model') ?? 'claude-opus-5-6'), [note, setNote] = useState<{ text: string; kind?: string }>({ text: '' });
  const test = async () => {
    forget(); (remember ? localStorage : sessionStorage).setItem('grove-key', key.trim() || had); localStorage.setItem('grove-model', model); setNote({ text: 'Testing' });
    try { await refresh(); const { ai } = get().state; if (!ai.ok) throw new Error(ai.message); setKey(''); setNote({ text: 'Your key works.', kind: 'good' }); } catch (e) { setNote({ text: e.message, kind: 'bad' }); if (/look like/.test(e.message)) forget(); }
  };
  return <div><h2>AI key</h2><p className="small">{had ? `Using your key ending in ${had.slice(-4)}. The AI provider bills you directly.` : 'Use your own Claude API key. The AI provider bills you directly.'}</p>
    <Form id="kf" onAct={test}><label htmlFor="kk">Claude API key</label><input type="password" id="kk" autoComplete="off" spellCheck={false} placeholder="sk-ant-..." required={!had} value={key} onChange={e => setKey(e.target.value)} /><label className="switch"><input type="checkbox" id="rem" checked={remember} onChange={e => setRemember(e.target.checked)} />Remember on this device</label><label htmlFor="md">Model</label><select id="md" value={model} onChange={e => setModel(e.target.value)}>{Object.entries(state.models).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select><div className="row"><Submit>Save and test</Submit>{had && <Act className="link" id="kd" onAct={async () => { forget(); await refresh(); setNote({ text: '' }); toast('Your key was removed from this browser'); }}>Remove my key</Act>}</div></Form><p id="kr" role="status" className={note.kind} style={{ marginTop: 12 }}>{note.text}</p>
    <p className="small" style={{ marginTop: 14 }}>The key is kept in this browser and never written to Grove's database. Anyone who can use this browser profile could read it, so do not save it on a shared computer.</p></div>;
}

const EMPTY = { name: '', kind: 'http', url: '', token: '', command: '', env: '' };
function Apps() {
  const { state } = useGrove(), [f, setF] = useState(EMPTY), [join, setJoin] = useState<{ name: string; signin: string } | null>(null), link = useRef<HTMLAnchorElement>(null), count = state.mcps.length, before = useRef(count), field = (k: keyof typeof EMPTY) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  useEffect(() => { if (!join) return; link.current.focus(); const back = () => refresh(); addEventListener('focus', back); return () => removeEventListener('focus', back); }, [join]);
  useEffect(() => { if (join && count > before.current) { setJoin(null); toast('Connected'); } before.current = count; }, [count]);
  if (!state.local) return <div><h2>Connected apps (MCP)</h2><p>Available when Grove runs on your own computer.</p></div>;
  const connect = async () => { toast('Connecting'); const j = await call('POST', '/mcps', f); setF({ ...EMPTY, kind: f.kind }); if (j.signin) return setJoin(j); await refresh(); toast('Connected'); };
  return <div><h2>Connected apps (MCP)</h2><p className="small">Give the assistant tools from other services. It asks before using each one, unless you allow it.</p>
    <ul className="list">{count ? state.mcps.map(m => <li key={m.id}><details><summary><b>{m.name}</b> <span className="small">{plural(m.tools.length, 'tool')}</span></summary><p className="mono small">{m.where}</p>{m.tools.map(t => <label key={t.name} className="switch" title={t.about}><input type="checkbox" data-m={m.id} data-n={t.name} checked={t.always} onChange={e => call('POST', `/mcps/${m.id}/allow`, { tool: t.name, on: e.target.checked }).then(refresh, x => toast(x.message))} />Always allow {t.name}</label>)}</details><Act className="link" data-r={m.id} onAct={async () => { await call('DELETE', '/mcps/' + m.id); await refresh(); }}>Disconnect</Act></li>) : <li className="empty">Nothing connected yet.</li>}</ul>
    <Form id="mf" onAct={connect}><label htmlFor="mn">Name</label><input type="text" id="mn" required maxLength={40} placeholder="GitHub" {...field('name')} /><label htmlFor="mk2">How does it connect?</label><select id="mk2" {...field('kind')}><option value="http">Web address</option><option value="command">Program on this computer</option></select>
      {f.kind === 'http' ? <div id="http"><label htmlFor="mu">Address</label><input type="text" id="mu" placeholder="https://example.com/mcp" {...field('url')} /><label htmlFor="mt">Access token (leave empty to sign in instead)</label><input type="password" id="mt" autoComplete="off" {...field('token')} /></div>
        : <div id="command"><label htmlFor="mc">Command</label><input type="text" id="mc" placeholder="npx -y some-mcp-server" {...field('command')} /><label htmlFor="me">Secrets, one NAME=value per line (if needed)</label><textarea id="me" style={{ minHeight: 70 }} autoComplete="off" spellCheck={false} {...field('env')} /><p className="small bad" style={{ marginTop: 8 }}>This starts a program with full access to your computer. Only use one you trust.</p></div>}<div className="row"><Submit>Connect</Submit></div></Form>
    <div id="mj" aria-live="polite">{join && <div className="judge"><b>{join.name} wants you to sign in.</b><p className="small">You sign in on {new URL(join.signin).host}, not in Grove.</p><a ref={link} className="btn go" href={join.signin} target="_blank" rel="noopener">Sign in</a></div>}</div><p className="small" style={{ marginTop: 12 }}>Tokens are stored in the Grove database on this computer, not encrypted.</p></div>;
}

export default function Settings() {
  const { state } = useGrove();
  const wipe = async () => { if (!confirm('Delete all your work, documents, lessons and receipts? This cannot be undone. Seals already on chain stay there.')) return; await call('DELETE', '/space'); location.reload(); };
  const out = async () => { if (!confirm('Sign out? Your AI key is removed from this browser too. Your wallet brings your work back.')) return; await call('POST', '/signout'); forget(); location.reload(); };
  return <><Title lead={state.local ? 'Grove runs on this computer. Your work stays here, except the text that goes to the AI and to apps you connect.' : 'Your key stays in this browser and is sent only with your own requests.'}>Your key. Your computer. <em>Your rules.</em></Title>
    <div className="two"><KeyForm /><Apps /></div>
    <hr /><h2>Your data</h2><div className="row"><Act className="link" id="export" onAct={async () => save('grove-data.json', JSON.stringify(await call('GET', '/export'), null, 2))}>Download my data</Act><Act className="link" id="wipe" onAct={wipe}>Delete my space</Act></div>
    <hr /><h2>Sign in with a wallet</h2><p className="small">Without a wallet, this space only opens in this browser. Link one to get back in from another browser{!state.local && ' or device'}. EVM wallets on any network and Solana wallets work. Signing is free and sends nothing on chain.</p><ul className="list">{state.wallets.map(a => <li key={a}><span className="mono">{who(a)}</span><Act className="link" data-uw={a} onAct={async () => { await call('DELETE', '/wallet/' + a); await refresh(); }}>Unlink</Act></li>)}</ul><div className="row"><Act id="lw" onAct={() => signInWallet()}>{state.wallets.length ? 'Link another wallet' : 'Link or sign in with a wallet'}</Act>{state.wallets.length > 0 && <Act className="link" id="so" onAct={out}>Sign out</Act>}</div></>;
}
