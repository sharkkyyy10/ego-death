-- Anonymous aggregate counters only. No per-person rows.
CREATE TABLE IF NOT EXISTS trait_counts (
  trait INTEGER NOT NULL,
  bucket INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (trait, bucket)
);
CREATE TABLE IF NOT EXISTS totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  n INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ip_hits (
  ip_hash TEXT NOT NULL,
  day INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (ip_hash, day)
);
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  n INTEGER NOT NULL,
  sums TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS card_raters (
  card_id TEXT NOT NULL,
  rater_hash TEXT NOT NULL,
  PRIMARY KEY (card_id, rater_hash)
);
