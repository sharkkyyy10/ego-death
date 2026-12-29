import { expect, it } from "vitest";
import reference from "../src/data/reference.json" with { type: "json" };
import { calibrate, member } from "../src/synth/crowd.ts";

// Alone in its file so that it runs next to the other suites: it simulates the whole crowd.
it("regenerates the committed curves", () => {
  const crowd = Array.from({ length: reference.listeners }, (_, i) => member(i));
  expect(calibrate(crowd)).toEqual(reference.curves);
});
