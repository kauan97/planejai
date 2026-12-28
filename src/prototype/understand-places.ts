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
// A walk, or a visit ("conhecer a Lagoa da Conceição", "ir no Santo Antônio"): never "ficar em", which is lodging.
const WALK =
  "(?:bairro|passear (?:em|no|na|por|pelo|pela)|passeio (?:em|no|na|por|pelo|pela)|(?:dar )?uma volta (?:em|no|na|por|pelo|pela)|caminhar (?:em|no|na|por|pelo|pela)|conhecer o bairro|conhecer|visitar|ver|ir (?:em|no|na|ao|a|pro|pra|para o|para a))";
/** Words people drop when they name a place: the town at the end ("Projeto Tamar Florianópolis"), "World". */
const TOWNS = "florianopolis|floripa|balneario camboriu|camboriu|bombinhas|urubici|itapema|penha|porto belo|navegantes|itajai|blumenau|pomerode|garopaba|imbituba|sao joaquim|sc|world";
const TRAILING = new RegExp(`(?: (?:${TOWNS}))+$`);
const TOWN = new RegExp(`^(?:${TOWNS})$`);
/** ...and the kind at the start of a long name ("Mirante da Serra do Rio do Rastro" → "Serra do Rio do Rastro"). */
const LEADING = /^(?:mirante|parque|complexo) (?:da |do |de |dos |das )?/;

/**
 * The full name and the short forms people say. Without the town: two words or a long distinctive one,
 * never the bare town. Without the kind: only long names (4+ words), so "Mirante da Lagoa da Conceição"
 * never steals "Lagoa da Conceição" from the walk there, nor "Mirante de Urubici" the town itself.
 */
function variants(name: string): string[] {
  const out = new Set([name]);
  const short = name.replace(TRAILING, "");
  const ok = (v: string, minWords: number) => {
    const words = v.split(" ").filter(Boolean);
    return !TOWN.test(v) && (words.length >= minWords || (minWords <= 2 && words.length === 1 && words[0]!.length >= 6 && !GENERIC.has(words[0]!)));
  };
  if (ok(short, 2)) out.add(short);
  for (const v of [name.replace(LEADING, ""), short.replace(LEADING, "")]) if (v !== name && v !== short && ok(v, 4)) out.add(v);
  return [...out];
}

/** Names people say that no rule derives from the official name (normalized → place id). */
const ALIASES: Record<string, string[]> = {
  "ilha-de-anhatomirim": ["anhatomirim", "ilha de anhatomirim", "fortaleza de anhatomirim"],
  "ilha-joao-da-cunha-bitencourt": ["ilha de porto belo", "ilha joao da cunha"],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function matchPlaces(text: string, catalog: CatalogEntry[]): string[] {
  const norm = ` ${normalizeName(text)} `;
  type Hit = { id: string; start: number; end: number };
  const hits: Hit[] = [];
  for (const e of catalog) {
    if (e.source) continue; // thousands of small names: too many false hits
    const name = normalizeName(e.name);
    const words = name.split(" ").filter(Boolean);
    if (!words.length || (words.length === 1 && (GENERIC.has(words[0]!) || words[0]!.length < 5))) continue;
    const forms = e.stroll ? [name] : [...variants(name), ...(ALIASES[e.id] ?? [])];
    const alt = forms.map(escape).sort((a, b) => b.length - a.length).join("|");
    const re = e.stroll ? new RegExp(` ${WALK} (?:o |a |de |do |da )?(${alt}) `) : new RegExp(` (${alt}) `);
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
