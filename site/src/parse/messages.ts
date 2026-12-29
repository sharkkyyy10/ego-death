import type { FileReport } from "./export.ts";

export type WorkerRequest = { kind: "files"; files: File[]; zone: string } | { kind: "demo-two-years" };

export interface Reading {
  plays: number;
  artists: number;
  /** First and last play, as UTC milliseconds. */
  from: number;
  to: number;
  zone: string;
  reports: FileReport[];
}

export type WorkerReply = { ok: true; reading: Reading } | { ok: false; reports: FileReport[] };
