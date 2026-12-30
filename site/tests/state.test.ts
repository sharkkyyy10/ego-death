import { describe, expect, it } from "vitest";
import { restore } from "../src/state.ts";
import { demoYear } from "../src/synth/demo.ts";
import { measureYears } from "../src/traits/metrics.ts";

const reading = {
  plays: 1,
  artists: 1,
  from: 0,
  to: 1,
  zone: "UTC",
  demo: false,
  reports: [],
  years: measureYears(demoYear(), (t) => t),
};
const good = {
  ...restore(null),
  self: [1, 2, 3, 4, 5, 6, 7, 8],
  reading,
  rival: "01234567",
  mirror: { id: "x", ownerKey: "y", expiresAt: 1, n: 0, counted: 0, means: null },
};

describe("saved sessions", () => {
  it("come back as they were", () => {
    expect(restore(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it("lose only the damaged part", () => {
    for (const bad of [3, "x", [], {}, [1, 2], { years: [] }, { zone: "UTC", reports: [], years: [{}] }]) {
      for (const key of ["self", "reading", "mirror", "screen"]) {
        const s = restore({ ...good, [key]: bad });
        expect(s, `${key}: ${JSON.stringify(bad)}`).toEqual({ ...good, [key]: restore(null)[key as "self"] });
      }
    }
  });

  it("start over when nothing makes sense", () => {
    for (const junk of [null, undefined, 1, "x", [], { version: 2, self: good.self }])
      expect(restore(junk)).toEqual(restore(null));
  });
});
