/**
 * "Conte sua viagem" → "Não quero perder": names of the destination's places found in the free text.
 * Rules only (no AI): a curated place matches by its full name as whole words; a neighborhood only when
 * the text says it as a walk ("bairro X", "passear em X", "dar uma volta em X"), because neighborhood
 * names are also street, beach and city names. Generic one-word names never match on their own.
 */
import type { CatalogEntry } from "./engine";
import { normalizeName } from "./origins";
import { MAX_REQUESTS } from "./trip";

const GENERIC = new Set(["centro", "praia", "mirante", "lagoa", "trilha", "bar", "restaurante", "ilha", "morro", "ponta", "canto", "barra", "costa", "rio", "porto"]);
const WALK = "(?:bairro|passear (?:em|no|na|por|pelo|pela)|passeio (?:em|no|na|por|pelo|pela)|(?:dar )?uma volta (?:em|no|na|por|pelo|pela)|caminhar (?:em|no|na|por|pelo|pela)|conhecer o bairro)";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function matchPlaces(text: string, catalog: CatalogEntry[]): string[] {
  const norm = ` ${normalizeName(text)} `;
  type Hit = { id: string; start: number; end: number };
  const hits: Hit[] = [];
  for (const e of catalog) {
    if (e.source === "overture") continue; // thousands of small names: too many false hits
    const name = normalizeName(e.name);
    const words = name.split(" ").filter(Boolean);
    if (!words.length || (words.length === 1 && (GENERIC.has(words[0]!) || words[0]!.length < 5))) continue;
    const re = e.stroll ? new RegExp(` ${WALK} (?:o |a |de |do |da )?(${escape(name)}) `) : new RegExp(` (${escape(name)}) `);
    const m = re.exec(norm);
    if (!m) continue;
    const start = m.index + m[0].lastIndexOf(m[1]!);
    hits.push({ id: e.id, start, end: start + m[1]!.length });
  }
  // Longest first, no overlaps ("Praia Mole" wins over a place called "Mole"); then in text order.
  const kept: Hit[] = [];
  for (const h of hits.sort((a, b) => b.end - b.start - (a.end - a.start))) {
    if (!kept.some((k) => h.start < k.end && k.start < h.end)) kept.push(h);
  }
  return kept
    .sort((a, b) => a.start - b.start)
    .map((h) => h.id)
    .slice(0, MAX_REQUESTS);
}
