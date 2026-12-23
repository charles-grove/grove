// Puts the Grove contract on chain from a throwaway wallet that is made on this computer. Run: node tools/launch.mjs [4663|46630]
// The contract has no owner, so this wallet has no power over it afterwards. The key stays in data/deployer.json and is never printed.
import fs from 'node:fs'; import { createWalletClient, createPublicClient, http, concat, formatEther } from 'viem'; import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'; import { CHAINS, FACTORY, SALT } from '../shared/proof.js';
const id = Number(process.argv[2] ?? 4663), c = CHAINS[id]; if (!c) throw new Error('Unknown network'); const rpc = process.env.LAUNCH_RPC || c.rpc, file = process.env.LAUNCH_KEY || 'data/deployer.json', { bytecode, runtime, address } = JSON.parse(fs.readFileSync('shared/contract.json'));
if (!fs.existsSync(file)) { fs.mkdirSync('data', { recursive: true }); fs.writeFileSync(file, JSON.stringify({ key: generatePrivateKey() }), { mode: 0o600, flag: 'wx' }); }
const account = privateKeyToAccount(JSON.parse(fs.readFileSync(file)).key), chain = { id, name: c.name, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpc] } } }, read = createPublicClient({ chain, transport: http(rpc) });
const live = async () => (await read.getCode({ address }))?.toLowerCase() === runtime.toLowerCase(), tx = { account, to: FACTORY, data: concat([SALT, bytecode]) };
if (await read.getChainId() !== id) throw new Error('The network answered with another chain id. Nothing was sent.');
if (await live()) console.log(`Already live on ${c.name}: ${c.explorer}/address/${address}`);
else {
  const [balance, gas, price] = await Promise.all([read.getBalance({ address: account.address }), read.estimateGas({ ...tx, account: '0x000000000000000000000000000000000000dEaD' }), read.getGasPrice()]), need = gas * price * 2n;
  console.log(`${c.name}\nLaunch wallet: ${account.address}\nBalance: ${formatEther(balance)} ETH, needs about ${formatEther(need)} ETH`);
  if (balance < need) { console.log('Not enough yet. Nothing was sent.'); process.exitCode = 2; }
  else {
    const hash = await createWalletClient({ account, chain, transport: http(rpc) }).sendTransaction({ to: tx.to, data: tx.data }); console.log(`Sent: ${c.explorer}/tx/${hash}`);
    const r = await read.waitForTransactionReceipt({ hash, timeout: 90000 }); for (let i = 0; i < 6 && !await live(); i++) await new Promise(r => setTimeout(r, 1500));
    if (r.status !== 'success' || !await live()) throw new Error('The transaction finished but the contract is not there.'); console.log(`Live: ${c.explorer}/address/${address}\nFee: ${formatEther(r.gasUsed * r.effectiveGasPrice)} ETH`);
  }
}
