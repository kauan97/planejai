-- Booking clicks by type and program (03/12/2026), e.g. "hospedagem-booking". Counts only, nothing about the person.
CREATE TABLE IF NOT EXISTS clicks (
  day TEXT NOT NULL,
  detail TEXT NOT NULL,
  destino TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, detail, destino)
);
