-- "Este lugar fechou ou está errado?" (06/12/2026, docs/desenho-d1-gravacao.md): daily count per place and kind.
-- Nothing about the person; kept 24 months. Nothing leaves an itinerary on its own: the tech lead reviews.
CREATE TABLE IF NOT EXISTS place_reports (
  day TEXT NOT NULL,
  destino TEXT NOT NULL,
  place_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('closed', 'wrong')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, destino, place_id, kind)
);
