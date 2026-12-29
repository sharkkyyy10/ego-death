// Edge entry point: static site + anonymous rarity statistics + friend ratings.
// Rarity: only per-trait bucket counters are stored. No rows per person, no
// identifiers: a contribution increments eight counters and the total.
// Friend ratings ("the third mirror"): an owner opens a card; friends rate the
// eight traits; only running sums are stored, and the owner sees averages only
// once at least MIN_RATERS friends have answered, so no single rating is exposed.
const TRAITS = 8;
const BUCKETS = 10;
const PRIOR_WEIGHT = 200; // pseudo-observations of a uniform prior
const CONTRIB_PER_IP_PER_DAY = 5;
const MAX_BODY = 4 * 1024;
const CARD_ID = /^[A-Za-z0-9_-]{16}$/;
const CARD_TTL_S = 30 * 24 * 3600;
const MIN_RATERS = 3;
const MAX_RATERS = 200;
const CARDS_PER_IP_PER_DAY = 10;

function randomId(bytes = 12) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function parseRatings(v) {
  if (!Array.isArray(v) || v.length !== TRAITS) return null;
  return v.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ? v : null;
}

async function cards(request, db, url) {
  const nowS = Math.floor(Date.now() / 1000);
  const day = Math.floor(nowS / 86400);
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  if (url.pathname === "/api/cards" && request.method === "POST") {
    const ipHash = await sha256hex(`${ip}|${day}|cards`);
    await db.prepare("DELETE FROM cards WHERE expires_at < ?1").bind(nowS).run();
    await db.prepare("DELETE FROM card_raters WHERE card_id NOT IN (SELECT id FROM cards)").run();
    const hits = await db.prepare("SELECT n FROM ip_hits WHERE ip_hash = ?1 AND day = ?2").bind(ipHash, day).first();
    if (hits && hits.n >= CARDS_PER_IP_PER_DAY) return bad("daily limit reached", 429);
    const id = randomId(12);
    const ownerKey = randomId(24);
    await db.batch([
      db
        .prepare("INSERT INTO cards (id, owner_hash, n, sums, expires_at) VALUES (?1, ?2, 0, ?3, ?4)")
        .bind(id, await sha256hex(ownerKey), JSON.stringify(new Array(TRAITS).fill(0)), nowS + CARD_TTL_S),
      db
        .prepare("INSERT INTO ip_hits (ip_hash, day, n) VALUES (?1, ?2, 1) ON CONFLICT(ip_hash, day) DO UPDATE SET n = n + 1")
        .bind(ipHash, day),
    ]);
    return json({ id, ownerKey, expiresAt: nowS + CARD_TTL_S }, 201);
  }
  const m = url.pathname.match(/^\/api\/cards\/([^/]+)(\/ratings)?$/);
  if (!m) return null;
  const id = m[1];
  if (!CARD_ID.test(id)) return bad("bad card id");
  const card = await db.prepare("SELECT * FROM cards WHERE id = ?1").bind(id).first();
  if (!card || card.expires_at < nowS) return bad("card not found or expired", 404);

  if (m[2] && request.method === "POST") {
    const text = await request.text();
    if (text.length > MAX_BODY) return bad("oversized body");
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return bad("invalid JSON");
    }
    const r = parseRatings(body.ratings);
    if (!r) return bad("ratings must be 8 integers 0..100");
    if (card.n >= MAX_RATERS) return bad("this card has enough ratings", 409);
    const raterHash = await sha256hex(`${ip}|${id}|rater`);
    const seen = await db.prepare("SELECT 1 AS ok FROM card_raters WHERE card_id = ?1 AND rater_hash = ?2").bind(id, raterHash).first();
    if (seen) return bad("you already rated this card", 409);
    await db.batch([
      // Added inside the statement: ratings that arrive together must not overwrite each other.
      db
        .prepare(
          "UPDATE cards SET n = n + 1, sums = (SELECT json_group_array(e.value + json_extract(?1, '$[' || e.key || ']')) FROM json_each(cards.sums) AS e) WHERE id = ?2",
        )
        .bind(JSON.stringify(r), id),
      db.prepare("INSERT INTO card_raters (card_id, rater_hash) VALUES (?1, ?2)").bind(id, raterHash),
    ]);
    return json({ ok: true, n: card.n + 1 }, 201);
  }

  const isOwner = (await sha256hex(request.headers.get("x-owner-key") || "")) === card.owner_hash;
  if (!m[2] && request.method === "GET") {
    if (!isOwner) return json({ id, n: card.n, open: card.n < MAX_RATERS });
    const ready = card.n >= MIN_RATERS;
    const means = ready ? JSON.parse(card.sums).map((s) => Math.round(s / card.n)) : null;
    return json({ id, n: card.n, minRaters: MIN_RATERS, means });
  }
  if (!m[2] && request.method === "DELETE") {
    if (!isOwner) return bad("forbidden", 403);
    await db.batch([
      db.prepare("DELETE FROM card_raters WHERE card_id = ?1").bind(id),
      db.prepare("DELETE FROM cards WHERE id = ?1").bind(id),
    ]);
    return json({ deleted: true });
  }
  return bad("not found", 404);
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
const bad = (msg, status = 400) => json({ error: msg }, status);

async function sha256hex(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseBuckets(value) {
  const arr = Array.isArray(value) ? value : String(value || "").split(",").map((s) => Number(s));
  if (arr.length !== TRAITS) return null;
  if (!arr.every((n) => Number.isInteger(n) && n >= 0 && n < BUCKETS)) return null;
  return arr;
}

// Rarity of a profile = product of smoothed marginal frequencies (naive independence),
// reported as "1 in N" and a tier. Smoothing keeps early results stable.
async function rarity(db, buckets) {
  const totalRow = await db.prepare("SELECT n FROM totals WHERE id = 1").first();
  const total = totalRow ? totalRow.n : 0;
  const { results } = await db.prepare("SELECT trait, bucket, n FROM trait_counts").all();
  const counts = new Map(results.map((r) => [`${r.trait}:${r.bucket}`, r.n]));
  let logP = 0;
  for (let t = 0; t < TRAITS; t++) {
    const n = counts.get(`${t}:${buckets[t]}`) || 0;
    const p = (n + PRIOR_WEIGHT / BUCKETS) / (total + PRIOR_WEIGHT);
    logP += Math.log(p);
  }
  const oneIn = Math.max(1, Math.round(Math.exp(-logP)));
  const tier = oneIn >= 1e6 ? "mythic" : oneIn >= 1e5 ? "legendary" : oneIn >= 1e4 ? "epic" : oneIn >= 1e3 ? "rare" : "common";
  return { total, oneIn, tier };
}

async function api(request, env, url) {
  const db = env.DB;
  if (url.pathname === "/api/health" && request.method === "GET") {
    const row = await db.prepare("SELECT 1 AS ok").first();
    return json({ db: row && row.ok === 1 ? "ok" : "down" });
  }
  if (url.pathname === "/api/rarity" && request.method === "GET") {
    const b = parseBuckets(url.searchParams.get("b"));
    if (!b) return bad("b must be 8 comma-separated integers 0..9");
    return json(await rarity(db, b));
  }
  if (url.pathname === "/api/contribute" && request.method === "POST") {
    const text = await request.text();
    if (text.length > MAX_BODY) return bad("oversized body");
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return bad("invalid JSON");
    }
    if (body.consent !== true) return bad("consent must be true");
    const b = parseBuckets(body.buckets);
    if (!b) return bad("buckets must be 8 integers 0..9");
    const day = Math.floor(Date.now() / 86400000);
    const ipHash = await sha256hex(`${request.headers.get("cf-connecting-ip") || "0.0.0.0"}|${day}|contrib`);
    await db.prepare("DELETE FROM ip_hits WHERE day < ?1").bind(day).run();
    const hits = await db.prepare("SELECT n FROM ip_hits WHERE ip_hash = ?1 AND day = ?2").bind(ipHash, day).first();
    if (hits && hits.n >= CONTRIB_PER_IP_PER_DAY) return bad("daily limit reached", 429);
    await db.batch([
      ...b.map((bucket, trait) =>
        db
          .prepare(
            "INSERT INTO trait_counts (trait, bucket, n) VALUES (?1, ?2, 1) ON CONFLICT(trait, bucket) DO UPDATE SET n = n + 1",
          )
          .bind(trait, bucket),
      ),
      db.prepare("INSERT INTO totals (id, n) VALUES (1, 1) ON CONFLICT(id) DO UPDATE SET n = n + 1"),
      db
        .prepare("INSERT INTO ip_hits (ip_hash, day, n) VALUES (?1, ?2, 1) ON CONFLICT(ip_hash, day) DO UPDATE SET n = n + 1")
        .bind(ipHash, day),
    ]);
    return json(await rarity(db, b), 201);
  }
  const c = await cards(request, db, url);
  if (c) return c;
  return bad("not found", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/healthz") {
      return new Response("ok", { headers: { "content-type": "text/plain", "cache-control": "no-store" } });
    }
    if (url.pathname.startsWith("/api/")) {
      try {
        return await api(request, env, url);
      } catch {
        return bad("internal error", 500);
      }
    }
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && (request.headers.get("accept") || "").includes("text/html")) {
      return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }
    return res;
  },
};
