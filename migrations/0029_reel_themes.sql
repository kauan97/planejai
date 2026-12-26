-- Reel themes the tech lead approves before any reel is made (tech lead, 25/12/2026, pedido #7; src/admin/reel-themes.ts).
-- The Claude suggests them (npm run temas -- push), he approves or refuses in /admin/temas or writes his own, and the 9h
-- automation makes reels only from approved themes not used yet. No personal data: themes, sources and his notes.
CREATE TABLE reel_themes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 3 AND 60),
  tema TEXT NOT NULL CHECK (length(tema) BETWEEN 3 AND 140),
  cidade TEXT CHECK (cidade IS NULL OR length(cidade) <= 40),
  formato TEXT CHECK (formato IS NULL OR length(formato) <= 60),
  por_que TEXT CHECK (por_que IS NULL OR length(por_que) <= 400),
  roteiro TEXT CHECK (roteiro IS NULL OR length(roteiro) <= 900),
  fontes TEXT CHECK (fontes IS NULL OR length(fontes) <= 1200),
  origem TEXT NOT NULL CHECK (origem IN ('claude', 'tech_lead')),
  status TEXT NOT NULL CHECK (status IN ('sugerido', 'aprovado', 'recusado', 'usado')),
  nota TEXT CHECK (nota IS NULL OR length(nota) <= 600),
  post_id TEXT CHECK (post_id IS NULL OR length(post_id) <= 80),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  used_at TEXT
);
CREATE INDEX reel_themes_status ON reel_themes (status, created_at);
