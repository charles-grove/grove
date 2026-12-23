// Connects to MCP servers on behalf of one person. Only used when Grove runs on the person's own computer.
import { createHash, randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const bad = (m, status = 400) => Object.assign(new Error(m), { status });
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/, MAX = 40_000;
export const words = s => [...s.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3]);

export function readConfig(b) {
  if (b.kind === 'http') {
    let u; try { u = new URL(b.url); } catch { throw bad('That is not a web address.'); }
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOCAL.test(u.hostname))) throw bad('Use an https address, or localhost.');
    const token = String(b.token ?? '').trim(); if (/[\r\n]/.test(token)) throw bad('That token is not valid.');
    return { url: u.href, token };
  }
  const [command, ...args] = words(String(b.command ?? '')); if (!command) throw bad('Write the command that starts the server.');
  const env = {}; for (const l of String(b.env ?? '').split('\n').map(x => x.trim()).filter(Boolean)) { const k = l.indexOf('='); if (k < 1) throw bad('Write each secret as NAME=value.'); env[l.slice(0, k).trim()] = l.slice(k + 1).trim(); }
  return { command, args, env };
}

/** Remembers a sign-in to one server. Everything lives in `c.auth`, which is saved with the connection. */
function signIn(c, changed) {
  const a = c.auth ??= {}, set = k => v => { a[k] = v; changed(); };
  return { tried: false, url: null, redirectUrl: c.redirect, clientMetadata: { client_name: 'Grove', redirect_uris: [c.redirect], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    state: () => (a.state = randomBytes(24).toString('hex')), clientInformation() { this.tried = true; return a.client; }, saveClientInformation: set('client'), tokens: () => a.tokens, saveTokens: set('tokens'), saveCodeVerifier: set('verifier'), codeVerifier: () => a.verifier,
    redirectToAuthorization(u) { if (u.protocol === 'https:' || (u.protocol === 'http:' && LOCAL.test(u.hostname))) this.url = u.href; }, invalidateCredentials(k) { if (k === 'all' || k === 'client') delete a.client; if (k === 'all' || k === 'tokens') delete a.tokens; changed(); } };
}

export function createMcp() {
  const open = new Map(); // id -> promise of { client, tools }
  async function connect(id, kind, c) {
    let mine = false; // a failed first try must not remove the connection that replaced it
    const client = new Client({ name: 'grove', version: '1.0.0' });
    const who = kind === 'http' && c.redirect ? signIn(c, () => api.onSave?.(id, c)) : undefined;
    const t = kind === 'http' ? new StreamableHTTPClientTransport(new URL(c.url), { authProvider: who, requestInit: c.token ? { headers: { Authorization: `Bearer ${c.token}` } } : undefined }) : new StdioClientTransport({ command: c.command, args: c.args, env: c.env, stderr: 'ignore' });
    client.onclose = () => { if (mine) open.delete(id); };
    try {
      await client.connect(t, { timeout: 45000 }); const tools = []; let cursor;
      do { const r = await client.listTools({ cursor }, { timeout: 20000 }); tools.push(...r.tools); cursor = r.nextCursor; } while (cursor && tools.length < 200);
      mine = true; return { client, tools: tools.slice(0, 60).map(x => { const d = { name: x.name, description: (x.description ?? '').slice(0, 1000), schema: x.inputSchema?.type === 'object' ? x.inputSchema : { type: 'object' } }; return { ...d, reads: x.annotations?.readOnlyHint === true, hash: createHash('sha256').update(JSON.stringify(d)).digest('hex').slice(0, 16) }; }) };
    } catch (e) {
      await client.close().catch(() => {});
      if (who?.url) throw Object.assign(bad('This app needs you to sign in again. Disconnect it in Settings, then connect it once more.', 401), { signin: who.url, state: c.auth.state, finish: code => t.finishAuth(code) });
      throw bad(who?.tried || /401|unauthor/i.test(`${e.code} ${e.message}`) ? 'The server wants a sign-in. Add an access token from that service.' : e.code === 'ENOENT' ? `The command "${c.command}" was not found on this computer.` : `Could not connect: ${String(e.message).slice(0, 200)}`, 502);
    }
  }
  const get = (id, kind, c) => { let p = open.get(id); if (!p) { p = connect(id, kind, c); open.set(id, p); p.catch(() => open.delete(id)); } return p; };
  const api = {
    list: async (id, kind, c) => (await get(id, kind, c)).tools,
    async call(id, kind, c, name, args, signal) {
      const { client } = await get(id, kind, c), r = await client.callTool({ name, arguments: args }, undefined, { timeout: 90000, signal });
      const t = (r.content ?? []).map(x => x.type === 'text' ? x.text : x.type === 'resource' ? x.resource.text ?? `[file ${x.resource.uri}]` : x.type === 'resource_link' ? `[link ${x.uri}]` : `[${x.type}]`).join('\n') || (r.structuredContent ? JSON.stringify(r.structuredContent) : 'Done. The server returned no text.');
      return { text: t.length > MAX ? `${t.slice(0, MAX)}\n[Cut here. ${t.length - MAX} more characters were not read.]` : t, error: !!r.isError };
    },
    async close(id) { const p = open.get(id); open.delete(id); try { (await p)?.client.close(); } catch { /* already gone */ } },
    async closeAll() { await Promise.all([...open.keys()].map(k => this.close(k))); },
  };
  return api;
}
