/**
 * Filters out OSM entries a traveler should never see as a recommendation: institutional places
 * (university canteens), unnamed or generic names ("mirante leste", "Gastropub") and private ones.
 * The data stays in the repo; it just never reaches an itinerary.
 */
import type { Candidate } from "../data/schemas";

const INSTITUTIONAL = /universit[áa]ri|refeit[óo]rio|cantina (escolar|da escola)|\bhospital\b|quartel|clube (de )?(oficiais|militar)/i;
/** Canteens run by universities or the armed forces. Only for food and drink: UFSC also runs museums worth visiting. */
const INSTITUTIONAL_OPERATOR = /universidade|\bufsc\b|\budesc\b|ex[ée]rcito|marinha|aeron[áa]utica/i;
/** Category words used as a name: they say what the place is, not which one. */
const GENERIC = new Set([
  "bar", "restaurante", "lanchonete", "pizzaria", "pizza na pedra", "gastropub", "cafeteria", "padaria", "churrascaria",
  "pastelaria", "sorveteria", "quiosque", "mirante", "praia", "trilha", "café", "boteco", "lancheria",
]);

/**
 * Fast-food chains: never picked by the engine for a meal (Burger King came up as a Luxo dinner in Blumenau,
 * 11/12/2026). They stay searchable, so a traveler who wants one can still add it.
 */
const FAST_FOOD_CHAIN = /^(burger king|mc ?donald'?s|subway|bob'?s|kfc|habib'?s|giraffas|spoleto|china in box|pizza hut|domino'?s|popeyes|jeronimo|madero container|starbucks)\b/i;
export const isFastFoodChain = (name: string) => FAST_FOOD_CHAIN.test(name.trim());

export function isPresentable(p: Candidate): boolean {
  const name = p.name.trim();
  if (!/^[\p{Lu}\d]/u.test(name)) return false; // "mirante sudoeste", "cozinha & arte": usually a description, not a name
  if (GENERIC.has(name.toLocaleLowerCase("pt-BR"))) return false;
  if (INSTITUTIONAL.test(name)) return false;
  if ((p.kind === "restaurant" || p.kind === "bar") && INSTITUTIONAL_OPERATOR.test(p.tags.operator ?? "")) return false;
  // Delivery-only kitchens: no table to sit at (PDF review, 07/12/2026: "Top Burguer Urubici Delivery" as dinner).
  if ((p.kind === "restaurant" || p.kind === "bar") && (/\bdelivery\b/i.test(name) || p.tags.delivery === "only")) return false;
  if (p.tags.access === "private" || p.tags.access === "no") return false;
  if (p.tags.opening_hours === "closed" || p.tags.opening_hours === "off") return false; // OSM says it does not open

  return true;
}
