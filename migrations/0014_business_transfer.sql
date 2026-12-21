-- Transfer companies in "Cadastre seu negócio" (21/12/2026, tech lead: transfer and tour companies of Floripa). New
-- type 'transfer' and the routes they serve (free text, also for a tour company that does transfers). SQLite cannot
-- change a CHECK, so the table is rebuilt with the same rows (as in 0013).
CREATE TABLE business_submissions_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo', 'aprovado', 'recusado')),
  decided_at TEXT,
  destino TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('hospedagem', 'restaurante', 'bar', 'passeio', 'atracao', 'transfer', 'outro')),
  nome TEXT NOT NULL CHECK (length(nome) <= 120),
  endereco TEXT NOT NULL CHECK (length(endereco) <= 200),
  cep TEXT NOT NULL CHECK (length(cep) = 8),
  numero TEXT NOT NULL CHECK (length(numero) <= 10),
  complemento TEXT CHECK (complemento IS NULL OR length(complemento) <= 120),
  booking_url TEXT CHECK (booking_url IS NULL OR length(booking_url) <= 300),
  airbnb_url TEXT CHECK (airbnb_url IS NULL OR length(airbnb_url) <= 300),
  site TEXT CHECK (site IS NULL OR length(site) <= 200),
  whatsapp TEXT CHECK (whatsapp IS NULL OR length(whatsapp) <= 20),
  horarios TEXT CHECK (horarios IS NULL OR length(horarios) <= 300),
  faixa TEXT CHECK (faixa IS NULL OR faixa IN ('economico', 'conforto', 'luxo')),
  oferece TEXT,
  -- Transfer only (or a tour company that also does transfers): "aeroporto de Florianópolis → toda a Ilha, Garopaba".
  rotas TEXT CHECK (rotas IS NULL OR length(rotas) <= 300),
  descricao TEXT CHECK (descricao IS NULL OR length(descricao) <= 600),
  contato_nome TEXT CHECK (contato_nome IS NULL OR length(contato_nome) <= 80),
  contato TEXT CHECK (contato IS NULL OR length(contato) <= 120),
  consent_at TEXT NOT NULL
);
INSERT INTO business_submissions_new (id, created_at, status, decided_at, destino, tipo, nome, endereco, cep, numero, complemento, booking_url, airbnb_url, site, whatsapp, horarios, faixa, oferece, descricao, contato_nome, contato, consent_at)
  SELECT id, created_at, status, decided_at, destino, tipo, nome, endereco, cep, numero, complemento, booking_url, airbnb_url, site, whatsapp, horarios, faixa, oferece, descricao, contato_nome, contato, consent_at FROM business_submissions;
DROP TABLE business_submissions;
ALTER TABLE business_submissions_new RENAME TO business_submissions;
CREATE INDEX IF NOT EXISTS business_submissions_status ON business_submissions (status, created_at);
