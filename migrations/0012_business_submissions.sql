-- "Cadastre seu negócio" (21/12/2026, tech lead): owners send what they want us to know; nothing reaches an
-- itinerary on its own. The tech lead approves in /admin/negocios and Claude moves the approved data into
-- data/<destino>/ with the source "informado pelo estabelecimento" (business-info.json gives the seal).
-- The only personal data in D1: the person responsible (name + e-mail or WhatsApp), with consent, erased when the
-- submission is refused and 12 months after it arrived (/privacidade). No IP, user agent or cookie.
CREATE TABLE IF NOT EXISTS business_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo', 'aprovado', 'recusado')),
  decided_at TEXT,
  destino TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('hospedagem', 'restaurante', 'bar', 'passeio', 'atracao', 'outro')),
  nome TEXT NOT NULL CHECK (length(nome) <= 120),
  endereco TEXT NOT NULL CHECK (length(endereco) <= 200),
  cep TEXT NOT NULL CHECK (length(cep) = 8),
  numero TEXT NOT NULL CHECK (length(numero) <= 10),
  complemento TEXT CHECK (complemento IS NULL OR length(complemento) <= 120),
  -- Lodging only: the listing's own page (query string dropped). Only the address, never its score or reviews.
  booking_url TEXT CHECK (booking_url IS NULL OR length(booking_url) <= 300),
  airbnb_url TEXT CHECK (airbnb_url IS NULL OR length(airbnb_url) <= 300),
  site TEXT CHECK (site IS NULL OR length(site) <= 200),
  whatsapp TEXT CHECK (whatsapp IS NULL OR length(whatsapp) <= 20),
  horarios TEXT CHECK (horarios IS NULL OR length(horarios) <= 300),
  faixa TEXT CHECK (faixa IS NULL OR faixa IN ('economico', 'conforto', 'luxo')),
  oferece TEXT,
  descricao TEXT CHECK (descricao IS NULL OR length(descricao) <= 600),
  contato_nome TEXT CHECK (contato_nome IS NULL OR length(contato_nome) <= 80),
  contato TEXT CHECK (contato IS NULL OR length(contato) <= 120),
  consent_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS business_submissions_status ON business_submissions (status, created_at);
