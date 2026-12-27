/** Dates and labels of the admin panel, always in Brasília time. */
import type { SocialPost } from "@/social/schema";

const DATE = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** "qui., 17/12, 14:00" */
export const when = (iso: string) => DATE.format(new Date(iso));

/** An instant as `when`; a bare day ("2026-12-26", rows stored before the time was) as "26/12". */
export const whenOrDay = (v: string) => (v.length === 10 ? v.split("-").reverse().slice(0, 2).join("/") : when(v));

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

/** "há 3 h (qui., 17/12, 14:00)": how long ago, and exactly when. */
export const agoAt = (iso: string, now: Date) => `${ago(iso, now)} (${when(iso)})`;

/* Brasília has had no daylight saving time since 2019: a fixed -03:00 offset. */
const BRT_MS = 3 * 3600_000;

/** Value of an <input type="datetime-local"> in Brasília time: "2026-12-18T19:30". */
export const toBrtInput = (at: string | Date) => new Date(new Date(at).getTime() - BRT_MS).toISOString().slice(0, 16);

/** "2026-12-18T19:30" (Brasília) → "2026-12-18T19:30:00-03:00"; null when it is not a real date and time. */
export function fromBrtInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const iso = `${value}:00-03:00`;
  return !Number.isNaN(Date.parse(iso)) && toBrtInput(iso) === value ? iso : null;
}
