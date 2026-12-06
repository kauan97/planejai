-- Short link of a shared itinerary (06/12/2026, docs/desenho-d1-gravacao.md): the PDF QR code.
-- Stores only the itinerary query (no name, e-mail or IP); unused links are deleted after 12 months.
CREATE TABLE IF NOT EXISTS short_links (
  code TEXT PRIMARY KEY,
  path TEXT NOT NULL CHECK (path IN ('/r', '/es/r')),
  query TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0
);
