-- Admin panel (17/12/2026, docs/desenho-painel-admin.md).
-- History of every Instagram post as seen in /admin, Jira-like: the tech lead's change requests and approvals
-- (written by the panel) and the Claude's deliveries (written by `npm run social -- stage | revisar`).
-- Workflow steps (approved by the Action, published, story, error, media removed) come from post.json, not from here.
CREATE TABLE IF NOT EXISTS social_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  -- The post.json revision the entry is about (for a Claude delivery: the revision it created).
  revision INTEGER NOT NULL,
  actor TEXT NOT NULL CHECK (actor IN ('tech_lead', 'claude')),
  -- alteracao: change request; aprovacao: "Aprovar" tapped; desaprovacao: "Voltar para revisão" tapped (out of the
  -- publishing queue); criado: first version on show; revisao: a new revision.
  kind TEXT NOT NULL CHECK (kind IN ('alteracao', 'aprovacao', 'desaprovacao', 'criado', 'revisao')),
  -- Request: the part it points at ("Slide 2"). Delivery: what changed ("Legenda, Vídeo").
  target TEXT,
  body TEXT CHECK (body IS NULL OR length(body) <= 2000),
  created_at TEXT NOT NULL,
  -- Deliveries: JSON [{part, kind, before, after}] (src/social/revision.ts diffPost): the before/after in the history.
  changes TEXT CHECK (changes IS NULL OR length(changes) <= 20000),
  -- Requests: closed by the delivery of revision `resolved_revision`.
  resolved_at TEXT,
  resolved_revision INTEGER,
  -- Deliveries: notification in the panel's bell until the tech lead opens it.
  seen_at TEXT
);
CREATE INDEX IF NOT EXISTS social_activity_post ON social_activity (post_id, id);
CREATE INDEX IF NOT EXISTS social_activity_unseen ON social_activity (actor, seen_at);

-- Failed admin logins per 15-minute window (no IP, no user name): 10 failures lock the login until the next window.
CREATE TABLE IF NOT EXISTS admin_login_fail (
  bucket TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);
