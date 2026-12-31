-- Errors in the visitor's browser (docs/desenho-d1-gravacao.md, section 6): a daily count per page type, device, kind and
-- cleaned message. Nothing about the person: no address with a query, no link code, no visitor id. Kept for 90 days.
CREATE TABLE IF NOT EXISTS site_errors (
  day TEXT NOT NULL,
  page TEXT NOT NULL,
  device TEXT NOT NULL,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, page, device, kind, message)
);
