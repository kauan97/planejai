-- Holiday houses in "Cadastre seu negócio" (22/12/2026, tech lead: an owner who lets her own houses). New type
-- 'temporada' with guests, bedrooms, bathrooms, parking spaces, minimum stay, distance to the beach and access; and photos for
-- lodging, kept in R2 (binding FOTOS) as a JSON array of keys in `fotos`, with when the rights box was ticked.
-- The full address of a private house is never shown on the site (only the neighborhood). SQLite cannot change a
-- CHECK, so the table is rebuilt with the same rows (as in 0014).
CREATE TABLE business_submissions_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo', 'aprovado', 'recusado')),
  decided_at TEXT,
  destino TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('hospedagem', 'temporada', 'restaurante', 'bar', 'passeio', 'atracao', 'transfer', 'outro')),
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
  rotas TEXT CHECK (rotas IS NULL OR length(rotas) <= 300),
  descricao TEXT CHECK (descricao IS NULL OR length(descricao) <= 600),
  contato_nome TEXT CHECK (contato_nome IS NULL OR length(contato_nome) <= 80),
  contato TEXT CHECK (contato IS NULL OR length(contato) <= 120),
  consent_at TEXT NOT NULL,
  passeios TEXT CHECK (passeios IS NULL OR length(passeios) <= 2000),
  passeios_outros TEXT CHECK (passeios_outros IS NULL OR length(passeios_outros) <= 300),
  capacidade INTEGER CHECK (capacidade IS NULL OR capacidade BETWEEN 1 AND 40),
  quartos INTEGER CHECK (quartos IS NULL OR quartos BETWEEN 0 AND 20),
  banheiros INTEGER CHECK (banheiros IS NULL OR banheiros BETWEEN 1 AND 20),
  vagas INTEGER CHECK (vagas IS NULL OR vagas BETWEEN 0 AND 10),
  estadia_min INTEGER CHECK (estadia_min IS NULL OR estadia_min BETWEEN 1 AND 60),
  praia TEXT CHECK (praia IS NULL OR praia IN ('100', '300', '800', 'longe')),
  fotos TEXT CHECK (fotos IS NULL OR length(fotos) <= 600),
  fotos_direitos_at TEXT,
  -- How the house is reached: paved street, dirt road or steep slope, or stairs (travel-critic).
  acesso TEXT CHECK (acesso IS NULL OR acesso IN ('asfalto', 'terra', 'escadaria'))
);
INSERT INTO business_submissions_new (id, created_at, status, decided_at, destino, tipo, nome, endereco, cep, numero, complemento, booking_url, airbnb_url, site, whatsapp, horarios, faixa, oferece, rotas, descricao, contato_nome, contato, consent_at, passeios, passeios_outros)
  SELECT id, created_at, status, decided_at, destino, tipo, nome, endereco, cep, numero, complemento, booking_url, airbnb_url, site, whatsapp, horarios, faixa, oferece, rotas, descricao, contato_nome, contato, consent_at, passeios, passeios_outros FROM business_submissions;
DROP TABLE business_submissions;
ALTER TABLE business_submissions_new RENAME TO business_submissions;
CREATE INDEX IF NOT EXISTS business_submissions_status ON business_submissions (status, created_at);
