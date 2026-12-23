// Finds every wallet in this browser (EIP-6963 for EVM wallets, Wallet Standard for Solana), and knows where to get the others.
import { set } from './store';
import type { Account, Picker, Wallet } from './types';

const found = new Map<string, Wallet>(), subs = new Set<() => void>(), browser = typeof window !== 'undefined'; let shown: Wallet[] = [];
const said = (e: any, none: string) => new Error(e?.code === 4001 || /reject|cancel|denied/i.test(e?.message ?? '') ? 'You cancelled in the wallet.' : e?.message || none);
const sort = () => { const a = [...found.values()]; if (browser && window.ethereum?.request && !a.some(w => w.kind === 'evm')) a.unshift({ id: 'evm:browser', kind: 'evm', name: window.ethereum.isMetaMask ? 'MetaMask' : 'Browser wallet', provider: window.ethereum }); return a.sort((x, y) => x.kind === y.kind ? 0 : x.kind === 'evm' ? -1 : 1); }; // older wallets only leave window.ethereum behind
const add = (w: Wallet) => { if (!found.has(w.id)) { found.set(w.id, w); shown = sort(); subs.forEach(f => f()); } };
export const watch = (f: () => void) => { subs.add(f); return () => subs.delete(f); }, here = () => shown, look = () => { shown = sort(); dispatchEvent(new Event('eip6963:requestProvider')); };

if (browser) {
  addEventListener('eip6963:announceProvider', (e: CustomEvent) => { const { info, provider } = e.detail ?? {}; if (info?.name && provider?.request) add({ id: 'evm:' + (info.rdns || info.uuid), kind: 'evm', name: info.name, icon: info.icon, provider }); });
  const standard = Object.freeze({ register: (...all: any[]) => { for (const w of all) if (w.chains?.some((c: string) => c.startsWith('solana:')) && w.features?.['standard:connect'] && w.features['solana:signMessage']) add({ id: 'sol:' + w.name, kind: 'sol', name: w.name, icon: w.icon, wallet: w }); return () => {}; } });
  addEventListener('wallet-standard:register-wallet', (e: CustomEvent) => e.detail?.(standard));
  dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: standard })); look();
}

const q = encodeURIComponent, B = '/img/wallets/';
/** Known wallets: logo, name, what it signs for, where to get it, and how a phone opens Grove inside it (only where the wallet documents a link for that). */
type AppLink = (url: string, host: string, origin: string) => string;
export interface Known { id: string; name: string; kind: Wallet['kind'] | 'both'; url: string; app?: AppLink; icon: string }
const LIST: [string, string, Known['kind'], string, AppLink?][] = [
  ['metamask', 'MetaMask', 'evm', 'https://metamask.io/download', (u, h) => `https://metamask.app.link/dapp/${h}/app?connect`],
  ['phantom', 'Phantom', 'both', 'https://phantom.com/download', (u, h, o) => `https://phantom.app/ul/browse/${q(u)}?ref=${q(o)}`],
  ['robinhood', 'Robinhood Wallet', 'evm', 'https://robinhood.com/us/en/crypto/wallet/'],
  ['rabby', 'Rabby', 'evm', 'https://rabby.io'],
  ['coinbase', 'Coinbase Wallet', 'evm', 'https://www.coinbase.com/wallet/downloads', u => `https://go.cb-w.com/dapp?cb_url=${q(u)}`],
  ['trust', 'Trust Wallet', 'evm', 'https://trustwallet.com/download', u => `https://link.trustwallet.com/open_url?coin_id=60&url=${q(u)}`],
  ['okx', 'OKX Wallet', 'both', 'https://web3.okx.com/download', u => `https://web3.okx.com/download?deeplink=${q('okx://wallet/dapp/url?dappUrl=' + q(u))}`],
  ['binance', 'Binance Wallet', 'evm', 'https://www.binance.com/en/binancewallet'],
  ['bitget', 'Bitget Wallet', 'both', 'https://web3.bitget.com/en/wallet-download'],
  ['rainbow', 'Rainbow', 'evm', 'https://rainbow.me/download'],
  ['uniswap', 'Uniswap Wallet', 'evm', 'https://wallet.uniswap.org'],
  ['zerion', 'Zerion', 'evm', 'https://zerion.io/download'],
  ['solflare', 'Solflare', 'sol', 'https://solflare.com/download', (u, h, o) => `https://solflare.com/ul/v1/browse/${q(u)}?ref=${q(o)}`],
  ['backpack', 'Backpack', 'both', 'https://backpack.app/download', (u, h, o) => `https://backpack.app/ul/v1/browse/${q(u)}?ref=${q(o)}`],
  ['jupiter', 'Jupiter', 'sol', 'https://jup.ag/mobile'],
  ['brave', 'Brave Wallet', 'both', 'https://brave.com/wallet/'],
  ['exodus', 'Exodus', 'both', 'https://www.exodus.com/download/'],
  ['safepal', 'SafePal', 'evm', 'https://www.safepal.com/en/download'],
  ['tokenpocket', 'TokenPocket', 'evm', 'https://www.tokenpocket.pro/en/download/app'],
  ['imtoken', 'imToken', 'evm', 'https://token.im/download'],
  ['coin98', 'Coin98', 'evm', 'https://coin98.com/wallet'],
  ['enkrypt', 'Enkrypt', 'evm', 'https://www.enkrypt.com'],
];
export const KNOWN: Known[] = LIST.map(([id, name, kind, url, app]) => ({ id, name, kind, url, app, icon: `${B}${id}.svg` }));
const plain = (s: string) => s.toLowerCase().replace(/wallet|[^a-z0-9]/g, '');
export const known = (name: string) => KNOWN.find(k => plain(k.name) === plain(name));

/** Asks the wallet for its address, and the network it is on. */
export async function open(w: Wallet): Promise<Account> {
  try {
    if (w.kind === 'sol') { const { accounts } = await w.wallet.features['standard:connect'].connect(), account = accounts.find((a: any) => a.chains?.some((c: string) => c.startsWith('solana:'))) ?? accounts[0]; if (!account) throw new Error('Unlock your wallet first.'); return { w, account, from: account.address }; }
    const [from] = await w.provider.request({ method: 'eth_requestAccounts' }); if (!from) throw new Error('Unlock your wallet first.');
    return { w, from, chain: parseInt(await w.provider.request({ method: 'eth_chainId' }), 16) };
  } catch (e) { throw said(e, 'The wallet did not answer.'); }
}
const hex = (b: Uint8Array) => '0x' + [...b].map(x => x.toString(16).padStart(2, '0')).join('');
export async function sign({ w, from, account }: Account, message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message);
  try { return w.kind === 'sol' ? hex((await w.wallet.features['solana:signMessage'].signMessage({ account, message: bytes }))[0].signature) : await w.provider.request({ method: 'personal_sign', params: [hex(bytes), from] }); } catch (e) { throw said(e, 'The wallet refused to sign.'); }
}

/** The wallet used last time, or the only one there is. */
export const usual = (kind?: Wallet['kind']) => { look(); const a = shown.filter(w => !kind || w.kind === kind); return a.find(w => w.id === localStorage.getItem('grove-wallet')) ?? (a.length === 1 ? a[0] : null); };

/** Opens the picker. `use` runs with the chosen wallet; the picker closes when it succeeds. Resolves to what `use` returned, or null. */
export const pick = (o: Partial<Picker> & Pick<Picker, 'use'>): Promise<unknown> => { look(); return new Promise(done => set({ picker: { title: 'Connect a wallet', text: 'It is free. You sign a message, and no transaction is sent.', skip: 'Cancel', ...o, done: (r: unknown) => { set({ picker: null }); done(r ?? null); } } })); };
