/**
 * Validation of the panel's form posts (route handlers in src/app/admin/acoes). Pure, so it is tested without a Worker.
 */
import { reviewHash, TARGET_LABELS, targetNames, uploadedComplete, type SocialPost } from "@/social/schema";
import { fromBrtInput, toBrtInput } from "./format";

export const REQUEST_BODY_MAX = 2000;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export type PostForm = { id: string; revision: number };

export function readPostForm(form: FormData): PostForm | null {
  const id = String(form.get("id") ?? "");
  const revision = Number(form.get("revision"));
  if (!ID.test(id) || id.length > 80 || !Number.isInteger(revision) || revision < 1 || revision > 9999) return null;
  return { id, revision };
}

/** The parts a change request can point at, for the post shown. */
export function requestTargets(post: SocialPost): string[] {
  const media =
    post.type === "carousel"
      ? post.images.map((_, i) => `Slide ${i + 1}`)
      : post.type === "reel"
        ? ["Vídeo", ...(post.cover ? ["Capa"] : [])]
        : ["Imagem"];
  return ["Geral", ...media, "Legenda", ...(post.firstComment ? ["1º comentário"] : []), ...(post.stories ?? []).map((_, i) => `Story ${i + 1}`), ...targetNames(post).map((name) => TARGET_LABELS[name]), "Horário"];
}

export function readRequest(form: FormData, post: SocialPost): { target: string; body: string } | null {
  const target = String(form.get("alvo") ?? "Geral");
  const body = String(form.get("pedido") ?? "").trim();
  if (!requestTargets(post).includes(target) || body.length < 3 || body.length > REQUEST_BODY_MAX) return null;
  return { target, body };
}

/** Why "Voltar para revisão" cannot run, or null when it can. */
export function unapprovalBlocker(post: SocialPost, revision: number): string | null {
  if (post.status === "publicado") return "já foi publicado";
  if (post.status !== "aprovado") return "não está na fila de publicação";
  if (post.revision !== revision) return "a revisão mudou; recarregue a página";
  return null;
}

/** Why "Excluir" cannot run, or null when it can: a published post stays (it is on Instagram and in the metrics). */
export function deletionBlocker(post: SocialPost, revision: number): string | null {
  if (post.status === "publicado") return "já foi publicado";
  if (post.revision !== revision) return "a revisão mudou; recarregue a página";
  return null;
}

/** Why "Aprovar" cannot run for this post and revision, or null when it can. */
export function approvalBlocker(post: SocialPost, revision: number): string | null {
  if (post.status === "publicado") return "já foi publicado";
  if (post.status === "aprovado") return "já está aprovado";
  if (post.phase === "roteiro") return "esta é a versão de roteiro: aprove o roteiro e as imagens";
  if (post.phase === "roteiro-ok") return "o Claude está fazendo a versão final com a voz do Gemini";
  if (post.revision !== revision) return `o Claude subiu a revisão ${post.revision} depois que você abriu a página`;
  if (!uploadedComplete(post)) return "a mídia ainda não subiu";
  if (post.contentHash && reviewHash(post) !== post.contentHash) return "o post mudou depois do último stage (o Claude precisa rodar social stage)";
  return null;
}

/** Why "Aprovar roteiro e imagens" cannot run (first review of an automatic reel), or null when it can. */
export function scriptApprovalBlocker(post: SocialPost, revision: number): string | null {
  if (post.phase !== "roteiro" || !post.script) return "não está na revisão de roteiro";
  if (post.status !== "pendente") return "não está pendente";
  if (post.revision !== revision) return `o Claude subiu a revisão ${post.revision} depois que você abriu a página`;
  if (!uploadedComplete(post)) return "o rascunho ainda não subiu";
  if (post.contentHash && reviewHash(post) !== post.contentHash) return "o post mudou depois do último stage (o Claude precisa rodar social stage)";
  return null;
}

/** How far ahead a post can be scheduled from the panel, and how far in the past a picked time still counts as "now". */
export const SCHEDULE_MAX_DAYS = 60;
const SCHEDULE_GRACE_MS = 10 * 60_000;

/**
 * The publishing time chosen in the approve dialog: "agora" (the "Publicar agora" button) or the datetime-local field,
 * in Brasília time. `publishAt` is left out when it keeps the post's own time; null means an invalid choice.
 */
export function readSchedule(form: FormData, post: SocialPost, now: Date): { publishAt?: string } | null {
  if (form.get("agora") !== null) return { publishAt: `${toBrtInput(now)}:00-03:00` };
  const raw = String(form.get("quando") ?? "");
  if (!raw) return {};
  const iso = fromBrtInput(raw);
  if (!iso) return null;
  const at = Date.parse(iso);
  if (at < now.getTime() - SCHEDULE_GRACE_MS || at > now.getTime() + SCHEDULE_MAX_DAYS * 86_400_000) return null;
  return Date.parse(post.publishAt) === at ? {} : { publishAt: iso };
}
