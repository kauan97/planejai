-- "Esse roteiro ajudou?" (06/12/2026, docs/desenho-d1-gravacao.md): rating 1-5 + optional short text.
-- No name, e-mail or IP. link_code = the short link of the itinerary that was rated (tech lead, 06/12/2026),
-- so the feedback can be read next to what the person saw. Kept 24 months; text deleted on request.
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  destino TEXT NOT NULL,
  dias INTEGER,
  nota INTEGER NOT NULL CHECK (nota BETWEEN 1 AND 5),
  texto TEXT CHECK (texto IS NULL OR length(texto) <= 280),
  publicavel INTEGER NOT NULL DEFAULT 0 CHECK (publicavel IN (0, 1)),
  aprovado INTEGER NOT NULL DEFAULT 0 CHECK (aprovado IN (0, 1)),
  link_code TEXT,
  via TEXT NOT NULL CHECK (via IN ('tela', 'pdf')),
  -- What showed the itinerary was used before the box appeared (pdf, share, scroll); null from /avaliar.
  sinal TEXT CHECK (sinal IS NULL OR sinal IN ('pdf', 'share', 'scroll'))
);
CREATE INDEX IF NOT EXISTS feedback_link_code ON feedback (link_code);
