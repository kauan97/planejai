-- Most-read guides (23/12/2026, tech lead): per guide or place page and Brasília day, how many opened it ("visita"),
-- read to the middle ("meio") and to the end of the text ("fim"), and clicked to build an itinerary ("cta"). A daily
-- count, nothing about the person (each kind once per page and tab). Kept 13 months, like place_hits.
CREATE TABLE IF NOT EXISTS guide_reads (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('visita', 'meio', 'fim', 'cta')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path, kind)
);
-- The last guide opened in the same tab before the itinerary (only a published guide path): which guides turn into trips.
ALTER TABLE trips ADD COLUMN guia TEXT;
