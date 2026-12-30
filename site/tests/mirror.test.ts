import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEdge, type Edge } from "../dev/edge.ts";
import * as api from "../src/api/client.ts";
import { compare, labelOf, NEAR, spread } from "../src/mirror/labels.ts";
import { NOISE } from "../src/mirror/noise.ts";
import { lint, strings } from "../src/phrases/lint.ts";
import { MIRROR_LINES, mirrorLine } from "../src/phrases/mirror.ts";

const views = (self: number, friends: number, data: number) => ({ self, friends, data });

describe("labels", () => {
  it.each([
    [views(50, 60, 55), "consensus"],
    [views(50, 65, 50), "consensus"],
    [views(50, 66, 50), "mask"],
    [views(80, 20, 25), "blindSpot"],
    [views(20, 80, 25), "mask"],
    [views(80, 85, 10), "myth"],
    // Equally far apart: settled in a fixed order.
    [views(0, 100, 50), "blindSpot"],
    [views(0, 50, 25), "blindSpot"],
    [views(25, 50, 0), "mask"],
  ] as const)("%o is %s", (v, label) => {
    expect(labelOf(v)).toBe(label);
  });

  it("always names the closest pair when there is no consensus", () => {
    for (let a = 0; a <= 100; a += 5) {
      for (let b = 0; b <= 100; b += 5) {
        for (let c = 0; c <= 100; c += 5) {
          const v = views(a, b, c);
          const label = labelOf(v);
          expect(label === "consensus").toBe(spread(v) <= NEAR);
          const pair = { blindSpot: b - c, mask: a - c, myth: a - b, consensus: 0 }[label];
          if (label === "consensus") continue;
          expect(Math.abs(pair)).toBe(Math.min(Math.abs(a - b), Math.abs(a - c), Math.abs(b - c)));
        }
      }
    }
  });

  it("headlines the widest disagreement, the first on a tie", () => {
    const flat = new Array(8).fill(50);
    const m = compare(
      [50, 90, ...flat.slice(2)],
      [50, 85, 90, ...flat.slice(3)],
      [50, 10, 10, ...flat.slice(3)],
    );
    expect(m.widest).toBe(1);
    expect(m.labels[1]).toBe("myth");
    expect(m.labels[0]).toBe("consensus");
  });
});

describe("mirror phrases", () => {
  it("cover every trait and label in both languages, without clinical terms", () => {
    for (const lang of ["en", "fr"] as const) {
      expect(MIRROR_LINES[lang]).toHaveLength(8);
      const texts = strings(MIRROR_LINES[lang]);
      expect(new Set(texts).size).toBe(32);
      expect(texts.filter((t) => lint(t) !== null)).toEqual([]);
      for (let i = 0; i < 8; i++) {
        for (const label of ["consensus", "blindSpot", "mask", "myth"] as const) {
          expect(mirrorLine(i, label, views(1, 2, 3), lang)).not.toMatch(/[{}]/);
        }
      }
    }
  });
});

describe("friend ratings", () => {
  let edge: Edge;
  const as = (ip: string) =>
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => edge.fetch(path, { ...init, ip }));
  const open = async (): Promise<api.NewCard> => {
    const r = await api.createCard();
    if (!r.ok) throw new Error(r.reason);
    return r.value;
  };
  beforeEach(() => {
    edge = createEdge();
    as("owner");
  });

  it("reveals averages to the owner at the third rating and to nobody else", async () => {
    const card = await open();
    const all = (n: number) => new Array(8).fill(n);
    for (const [i, n] of [10, 20, 60].entries()) {
      expect(await api.ownerView(card.id, card.ownerKey)).toMatchObject({
        ok: true,
        value: { n: i, means: null },
      });
      as(`friend-${i}`);
      expect(await api.rateCard(card.id, all(n))).toMatchObject({ ok: true, value: { n: i + 1 } });
      as("owner");
    }
    expect(await api.ownerView(card.id, card.ownerKey)).toMatchObject({ value: { n: 3, means: all(30) } });
    const stranger = await api.cardInfo(card.id);
    expect(stranger).toEqual({ ok: true, value: { id: card.id, n: 3, open: true } });
    expect(await api.ownerView(card.id, "wrong")).toEqual(stranger);
  });

  it("stores sums, never single ratings or the owner key", async () => {
    const card = await open();
    as("friend");
    await api.rateCard(card.id, [1, 2, 3, 4, 5, 6, 7, 88]);
    as("friend-2");
    await api.rateCard(card.id, [1, 1, 1, 1, 1, 1, 1, 1]);
    const hash = expect.stringMatching(/^[0-9a-f]{64}$/);
    expect(edge.db.prepare("SELECT * FROM cards").all()).toEqual([
      { id: hash, owner_hash: hash, n: 2, sums: "[2,3,4,5,6,7,8,89]", expires_at: card.expiresAt },
    ]);
    expect(edge.db.prepare("SELECT * FROM card_raters").all()).toEqual([
      { card_id: hash, rater_hash: hash },
      { card_id: hash, rater_hash: hash },
    ]);
  });

  it("accepts one rating per address and rejects malformed ones", async () => {
    const card = await open();
    as("friend");
    expect(await api.rateCard(card.id, [1, 2, 3])).toEqual({ ok: false, reason: "rejected" });
    expect(await api.rateCard(card.id, new Array(8).fill(101 + NOISE))).toEqual({
      ok: false,
      reason: "rejected",
    });
    expect((await api.rateCard(card.id, new Array(8).fill(1))).ok).toBe(true);
    expect(await api.rateCard(card.id, new Array(8).fill(1))).toEqual({ ok: false, reason: "conflict" });
  });

  it("lets only the owner delete, and then it is gone", async () => {
    const card = await open();
    expect((await api.deleteCard(card.id, "wrong")).ok).toBe(false);
    expect((await api.deleteCard(card.id, card.ownerKey)).ok).toBe(true);
    expect(await api.cardInfo(card.id)).toEqual({ ok: false, reason: "gone" });
  });

  it("expires after 30 days and is erased with the next new card", async () => {
    const card = await open();
    expect(card.expiresAt - Date.now() / 1000).toBeCloseTo(30 * 86_400, -2);
    edge.db.prepare("UPDATE cards SET expires_at = 1").run();
    expect(await api.cardInfo(card.id)).toEqual({ ok: false, reason: "gone" });
    await open();
    expect(edge.db.prepare("SELECT id FROM cards").all()).toHaveLength(1);
  });

  it("limits new cards to ten a day per address", async () => {
    for (let i = 0; i < 10; i++) await open();
    expect(await api.createCard()).toEqual({ ok: false, reason: "limit" });
  });
});
