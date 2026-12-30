export type Tier = "common" | "rare" | "epic" | "legendary" | "mythic";

export interface Rarity {
  total: number;
  oneIn: number;
  tier: Tier;
}

export type Failure = "limit" | "gone" | "conflict" | "offline" | "rejected";
export type Result<T> = { ok: true; value: T } | { ok: false; reason: Failure };

async function call<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    return { ok: false, reason: "offline" };
  }
  if (!res.ok) {
    const known: Record<number, Failure> = { 404: "gone", 409: "conflict", 429: "limit" };
    return { ok: false, reason: known[res.status] ?? (res.status >= 500 ? "offline" : "rejected") };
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

export interface NewCard {
  id: string;
  /** Proves ownership. Only its hash is stored on the server. */
  ownerKey: string;
  /** Unix time in seconds. */
  expiresAt: number;
}

/** Opens a card that friends can rate. */
export const createCard = () => call<NewCard>("/api/cards", { method: "POST" });

/** What anyone with the link can see. */
export const cardInfo = (id: string) => call<{ n: number; open: boolean }>(`/api/cards/${id}`);

/** What the owner can see: averages over the first `counted` answers, which grows three at a time. */
export const ownerView = (id: string, ownerKey: string) =>
  call<{ n: number; counted: number; means: number[] | null }>(`/api/cards/${id}`, {
    headers: { "x-owner-key": ownerKey },
  });

export const rateCard = (id: string, ratings: readonly number[]) =>
  call<{ n: number }>(`/api/cards/${id}/ratings`, post({ ratings }));

export const deleteCard = (id: string, ownerKey: string) =>
  call<{ deleted: boolean }>(`/api/cards/${id}`, { method: "DELETE", headers: { "x-owner-key": ownerKey } });
