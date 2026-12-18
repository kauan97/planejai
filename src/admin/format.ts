/** Dates and labels of the admin panel, always in Brasília time. */
import type { SocialPost } from "@/social/schema";

const DATE = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** "qui., 17/12, 14:00" */
export const when = (iso: string) => DATE.format(new Date(iso));

export const TYPE_LABEL: Record<SocialPost["type"], string> = { reel: "Reel", carousel: "Carrossel", image: "Imagem" };

export const hashtagCount = (caption: string) => (caption.match(/(^|\s)#[\p{L}\p{N}_]+/gu) ?? []).length;

/** A readable title for a post: the first line of its caption, cut at a word (the slug stays as a subtitle). */
export function postTitle(post: SocialPost): string {
  const line = post.caption.split("\n").find((l) => l.trim())?.trim() ?? post.id;
  if (line.length <= 70) return line;
  return `${line.slice(0, 70).replace(/\s+\S*$/, "")}…`;
}

/** "há 3 h", "há 2 dias": how long a request has been waiting. */
export function ago(iso: string, now: Date): string {
  const min = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return `há ${d} dia${d > 1 ? "s" : ""}`;
}
