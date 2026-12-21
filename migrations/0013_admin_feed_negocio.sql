-- The bell also rings for "Cadastre seu negócio" (21/12/2026). SQLite cannot change a CHECK, so admin_feed is rebuilt
-- with the same rows (as in 0006 for place_reports).
CREATE TABLE admin_feed_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('avaliacao', 'curtida', 'reporte', 'marco', 'negocio')),
  dedupe TEXT NOT NULL UNIQUE,
  n INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  detail TEXT,
  href TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  seen_at TEXT
);
INSERT INTO admin_feed_new (id, kind, dedupe, n, title, detail, href, created_at, updated_at, seen_at)
  SELECT id, kind, dedupe, n, title, detail, href, created_at, updated_at, seen_at FROM admin_feed;
DROP TABLE admin_feed;
ALTER TABLE admin_feed_new RENAME TO admin_feed;
CREATE INDEX IF NOT EXISTS admin_feed_unseen ON admin_feed (seen_at, updated_at);
