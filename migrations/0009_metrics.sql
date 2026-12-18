-- Admin panel, phase 2 (18/12/2026, docs/desenho-painel-admin.md): itineraries, places ranking and the bell.
-- No IP, user agent, cookie or person id anywhere; each table has a retention and a line on /privacidade.

-- One row per itinerary shown (browser tab × destination × days). Whitelisted fields only, never the raw query:
-- no `gest` (sensitive), no children's ages, no cuisine or diet. Hour rounded. Kept 90 days (the daily funnel in
-- `events` keeps the long view).
CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY CHECK (length(id) = 12),
  created_hour TEXT NOT NULL,
  destino TEXT NOT NULL,
  dias INTEGER,
  versao INTEGER,
  versoes INTEGER NOT NULL DEFAULT 1,
  via TEXT NOT NULL,
  mes INTEGER,
  adultos INTEGER,
  criancas INTEGER,
  categoria TEXT,
  ocasiao TEXT,
  orcamento TEXT,
  origem_uf TEXT,
  pdf_at TEXT,
  shared_at TEXT,
  saved_at TEXT,
  booked_at TEXT,
  rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5)
);
CREATE INDEX IF NOT EXISTS trips_created ON trips (created_hour);

-- Places ranking: how often each place is in an itinerary (first version) and in a downloaded PDF, per day.
-- An aggregate on purpose: a list of places per itinerary would be a near-unique trail. Kept 13 months.
CREATE TABLE IF NOT EXISTS place_hits (
  day TEXT NOT NULL,
  destino TEXT NOT NULL,
  place_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('roteiro', 'pdf')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, destino, place_id, kind)
);

-- The bell of /admin: interactions written by the public routes. Same thing on the same day is one row with a count
-- (dedupe), so the bell does not ring all day. Kept 90 days.
CREATE TABLE IF NOT EXISTS admin_feed (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('avaliacao', 'curtida', 'reporte', 'marco')),
  dedupe TEXT NOT NULL UNIQUE,
  n INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  detail TEXT,
  href TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  seen_at TEXT
);
CREATE INDEX IF NOT EXISTS admin_feed_unseen ON admin_feed (seen_at, updated_at);

-- Small admin settings (e.g. the last daily summary the tech lead opened).
CREATE TABLE IF NOT EXISTS admin_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
