/**
 * Every comment of one of our posts, to read them in Claude Code without screenshots (tech lead, 20/12/2026: a reel
 * went viral and the inbox only holds the unanswered ones). comentarios-social.yml fetches them into D1; the local
 * `social comments <post>` prints them and deletes them. Text only, never the user name, and gone in 48 h if never read.
 * The repo and the Action logs are public: the CI side prints counts only.
 */
import type { PostComment } from "./graph";
import { sql } from "./radar";

export const DUMP_KEEP_HOURS = 48;
const TEXT_MAX = 2200;

export type DumpRow = { commentId: string; text: string; commentedAt: string };

/** Comments by others with text, oldest first; ours (our replies posted as comments) are dropped. */
export function dumpRows(comments: PostComment[], me: { id: string; username: string }): DumpRow[] {
  const ours = (c: PostComment) => c.from?.id === me.id || c.from?.username?.toLowerCase() === me.username.toLowerCase();
  return comments
    .filter((c) => c.text?.trim() && c.timestamp && !ours(c))
    .map((c) => ({ commentId: c.id, text: c.text!.length > TEXT_MAX ? `${c.text!.slice(0, TEXT_MAX - 1)}…` : c.text!, commentedAt: c.timestamp! }))
    .sort((a, b) => a.commentedAt.localeCompare(b.commentedAt));
}

/** Replaces the dump of one post and purges every expired one. */
export function dumpSql(mediaId: string, rows: DumpRow[], now: Date): string {
  const at = now.toISOString();
  const expires = new Date(now.getTime() + DUMP_KEEP_HOURS * 3_600_000).toISOString();
  const out = [`DELETE FROM ig_comment_dump WHERE expires_at < ${sql(at)};`, `DELETE FROM ig_comment_dump WHERE media_id = ${sql(mediaId)};`];
  for (const r of rows) {
    out.push(
      `INSERT INTO ig_comment_dump (comment_id, media_id, text, commented_at, expires_at) VALUES (${[r.commentId, mediaId, r.text, r.commentedAt, expires].map(sql).join(", ")}) ON CONFLICT (comment_id) DO UPDATE SET text = excluded.text, expires_at = excluded.expires_at;`,
    );
  }
  return `${out.join("\n")}\n`;
}
