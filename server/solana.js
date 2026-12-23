import { createPublicKey, verify } from 'node:crypto';
const ABC = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
/** The 32 bytes behind a Solana address, or null when it is not one. */
export function solanaKey(a) {
  if (typeof a !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) return null;
  let n = 0n; for (const c of a) n = n * 58n + BigInt(ABC.indexOf(c));
  const h = n.toString(16), zeros = a.match(/^1*/)[0].length, b = Buffer.concat([Buffer.alloc(zeros), n ? Buffer.from(h.padStart(h.length + h.length % 2, '0'), 'hex') : Buffer.alloc(0)]);
  return b.length === 32 ? b : null;
}
export function solanaSigned({ address, message, signature }) {
  if (!/^0x[0-9a-f]{128}$/i.test(signature ?? '')) return false;
  try { return verify(null, Buffer.from(message), createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), solanaKey(address)]), format: 'der', type: 'spki' }), Buffer.from(signature.slice(2), 'hex')); } catch { return false; }
}
