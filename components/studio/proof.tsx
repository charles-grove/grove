'use client';
import { type ReactNode, useState } from 'react';
import { concat, createPublicClient, encodeFunctionData, type Hex, http } from 'viem';
import contractFile from '@/shared/contract.json';
import { ABI, CHAINS, FACTORY, inspect, SALT } from '@/shared/proof.js';
import { call, refresh } from '@/lib/engine';
import { get, toast, useGrove } from '@/lib/store';
import type { Account, Contract, Proof as Data } from '@/lib/types';
import { open, pick, usual } from '@/lib/wallets';
import { plural, save, short, when } from '@/lib/words';
import { Act, Copy, Down, Title, useData } from './ui';

const chainOf = (id: number) => { const now = get().state.chain, c = CHAINS[id] ?? (now.id === id && now); if (!c) throw new Error('This file names a chain Grove does not know.'); return c; };
const reader = (id: number) => createPublicClient({ transport: http(chainOf(id).rpc) });
function Explorer({ chain, kind, value }: { chain: number; kind: 'address' | 'tx'; value: string }) { const e = (CHAINS[chain] ?? get().state.chain).explorer, text = short(String(value)); return e && /^0x[0-9a-f]+$/i.test(value) ? <a className="mono" href={`${e}/${kind}/${value}`} target="_blank" rel="noopener">{text}</a> : <span className="mono">{text}</span>; }

/** The EVM wallet that pays, moved to the right network. Asks which wallet when there are several. */
async function payer() {
  const c = get().state.chain, hex = '0x' + c.id.toString(16), known = usual('evm'), a = (known ? await open(known) : await pick({ kind: 'evm', title: 'Choose a wallet to pay with', text: `Seals go on ${c.name}. Grove switches your wallet to it and shows the fee before anything is sent.`, use: (x: Account) => x })) as Account;
  if (!a) throw new Error('No wallet chosen. Nothing was sent.'); const w = a.w.provider, on = async () => parseInt(await w.request({ method: 'eth_chainId' }), 16) === c.id;
  if (!await on()) try { await w.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex }] }); } catch (e) { if (e.code !== 4902) throw new Error(`Switch your wallet to ${c.name} first.`); await w.request({ method: 'wallet_addEthereumChain', params: [{ chainId: hex, chainName: c.name, rpcUrls: [c.rpc], blockExplorerUrls: [c.explorer], nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } }] }); }
  if (!await on()) throw new Error(`Your wallet is not on ${c.name}. Nothing was sent.`);
  return (tx: object): Promise<Hex> => w.request({ method: 'eth_sendTransaction', params: [{ from: a.from, ...tx }] }).catch(e => { throw new Error(e.code === 4001 ? 'You cancelled in the wallet. Nothing was sent.' : e.message ?? 'The wallet refused the transaction.'); });
}

function Checker() {
  const [lines, setLines] = useState<[boolean | null, ReactNode][]>([]);
  const check = async (raw: string) => {
    const all: typeof lines = [], line = (ok: boolean | null, t: ReactNode) => { all.push([ok, t]); setLines([...all]); return ok; }, bad = () => { line(false, <b>This proof is not valid.</b>); }; let f, r; setLines([]);
    try { f = JSON.parse(raw); r = inspect(f); } catch { line(false, 'This is not a Grove proof file.'); return; }
    let ok = line(r.output, r.output ? 'The text matches the receipt' : 'The text was changed after the receipt was made'); if (r.input !== null) ok = line(r.input, r.input ? 'The input matches the receipt' : 'The input was changed') && ok;
    if (!f.seal) { line(null, 'Not sealed on chain yet, so there is no independent proof of time'); return; } ok = line(r.batch, r.batch ? 'The receipt belongs to the sealed batch' : 'The receipt does not belong to this batch') && ok; if (!ok) return bad();
    try {
      const c = reader(f.seal.chain), real = (await c.getCode({ address: f.seal.contract }))?.toLowerCase() === contractFile.runtime.toLowerCase(); if (!line(real, real ? 'The address holds the real Grove contract' : 'That address is not the Grove contract')) return bad();
      const at = Number(await c.readContract({ address: f.seal.contract, abi: ABI, functionName: 'sealedAt', args: [f.seal.by, f.seal.root, r.leaf as Hex, f.seal.proof] } as any)); if (!line(!!at, at ? <>Sealed {when(at * 1000)} by <Explorer chain={f.seal.chain} kind="address" value={f.seal.by} /></> : 'The chain has no record of this seal')) return bad();
      line(true, <b className="good">This proof is valid.</b>);
    } catch (e) { line(null, `Could not read the chain: ${e.shortMessage ?? e.message}`); }
  };
  return <><h2>Check a proof</h2><p className="small">Works for anyone. The check runs in this browser and reads the chain directly.</p><label className="drop">Choose a proof file<input style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} type="file" id="pf" accept=".json" onChange={async e => { const box = e.target, t = await box.files[0]?.text(); box.value = ''; if (t) check(t); }} /></label><ul className="checks" id="ck" aria-live="polite">{lines.map(([ok, t], i) => <li key={i} className={ok === null ? 'na' : ok ? '' : 'no'}>{t}</li>)}</ul></>;
}

export default function Proof() {
  const { state } = useGrove(), [d, again, error] = useData('proof', () => Promise.all([call('GET', '/proof'), call('GET', '/contract')]) as Promise<[Data, Contract]>), [step, say] = useState('');
  if (!d) return error && <Down message={error} />;
  const [D, C] = d, real = D.chain.id === 4663, cost = Number(C.cost).toFixed(8), other = D.seals.find(s => !s.sealed_at && s.chain !== D.chain.id), waiting = D.seals.find(s => !s.sealed_at && s.chain === D.chain.id), pending = waiting && localStorage.getItem('tx:' + waiting.id), sealed = D.seals.filter(s => s.sealed_at);
  const seal = async (fresh?: boolean) => { try { const { seal: s } = await call('POST', '/seals'), key = 'tx:' + s.id; let tx = fresh ? null : localStorage.getItem(key); if (!tx) { say('Confirm in your wallet'); tx = await (await payer())({ to: s.contract, data: encodeFunctionData({ abi: ABI, functionName: 'seal', args: [s.root, s.count] } as any) }); localStorage.setItem(key, tx); } say('Waiting for the chain'); await call('POST', `/seals/${s.id}/confirm`, { tx }); localStorage.removeItem(key); toast('Sealed on chain'); } finally { say(''); await again(); } };
  const undo = async () => { if (pending && !confirm('A transaction was already sent for this batch. If it went through, the seal stays on chain but these receipts will need a new one. Cancel anyway?')) return; await call('DELETE', '/seals/' + waiting.id); localStorage.removeItem('tx:' + waiting.id); await again(); };
  const deploy = async () => {
    const key = 'deploy:' + D.chain.id;
    try { let tx = localStorage.getItem(key) as Hex; if (!tx) { if (real && !confirm(`This is the live network. It uses about ${cost} real ETH and cannot be undone. Continue?`)) return; say('Confirm in your wallet'); tx = await (await payer())({ to: FACTORY, data: concat([SALT as Hex, contractFile.bytecode as Hex]) }); localStorage.setItem(key, tx); } say('Waiting for the chain'); await reader(D.chain.id).waitForTransactionReceipt({ hash: tx, timeout: 90000 }); for (let i = 0; ; i++) { if ((await call('GET', '/contract')).state === 'live') break; if (i > 5) throw new Error('The transaction did not put the contract on chain. Open it in your wallet to see why, then try again.'); await new Promise(r => setTimeout(r, 1500)); } toast('The contract is live'); }
    finally { localStorage.removeItem(key); say(''); await again(); }
  };
  return <><Title lead="Every accepted answer gets a receipt. Seal your receipts and Robinhood Chain records who sealed them and when. Only a fingerprint goes public, never your text.">Work you accepted. <em>Proof you can show.</em></Title>
    <div className="net" role="group" aria-label="Network">{state.chains.map(c => <Act key={c.id} className="" data-net={c.id} aria-pressed={c.id === D.chain.id} onAct={async () => { localStorage.setItem('grove-chain', String(c.id)); await refresh(); await again(); }}><b>{c.id === 4663 ? 'Live network' : 'Practice network'}</b><span className="small">{c.name}, {c.id === 4663 ? 'real ETH' : 'free test ETH'}</span></Act>)}</div>
    <div className="two"><div><h2>{D.open || !waiting ? `${plural(D.open, 'receipt')} waiting to be sealed` : `A batch of ${waiting.count} is waiting for your wallet`}</h2><p className="small" style={{ margin: '6px 0 16px' }}>One transaction seals them all. You pay only the network fee, in {real ? 'real' : 'test'} ETH on {D.chain.name}.{other && ` Another batch of ${other.count} is waiting on ${CHAINS[other.chain]?.name ?? 'another network'}.`}</p>
      {C.state === 'live' ? <><div className="row"><Act className="btn go" id="seal" disabled={!D.open && !waiting} onAct={() => seal()}>{pending ? 'Finish checking the last transaction' : 'Seal with my wallet'}</Act>{pending && <Act id="retry" onAct={() => seal(true)}>Send it again</Act>}{waiting && <Act className="link" id="undo" onAct={undo}>Cancel this batch</Act>}</div><p className="small" style={{ marginTop: 12 }}>Contract <Explorer chain={D.chain.id} kind="address" value={C.address} /> <Copy className="link" id="cc" text={C.address}>Copy address</Copy></p></>
        : C.state === 'offline' ? <p className="bad">Could not reach {D.chain.name}. Your receipts are safe. <Act className="link" id="again" onAct={again}>Try again</Act></p>
        : <div className="judge"><b>The contract is not on {D.chain.name} yet.</b><p>One person puts it there once, then it works for everyone. It has no owner, holds no money and cannot be changed later.</p><p className="small">Fee: about {cost.replace(/0+$/, '')} {real ? 'ETH' : 'test ETH'}. It will live at <span className="mono">{C.address}</span></p><div className="row"><Act className="btn go" id="deploy" onAct={deploy}>Put the contract on chain</Act></div></div>}{step && <p className="step" id="ps">{step}</p>}
      <hr /><h2>Receipts</h2><ul className="list">{D.runs.length ? D.runs.map(r => <li key={r.id}><span><b>{state.tools.find(t => t.id === r.tool)?.name ?? 'Deleted tool'}</b><br /><span className="small">{when(r.at)}, {r.model}, version {r.v}{r.edited && ', edited by you'}</span></span><span className={`small ${r.sealed ? 'good' : ''}`}>{r.sealed ? 'Sealed' : 'Not sealed'}</span><Act className="link" data-p={r.id} onAct={async () => save(`grove-proof-${r.id.slice(0, 8)}.json`, JSON.stringify(await call('GET', `/runs/${r.id}/proof`), null, 2))}>Download</Act></li>) : <li className="empty">No receipts yet. Accept an answer in Studio.</li>}</ul>
      <h2 style={{ marginTop: 28 }}>Seals</h2><ul className="list">{sealed.length ? sealed.map(s => <li key={s.id}><span>{plural(s.count, 'receipt')} by <Explorer chain={s.chain} kind="address" value={s.by} /><br /><span className="small">{when(s.sealed_at)}</span></span><Explorer chain={s.chain} kind="tx" value={s.tx} /></li>) : <li className="empty">Nothing sealed yet.</li>}</ul></div>
      <div><Checker /><hr /><h3>What a proof shows</h3><p className="small">This wallet had this exact text no later than that time, and accepted it in Grove. It does not show that the answer is correct. The model name is recorded by Grove, not signed by the AI provider. The proof file contains your full text, so share it with care.</p></div></div></>;
}
