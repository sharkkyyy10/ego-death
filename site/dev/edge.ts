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
  async run(): Promise<{ success: true }> {
    this.db.prepare(this.sql).run(...this.args);
    return { success: true };
  }
}

export interface Edge {
  /** The raw database, for tests that look at what was stored. */
  db: DatabaseSync;
  fetch(path: string, init?: RequestInit & { ip?: string }): Promise<Response>;
}

export function createEdge(): Edge {
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../../worker/schema.sql", import.meta.url), "utf8"));
  const env = {
    DB: {
      prepare: (sql: string) => new Statement(db, sql),
      // D1 batches are transactions.
      batch: async (statements: Statement[]) => {
        db.exec("BEGIN");
        try {
          for (const s of statements) await s.run();
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    },
    ASSETS: { fetch: async () => new Response("no assets here", { status: 404 }) },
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
    configurePreviewServer: (server) => void server.middlewares.use(middleware()),
  };
}
