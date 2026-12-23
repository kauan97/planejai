-- "Pedidos ao Claude" (23/12/2026, docs/desenho-pedidos-claude.md): the tech lead asks for any fix from /admin/pedidos,
-- with or without leave to deploy; the automation session reads the queue every 10 minutes and answers here.
-- No personal data: the tech lead's own text and the Claude's replies. Closed requests are deleted after 90 days.
CREATE TABLE IF NOT EXISTS claude_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 3 AND 2000),
  deploy INTEGER NOT NULL DEFAULT 0 CHECK (deploy IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'fila' CHECK (status IN ('fila', 'lido', 'andamento', 'preciso', 'feito', 'publicado', 'recusado', 'cancelado')),
  commit_sha TEXT CHECK (commit_sha IS NULL OR commit_sha GLOB '[0-9a-f]*'),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  read_at TEXT,
  done_at TEXT,
  -- the bell: set when the Claude needs the tech lead or finishes; cleared when he opens it
  ring_at TEXT,
  seen_at TEXT
);
CREATE INDEX IF NOT EXISTS claude_requests_status ON claude_requests (status, updated_at);

-- The thread under a request: his follow-ups and the Claude's replies, oldest first.
CREATE TABLE IF NOT EXISTS claude_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES claude_requests (id) ON DELETE CASCADE,
  author TEXT NOT NULL CHECK (author IN ('voce', 'claude')),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS claude_messages_request ON claude_messages (request_id, id);
