import type { RuntimePlace as Candidate } from "./runtime";

/**
 * What a restaurant's name and cuisine say about a restriction (simulated users, 27/12/2026). Almost no restaurant
 * has a diet tag, so these only move a place away: they never prove that it is safe, and the screen says so.
 */
type Place = Pick<Candidate, "name" | "tags">;

const plain = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Beer in the name: a choperia, a brewery, "Beer and Beef". */
const BEER_NAME = /cervej|chopp?|chopperia|\bbier|\bbeer|\bbrew/;
export const isBeerPlace = (p: Place) => BEER_NAME.test(plain(p.name)) || /^brewery/.test(p.tags["roteirosc:experience"] ?? "");

/** Kitchens where wheat flour is everywhere: the last choice for a celiac traveler. */
const WHEAT = /pizza|pasta|massas?\b|bakery|padaria|panificadora|confeitaria|burger|sandwich|sanduich|lanch|pastel|pastelaria|empanada|crepe|ice_cream;coffee/;
export const isWheatKitchen = (p: Place) => WHEAT.test(`${p.tags.cuisine ?? ""} ${plain(p.name)}`) || /italian/.test(p.tags.cuisine ?? "");

/** Raw fish and oysters: not what a pregnant traveler goes out to eat. */
const RAW = /japanese|sushi|temaki|ostra|oyster|poke\b/;
export const isRawHouse = (p: Place) => RAW.test(`${p.tags.cuisine ?? ""} ${plain(p.name)}`);

/**
 * A plain burger, buffet or "por quilo": fine on the road, not the dinner of a comfort or luxury trip. Our own review
 * of the house counts too (`roteirosc:why`, always in Portuguese): an anniversary got "Buffet de comida caseira num
 * ambiente simples" because the name said nothing (simulated users, 28/12/2026).
 */
const SIMPLE = /burg(u?er|ue?r)|\bbuffet|por quilo|\bquilo\b|\bmarmit|\bself.?service|comida caseira|ambiente simples/;
export const isSimpleHouse = (p: Place) => SIMPLE.test(`${p.tags.cuisine ?? ""} ${plain(p.name)} ${plain(p.tags["roteirosc:why"] ?? "")}`);

/** Steak and seafood houses: the last choice for whoever eats no meat (a side dish is not a dinner). */
const MEAT = /churrasc|steak|grill|barbecue|barbeque|\bbbq|seafood|frutos do mar|peixaria|\bpeixe|parrilla|costelaria|costela/;
export const isMeatHouse = (p: Place) => MEAT.test(`${p.tags.cuisine ?? ""} ${plain(p.name)}`);
