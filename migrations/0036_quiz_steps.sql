-- The quiz goes from 4 to 7 questions (02/01/2027, docs/desenho-fluxo-sugestoes-personalizar.md): steps "q5", "q6" and
-- "q7", beside the ones from 0032. Still only the question's number, never the answer. SQLite cannot change a CHECK, so
-- the table is rebuilt with the same rows. Apply before the deploy: without it the new steps are ignored in silence.
CREATE TABLE steps_new (
  day TEXT NOT NULL,
  step TEXT NOT NULL CHECK (step IN ('f-origem', 'f-quem', 'f-quando', 'f-extras', 'f-continuar', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'sugestoes', 'escolha', 'roteiro', 'pdf', 'compartilhar')),
  visitante TEXT NOT NULL CHECK (length(visitante) = 12),
  secs INTEGER CHECK (secs IS NULL OR (secs >= 0 AND secs <= 21600)),
  PRIMARY KEY (day, step, visitante)
);
INSERT INTO steps_new (day, step, visitante, secs) SELECT day, step, visitante, secs FROM steps;
DROP TABLE steps;
ALTER TABLE steps_new RENAME TO steps;
