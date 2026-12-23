-- Funnel per person (23/12/2026, docs/desenho-painel-admin.md): each step between the form and the PDF, once per visitor
-- code and day, with the seconds since the form was opened in that tab (null when there was no form: a shared link).
-- Only the day, the step, the 30-day random code and the seconds; deleted after 90 days (trips.ts STEPS_PRUNE).
CREATE TABLE IF NOT EXISTS steps (
  day TEXT NOT NULL,
  step TEXT NOT NULL CHECK (step IN ('q1', 'q2', 'q3', 'q4', 'sugestoes', 'escolha', 'roteiro', 'pdf', 'compartilhar')),
  visitante TEXT NOT NULL CHECK (length(visitante) = 12),
  secs INTEGER CHECK (secs IS NULL OR (secs >= 0 AND secs <= 21600)),
  PRIMARY KEY (day, step, visitante)
);
