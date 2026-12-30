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

/** Gives every file from `vite preview` the headers the worker would add to it. */
function headerMiddleware(): Connect.NextHandleFunction {
  const { fetch } = createEdge(async () => new Response("", { headers: { "content-type": "text/plain" } }));
  return async (req, res, next) => {
    const { headers } = await fetch(new URL(req.url ?? "/", "http://edge.local").pathname);
    for (const [k, v] of headers) if (k !== "content-type" && k !== "cache-control") res.setHeader(k, v);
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
      server.middlewares.use(headerMiddleware());
      server.middlewares.use(middleware());
    },
  };
}
