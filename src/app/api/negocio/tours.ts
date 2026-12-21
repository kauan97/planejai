/**
 * The curated paid tours of each city (data/<destino>/tours.json), as the options of "Quais passeios vocês fazem" in
 * "Cadastre seu negócio": an agency ticks the ones it runs, and what it writes under "outros" is our curation queue.

 * Keyed by destination id (Florianópolis lives in data/floripa).
 * Programs carry their own name; a link (a place of ours with a booking page) is named from its slug and its kind.
 */
import bc from "../../../../data/balneario-camboriu/tours.json";
import blumenau from "../../../../data/blumenau/tours.json";
import bombinhas from "../../../../data/bombinhas/tours.json";
import floripa from "../../../../data/floripa/tours.json";
import urubici from "../../../../data/urubici/tours.json";

type ToursJson = { programs: { id: string; name: string; type: string }[]; links: { id: string; type?: string }[] };
const FILES: Record<string, ToursJson> = { florianopolis: floripa, bombinhas, "balneario-camboriu": bc, blumenau, urubici };

const KIND: Record<string, string> = { boat: "passeio de barco", adventure: "aventura", guided_tour: "tour guiado" };
const SMALL = new Set(["de", "do", "da", "dos", "das", "e", "a", "o"]);
const title = (slug: string) =>
  slug
    .split("-")
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");

export type TourOption = { id: string; name: string };

export function tourOptions(destino: string): TourOption[] {
  const f = FILES[destino];
  if (!f) return [];
  return [
    ...f.programs.map((p) => ({ id: p.id, name: p.name })),
    ...f.links.filter((l) => l.type).map((l) => ({ id: l.id, name: `${title(l.id)} (${KIND[l.type!] ?? "passeio"})` })),
  ].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
