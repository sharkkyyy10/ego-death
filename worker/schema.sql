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
-- What the owner of a card may see: a copy of the sums taken after every third answer.
CREATE TABLE IF NOT EXISTS card_released (
  card_id TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  sums TEXT NOT NULL
);
-- Random key for the hashes in ip_hits. Deleted with them when the day is over.
CREATE TABLE IF NOT EXISTS day_salts (
  day INTEGER PRIMARY KEY,
  salt TEXT NOT NULL
);
