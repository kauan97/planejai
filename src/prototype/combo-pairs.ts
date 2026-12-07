/**
 * The pairs of a combined trip (stage A, 05/12/2026) without any engine import, so the home page
 * ("Conte sua viagem") and the form can read them without pulling the engine into their bundle.
 */
import { LISTED_IDS, type DestinationId } from "../data/destinations";

/**
 * Every pair of destinations combines (tech lead, 05/12/2026), with the fewest days that leave each city real
 * days and whether the move needs a car. Road distances are approximate (OSRM between bases in
 * data/br/combo-routes.json); review with the travel-critic.
 *   - minDays: 5 up to ~2 h of road (OSRM, free flow, 05/12/2026); 6 when the cities are so close that a day trip beats moving (BC + Bombinhas,
 *     BC + Blumenau), when the road passes ~3 h (Blumenau + Garopaba) or with Urubici from Floripa (2+ nights in
 *     the mountains, ~3h30 on the BR-282); 7 for Urubici with any other city (~4 h or more).
 *     Urubici gets 3 nights (combo.ts), so Floripa + Urubici is 7; Urubici with BC (~4h30 of road) is 8
 *     (travel-critic, 05/12/2026). Bombinhas + Urubici left on 06/12/2026 (travel-critic, tech lead): two
 *     car-only places ~4h30 apart, the move eats a whole day for little gain.
 *   - needsCar: Bombinhas (no frequent bus, almost no Uber), Urubici (mountain, dirt roads) and Garopaba (few buses,
 *     beaches without transit) always; and pairs with no direct, frequent intercity bus. Direct buses (aggregators,
 *     travel-critic 06/12/2026, to be confirmed with the companies): Floripa–BC ~21–28/day, Floripa–Blumenau ~16/day,
 *     BC–Blumenau ~13–17/day; Floripa–Garopaba ~3/day (Santo Anjo); Bombinhas only with a change in Itapema.
 */
export const COMBO_PAIRS: readonly { cities: readonly [DestinationId, DestinationId]; minDays: number; needsCar: boolean }[] = [
  { cities: ["florianopolis", "bombinhas"], minDays: 5, needsCar: true },
  { cities: ["florianopolis", "balneario-camboriu"], minDays: 5, needsCar: false },
  // 45 km apart: a day trip often beats moving; worth it from 6 days (travel-critic, 05/12/2026).
  { cities: ["balneario-camboriu", "bombinhas"], minDays: 6, needsCar: true },
  { cities: ["florianopolis", "urubici"], minDays: 7, needsCar: true },
  { cities: ["florianopolis", "blumenau"], minDays: 5, needsCar: false },
  // ~3 buses a day (Santo Anjo), only to the village bus station; Rosa and Silveira without useful transit (travel-critic, Buson, 05/12/2026).
  { cities: ["florianopolis", "garopaba"], minDays: 5, needsCar: true },
  { cities: ["bombinhas", "blumenau"], minDays: 5, needsCar: true },
  { cities: ["bombinhas", "garopaba"], minDays: 5, needsCar: true },
  { cities: ["balneario-camboriu", "urubici"], minDays: 8, needsCar: true },
  // ~60 km: like BC + Bombinhas, a day trip often beats moving.
  { cities: ["balneario-camboriu", "blumenau"], minDays: 6, needsCar: false },
  { cities: ["balneario-camboriu", "garopaba"], minDays: 5, needsCar: true },
  { cities: ["urubici", "blumenau"], minDays: 7, needsCar: true },
  { cities: ["urubici", "garopaba"], minDays: 7, needsCar: true },
  { cities: ["blumenau", "garopaba"], minDays: 6, needsCar: true },
];
/** The traveler said they will not drive there (bus, Uber, on foot). */
export const noCarChosen = (locomocao: string) => locomocao === "public_transit" || locomocao === "ride_hailing" || locomocao === "walk_bike";

export const comboPair = (a: DestinationId, b: DestinationId) => COMBO_PAIRS.find((p) => p.cities.includes(a) && p.cities.includes(b) && a !== b) ?? null;
/** Cities that combine with `a` (for "＋ Juntar outra cidade"). */
export const combinableWith = (a: DestinationId): DestinationId[] =>
  COMBO_PAIRS.filter((p) => p.cities.includes(a)).map((p) => (p.cities[0] === a ? p.cities[1] : p.cities[0])).filter((id) => (LISTED_IDS as readonly string[]).includes(id));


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
