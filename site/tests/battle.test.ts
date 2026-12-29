import { describe, expect, it } from "vitest";
import { battlePath, duel, parseFragment, parseRival } from "../src/battle/battle.ts";

const A = [0, 9, 8, 4, 4, 8, 3, 5];
const B = [9, 0, 1, 4, 5, 2, 7, 5];

describe("battle links", () => {
  it("survive a round trip and hold only digits", () => {
    const path = battlePath(A, B);
    expect(path).toBe("/vs#a=09844835&b=90145275");
    expect(parseFragment(path.slice(path.indexOf("#")))).toEqual({ a: A, b: B });
    expect(parseFragment("#a=09844835")).toEqual({ a: A, b: null });
  });

  it("reject anything that is not eight digits", () => {
    for (const bad of ["", "#", "#a=1234567", "#a=123456789", "#a=1234567x", "#a=<script>"]) {
      expect(parseFragment(bad).a).toBeNull();
    }
  });

  it("accept a pasted link, bare digits or a specimen number", () => {
    expect(parseRival("https://example.org/vs#a=09844835")).toEqual(A);
    expect(parseRival(" 0984-4835 ")).toEqual(A);
    expect(parseRival("https://example.org/vs")).toBeNull();
  });
});

describe("duel", () => {
  it("scores trait by trait", () => {
    const d = duel(A, B);
    expect(d.winners).toEqual([1, -1, -1, 0, 1, -1, 1, 0]);
    expect(d.score).toEqual([3, 3]);
    expect(d.widest).toBe(0);
    expect(d.outcome).toBe("draw");
  });

  it("mirrors when the cards swap sides", () => {
    const [x, y] = [duel(A, B), duel(B, A)];
    expect(y.winners.map((w) => -w + 0)).toEqual(x.winners.map((w) => w + 0));
    expect(y.score).toEqual([x.score[1], x.score[0]]);
    expect(y.outcome).toBe(x.outcome);
  });

  it("knows every outcome", () => {
    const flat = new Array(8).fill(5);
    const plus = (n: number, by = 2) => flat.map((v, i) => (i < n ? v + by : v));
    expect(duel(flat, flat).outcome).toBe("twins");
    expect(duel(flat, plus(1, 4)).outcome).toBe("twins");
    expect(duel([9, ...flat.slice(1)], [5, 9, 9, ...flat.slice(3)]).outcome).toBe("close");
    expect(duel(flat, plus(4)).outcome).toBe("win");
    expect(duel(flat, plus(7)).outcome).toBe("sweep");
  });
});
