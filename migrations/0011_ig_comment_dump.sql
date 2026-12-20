-- Every comment of one of our posts, read in Claude Code (`npm run social -- comments <post>`) to group the doubts of a
-- post that took off (20/12/2026, docs/desenho-radar-instagram.md). Filled on demand by comentarios-social.yml.
-- Personal data, kept to the minimum: the text only, never the user name; deleted as soon as it is read and, unread,
-- after 48 hours.
CREATE TABLE IF NOT EXISTS ig_comment_dump (
  comment_id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL,
  text TEXT NOT NULL CHECK (length(text) <= 2200),
  commented_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ig_comment_dump_media ON ig_comment_dump (media_id);
CREATE INDEX IF NOT EXISTS ig_comment_dump_expires ON ig_comment_dump (expires_at);
