-- Anonymous funnel (03/12/2026): one row per day × event × destination × where the visit came from.
-- No IP, user agent, cookie or person id: only counts.
CREATE TABLE IF NOT EXISTS events (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  destino TEXT NOT NULL,
  via TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, destino, via)
);
