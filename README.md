<p align="center"><img src="public/logo.svg" width="112" alt="Grove logo"></p>

<h1 align="center">Grove</h1>

<p align="center"><a href="https://grovely.xyz">Website</a> · <a href="https://x.com/grovelyai">X</a></p>

Everyday AI tools that learn from corrections, with receipts sealed on Robinhood Chain.

On Windows, double-click `Grove.cmd`. Or:

    npm install
    npm start                 # builds, then runs everything on http://localhost:8787/app.html

Open Settings and add a Claude API key. It stays in the browser. To give everyone on this server a shared key instead, copy `.env.example` to `.env` and fill it in, or run `ant auth login` (ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart).

| Command | What it does |
|---|---|
| `npm run engine` | Engine only. Use with `npm run dev` while changing the site |
| `npm test` | Engine tests |
| `npm run test:ui` | Clicks through the whole app in Chrome (needs Foundry, and internet for the private copy of mainnet) |
| `cd contracts && forge test` | Contract tests |

- `server/ai.js` is the only file that talks to a model. Default: `claude-opus-5-6`, change with `GROVE_MODEL`.
- `server/tools.js` holds the Studio tools. `server/evolve.js` is the self-improvement loop.
- `contracts/src/GroveProofs.sol` stores Merkle roots. No owner, no funds, not upgradeable. Put it on chain from the Proof page. `node tools/launch.mjs` can do it too, from a throwaway wallet kept in `data/deployer.json`. It is deployed through a public factory, so its address is `0x2704Af4681b8568Fa6C3A1c7D9d6dC2FC7396d4e` on every network and Grove finds it by itself.
- After changing the contract, run `forge build` and rebuild `shared/contract.json` from its output, including the new address. Seals on the old contract stay valid.
- `tools/props.mjs` renders the desk objects and the clouds. Run it only to change the artwork.
- `server/assistant.js` is the assistant loop. Anything that acts outside the chat waits for approval. `server/mcp.js` connects MCP servers, with a token or a browser sign-in.
- `server/routines.js` runs scheduled jobs. With a shared server key they run in the engine. With a personal key they run from the open browser tab, because the engine never stores that key.
- `GROVE_MODE=hosted` turns off MCP connections. Set it on any public server: connecting a program means running it on that machine.
- All data is in `data/grove.db`. Back this file up: proof files need it.
- A person's space is tied to a cookie. Linking a wallet in Settings lets them sign in again after clearing cookies or from another browser.

## Public server (grovely.xyz)

- Update the site: `bash deploy/deploy.sh root@SERVER` (keeps visitors' data, restarts only Grove)
- Turn on HTTPS once the domain is public: `bash deploy/https.sh root@SERVER`
- Optional settings go in `/etc/grove/engine.env` on the server (shared AI key, spending limits), then `systemctl restart grove`
- The owner publishes the token contract address at `/admin`. Set `GROVE_ADMIN_PASSWORD` in `engine.env` to turn the panel on. Wrong passwords lock it for longer and longer, for everyone together. To unlock it early: `sqlite3 data/grove.db "DELETE FROM settings WHERE k='admin_miss'"`

## License

[MIT](LICENSE)
