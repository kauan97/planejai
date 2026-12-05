/**
 * The pairs of a combined trip (stage A, 05/12/2026) without any engine import, so the home page
 * ("Conte sua viagem") and the form can read them without pulling the engine into their bundle.
 */
import type { DestinationId } from "../data/destinations";

/** Pairs offered in stage A, with the fewest days that leave 2 nights in each city. */
/**
 * `needsCar`: Bombinhas has no frequent bus from Floripa or BC and almost no Uber (intercity bus to Porto Belo
 * or Itajaí, then a local one): with Bombinhas the trip goes by car (tech lead, 05/12/2026). Floripa + BC has
 * frequent buses on the BR-101.
 */
export const COMBO_PAIRS: readonly { cities: readonly [DestinationId, DestinationId]; minDays: number; needsCar: boolean }[] = [
  { cities: ["florianopolis", "bombinhas"], minDays: 5, needsCar: true },
  { cities: ["florianopolis", "balneario-camboriu"], minDays: 5, needsCar: false },
  // 45 km apart: a day trip often beats moving; worth it from 6 days (travel-critic, 05/12/2026).
  { cities: ["balneario-camboriu", "bombinhas"], minDays: 6, needsCar: true },
];
/** The traveler said they will not drive there (bus, Uber, on foot). */
export const noCarChosen = (locomocao: string) => locomocao === "public_transit" || locomocao === "ride_hailing" || locomocao === "walk_bike";

export const comboPair = (a: DestinationId, b: DestinationId) => COMBO_PAIRS.find((p) => p.cities.includes(a) && p.cities.includes(b) && a !== b) ?? null;
/** Cities that combine with `a` (for "＋ Juntar outra cidade"). */
export const combinableWith = (a: DestinationId): DestinationId[] => COMBO_PAIRS.filter((p) => p.cities.includes(a)).map((p) => (p.cities[0] === a ? p.cities[1] : p.cities[0]));


/**
 * Fewest days for this trip (travel-critic, 05/12/2026): one more in the summer high season (Dec–Feb, the
 * BR-101 jams) or with a child under 6 (a moving day costs more), so each city keeps real days.
 */
export function comboMinDays(a: DestinationId, b: DestinationId, month: number, kidAges: readonly number[]): number | null {
  const pair = comboPair(a, b);
  if (!pair) return null;
  const busy = [12, 1, 2].includes(month) || kidAges.some((age) => age < 6);
  return Math.max(pair.minDays, busy ? 6 : 5);
}
