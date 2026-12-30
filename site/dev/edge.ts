// Runs the real edge worker outside Cloudflare: its D1 binding is backed by an in-memory SQLite database.
// Used by the API tests, the dev and preview servers, and scripts/rarity.ts.
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type { Connect, Plugin } from "vite";
import worker from "../../worker/index.js";

class Statement {
  private db: DatabaseSync;
  private sql: string;
  private args: SQLInputValue[];

  constructor(db: DatabaseSync, sql: string, args: SQLInputValue[] = []) {
    this.db = db;
    this.sql = sql;
    this.args = args;
  }
  bind(...args: SQLInputValue[]): Statement {
    return new Statement(this.db, this.sql, args);
  }
  async first(): Promise<Record<string, unknown> | null> {
    return this.db.prepare(this.sql).get(...this.args) ?? null;
  }
  async all(): Promise<{ results: Record<string, unknown>[] }> {
    return { results: this.db.prepare(this.sql).all(...this.args) };
  }
  runNow(): void {
    this.db.prepare(this.sql).run(...this.args);
  }
  async run(): Promise<{ success: true }> {
    this.runNow();
    return { success: true };
  }
}

export interface Edge {
  /** The raw database, for tests that look at what was stored. */
  db: DatabaseSync;
  fetch(path: string, init?: RequestInit & { ip?: string }): Promise<Response>;
}

export type Assets = (request: Request) => Promise<Response>;
const noAssets: Assets = async () => new Response("no assets here", { status: 404 });

export function createEdge(assets: Assets = noAssets): Edge {
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../../worker/schema.sql", import.meta.url), "utf8"));
  const env = {
    DB: {
      prepare: (sql: string) => new Statement(db, sql),
      // D1 batches are transactions, and nothing else runs in between.
      batch: async (statements: Statement[]) => {
        db.exec("BEGIN");
        try {
          for (const s of statements) s.runNow();
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    },
    ASSETS: { fetch: assets },
  };
  return {
    db,
    fetch(path, { ip, ...init } = {}) {
      const headers = new Headers(init.headers);
      if (ip) headers.set("cf-connecting-ip", ip);
      return worker.fetch(new Request(new URL(path, "http://edge.local"), { ...init, headers }), env);
    },
  };
}

type Rule = { match: RegExp; drop: string[]; set: [string, string][] };

/** Reads a `_headers` file the way the static host does: every matching rule applies, in order. */
export function headerRules(text: string): (path: string) => Map<string, string> {
  const rules: Rule[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const pattern = line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&");
      rules.push({ match: new RegExp(`^${pattern.replaceAll("*", ".*")}$`), drop: [], set: [] });
      continue;
    }
    const rule = rules[rules.length - 1];
    const text = line.trim();
    if (text.startsWith("! ")) rule.drop.push(text.slice(2).toLowerCase());
    else
      rule.set.push([
        text.slice(0, text.indexOf(":")).toLowerCase(),
        text.slice(text.indexOf(":") + 1).trim(),
      ]);
  }
  return (path) => {
    const out = new Map<string, string>();
    for (const { match, drop, set } of rules) {
      if (!match.test(path)) continue;
      for (const name of drop) out.delete(name);
      for (const [name, value] of set) out.set(name, out.has(name) ? `${out.get(name)}, ${value}` : value);
    }
    return out;
  };
}

/** Gives every file from `vite preview` the headers it has on the real host. */
function headerMiddleware(): Connect.NextHandleFunction {
  const headers = headerRules(readFileSync(new URL("../public/_headers", import.meta.url), "utf8"));
  return (req, res, next) => {
    const { pathname } = new URL(req.url ?? "/", "http://edge.local");
    for (const [name, value] of headers(pathname)) res.setHeader(name, value);
    next();
  };
}

/** Serves /api/* from the worker in `vite dev` and `vite preview`. */
export function edgePlugin(): Plugin {
  const middleware = (): Connect.NextHandleFunction => {
    let edge: Edge | null = null;
    return async (req: IncomingMessage, res: ServerResponse, next) => {
      if (!req.url?.startsWith("/api/")) return next();
      edge ??= createEdge();
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      const reply = await edge.fetch(req.url, {
        method: req.method,
        headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      res.writeHead(reply.status, Object.fromEntries(reply.headers));
      res.end(await reply.text());
    };
  };
  return {
    name: "edge-worker",
    configureServer: (server) => void server.middlewares.use(middleware()),
    configurePreviewServer: (server) => {
      server.middlewares.use(middleware());
      server.middlewares.use(headerMiddleware());
    },
  };
}
