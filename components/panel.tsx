'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';

async function call(path: string, body?: object) {
  const r = await fetch('/api/admin' + path, body ? { method: 'POST', headers: { 'x-grove': '1' }, body: JSON.stringify(body) } : {}).catch(() => { throw new Error('Cannot reach the server.'); });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw new Error(d?.error ?? 'Cannot reach the server.'); return d;
}
const FOUND: Record<string, ReactNode> = {
  seal: <><b>This is Grove's seal contract, not a token.</b> Do not publish it as the CA.</>,
  none: <><b>There is no contract at this address on Robinhood Chain.</b> Check that you copied the token address and not a wallet.</>,
  other: <><b>There is a contract here, but it does not look like a token.</b> Check the address again.</>,
  offline: 'Robinhood Chain did not answer, so this address was not checked. Compare it yourself before publishing.',
};

type Data = { in: boolean; on: boolean; ca: string; log: { ca: string; at: number }[] }; type Found = { state: string; ca: string; name?: string; symbol?: string };
/** The owner's panel. It does one thing: publish the token's contract address on the front page. */
export default function Panel() {
  const [d, setD] = useState<Data | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [note, setNote] = useState(''), [at, setAt] = useState(''), [password, setPassword] = useState(''), [found, setFound] = useState<Found | null>(null), [sure, setSure] = useState(false), pw = useRef<HTMLInputElement>(null), pub = useRef<HTMLButtonElement>(null);
  useEffect(() => { call('').then(setD, e => setError(e.message)); }, []);
  useEffect(() => { if (found) pub.current?.focus(); }, [found]);
  const act = (fn: () => Promise<unknown>) => async (e?: { preventDefault(): void }) => { e?.preventDefault(); setBusy(true); setError(''); try { await fn(); } catch (x) { setError(x.message); } finally { setBusy(false); } };
  const publish = (ca: string, text: string) => act(async () => { setD(await call('/ca', { ca })); setNote(text); setAt(''); setFound(null); setSure(false); });
  const say = <p className="bad" id="say" role="alert">{error}</p>;

  if (!d) return error ? say : <p>Loading</p>;
  if (!d.in) return d.on ? <><h1>Admin</h1><p>Publish the token's contract address on the front page.</p>
    <form id="f" onSubmit={act(async () => { try { setD(await call('/login', { password })); setNote(''); } catch (x) { pw.current?.focus(); throw x; } finally { setPassword(''); } })}><label htmlFor="p">Password</label><input id="p" ref={pw} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><div className="row"><button className="go" disabled={busy}>Sign in</button></div></form>{say}</>
    : <><h1>The panel is off</h1><p>Set GROVE_ADMIN_PASSWORD on the server, then restart Grove.</p></>;

  const token = found?.state === 'token';
  return <><h1>Contract address</h1><p>This is what people see and copy on the front page.</p>
    <h2>On the site now</h2><div className="now">{d.ca ? <span className="mono">{d.ca}</span> : 'Nothing yet. The bar says "Will be posted here at launch".'}</div>{note && <p className="ok">{note}</p>}
    <form id="f" onSubmit={act(async () => { setFound(await call('/check', { ca: at })); })}><label htmlFor="a">{d.ca ? 'New address' : 'Address'}</label><input id="a" className="mono" autoComplete="off" spellCheck="false" placeholder="0x…" required value={at} onChange={e => { setAt(e.target.value); setFound(null); setError(''); }} /><div className="row"><button className="go" disabled={busy}>Check it</button></div></form>{say}
    <div id="c">{found && <>{token ? <p className="ok">Found on Robinhood Chain: <b>{found.name} ({found.symbol})</b>. Check that this is your token.</p> : <p className="warn">{FOUND[found.state]}</p>}
      <p className="mono" style={{ marginTop: 14 }}>{found.ca}</p><div className="row"><button className={token ? 'go' : ''} id="pub" ref={pub} type="button" disabled={busy} onClick={publish(found.ca, 'Published. It is on the front page now.')}>{token ? 'Publish on the site' : 'Publish anyway'}</button></div></>}</div>
    {d.log.length > 0 && <><h2>History</h2><ul>{d.log.map((x, i) => <li key={i}><span className="mono">{x.ca || 'Removed'}</span><br /><small>{new Date(x.at).toLocaleString()}</small></li>)}</ul></>}
    <div className="row">{d.ca && <button id="rm" type="button" disabled={busy} onClick={sure ? publish('', 'Taken off the site.') : () => setSure(true)}>{sure ? 'Yes, take it off' : 'Take it off the site'}</button>}<button id="out" type="button" disabled={busy} onClick={act(async () => setD(await call('/logout', {})))}>Sign out</button></div></>;
}
