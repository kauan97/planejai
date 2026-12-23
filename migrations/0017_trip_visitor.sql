-- Unique people in the admin metrics (23/12/2026, docs/desenho-painel-admin.md): a random visitor code kept in the
-- browser's localStorage and replaced every 30 days, sent only with "roteiro" and stored only here. No IP, user agent
-- or cookie; never in `events`, short links or feedback. The row is deleted with the trip (90 days).
-- Rows before this column count as one person each (COALESCE(visitante, id)).
ALTER TABLE trips ADD COLUMN visitante TEXT CHECK (visitante IS NULL OR length(visitante) = 12);
CREATE INDEX IF NOT EXISTS trips_visitor ON trips (visitante);
