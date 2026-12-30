import type { Round } from "../double/double.ts";
import type { Loss } from "../traits/dissolve.ts";
import type { Measured } from "../traits/metrics.ts";
import type { FileReport } from "./export.ts";

export type WorkerRequest =
  { kind: "files"; files: File[]; zone: string; demo: boolean } | { kind: "demo-two-years" };

export interface Reading {
  plays: number;
  artists: number;
  /** First and last play, as UTC milliseconds. */
  from: number;
  to: number;
  zone: string;
  /** True for the invented listeners, who may not contribute to the public counters. */
  demo: boolean;
  reports: FileReport[];
  /** One entry per 365-day block, oldest first. */
  years: Measured[];
  /** Questions for the test against your double. Missing in results saved before the test existed. */
  rounds?: Round[];
  /** The artists your scores depend on most, in the order in which they were taken away. */
  losses?: Loss[];
}

export type WorkerReply = { ok: true; reading: Reading } | { ok: false; reports: FileReport[] };
