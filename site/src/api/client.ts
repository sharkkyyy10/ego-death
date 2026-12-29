export type Tier = "common" | "rare" | "epic" | "legendary" | "mythic";

export interface Rarity {
  total: number;
  oneIn: number;
  tier: Tier;
}

export type Failure = "limit" | "gone" | "offline" | "rejected";
export type Result<T> = { ok: true; value: T } | { ok: false; reason: Failure };

async function call<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    return { ok: false, reason: "offline" };
  }
  if (!res.ok) {
    const reason = res.status === 429 ? "limit" : res.status === 404 ? "gone" : "rejected";
    return { ok: false, reason: res.status >= 500 ? "offline" : reason };
  }
  try {
    return { ok: true, value: (await res.json()) as T };
  } catch {
    return { ok: false, reason: "offline" };
  }
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/** Looks up a profile without storing anything. The eight digits travel in the address. */
export const fetchRarity = (digits: readonly number[]) => call<Rarity>(`/api/rarity?b=${digits.join(",")}`);

/** Adds the eight digits to the anonymous counters. Only call this after explicit consent. */
export const contribute = (digits: readonly number[]) =>
  call<Rarity>("/api/contribute", post({ consent: true, buckets: digits }));
