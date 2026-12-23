'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useGrove } from '@/lib/store';
import type { Picker, Wallet } from '@/lib/types';
import { here, KNOWN, known, open, watch } from '@/lib/wallets';

const NONE: Wallet[] = [], NET = { evm: 'Any EVM network', sol: 'Solana', both: 'EVM and Solana' };
const safe = (icon?: string) => icon && /^data:image\//.test(icon) ? icon : undefined;

function Dialog({ kind, title, text, skip, use, done }: Picker) {
  const box = useRef<HTMLDialogElement>(null), [busy, setBusy] = useState(''), [error, setError] = useState(''), all = useSyncExternalStore(watch, here, () => NONE), out = useRef<unknown>(null);
  const found = all.filter(w => !kind || w.kind === kind), taken = new Set(found.map(w => known(w.name)?.id)), rest = KNOWN.filter(k => !taken.has(k.id) && (!kind || k.kind === kind || k.kind === 'both')), phone = matchMedia('(pointer:coarse)').matches, url = location.origin + '/app?connect';
  useEffect(() => { if (!box.current.open) box.current.showModal(); }, []);
  const choose = async (w: Wallet) => {
    if (busy) return; setBusy(w.id); setError('');
    try { out.current = await use(await open(w)); localStorage.setItem('grove-wallet', w.id); box.current?.close(); } catch (x) { setError(x.shortMessage ?? x.message); } finally { setBusy(''); }
  };
  return <dialog ref={box} className="wallets" aria-labelledby="wt" onClose={() => done(out.current)}>
    <h2 id="wt">{title}</h2><p>{text}</p>
    {found.length > 0 && <><h3>In this browser</h3><ul>{found.map(w => <li key={w.id}><button data-w={w.id} aria-disabled={!!busy} onClick={() => choose(w)}><img src={safe(w.icon) ?? known(w.name)?.icon ?? '/logo.svg'} alt="" /><b>{w.name}</b><span>{busy === w.id ? 'Check your wallet' : NET[w.kind]}</span></button></li>)}</ul></>}
    <p className="bad" role="alert">{error}</p>
    <h3>{found.length ? 'Other wallets' : phone ? 'Open Grove inside your wallet app' : 'No wallet found in this browser yet'}</h3>
    {!found.length && !phone && <p className="small">Install one, then reload this page. Any wallet that works with Ethereum or Solana sites will show up here by itself.</p>}
    <ul className="more">{rest.map(k => { const app = phone && k.app; return <li key={k.id}><a href={app ? app(url, location.host, location.origin) : k.url} {...(!app && { target: '_blank', rel: 'noopener' })}><img src={k.icon} alt="" loading="lazy" /><b>{k.name}</b><span>{app ? 'Open app' : 'Get it'}</span></a></li>; })}</ul>
    <button className="btn" data-skip onClick={() => box.current.close()}>{skip}</button>
  </dialog>;
}
export default function WalletPicker() { const { picker } = useGrove(); return picker && <Dialog {...picker} />; }
