-- The moment of the last report of the day (27/12/2026, tech lead: every admin report shows hour and minute). UTC
-- instant, only for the /admin list; null for reports made before this column. Nothing about the person.
ALTER TABLE place_reports ADD COLUMN last_at TEXT;
