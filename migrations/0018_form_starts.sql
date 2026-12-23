-- Reach per person (23/12/2026, tech lead): "chegam ao roteiro" counted by people, not forms. The form-start beacon
-- carries the same 30-day visitor code as the itinerary (track.ts visitorId); one row per Brasília day × code, nothing
-- else (no destination, channel or time). Kept 90 days, like trips. Before this table, reach stays per form.
CREATE TABLE IF NOT EXISTS starts (
  day TEXT NOT NULL,
  visitante TEXT NOT NULL CHECK (length(visitante) = 12),
  PRIMARY KEY (day, visitante)
);
