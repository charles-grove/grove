// The only file that talks to a model. Swap this file to use a different provider: it needs text(), json() and status().
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';

const PRICE = { 'claude-opus-5-6': [4, 20], 'claude-sonnet-5-6': [2, 10], 'claude-haiku-5-5': [.1, .5], 'claude-fable-5-2': [8, 40] }; // USD per 1M tokens
export class AiError extends Error { constructor(code, message) { super(message); this.code = code; } }

function explain(e) {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new AiError('no_key', 'The AI key was rejected. Check it and restart the server.');
  if (e instanceof Anthropic.RateLimitError) return new AiError('busy', 'The AI is busy right now. Try again in a minute.');
  if (e instanceof Anthropic.BadRequestError) return new AiError('bad_request', /credit balance/i.test(e.message) ? 'The AI account is out of credits.' : 'The AI could not accept this request. Try a shorter input.');
  if (e instanceof Anthropic.APIConnectionError) return new AiError('offline', 'Could not reach the AI. Check the internet connection.');
  if (e instanceof Anthropic.APIError) return new AiError('ai_down', 'The AI service had a problem. Try again shortly.');
  if (/authentication|apiKey|authToken|credential/i.test(e?.message ?? '')) return new AiError('no_key', 'No AI key is connected yet.');
  return e;
}

export const MODELS = { 'claude-opus-5-6': 'Claude Opus 5.6, best results', 'claude-sonnet-5-6': 'Claude Sonnet 5.6, half the price', 'claude-haiku-5-5': 'Claude Haiku 5.5, fastest and cheapest' };
/** An AI that runs on the person's own key. The key lives only in memory for the length of the request. */
export const personalAI = (apiKey, model) => createAI({ model: MODELS[model] ? model : 'claude-opus-5-6', own: true, client: new Anthropic({ apiKey, authToken: null }) });

export function createAI({ model = process.env.GROVE_MODEL || 'claude-opus-5-6', client = new Anthropic(), own = false } = {}) {
  let seen = { at: 0 };
  const base = /haiku/.test(model) ? { model } : { model, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }; // a declined request is retried on another model
  const usageOf = m => {
    const u = m.usage, read = u.cache_read_input_tokens ?? 0, wrote = u.cache_creation_input_tokens ?? 0, tin = u.input_tokens + read + wrote; let [i, o] = PRICE[model] ?? [0, 0]; if (/haiku/.test(model) && tin > 1e5) [i, o] = [.5, 2.5];
    return { tin, tout: u.output_tokens, usd: ((u.input_tokens + read * .1 + wrote * 1.25) * i + u.output_tokens * o) / 1e6 + (u.server_tool_use?.web_search_requests ?? 0) * .01 }; // an estimate; the bill is in the Claude Console
  };
  const check = m => {
    const fail = (c, t) => { throw Object.assign(new AiError(c, t), { usage: usageOf(m) }); };
    if (m.stop_reason === 'refusal') fail('refused', 'The AI declined this request.');
    if (m.stop_reason === 'max_tokens') fail('too_long', 'The answer was cut off because it got too long. Ask for something shorter.');
    if (m.stop_reason === 'schema_enforcement_failed') fail('ai_down', 'The AI gave an unusable answer. Try again.');
  };
  return {
    model, own,
    /** Free request that tells whether a working key is connected. */
    async status() {
      if (now() - seen.at < (seen.ok ? 300e3 : 10e3)) return seen;
      try { await client.models.retrieve(model); seen = { ok: true, at: now() }; } catch (e) { const x = explain(e); seen = { ok: false, code: x.code ?? 'error', message: x.message, at: now() }; }
      return seen;
    },
    async text({ system, content, effort = 'medium', onText, signal, maxTokens = 32000 }) {
      let s, got = 0;
      try {
        s = client.beta.messages.stream({ ...base, max_tokens: maxTokens, system, output_config: { effort }, messages: [{ role: 'user', content }] }, { signal });
        s.on('text', t => { got += t.length; onText?.(t); });
        const m = await s.finalMessage(); check(m);
        return { blocks: m.content.filter(b => b.type === 'text'), text: m.content.filter(b => b.type === 'text').map(b => b.text).join(''), model: m.model, usage: usageOf(m) };
      } catch (e) {
        const x = explain(e); // a stopped answer still costs money, so count it
        if (!x.usage && s?.currentMessage) { x.usage = usageOf(s.currentMessage); const extra = Math.max(0, Math.ceil(got / 3) - x.usage.tout); x.usage.tout += extra; x.usage.usd += extra * (PRICE[model]?.[1] ?? 0) / 1e6; }
        throw x;
      }
    },
    /** One turn of a conversation with tools. History is only ever added to, never edited. */
    async chat({ system, messages, tools, onText, signal, effort = 'medium' }) {
      let s;
      try {
        s = client.beta.messages.stream({ ...base, betas: [...(base.betas ?? []), 'thinking-binding-controls-2026-08-01'], max_tokens: 32000, system, tools, messages, cache_control: { type: 'ephemeral' }, output_config: { effort },
          thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } } }, { signal }); // connecting an app changes the tool list, which would otherwise end old chats
        if (onText) s.on('text', onText);
        const m = await s.finalMessage(); check(m); return { content: m.content, stop: m.stop_reason, usage: usageOf(m) };
      } catch (e) { const x = explain(e); if (!x.usage && s?.currentMessage) x.usage = usageOf(s.currentMessage); throw x; }
    },
    async json({ system, content, schema, effort = 'medium', signal }) {
      try {
        const m = await client.beta.messages.parse({ ...base, max_tokens: 16000, system, output_config: { effort, format: betaZodOutputFormat(schema) }, messages: [{ role: 'user', content }] }, { signal });
        check(m); if (!m.parsed_output) throw new AiError('ai_down', 'The AI gave an unusable answer. Try again.');
        return { data: m.parsed_output, model: m.model, usage: usageOf(m) };
      } catch (e) { throw explain(e); }
    },
  };
}
const now = () => Date.now();
