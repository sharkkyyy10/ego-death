/// <reference lib="webworker" />
import { drawRounds } from "../double/double.ts";
import { demoTwoYears } from "../synth/demo.ts";
import { dissolve } from "../traits/dissolve.ts";
import type { History } from "../traits/history.ts";
import { measureYears } from "../traits/metrics.ts";
import type { FileReport } from "./export.ts";
import { readFiles } from "./files.ts";
import { localClock } from "./localtime.ts";
import type { WorkerReply, WorkerRequest } from "./messages.ts";

declare const self: DedicatedWorkerGlobalScope;

function reply(history: History, reports: FileReport[], zone: string, demo: boolean): WorkerReply {
  if (history.n === 0) return { ok: false, reports };
  const clock = localClock(zone);
  return {
    ok: true,
    reading: {
      plays: history.n,
      artists: history.artists.length,
      from: history.end[0],
      to: history.end[history.n - 1],
      zone,
      demo,
      reports,
      years: measureYears(history, clock),
      rounds: drawRounds(history, clock),
      losses: dissolve(history, clock),
    },
  };
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const request = e.data;
  if (request.kind === "demo-two-years") {
    self.postMessage(reply(demoTwoYears(), [], "UTC", true));
    return;
  }
  const files = await Promise.all(
    request.files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })),
  );
  const { history, reports } = readFiles(files);
  self.postMessage(reply(history, reports, request.zone, request.demo));
};
