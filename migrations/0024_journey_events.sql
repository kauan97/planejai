-- Journey history per anonymous visitor (tech lead, 24/12/2026): pages with their answers (the URL state, never
-- `gest`), clicks by their visible label, days seen, swaps ("X por Y") and each itinerary shown. Kept 30 days
-- (JOURNEY_PRUNE). No IP, user agent or typed text.
CREATE TABLE IF NOT EXISTS journey_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor TEXT NOT NULL,
  tab TEXT NOT NULL,
  eid TEXT NOT NULL,
  rid TEXT,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,
  page TEXT,
  detail TEXT,
  q TEXT,
  summary TEXT
);
CREATE INDEX IF NOT EXISTS journey_visitor_at ON journey_events (visitor, at);
CREATE INDEX IF NOT EXISTS journey_at ON journey_events (at);
-- A batch sent while the page unloads is kept in the tab and sent again by the next page: the copy is ignored.
CREATE UNIQUE INDEX IF NOT EXISTS journey_tab_eid ON journey_events (tab, eid);
