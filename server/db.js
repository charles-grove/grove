import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const id = () => randomUUID();
export const now = () => Date.now();

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
  CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, name TEXT NOT NULL, chars INTEGER NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS chunks(id INTEGER PRIMARY KEY, doc TEXT NOT NULL REFERENCES docs ON DELETE CASCADE, space TEXT NOT NULL, n INTEGER NOT NULL, text TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS chunks_doc ON chunks(doc, n);
  CREATE VIRTUAL TABLE IF NOT EXISTS search USING fts5(text, content='chunks', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
  CREATE TRIGGER IF NOT EXISTS chunks_in AFTER INSERT ON chunks BEGIN INSERT INTO search(rowid, text) VALUES (new.id, new.text); END;
  CREATE TRIGGER IF NOT EXISTS chunks_out AFTER DELETE ON chunks BEGIN INSERT INTO search(search, rowid, text) VALUES ('delete', old.id, old.text); END;
  CREATE TABLE IF NOT EXISTS tools(id TEXT NOT NULL, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, def TEXT, active INTEGER NOT NULL DEFAULT 1, auto INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(space, id));
  CREATE TABLE IF NOT EXISTS playbooks(space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, tool TEXT NOT NULL, v INTEGER NOT NULL, text TEXT NOT NULL, why TEXT, status TEXT NOT NULL, before REAL, after REAL, detail TEXT, at INTEGER NOT NULL, PRIMARY KEY(space, tool, v));
  CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, tool TEXT NOT NULL, v INTEGER NOT NULL, input TEXT NOT NULL, output TEXT NOT NULL, model TEXT NOT NULL, verdict TEXT, edited INTEGER NOT NULL DEFAULT 0, salt TEXT, receipt TEXT, seal TEXT, at INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS runs_space ON runs(space, at);
  CREATE TABLE IF NOT EXISTS lessons(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, tool TEXT NOT NULL, run TEXT, input TEXT NOT NULL, criteria TEXT NOT NULL, reference TEXT, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS seals(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, root TEXT NOT NULL, count INTEGER NOT NULL, chain INTEGER, contract TEXT, by TEXT, tx TEXT, sealed_at INTEGER, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, title TEXT NOT NULL, messages TEXT NOT NULL, pending TEXT, shown TEXT, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS mcps(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, name TEXT NOT NULL, kind TEXT NOT NULL, config TEXT NOT NULL, tools TEXT NOT NULL, allow TEXT, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS pages(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, name TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS page_versions(page TEXT NOT NULL REFERENCES pages ON DELETE CASCADE, v INTEGER NOT NULL, run TEXT NOT NULL, PRIMARY KEY(page, v));
  CREATE TABLE IF NOT EXISTS journal(space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, day TEXT NOT NULL, text TEXT NOT NULL, place TEXT NOT NULL, prompt TEXT NOT NULL, photo TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(space, day));
  CREATE TABLE IF NOT EXISTS routines(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, name TEXT NOT NULL, task TEXT NOT NULL, time TEXT NOT NULL, tz TEXT NOT NULL, days TEXT NOT NULL, "on" INTEGER NOT NULL, next INTEGER NOT NULL, last INTEGER, error TEXT, chats TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS wallets(address TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS usage(space TEXT NOT NULL, day TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, tin INTEGER NOT NULL DEFAULT 0, tout INTEGER NOT NULL DEFAULT 0, usd REAL NOT NULL DEFAULT 0, PRIMARY KEY(space, day));`);
  const cache = new Map();
  const st = s => { let x = cache.get(s); if (!x) cache.set(s, x = db.prepare(s)); return x; };
  return {
    raw: db,
    all: (s, ...a) => st(s).all(...a), get: (s, ...a) => st(s).get(...a), run: (s, ...a) => st(s).run(...a),
    tx(fn) { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
    close: () => db.close(),
  };
}
