-- Core Web Vitals in the field (16/12/2026): a daily histogram per metric × page type × device class.
-- `upto` is the bucket's upper bound (ms, or the CLS score; 1e9 = above the last bound). No path, IP, user agent or id:
-- only counts. Kept 13 months (one year of seasons to compare).
CREATE TABLE IF NOT EXISTS vitals (
  day TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('LCP', 'INP', 'CLS', 'TTFB')),
  page TEXT NOT NULL,
  device TEXT NOT NULL CHECK (device IN ('celular', 'computador')),
  upto REAL NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric, page, device, upto)
);
