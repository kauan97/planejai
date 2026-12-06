/**
 * Reading time of a guide (06/12/2026, tech lead: on every guide, new ones included). Computed from what the
 * page shows, never typed: the editorial text (summary, text blocks, tips, block intros) plus the words our
 * data adds on the page (each listed place's line, each stop of an example itinerary). 200 words a minute,
 * a common rate for reading Portuguese on a phone; rounded up, at least 2 minutes.
 */
import { plainText } from "./markdown";
import type { ContentPage } from "./schema";

export const WORDS_PER_MINUTE = 200;
/** Words our data adds per listed place (name, region, reason, badges) and per itinerary stop (name, time, reason). */
export const WORDS_PER_PLACE = 30;
export const WORDS_PER_STOP = 12;

const count = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function editorialWords(p: Pick<ContentPage, "resumo" | "blocos">): number {
  const parts = p.blocos.flatMap((b) => {
    if (b.tipo === "texto") return [plainText(b.md)];
    if (b.tipo === "dicas") return b.itens;
    if ("intro" in b && typeof b.intro === "string") return [plainText(b.intro)];
    return [];
  });
  return count([...(p.resumo ?? []), ...parts].join(" "));
}

export function readingMinutes(p: Pick<ContentPage, "resumo" | "blocos">, data: { places: number; stops: number }): number {
  const words = editorialWords(p) + data.places * WORDS_PER_PLACE + data.stops * WORDS_PER_STOP;
  return Math.max(2, Math.ceil(words / WORDS_PER_MINUTE));
}
