-- Instagram radar and comments (19/12/2026, docs/desenho-radar-instagram.md).
-- Filled by radar-social.yml (daily, Graph API) and by the Claude's drafts (`npm run social -- drafts push`);
-- read and acted on in /admin/comentarios. No AI at runtime: the drafts are written offline, in Claude Code.

-- Comments on our own posts still without our reply. Personal data, kept to the minimum (tech lead, 19/12/2026):
-- the text only, never the commenter's user name, deleted once answered (here or in the app) and after 14 days.
CREATE TABLE IF NOT EXISTS ig_inbox (
  comment_id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL,
  -- Our post, to show what the comment is about (our own text, not personal data).
  media_permalink TEXT,
  media_caption TEXT CHECK (media_caption IS NULL OR length(media_caption) <= 300),
  text TEXT NOT NULL CHECK (length(text) <= 2200),
  commented_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ig_inbox_expires ON ig_inbox (expires_at);

-- Posts of other accounts worth a comment: outliers of the watched profiles (data/social/radar.json), the top posts
-- of the watched hashtags and posts that tagged us. 14 days. `owner` is a business or creator account (Business
-- Discovery only sees those); it stays NULL for hashtag and tag posts, whose owner may be a person.
CREATE TABLE IF NOT EXISTS ig_radar (
  media_id TEXT PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('perfil', 'hashtag', 'marcacao')),
  owner TEXT,
  tag TEXT,
  permalink TEXT NOT NULL,
  caption TEXT CHECK (caption IS NULL OR length(caption) <= 300),
  media_type TEXT,
  likes INTEGER,
  comments INTEGER,
  -- Likes + comments over the profile's median (perfil only).
  score REAL,
  posted_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ig_radar_expires ON ig_radar (expires_at);

-- The Claude's drafts. resposta: a reply to an ig_inbox comment, sent by responder-social.yml after the tech lead
-- taps "Enviar". comentario: a comment on an ig_radar post, which the tech lead posts by hand (the API cannot
-- comment on other accounts' posts). Our own text only. 30 days.
CREATE TABLE IF NOT EXISTS ig_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('resposta', 'comentario')),
  -- comment_id (resposta) or media_id (comentario).
  target_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 2 AND 600),
  -- Why this angle (comentario), for the tech lead.
  note TEXT CHECK (note IS NULL OR length(note) <= 200),
  -- rascunho → enviando (tapped, the Action runs) → enviado | falhou; feito: posted by hand; descartado.
  status TEXT NOT NULL CHECK (status IN ('rascunho', 'enviando', 'enviado', 'falhou', 'feito', 'descartado')),
  error TEXT CHECK (error IS NULL OR length(error) <= 300),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  UNIQUE (kind, target_id)
);
CREATE INDEX IF NOT EXISTS ig_drafts_status ON ig_drafts (kind, status);
