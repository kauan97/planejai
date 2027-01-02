import type { CatalogEntry } from "./engine";

/**
 * Parks by what they are, not only by name (02/01/2027): "parque" has to find Beto Carrero World and the Oceanic
 * Aquarium, which do not have the word in their names. Urban parks already match by name. Knows nothing of tickets or
 * commission: the order is notability (a Wikipedia article), then the alphabet.
 */
const COMMON = ["parque", "parques", "tematico", "tematicos", "diversao", "diversoes", "diversion", "diversiones", "atracao", "atracoes", "atraccion", "atracciones"];
const ZOO = [...COMMON, "zoo", "zoologico", "animais", "animales"];
const WORDS: Record<string, readonly string[]> = {
  theme_park: COMMON,
  zoo: ZOO,
  aquarium: [...COMMON, "aquario", "acuario", "peixes", "peces"],
  water_park: [...COMMON, "aquatico", "aquaticos", "acuatico", "acuaticos"],
};
const typeOf = (e: CatalogEntry) => (e.tags.leisure === "water_park" ? "water_park" : (e.tags.tourism ?? ""));
const wordsOf = (e: CatalogEntry) => (!e.stroll && Object.hasOwn(WORDS, typeOf(e)) ? WORDS[typeOf(e)]! : []);

/** One normalized word of the query names this kind of place; from 4 letters, so that "par" is still a name search. */
export const matchesParkWord = (e: CatalogEntry, word: string): boolean => word.length >= 4 && wordsOf(e).some((w) => w.startsWith(word));

/** One-tap suggestions for "imperdível": curated, and never one the reputation check told us to avoid. */
export function parkSuggestions(catalog: readonly CatalogEntry[], max = 3): CatalogEntry[] {
  const known = (e: CatalogEntry) => (e.tags.wikipedia ? 0 : 1);
  return catalog
    .filter((e) => !e.source && wordsOf(e).length > 0 && e.tags["roteirosc:rep"] !== "avoid")
    .sort((a, b) => known(a) - known(b) || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, max);
}
