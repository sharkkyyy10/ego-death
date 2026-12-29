import type { Measured } from "../traits/metrics.ts";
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
  /** One entry per 365-day block, oldest first. */
  years: Measured[];
}

export type WorkerReply = { ok: true; reading: Reading } | { ok: false; reports: FileReport[] };
