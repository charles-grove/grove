// A tiny MCP server for tests: one tool that reads, one that writes a file.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; import fs from 'node:fs';
const s = new McpServer({ name: 'notes', version: '1.0.0' });
s.registerTool('read_note', { description: 'Reads the note', inputSchema: {}, annotations: { readOnlyHint: true } }, async () => ({ content: [{ type: 'text', text: 'Milk and eggs' }] }));
s.registerTool('write_note', { description: 'Writes the note', inputSchema: { text: z.string() } }, async ({ text }) => { fs.appendFileSync(process.env.NOTE_FILE, text + '\n'); return { content: [{ type: 'text', text: 'Written' }] }; });
await s.connect(new StdioServerTransport());
