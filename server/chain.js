import { createPublicClient, http, parseAbi, parseEventLogs, formatUnits, formatEther, isHash, concat, decodeFunctionData, recoverMessageAddress } from 'viem';
import { CHAINS, ABI, FACTORY, SALT } from '../shared/proof.js';
import contract from '../shared/contract.json' with { type: 'json' };

const ERC20 = parseAbi(['event Transfer(address indexed from, address indexed to, uint256 value)', 'event Approval(address indexed owner, address indexed spender, uint256 value)', 'function symbol() view returns (string)', 'function name() view returns (string)', 'function totalSupply() view returns (uint256)', 'function decimals() view returns (uint8)']);
// Networks where smart wallets can sign in. Kept short on purpose: a network run by a stranger could approve anything.
const SMART = { 1: 'mainnet', 10: 'optimism', 56: 'bsc', 137: 'polygon', 8453: 'base', 42161: 'arbitrum', 43114: 'avalanche' };
const bad = m => Object.assign(new Error(m), { status: 400 });

export function createChain({ chainId = 46630, rpc } = {}) {
  const info = CHAINS[chainId] ?? { id: chainId, name: `Chain ${chainId}`, rpc, explorer: '' };
  const mk = url => createPublicClient({ transport: http(url, { timeout: 12000, retryCount: 1 }) });
  const client = mk(rpc || info.rpc), address = contract.address; let live;
  return {
    info,
    /** Looks on chain, so a contract anyone put there is found without any setup. */
    async contract() {
      if (live) return live;
      try {
        if ((await client.getCode({ address }))?.toLowerCase() === contract.runtime.toLowerCase()) return live = { state: 'live', address };
        const [gas, price] = await Promise.all([client.estimateGas({ account: '0x000000000000000000000000000000000000dEaD', to: FACTORY, data: concat([SALT, contract.bytecode]) }), client.getGasPrice()]);
        return { state: 'none', address, cost: formatEther(gas * price) };
      } catch { return { state: 'offline', address }; }
    },
    /** What sits at an address, so the owner can see a wrong contract address before publishing it. */
    async token(at) {
      if (at.toLowerCase() === address.toLowerCase()) return { state: 'seal' };
      try {
        if (!await client.getCode({ address: at })) return { state: 'none' };
        const [name, symbol, supply] = await Promise.all(['name', 'symbol', 'totalSupply'].map(functionName => client.readContract({ address: at, abi: ERC20, functionName }).catch(e => { if (e.name === 'ContractFunctionExecutionError' && !/HTTP|timed out|took too long/i.test(e.message)) return null; throw e; })));
        return typeof symbol === 'string' && supply != null ? { state: 'token', name: String(name ?? '').slice(0, 80), symbol: symbol.slice(0, 40) } : { state: 'other' };
      } catch { return { state: 'offline' }; }
    },
    /**
     * Checks a signed message and returns the name this wallet is known by, or ''. Ordinary wallets are the same on every network.
     * A smart wallet is checked by its contract, which can belong to someone else on another network, so its name includes the network.
     */
    async signed({ address, message, signature, on = chainId }) {
      if (!/^0x[0-9a-f]+$/i.test(signature ?? '')) return '';
      if ((await recoverMessageAddress({ message, signature }).catch(() => ''))?.toLowerCase() === address.toLowerCase()) return address;
      const at = on === chainId ? client : SMART[on] && mk((await import('viem/chains'))[SMART[on]].rpcUrls.default.http[0]);
      return at && await at.verifyMessage({ address, message, signature }).catch(() => false) ? `${address}-${on}` : '';
    },
    /** Reads the seal from the contract, so a claimed transaction is never taken on trust. */
    async confirm({ address, tx, root }) {
      if (!isHash(tx)) throw bad('That is not a transaction hash.');
      const receipt = await client.waitForTransactionReceipt({ hash: tx, timeout: 45000 });
      if (receipt.status !== 'success') throw bad('The transaction failed on chain, so nothing was sealed.');
      const t = await client.getTransaction({ hash: tx });
      let call; try { call = decodeFunctionData({ abi: ABI, data: t.input }); } catch { /* not ours */ }
      if (t.to?.toLowerCase() !== address.toLowerCase() || call?.functionName !== 'seal' || call.args[0] !== root) throw bad('That transaction does not seal this batch.');
      const [at, count] = await client.readContract({ address, abi: ABI, functionName: 'seals', args: [t.from, root] });
      if (!at) throw bad('The contract has no record of this batch.');
      return { by: t.from, at: Number(at) * 1000, count: Number(count) };
    },
    /** Plain facts about a mainnet or testnet transaction, for the model to explain. */
    async facts(hash) {
      hash = hash.trim().match(/0x[0-9a-fA-F]{64}/)?.[0]; if (!hash) throw bad('Paste a full transaction hash: 0x followed by 64 characters.');
      for (const c of Object.values(CHAINS)) {
        const cl = mk(c.rpc);
        let t; try { t = await cl.getTransaction({ hash }); } catch (e) { if (e.name === 'TransactionNotFoundError') continue; throw Object.assign(new Error(`Could not reach ${c.name}. Try again shortly.`), { status: 502 }); }
        const r = await cl.getTransactionReceipt({ hash }).catch(() => null);
        const logs = r ? parseEventLogs({ abi: ERC20, logs: r.logs }) : [];
        const shown = logs.slice(0, 40), tokens = new Map();
        await Promise.all([...new Set(shown.map(l => l.address))].map(async a => { const [symbol, decimals] = await Promise.all(['symbol', 'decimals'].map(f => cl.readContract({ address: a, abi: ERC20, functionName: f }).catch(() => null))); tokens.set(a, { symbol, decimals }); }));
        const amount = l => { const k = tokens.get(l.address); return `${l.args.value === 2n ** 256n - 1n ? 'UNLIMITED' : k.decimals == null ? `${l.args.value} raw units` : formatUnits(l.args.value, k.decimals)} ${k.symbol ? JSON.stringify(k.symbol.slice(0, 40)) : 'unknown token'} (token contract ${l.address})`; };
        const block = r && await cl.getBlock({ blockNumber: r.blockNumber }).catch(() => null);
        return [`Network: ${c.name}`, `Hash: ${hash}`, `Status: ${!r ? 'still pending' : r.status === 'success' ? 'succeeded' : 'FAILED, no funds moved except the fee'}`, block && `Time (UTC): ${new Date(Number(block.timestamp) * 1000).toISOString()}`,
          `From: ${t.from}`, `To: ${t.to ?? 'none, this created a contract'}`, `ETH sent directly: ${formatEther(t.value)}`, r && `Fee paid: ${formatEther(r.gasUsed * r.effectiveGasPrice)} ETH`, `Function selector: ${t.input === '0x' ? 'none, plain transfer' : t.input.slice(0, 10)}`,
          ...shown.map(l => l.eventName === 'Transfer' ? `Token transfer: ${amount(l)} from ${l.args.from} to ${l.args.to}` : `Approval: ${l.args.owner} lets ${l.args.spender} spend ${amount(l)}`),
          logs.length > 40 && `There are ${logs.length - 40} more token events not listed here.`, `Other events: ${r ? r.logs.length - logs.length : 0}`].filter(Boolean).join('\n');
      }
      throw bad('No Robinhood Chain transaction has that hash.');
    },
  };
}
