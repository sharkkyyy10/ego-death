// Edge entry point: static site + anonymous rarity statistics + friend ratings.
// Rarity: only per-trait bucket counters are stored. No rows per person, no
// identifiers: a contribution increments eight counters and the total.
// Friend ratings ("the third mirror"): an owner opens a card; friends rate the
// eight traits; only running sums are stored, and the owner sees averages that
// change only after every MIN_RATERS new answers, so no single rating is exposed.
// A card number is stored as a hash. The number itself keys the hash of each
// friend's address, so the database alone can't be searched for either.
const TRAITS = 8;
const BUCKETS = 10;
const PRIOR_WEIGHT = 200; // pseudo-observations of a uniform prior
const CONTRIB_PER_IP_PER_DAY = 5;
const MAX_BODY = 4 * 1024;
const CARD_ID = /^[A-Za-z0-9_-]{16}$/;
const CARD_TTL_S = 30 * 24 * 3600;
const MIN_RATERS = 3;
const MAX_RATERS = 66 * MIN_RATERS;
const CARDS_PER_IP_PER_DAY = 10;

function randomId(bytes = 12) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function parseRatings(v) {
  if (!Array.isArray(v) || v.length !== TRAITS) return null;
  return v.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ? v : null;
}

// One household usually holds a whole IPv6 /64, which is 2^64 addresses. Count it as one.
function network(request) {
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...new Array(Math.max(0, gap)).fill("0"), ...right];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}

// Deletes what is out of date. Runs before every write, because there is no scheduled job.
async function purge(db, nowS) {
  const day = Math.floor(nowS / 86400);
  await db.batch([
    db.prepare("DELETE FROM ip_hits WHERE day < ?1").bind(day),
    db.prepare("DELETE FROM day_salts WHERE day < ?1").bind(day),
    db.prepare("DELETE FROM cards WHERE expires_at < ?1").bind(nowS),
    db.prepare("DELETE FROM card_raters WHERE card_id NOT IN (SELECT id FROM cards)"),
    db.prepare("DELETE FROM card_released WHERE card_id NOT IN (SELECT id FROM cards)"),
  ]);
}

// Counts one use of `scope` by this network today and tells whether it is within the limit. The count is
// raised and read in one statement, so requests that arrive together can't slip past. The address is hashed
// with a random key that lives for a day; once the key is gone, the hash can't be traced back.
async function withinLimit(request, db, scope, limit, nowS) {
  const day = Math.floor(nowS / 86400);
  await db.prepare("INSERT OR IGNORE INTO day_salts (day, salt) VALUES (?1, ?2)").bind(day, randomId(24)).run();
  const { salt } = await db.prepare("SELECT salt FROM day_salts WHERE day = ?1").bind(day).first();
  const row = await db
    .prepare("INSERT INTO ip_hits (ip_hash, day, n) VALUES (?1, ?2, 1) ON CONFLICT(ip_hash, day) DO UPDATE SET n = n + 1 RETURNING n")
    .bind(await hmac(salt, `${network(request)}|${scope}`), day)
    .first();
  return row.n <= limit;
}

// Reads a small JSON body, and stops reading as soon as it is too big.
async function readJson(request) {
  const chunks = [];
  let size = 0;
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BODY) {
        await reader.cancel();
        return { error: "oversized body" };
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    return body && typeof body === "object" ? { body } : { error: "invalid JSON" };
  } catch {
    return { error: "invalid JSON" };
  }
}

// Other websites must not be able to write in the name of their visitors.
function foreign(request, url) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = request.headers.get("origin");
  return origin !== null && origin !== url.origin;
}

async function cards(request, db, url, nowS) {
  if (url.pathname === "/api/cards" && request.method === "POST") {
    await purge(db, nowS);
    if (!(await withinLimit(request, db, "cards", CARDS_PER_IP_PER_DAY, nowS))) return bad("daily limit reached", 429);
    const id = randomId(12);
    const ownerKey = randomId(24);
    await db
      .prepare("INSERT INTO cards (id, owner_hash, n, sums, expires_at) VALUES (?1, ?2, 0, ?3, ?4)")
      .bind(await sha256hex(`card|${id}`), await sha256hex(ownerKey), JSON.stringify(new Array(TRAITS).fill(0)), nowS + CARD_TTL_S)
      .run();
    return json({ id, ownerKey, expiresAt: nowS + CARD_TTL_S }, 201);
  }
  const m = url.pathname.match(/^\/api\/cards\/([^/]+)(\/ratings)?$/);
  if (!m) return null;
  const id = m[1];
  if (!CARD_ID.test(id)) return bad("bad card id");
  const key = await sha256hex(`card|${id}`);
  const card = await db.prepare("SELECT * FROM cards WHERE id = ?1").bind(key).first();
  if (!card || card.expires_at < nowS) return bad("card not found or expired", 404);

  if (m[2] && request.method === "POST") {
    const { body, error } = await readJson(request);
    if (error) return bad(error);
    const r = parseRatings(body.ratings);
    if (!r) return bad("ratings must be 8 integers 0..100");
    if (card.n >= MAX_RATERS) return bad("this card has enough ratings", 409);
    const raterHash = await hmac(id, `${network(request)}|rater`);
    const seen = () =>
      db.prepare("SELECT 1 AS ok FROM card_raters WHERE card_id = ?1 AND rater_hash = ?2").bind(key, raterHash).first();
    if (await seen()) return bad("you already rated this card", 409);
    try {
      await db.batch([
        // Comes first: a second answer that arrived at the same moment breaks the key and undoes the batch.
        db.prepare("INSERT INTO card_raters (card_id, rater_hash) VALUES (?1, ?2)").bind(key, raterHash),
        // Added inside the statement: ratings that arrive together must not overwrite each other.
        db
          .prepare(
            "UPDATE cards SET n = n + 1, sums = (SELECT json_group_array(e.value + json_extract(?1, '$[' || e.key || ']')) FROM json_each(cards.sums) AS e) WHERE id = ?2 AND n < ?3",
          )
          .bind(JSON.stringify(r), key, MAX_RATERS),
        // The owner only ever sees this copy, which is taken after every third answer.
        db
          .prepare(
            "INSERT INTO card_released (card_id, n, sums) SELECT id, n, sums FROM cards WHERE id = ?1 AND n % ?2 = 0 ON CONFLICT(card_id) DO UPDATE SET n = excluded.n, sums = excluded.sums",
          )
          .bind(key, MIN_RATERS),
      ]);
    } catch (e) {
      if (await seen()) return bad("you already rated this card", 409);
      throw e;
    }
    return json({ ok: true, n: card.n + 1 }, 201);
  }

  const isOwner = (await sha256hex(request.headers.get("x-owner-key") || "")) === card.owner_hash;
  if (!m[2] && request.method === "GET") {
    if (!isOwner) return json({ id, n: card.n, open: card.n < MAX_RATERS });
    const released = await db.prepare("SELECT n, sums FROM card_released WHERE card_id = ?1").bind(key).first();
    const means = released ? JSON.parse(released.sums).map((s) => Math.round(s / released.n)) : null;
    return json({ id, n: card.n, minRaters: MIN_RATERS, counted: released ? released.n : 0, means });
  }
  if (!m[2] && request.method === "DELETE") {
    if (!isOwner) return bad("forbidden", 403);
    await db.batch([
      db.prepare("DELETE FROM card_raters WHERE card_id = ?1").bind(key),
      db.prepare("DELETE FROM card_released WHERE card_id = ?1").bind(key),
      db.prepare("DELETE FROM cards WHERE id = ?1").bind(key),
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

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256hex = async (text) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
async function hmac(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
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
  const nowS = Math.floor(Date.now() / 1000);
  if (request.method !== "GET" && foreign(request, url)) return bad("requests from other sites are refused", 403);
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
    const { body, error } = await readJson(request);
    if (error) return bad(error);
    if (body.consent !== true) return bad("consent must be true");
    const b = parseBuckets(body.buckets);
    if (!b) return bad("buckets must be 8 integers 0..9");
    await purge(db, nowS);
    if (!(await withinLimit(request, db, "contrib", CONTRIB_PER_IP_PER_DAY, nowS))) return bad("daily limit reached", 429);
    await db.batch([
      ...b.map((bucket, trait) =>
        db
          .prepare(
            "INSERT INTO trait_counts (trait, bucket, n) VALUES (?1, ?2, 1) ON CONFLICT(trait, bucket) DO UPDATE SET n = n + 1",
          )
          .bind(trait, bucket),
      ),
      db.prepare("INSERT INTO totals (id, n) VALUES (1, 1) ON CONFLICT(id) DO UPDATE SET n = n + 1"),
    ]);
    return json(await rarity(db, b), 201);
  }
  const c = await cards(request, db, url, nowS);
  if (c) return c;
  return bad("not found", 404);
}

// The same policy as the <meta> tag in site/index.html, plus frame-ancestors, which only works as a header.
const PAGE_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types reader; frame-ancestors 'none'";
// The script that reads the listening history gets a policy of its own: no network at all.
const READER = /^\/assets\/worker-[\w-]+\.js$/;
const READER_CSP = "default-src 'none'; script-src 'self'";

function harden(res, path) {
  const out = new Response(res.body, res);
  const set = (k, v) => out.headers.set(k, v);
  set("content-security-policy", READER.test(path) ? READER_CSP : PAGE_CSP);
  set("x-content-type-options", "nosniff");
  set("x-frame-options", "DENY");
  set("referrer-policy", "no-referrer");
  set("cross-origin-opener-policy", "same-origin");
  set("strict-transport-security", "max-age=31536000");
  // The motion sensors tilt the card. Everything else is switched off.
  set("permissions-policy", "accelerometer=(self), gyroscope=(self), camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  return out;
}

async function respond(request, env, url) {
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
  if (url.pathname.startsWith("/assets/")) {
    // The asset store answers unknown paths with the home page. A script must never get that.
    if (res.status === 404 || (res.headers.get("content-type") || "").includes("text/html")) return bad("not found", 404);
    // File names contain a hash of the content, so they never change.
    if (res.status !== 200) return res;
    const kept = new Response(res.body, res);
    kept.headers.set("cache-control", "public, max-age=31536000, immutable");
    return kept;
  }
  if (res.status === 404 && (request.headers.get("accept") || "").includes("text/html")) {
    return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
  }
  return res;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    return harden(await respond(request, env, url), url.pathname);
  },
};
