-- Taps on a sight's ticket link (docs/desenho-ingressos-afiliados.md): a daily count per sight, seller and where it was
-- tapped (roteiro, guia, ig, story, reel). Nothing about the person. Counts older than 13 months go.
CREATE TABLE IF NOT EXISTS ticket_clicks (
  day TEXT NOT NULL,
  place TEXT NOT NULL,
  seller TEXT NOT NULL,
  source TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, place, seller, source)
);
