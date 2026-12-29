import { unzipSync } from "fflate";
import type { History } from "../traits/history.ts";
import { ExportReader, type FileReport } from "./export.ts";

/** Music histories inside an export archive. Podcast, video and search files are left packed. */
const WANTED = /(^|\/)(StreamingHistory|Streaming_History_Audio|endsong)[^/]*\.json$/i;
const PODCAST = /StreamingHistory_podcast/i;
export const MAX_JSON_BYTES = 256 * 1024 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024;

export interface InputFile {
  name: string;
  bytes: Uint8Array;
}

export interface ReadResult {
  history: History;
  reports: FileReport[];
}

const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export function readFiles(files: InputFile[]): ReadResult {
  const reader = new ExportReader();
  const decoder = new TextDecoder();
  let budget = MAX_TOTAL_BYTES;
  const accept = (name: string, size: number): boolean => {
    if (size > MAX_JSON_BYTES || size > budget) {
      reader.fail(baseName(name), "too-large");
      return false;
    }
    budget -= size;
    return true;
  };
  for (const { name, bytes } of files) {
    if (!isZip(bytes)) {
      if (accept(name, bytes.length)) reader.addJson(name, decoder.decode(bytes));
      continue;
    }
    const before = reader.reports.length;
    try {
      const inner = unzipSync(bytes, {
        filter: (f) => WANTED.test(f.name) && !PODCAST.test(f.name) && accept(f.name, f.originalSize),
      });
      for (const path of Object.keys(inner).sort()) {
        reader.addJson(baseName(path), decoder.decode(inner[path]));
        delete inner[path];
      }
      if (reader.reports.length === before) reader.fail(name, "not-history");
    } catch {
      reader.fail(name, "bad-zip");
    }
  }
  return { history: reader.finish(), reports: reader.reports };
}
