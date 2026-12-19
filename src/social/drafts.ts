/**
 * The Claude's drafts for /admin/comentarios (docs/desenho-radar-instagram.md), written offline in Claude Code
 * ("atende o radar") to a JSON file and pushed with `npm run social -- drafts push <file>`.
 * - resposta: reply to a comment on our post (target: the comment id), sent by responder-social.yml on "Enviar";
 * - comentario: comment on another account's post (target: the media id), posted by the tech lead by hand.
 * The voice rules the schema can check are here; the rest (tone, volume, facts only from our data) is in the design doc.
 */
import { z } from "zod";
import { DRAFT_KEEP_DAYS, sql } from "./radar";

/** 1–3 sentences: a reply that reads as a person, not as a post. */
export const REPLY_MAX = 400;
/** 1–2 sentences on someone else's post. */
export const COMMENT_MAX = 280;
/** Most comments per push: 3–5 a day, so a new account never looks automated. */
export const COMMENTS_PER_PUSH = 5;

const URL_LIKE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|br|net|org|app|io)\b/i;
/** No follow-bait: the comment earns the visit by being useful. */
const BAIT = /\b(sigam?|segue[m]?)\s+(a gente|o perfil|nosso perfil|@)|siga-nos|\bme segue\b|link na bio|(confira|visite|conheça) (o|nosso) perfil|@roteiro_sc/i;
const EMOJI = /\p{Extended_Pictographic}/gu;
const HASHTAG = /(^|\s)#[\p{L}\d_]+/u;
/** Never a price or an opening time in a comment (no source on show); a trip length like "2h de estrada" is fine. */
const PRICE_OR_TIME = /R\$\s*\d|(?<!\p{L})(às|as|até|das|abre|fecha)\s+\d{1,2}\s*(h|:\d{2})/iu;
const SHOUTING = /\b\p{Lu}{4,}\b(\s+\b\p{Lu}{4,}\b)+/u;
/** Praise alone adds nothing and reads as a bot. */
const GENERIC = /^(que\s+)?(lind[oa]|amei|top|incr[ií]vel|maravilhos[oa]|perfeit[oa]|[óo]timo post|muito bom|sensacional)[\s\p{P}\p{Extended_Pictographic}\uFE0F]*$/iu;

const opening = (s: string) => s.toLowerCase().split(/\s+/).slice(0, 4).join(" ");

export const DraftSchema = z
  .object({
    kind: z.enum(["resposta", "comentario"]),
    target: z.string().regex(/^\d{5,30}$/, "id do comentário ou do post (só dígitos)"),
    body: z
      .string()
      .trim()
      .min(2)
      .refine((s) => !URL_LIKE.test(s), "sem link nem domínio")
      .refine((s) => !BAIT.test(s), "sem pedir para seguir ou mandar para a bio")
      .refine((s) => (s.match(EMOJI) ?? []).length <= 1, "no máximo um emoji")
      .refine((s) => !HASHTAG.test(s), "sem hashtag")
      .refine((s) => !PRICE_OR_TIME.test(s), "sem preço nem horário")
      .refine((s) => !SHOUTING.test(s), "sem caixa alta corrida")
      .refine((s) => !GENERIC.test(s), "sem elogio genérico sozinho"),
    note: z.string().trim().max(200).optional(),
  })
  .strict()
  .superRefine((d, ctx) => {
    const max = d.kind === "resposta" ? REPLY_MAX : COMMENT_MAX;
    if (d.body.length > max) ctx.addIssue({ code: "custom", path: ["body"], message: `${d.kind}: até ${max} caracteres` });
  });
export type Draft = z.infer<typeof DraftSchema>;

export const DraftsFileSchema = z
  .array(DraftSchema)
  .max(60)
  .superRefine((list, ctx) => {
    if (list.filter((d) => d.kind === "comentario").length > COMMENTS_PER_PUSH) ctx.addIssue({ code: "custom", message: `no máximo ${COMMENTS_PER_PUSH} comentários por vez` });
    const seen = new Set<string>();
    for (const [i, d] of list.entries()) {
      const o = opening(d.body);
      if (seen.has(o)) ctx.addIssue({ code: "custom", path: [i, "body"], message: `abertura repetida no lote: "${o}"` });
      seen.add(o);
    }
  });

/** Insert, or rewrite a draft the tech lead has not acted on yet (sent, done or discarded ones stay). */
export function draftsSql(drafts: Draft[], now: Date): string {
  const at = now.toISOString();
  const expires = new Date(now.getTime() + DRAFT_KEEP_DAYS * 86_400_000).toISOString();
  return (
    drafts
      .map(
        (d) =>
          `INSERT INTO ig_drafts (kind, target_id, body, note, status, created_at, updated_at, expires_at) VALUES (${[d.kind, d.target, d.body, d.note, "rascunho", at, at, expires]
            .map(sql)
            .join(", ")}) ON CONFLICT (kind, target_id) DO UPDATE SET body = excluded.body, note = excluded.note, status = 'rascunho', error = NULL, updated_at = excluded.updated_at WHERE ig_drafts.status IN ('rascunho', 'falhou');`,
      )
      .join("\n") + "\n"
  );
}
