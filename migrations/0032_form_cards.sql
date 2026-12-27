-- Where people stop inside the form (26/12/2026, docs/desenho-melhorias-funil.md): the first touch of each card of the
-- form ("f-origem", "f-quem", "f-quando", "f-extras") and the first tap on Continuar ("f-continuar"), beside the steps
-- that already existed (0021). Only the card's name, never what was chosen. SQLite cannot change a CHECK, so the table
-- is rebuilt with the same rows.
CREATE TABLE steps_new (
  day TEXT NOT NULL,
  step TEXT NOT NULL CHECK (step IN ('f-origem', 'f-quem', 'f-quando', 'f-extras', 'f-continuar', 'q1', 'q2', 'q3', 'q4', 'sugestoes', 'escolha', 'roteiro', 'pdf', 'compartilhar')),
  visitante TEXT NOT NULL CHECK (length(visitante) = 12),
  secs INTEGER CHECK (secs IS NULL OR (secs >= 0 AND secs <= 21600)),
  PRIMARY KEY (day, step, visitante)
);
INSERT INTO steps_new (day, step, visitante, secs) SELECT day, step, visitante, secs FROM steps;
DROP TABLE steps;
ALTER TABLE steps_new RENAME TO steps;
