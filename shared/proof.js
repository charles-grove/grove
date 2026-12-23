// Receipts and Merkle proofs. Shared by the server and the browser, so anyone can check a proof without trusting Grove.
import { keccak256, sha256, toBytes, concat } from 'viem';

export const CHAINS = {
  4663: { id: 4663, name: 'Robinhood Chain', rpc: 'https://rpc.mainnet.chain.robinhood.com', explorer: 'https://robinhoodchain.blockscout.com' },
  46630: { id: 46630, name: 'Robinhood Chain Testnet', rpc: 'https://rpc.testnet.chain.robinhood.com', explorer: 'https://explorer.testnet.chain.robinhood.com' },
};
/** Everyone deploys through this public factory, so the contract gets the same address on every network and only has to be put there once. */
export const FACTORY = '0x4e59b44847b379578588920cA78FbF26c0B4956C', SALT = `0x${'0'.repeat(64)}`;
export const ABI = [
  { type: 'function', name: 'seal', stateMutability: 'nonpayable', inputs: [{ name: 'root', type: 'bytes32' }, { name: 'count', type: 'uint32' }], outputs: [] },
  { type: 'function', name: 'seals', stateMutability: 'view', inputs: [{ name: 'by', type: 'address' }, { name: 'root', type: 'bytes32' }], outputs: [{ name: 'at', type: 'uint64' }, { name: 'count', type: 'uint32' }] },
  { type: 'function', name: 'sealedAt', stateMutability: 'view', inputs: [{ name: 'by', type: 'address' }, { name: 'root', type: 'bytes32' }, { name: 'leaf', type: 'bytes32' }, { name: 'proof', type: 'bytes32[]' }], outputs: [{ type: 'uint64' }] },
];
const FIELDS = ['v', 'id', 'tool', 'playbook', 'playbookVersion', 'model', 'edited', 'input', 'output', 'acceptedAt'];

/** Salted, so a short or guessable text cannot be recovered from its hash. */
export const commit = (salt, text) => sha256(toBytes(`${salt}\n${text}`));
export const canonical = r => JSON.stringify(FIELDS.map(k => [k, r[k]]));
/** Hashed twice, so an inner tree node can never pass as a receipt. */
export const leafOf = r => keccak256(keccak256(toBytes(canonical(r))));
const pair = (a, b) => keccak256(concat(BigInt(a) < BigInt(b) ? [a, b] : [b, a]));

export function tree(leaves) {
  if (!leaves.length) throw new Error('empty batch');
  const levels = [[...leaves].sort()];
  while (levels.at(-1).length > 1) {
    const l = levels.at(-1), up = [];
    for (let i = 0; i < l.length; i += 2) up.push(i + 1 < l.length ? pair(l[i], l[i + 1]) : l[i]);
    levels.push(up);
  }
  const proof = leaf => {
    let i = levels[0].indexOf(leaf); if (i < 0) throw new Error('not in batch');
    const out = [];
    for (const l of levels.slice(0, -1)) { const s = i ^ 1; if (s < l.length) out.push(l[s]); i >>= 1; }
    return out;
  };
  return { root: levels.at(-1)[0], proof };
}
export const rootFrom = (leaf, proof) => proof.reduce(pair, leaf);

/** Everything that can be checked offline. `file` is a downloaded proof file. */
export function inspect(file) {
  const leaf = leafOf(file.receipt);
  return {
    leaf,
    output: commit(file.salt, file.output) === file.receipt.output,
    input: file.input == null ? null : commit(file.salt, file.input) === file.receipt.input,
    batch: !!file.seal && rootFrom(leaf, file.seal.proof) === file.seal.root,
  };
}
