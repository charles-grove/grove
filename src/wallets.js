// Finds every wallet in this browser (EIP-6963 for EVM wallets, Wallet Standard for Solana) and lets the person pick one.
const found = new Map(), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); let draw = () => {};
const add = w => { if (!found.has(w.id)) { found.set(w.id, w); draw(); } };
const said = (e, none) => new Error(e?.code === 4001 || /reject|cancel|denied/i.test(e?.message ?? '') ? 'You cancelled in the wallet.' : e?.message || none);

addEventListener('eip6963:announceProvider', e => { const { info, provider } = e.detail ?? {}; if (info?.name && provider?.request) add({ id: 'evm:' + (info.rdns || info.uuid), kind: 'evm', name: info.name, icon: info.icon, provider }); });
dispatchEvent(new Event('eip6963:requestProvider'));
const standard = Object.freeze({ register: (...all) => { for (const w of all) if (w.chains?.some(c => c.startsWith('solana:')) && w.features?.['standard:connect'] && w.features['solana:signMessage']) add({ id: 'sol:' + w.name, kind: 'sol', name: w.name, icon: w.icon, wallet: w }); return () => {}; } });
addEventListener('wallet-standard:register-wallet', e => e.detail?.(standard));
dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: standard }));

/** Older wallets only leave window.ethereum behind. */
const list = kind => { const a = [...found.values()]; if (window.ethereum?.request && !a.some(w => w.kind === 'evm')) a.unshift({ id: 'evm:browser', kind: 'evm', name: window.ethereum.isMetaMask ? 'MetaMask' : 'Browser wallet', provider: window.ethereum }); return a.filter(w => !kind || w.kind === kind); };

/** Asks the wallet for its address, and the network it is on. */
export async function open(w) {
  try {
    if (w.kind === 'sol') { const { accounts } = await w.wallet.features['standard:connect'].connect(), account = accounts.find(a => a.chains?.some(c => c.startsWith('solana:'))) ?? accounts[0]; if (!account) throw new Error('Unlock your wallet first.'); return { w, account, from: account.address }; }
    const [from] = await w.provider.request({ method: 'eth_requestAccounts' }); if (!from) throw new Error('Unlock your wallet first.');
    return { w, from, chain: parseInt(await w.provider.request({ method: 'eth_chainId' }), 16) };
  } catch (e) { throw said(e, 'The wallet did not answer.'); }
}
const hex = b => '0x' + [...b].map(x => x.toString(16).padStart(2, '0')).join('');
export async function sign({ w, from, account }, message) {
  const bytes = new TextEncoder().encode(message);
  try { return w.kind === 'sol' ? hex((await w.wallet.features['solana:signMessage'].signMessage({ account, message: bytes }))[0].signature) : await w.provider.request({ method: 'personal_sign', params: [hex(bytes), from] }); } catch (e) { throw said(e, 'The wallet refused to sign.'); }
}

/** The wallet used last time, or the only one there is. */
export const usual = kind => { const a = list(kind); return a.find(w => w.id === localStorage.getItem('grove-wallet')) ?? (a.length === 1 ? a[0] : null); };

/** Opens the picker. `use` runs with the chosen wallet; the picker closes when it succeeds. Resolves to what `use` returned, or null. */
export function pick({ kind, title = 'Connect a wallet', text = 'It is free. You sign a message, and no transaction is sent.', skip = 'Cancel', use }) {
  const d = document.createElement('dialog'), here = location.origin + '/app.html?connect', q = encodeURIComponent, phone = matchMedia('(pointer:coarse)').matches; d.className = 'wallets'; d.setAttribute('aria-labelledby', 'wt'); let busy, out = null;
  const get = phone ? [['MetaMask', `https://metamask.app.link/dapp/${location.host}/app.html?connect`], ['Phantom', `https://phantom.app/ul/browse/${q(here)}?ref=${q(location.origin)}`], ['Coinbase Wallet', `https://go.cb-w.com/dapp?cb_url=${q(here)}`], ['Trust Wallet', `https://link.trustwallet.com/open_url?coin_id=60&url=${q(here)}`]] : [['MetaMask', 'https://metamask.io/download'], ['Phantom', 'https://phantom.com/download'], ['Rabby', 'https://rabby.io']];
  d.innerHTML = `<h2 id="wt">${esc(title)}</h2><p>${esc(text)}</p><ul></ul><p class="bad" role="alert"></p><button class="btn" data-skip>${esc(skip)}</button>`;
  draw = () => {
    const a = list(kind); d.querySelector('ul').innerHTML = a.length ? a.map(w => `<li><button data-w="${esc(w.id)}"${busy ? ' disabled' : ''}>${/^data:image\//.test(w.icon ?? '') ? `<img src="${esc(w.icon)}" alt="">` : `<i aria-hidden="true">${esc(w.name[0])}</i>`}<b>${esc(w.name)}</b><span>${busy === w.id ? 'Check your wallet' : w.kind === 'sol' ? 'Solana' : 'Any EVM network'}</span></button></li>`).join('')
      : `<li class="none">${phone ? 'Open Grove inside your wallet app:' : 'No wallet found in this browser. Install one, then reload this page:'}</li>` + get.map(([n, u]) => `<li><a href="${esc(u)}"${phone ? '' : ' target="_blank" rel="noopener"'}><i aria-hidden="true">${n[0]}</i><b>${n}</b><span>${phone ? 'Open app' : 'Get it'}</span></a></li>`).join('');
  };
  d.addEventListener('click', async e => {
    if (e.target.closest('[data-skip]')) return d.close(); const b = e.target.closest('[data-w]'); if (!b || busy) return; const w = list(kind).find(x => x.id === b.dataset.w), say = d.querySelector('[role=alert]'); busy = w.id; say.textContent = ''; draw();
    try { out = await use(await open(w)); localStorage.setItem('grove-wallet', w.id); d.close(); } catch (x) { say.textContent = x.shortMessage ?? x.message; } finally { busy = null; if (d.open) { draw(); [...d.querySelectorAll('[data-w]')].find(x => x.dataset.w === w.id)?.focus(); } }
  });
  document.body.append(d); draw(); d.showModal(); dispatchEvent(new Event('eip6963:requestProvider'));
  return new Promise(r => d.addEventListener('close', () => { draw = () => {}; d.remove(); r(out); }));
}
