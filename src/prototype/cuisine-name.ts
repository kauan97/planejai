/**
 * The kind of food a restaurant serves, read from its name when no source tags it (10/12/2026: the OSM/Overture
 * `cuisine` covers 8–21% of the restaurants per city, so "Vocês pediram japonês" rarely found one). Only words
 * that say the food outright ("Sushi", "Pizzaria", "Churrascaria", "Hamburgueria", "Peixaria"); nicknames and
 * guesses ("Japa", "Grill", "Cantina") stay out. The value is an OSM `cuisine` value, so the engine reads it like a
 * tagged one; `data:runtime` marks it with `roteirosc:cuisine=name`.
 */
const RULES: readonly [RegExp, string][] = [
  [/\b(sushi|sushis|temaki|temakeria|sashimi|japones|japonesa|japanese|izakaya|ramen|lamen)\b/, "japanese"],
  [/\b(pizzaria|pizzeria|pizza|pizzas)\b/, "pizza"],
  [/\b(trattoria|osteria|massas artesanais)\b/, "italian"],
  [/\b(churrascaria|churrasco|steakhouse|steak house|parrilla|costelaria|costelao)\b/, "steak_house"],
  [/\b(burger|burgers|hamburgueria|hamburguer|hamburger)\b/, "burger"],
  [/\b(peixaria|frutos do mar|ostras|ostra|ostraria|seafood|marisqueira|camarao)\b/, "seafood"],
];

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function cuisineFromName(name: string): string | null {
  const n = fold(name);
  for (const [re, cuisine] of RULES) if (re.test(n)) return cuisine;
  return null;
}
