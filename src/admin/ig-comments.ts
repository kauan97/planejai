/**
 * /admin/comentarios (docs/desenho-radar-instagram.md): the D1 side of the Instagram radar (migrations/0010_ig_radar.sql).
 * Replies go out through responder-social.yml (the Instagram token lives only in GitHub); comments on other
 * accounts' posts are posted by the tech lead by hand, the API cannot.
 */
import { REPLY_MAX } from "@/social/drafts";
import { DRAFT_KEEP_DAYS } from "@/social/radar";
import type { D1Db } from "./store";

export type DraftStatus = "rascunho" | "enviando" | "enviado" | "falhou" | "feito" | "descartado";

export type ReplyItem = {
  draft_id: number | null;
  comment_id: string;
  media_permalink: string | null;
  media_caption: string | null;
  text: string;
  commented_at: string;
  body: string | null;
  status: DraftStatus | null;
  error: string | null;
  updated_at: string | null;
};

export type CommentItem = {
  draft_id: number;
  media_id: string;
  source: "perfil" | "hashtag" | "marcacao";
  owner: string | null;
  tag: string | null;
  permalink: string;
  caption: string | null;
  media_type: string | null;
  likes: number | null;
  comments: number | null;
  score: number | null;
  posted_at: string;
  body: string;
  note: string | null;
};

/** Every comment still waiting, with its draft if the Claude wrote one; sends in flight stay until the Action ends. */
export async function replyItems(db: D1Db): Promise<ReplyItem[]> {
  return (
    await db
      .prepare(
        `SELECT d.id AS draft_id, i.comment_id, i.media_permalink, i.media_caption, i.text, i.commented_at, d.body, d.status, d.error, d.updated_at
         FROM ig_inbox i LEFT JOIN ig_drafts d ON d.kind = 'resposta' AND d.target_id = i.comment_id
         WHERE d.id IS NULL OR d.status IN ('rascunho', 'enviando', 'falhou')
         ORDER BY d.id IS NULL, i.commented_at`,
      )
      .bind()
      .all<ReplyItem>()
  ).results;
}

/** Radar posts with a draft to post by hand: who tagged us first (the best return), then freshest first. */
export async function commentItems(db: D1Db): Promise<CommentItem[]> {
  return (
    await db
      .prepare(
        `SELECT d.id AS draft_id, r.media_id, r.source, r.owner, r.tag, r.permalink, r.caption, r.media_type, r.likes, r.comments, r.score, r.posted_at, d.body, d.note
         FROM ig_drafts d JOIN ig_radar r ON r.media_id = d.target_id
         WHERE d.kind = 'comentario' AND d.status = 'rascunho'
         ORDER BY r.source <> 'marcacao', r.posted_at DESC`,
      )
      .bind()
      .all<CommentItem>()
  ).results;
}

/** Radar posts the Claude has not drafted for yet ("atende o radar"). */
export async function radarWithoutDraft(db: D1Db): Promise<number> {
  const r = await db
    .prepare("SELECT COUNT(*) AS n FROM ig_radar r LEFT JOIN ig_drafts d ON d.kind = 'comentario' AND d.target_id = r.media_id WHERE d.id IS NULL")
    .bind()
    .first<{ n: number }>();
  return r?.n ?? 0;
}

/** For the bell and the menu: replies ready to send, and comments ready to post by hand. */
export async function commentCounts(db: D1Db): Promise<{ replies: number; comments: number; waiting: number; latest: string | null }> {
  const r = await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM ig_drafts d JOIN ig_inbox i ON i.comment_id = d.target_id WHERE d.kind = 'resposta' AND d.status IN ('rascunho', 'falhou')) AS replies,
         (SELECT COUNT(*) FROM ig_drafts d JOIN ig_radar r ON r.media_id = d.target_id WHERE d.kind = 'comentario' AND d.status = 'rascunho') AS comments,
         (SELECT COUNT(*) FROM ig_inbox i LEFT JOIN ig_drafts d ON d.kind = 'resposta' AND d.target_id = i.comment_id WHERE d.id IS NULL) AS waiting,
         (SELECT MAX(updated_at) FROM ig_drafts WHERE status IN ('rascunho', 'falhou')) AS latest`,
    )
    .bind()
    .first<{ replies: number; comments: number; waiting: number; latest: string | null }>();
  return { replies: r?.replies ?? 0, comments: r?.comments ?? 0, waiting: r?.waiting ?? 0, latest: r?.latest ?? null };
}

export type DraftAction = { id: number; acao: "enviar" | "feito" | "descartar"; body?: string };

/** The form of a draft card. `body` only with "enviar": the tech lead may have edited the reply. */
export function readDraftForm(form: FormData): DraftAction | null {
  const id = Number(form.get("id"));
  const acao = String(form.get("acao") ?? "");
  if (!Number.isInteger(id) || id < 1) return null;
  if (acao === "feito" || acao === "descartar") return { id, acao };
  if (acao !== "enviar") return null;
  const body = String(form.get("texto") ?? "").trim();
  if (body.length < 2 || body.length > REPLY_MAX) return null;
  return { id, acao, body };
}

type DraftRow = { id: number; kind: "resposta" | "comentario"; target_id: string; status: DraftStatus; updated_at: string };

export async function draftById(db: D1Db, id: number): Promise<DraftRow | null> {
  return db.prepare("SELECT id, kind, target_id, status, updated_at FROM ig_drafts WHERE id = ?1").bind(id).first<DraftRow>();
}

/** Why the action cannot run on this draft, or null. */
export function draftBlocker(d: DraftRow | null, acao: DraftAction["acao"], now: Date): string | null {
  if (!d) return "rascunho não encontrado";
  if (acao === "enviar") {
    if (d.kind !== "resposta") return "comentário em post de outra conta sai à mão";
    // A stale send may go again: responder-social.yml checks for our reply before replying.
    if (d.status === "enviando" && sendingStale(d.updated_at, now)) return null;
    if (d.status === "enviando" || d.status === "enviado") return "já está saindo";
    return d.status === "rascunho" || d.status === "falhou" ? null : "rascunho fechado";
  }
  return d.status === "rascunho" || d.status === "falhou" ? null : "rascunho fechado";
}

/** "Enviar": the edited text, status enviando; responder-social.yml sends it and marks enviado or falhou. */
export async function markSending(db: D1Db, id: number, body: string, now: Date): Promise<void> {
  await db.prepare("UPDATE ig_drafts SET body = ?1, status = 'enviando', error = NULL, updated_at = ?2 WHERE id = ?3").bind(body, now.toISOString(), id).run();
}

/** The dispatch failed: back to a draft the tech lead can send again. */
export async function markSendFailed(db: D1Db, id: number, now: Date): Promise<void> {
  await db.prepare("UPDATE ig_drafts SET status = 'falhou', error = 'o GitHub recusou o disparo', updated_at = ?1 WHERE id = ?2").bind(now.toISOString(), id).run();
}

/**
 * "Já comentei", "Já respondi no app" or "Descartar". Closing a reply either way also drops the comment: nothing
 * personal stays to no end. A reply answered by hand (to tag the person) is closed with "feito".
 */
export async function closeDraft(db: D1Db, d: DraftRow, acao: "feito" | "descartar", now: Date): Promise<void> {
  await db.prepare("UPDATE ig_drafts SET status = ?1, updated_at = ?2 WHERE id = ?3").bind(acao === "feito" ? "feito" : "descartado", now.toISOString(), d.id).run();
  if (d.kind === "resposta") await db.prepare("DELETE FROM ig_inbox WHERE comment_id = ?1").bind(d.target_id).run();
}

/**
 * "Tirar da fila do Claude": a comment the Claude never drafted for (provocation, emoji only) stops waiting. Only our
 * attempt goes away, the comment stays on Instagram: a closed draft keeps it out of the inbox (the radar re-reads it
 * every run) and the comment text leaves D1, as with "Descartar".
 */
export function readIgnoreForm(form: FormData): string | null {
  if (String(form.get("acao") ?? "") !== "ignorar") return null;
  const id = String(form.get("comentario") ?? "");
  return /^\d{5,30}$/.test(id) ? id : null;
}

export const IGNORED_BODY = "(sem resposta: tirado da fila do Claude)";

export async function ignoreComment(db: D1Db, commentId: string, now: Date): Promise<void> {
  const at = now.toISOString();
  const expires = new Date(now.getTime() + DRAFT_KEEP_DAYS * 86_400_000).toISOString();
  await db
    .prepare(
      `INSERT INTO ig_drafts (kind, target_id, body, status, created_at, updated_at, expires_at) VALUES ('resposta', ?1, ?2, 'descartado', ?3, ?3, ?4)
       ON CONFLICT (kind, target_id) DO UPDATE SET status = 'descartado', updated_at = excluded.updated_at WHERE ig_drafts.status IN ('rascunho', 'falhou')`,
    )
    .bind(commentId, IGNORED_BODY, at, expires)
    .run();
  // a reply already on its way keeps its comment (responder-social.yml reads it)
  await db
    .prepare("DELETE FROM ig_inbox WHERE comment_id = ?1 AND EXISTS (SELECT 1 FROM ig_drafts WHERE kind = 'resposta' AND target_id = ?1 AND status = 'descartado')")
    .bind(commentId)
    .run();
}

/** Link straight to one comment of our post (instagram.com/<p|reel>/<code>/c/<comment id>/), or the post if unknown. */
export function commentLink(permalink: string | null, commentId: string): string | null {
  if (!permalink) return null;
  if (!/^\d+$/.test(commentId)) return permalink;
  return `${permalink.split("?")[0]!.replace(/\/?$/, "/")}c/${commentId}/`;
}

/** An Action that never ran (dispatch accepted, run lost) must not leave a reply stuck in "enviando" forever. */
export const SENDING_STALE_MINUTES = 30;
export function sendingStale(updatedAt: string | null, now: Date): boolean {
  return !!updatedAt && now.getTime() - Date.parse(updatedAt) > SENDING_STALE_MINUTES * 60_000;
}
