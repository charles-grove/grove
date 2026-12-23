import fs from 'node:fs';
import { exec } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createAI } from './ai.js';
import { createChain } from './chain.js';
import { createApp } from './app.js';
import { createMcp } from './mcp.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(root, '.env')); } catch { /* optional */ }
const E = process.env, data = path.resolve(root, E.GROVE_DATA || 'data'), port = Number(E.PORT || 8787);
fs.mkdirSync(data, { recursive: true });
const ids = [4663, 46630]; if (E.GROVE_CHAIN === '46630') ids.reverse(); // the first one is what new visitors see
const local = E.GROVE_MODE !== 'hosted', mcp = local ? createMcp() : null;
const { server, tick } = createApp({
  local, mcp,
  db: openDb(path.join(data, 'grove.db')), ai: createAI(), chains: ids.map(chainId => createChain({ chainId, rpc: E[`GROVE_RPC_${chainId}`] })), dist: path.join(root, 'dist'),
  capSpace: Number(E.GROVE_DAILY_USD_PER_PERSON || 2), capAll: Number(E.GROVE_DAILY_USD_TOTAL || 10), maxMb: Number(E.GROVE_MAX_MB || 3000), secure: E.NODE_ENV === 'production', adminPassword: E.GROVE_ADMIN_PASSWORD,
});
server.listen(port, local ? '127.0.0.1' : E.HOST || '127.0.0.1', () => { console.log(`Grove is running on http://localhost:${port}/app.html`); if (process.argv.includes('--open')) exec(process.platform === 'win32' ? `start "" http://localhost:${port}/app.html` : `${process.platform === 'darwin' ? 'open' : 'xdg-open'} http://localhost:${port}/app.html`); });
setInterval(tick, 30000).unref();
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Grove may be running already.` : e.message); process.exit(1); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await mcp?.closeAll(); process.exit(0); });
