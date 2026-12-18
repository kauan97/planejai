/**
 * Validation of the panel's form posts (route handlers in src/app/admin/acoes). Pure, so it is tested without a Worker.
 */
import { reviewHash, uploadedComplete, type SocialPost } from "@/social/schema";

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
  return ["Geral", ...media, "Legenda", ...(post.firstComment ? ["1º comentário"] : []), ...(post.stories ?? []).map((_, i) => `Story ${i + 1}`), "Horário"];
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

/** Why "Aprovar" cannot run for this post and revision, or null when it can. */
export function approvalBlocker(post: SocialPost, revision: number): string | null {
  if (post.status === "publicado") return "já foi publicado";
  if (post.status === "aprovado") return "já está aprovado";
  if (post.revision !== revision) return `o Claude subiu a revisão ${post.revision} depois que você abriu a página`;
  if (!uploadedComplete(post)) return "a mídia ainda não subiu";
  if (post.contentHash && reviewHash(post) !== post.contentHash) return "o post mudou depois do último stage (o Claude precisa rodar social stage)";
  return null;
}
