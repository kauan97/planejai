-- 06/12/2026: the stop menu asks what is wrong (closed, hours, location, other). SQLite cannot change a CHECK,
-- so place_reports is rebuilt with the same rows.
CREATE TABLE place_reports_new (
  day TEXT NOT NULL,
  destino TEXT NOT NULL,
  place_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('closed', 'hours', 'location', 'wrong')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, destino, place_id, kind)
);
INSERT INTO place_reports_new (day, destino, place_id, kind, n) SELECT day, destino, place_id, kind, n FROM place_reports;
DROP TABLE place_reports;
ALTER TABLE place_reports_new RENAME TO place_reports;

-- "Este guia ajudou?" on guides and place pages (06/12/2026, tech lead): a daily count per page and kind (like,
-- dislike, share). Nothing about the person; the vote itself stays on the device. Saved guides never leave it.
CREATE TABLE IF NOT EXISTS guide_votes (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('like', 'dislike', 'share')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path, kind)
);
