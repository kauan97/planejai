/**
 * What changed between two versions of a post, in the panel's words ("Legenda", "Slide 2"), with the before and the
 * after of each part: the history shows a text diff, the old and new image side by side, or "18:00 → 19:00".
 */
import { TARGET_LABELS, TARGET_NAMES, targetOf, type SocialPost } from "./schema";

/** texto: caption-like text (line diff); midia: an image or video URL; valor: a short value (time, label). */
export type Change = { part: string; kind: "texto" | "midia" | "valor"; before: string | null; after: string | null };

const BR_TIME = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function diffPost(before: SocialPost, after: SocialPost): Change[] {
  const out: Change[] = [];
  const add = (part: string, kind: Change["kind"], b: string | null | undefined, a: string | null | undefined) => {
    if ((b ?? null) !== (a ?? null) && !out.some((c) => c.part === part)) out.push({ part, kind, before: b ?? null, after: a ?? null });
  };
  const bu = before.uploaded ?? {};
  const au = after.uploaded ?? {};
  if (after.type === "reel") {
    add("Vídeo", "midia", bu.video ?? (before.type === "reel" ? before.video : null), au.video ?? after.video);
    add("Capa", "midia", bu.cover ?? (before.type === "reel" ? before.cover : null), au.cover ?? after.cover);
    add("Vídeo sem o logo do Instagram", "midia", bu.neutral ?? (before.type === "reel" ? before.neutralVideo : null), au.neutral ?? after.neutralVideo);
  } else {
    const prev = bu.images ?? (before.type === "reel" ? [] : before.type === "image" ? [before.image] : before.images);
    const next = au.images ?? (after.type === "image" ? [after.image] : after.images);
    for (let i = 0; i < Math.max(prev.length, next.length); i++) add(after.type === "image" ? "Imagem" : `Slide ${i + 1}`, "midia", prev[i], next[i]);
  }
  add("Legenda", "texto", before.caption, after.caption);
  add("1º comentário", "texto", before.firstComment, after.firstComment);
  for (const name of TARGET_NAMES) {
    add(`${TARGET_LABELS[name]}: título`, "texto", targetOf(before, name)?.title, targetOf(after, name)?.title);
    add(`${TARGET_LABELS[name]}: descrição`, "texto", targetOf(before, name)?.description, targetOf(after, name)?.description);
  }
  add("Horário", "valor", BR_TIME.format(new Date(before.publishAt)), BR_TIME.format(new Date(after.publishAt)));
  add("Rótulo de IA", "valor", before.aiLabel ? "ligado" : "desligado", after.aiLabel ? "ligado" : "desligado");
  const bs = before.stories ?? [];
  const as = after.stories ?? [];
  for (let i = 0; i < Math.max(bs.length, as.length); i++) add(`Story ${i + 1}`, "midia", bs[i] ? (bs[i]!.url ?? bs[i]!.file) : null, as[i] ? (as[i]!.url ?? as[i]!.file) : null);
  return out;
}

export const changedParts = (before: SocialPost, after: SocialPost) => diffPost(before, after).map((c) => c.part);

export type DiffLine = { op: "same" | "add" | "del"; text: string };

/** Line diff (LCS) for captions: a handful of lines, so the quadratic table is fine. */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lcs[i]![j] = a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ op: "same", text: a[i]! });
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) out.push({ op: "del", text: a[i++]! });
    else out.push({ op: "add", text: b[j++]! });
  }
  while (i < a.length) out.push({ op: "del", text: a[i++]! });
  while (j < b.length) out.push({ op: "add", text: b[j++]! });
  return out;
}

/** A release asset of this post: "<id>-<8 hex>-<file>" (a bare prefix would also match "<id>-praia-…" of another post). */
export const isAssetOf = (asset: string, id: string) => asset.startsWith(`${id}-`) && /^[0-9a-f]{8}-/.test(asset.slice(id.length + 1));
