/** What the engine sends. These follow server/app.js and are the contract between the two halves. */
export interface Field { key: string; label: string; hint: string; big: boolean }
export interface Tool { id: string; name: string; about: string; group: string; fields: Field[]; v: number; hidden?: boolean }
export interface Run { id: string; tool: string; input: Record<string, string>; output: string; verdict: 'accepted' | 'rejected' | null; edited?: boolean }
export interface Chain { id: number; name: string; rpc: string; explorer: string }
export interface Routine { id: string; name: string; task: string; time: string; days: number[]; on: boolean; next: number; last?: number; error?: string; chat?: string; waiting?: boolean; running?: boolean }
export interface McpServer { id: string; name: string; where: string; tools: { name: string; about: string; always: boolean }[] }
export interface State {
  rev: string; own: boolean; shared: boolean; local: boolean; ai: { ok: boolean; code?: string; message?: string }; spend: { used: number; cap: number }; models: Record<string, string>;
  tools: Tool[]; runs: Run[]; chats: { id: string; title: string }[]; pages: { id: string; name: string; at: number }[]; docs: { id: string; name: string; chars: number }[];
  routines: Routine[]; mcps: McpServer[]; wallets: string[]; chain: Chain; chains: Pick<Chain, 'id' | 'name'>[];
}
export interface Source { url: string; title: string }
export interface Item { kind: 'text' | 'tool'; who?: 'user' | 'assistant'; text?: string; src?: Source[]; label?: string; ok?: boolean; show?: { run?: string; page?: string; name?: string } }
export interface Ask { id: string; label: string; input: unknown; mcp?: boolean }
export interface Chat { id?: string; items: Item[]; ask: Ask[]; me?: AbortController }
export interface PageVersion { v: number; html: string; change?: string; run: string; verdict: Run['verdict'] }
export interface Page { id: string; name?: string; versions?: PageVersion[]; at?: number }
export interface Lesson { id: string; criteria: string[]; from: string; at: number }
export interface Playbook { v: number; status: 'live' | 'old' | 'rejected'; text: string; before: number | null; after: number | null; why: string; detail: { results: unknown[] } }
export interface Learning { min: number; running: string | null; tools: { id: string; name: string; auto: boolean; live: number; calls: number; lessons: Lesson[]; playbooks: Playbook[] }[] }
export interface Seal { id: string; chain: number; count: number; by: string; tx: string; root: string; contract: string; sealed_at: number | null }
export interface Proof { chain: Chain; open: number; seals: Seal[]; runs: { id: string; tool: string; at: number; model: string; v: number; edited: boolean; sealed: boolean }[] }
export interface Contract { state: 'live' | 'missing' | 'offline'; address: string; cost: string }
export interface Entry { day: string; text: string; place: string; prompt: string; photo: string }
export interface StreamEvent { type: string; text?: string; id?: string; label?: string; ok?: boolean; message?: string; show?: Item['show']; [k: string]: any }

export interface Provider { request(a: { method: string; params?: unknown[] }): Promise<any> }
export interface Wallet { id: string; kind: 'evm' | 'sol'; name: string; icon?: string; provider?: Provider; wallet?: any }
export interface Account { w: Wallet; from: string; chain?: number; account?: any }
export interface Picker { kind?: Wallet['kind']; title: string; text: string; skip: string; use: (a: Account) => Promise<unknown> | unknown; done: (r: unknown) => void }
declare global { interface Window { ethereum?: Provider & { isMetaMask?: boolean } } }
