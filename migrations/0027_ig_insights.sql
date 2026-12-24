-- Reels performance in /admin (24/12/2026, docs/desenho-metricas-instagram.md): one daily snapshot of our own reels'
-- lifetime numbers and of the account. Only counts of our posts, nothing about people. Kept 2 years (insights.ts).
CREATE TABLE IF NOT EXISTS ig_media (
  media_id TEXT PRIMARY KEY CHECK (length(media_id) BETWEEN 1 AND 40 AND media_id NOT GLOB '*[^0-9]*'),
  post_id TEXT CHECK (post_id IS NULL OR length(post_id) <= 80),
  permalink TEXT CHECK (permalink IS NULL OR length(permalink) <= 300),
  caption TEXT CHECK (caption IS NULL OR length(caption) <= 140),
  posted_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ig_media_daily (
  day TEXT NOT NULL,
  media_id TEXT NOT NULL,
  taken_at TEXT NOT NULL,
  views INTEGER,
  reach INTEGER,
  likes INTEGER,
  comments INTEGER,
  saved INTEGER,
  shares INTEGER,
  avg_watch_ms INTEGER,
  skip_rate REAL,
  PRIMARY KEY (day, media_id)
);
CREATE TABLE IF NOT EXISTS ig_account_daily (
  day TEXT PRIMARY KEY,
  followers INTEGER,
  media_count INTEGER,
  profile_views INTEGER,
  link_taps INTEGER,
  taken_at TEXT
);
