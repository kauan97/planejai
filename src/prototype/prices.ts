/**
 * EXAMPLE PRICES — fictitious, for UX validation only. Every value shown from here carries the
 * "valor de exemplo" label in the UI. Real prices come from affiliates and PriceReference (Phase 1).
 */
import type { Category } from "./trip";

export const EXAMPLE_PRICES = {
  /** Per night, per accommodation unit (up to 2 people; +35% per extra person). */
  /** Mochileiro: hostel dorm or camping for two (sources consulted 09/11/2026 suggest R$ 75–120 per person in a dorm, low season). */
  lodgingNight: { mochileiro: 150, economico: 220, conforto: 480, luxo: 1300 },
  /** Per person per day (3 meals). Children under 12 count as half. */
  /** Mochileiro: cooking at the hostel plus one meal out. */
  mealsPerPersonDay: { mochileiro: 50, economico: 90, conforto: 180, luxo: 420 },
  /** Paid activities per person per day. */
  activitiesPerPersonDay: { mochileiro: 5, economico: 15, conforto: 70, luxo: 260 },
  /** Round trip. */
  flightPerPerson: { base: 600, perKm: 0.35 },
  busPerPerson: { perKm: 0.32 },
  carPerKm: 0.7, // fuel + tolls, whole car
  /** Getting around the island, per day. */
  local: {
    rental_car: 190, // whole car, incl. fuel
    own_car: 45, // fuel + parking
    ride_hailing: 130, // whole group
    public_transit: 14, // per person
    walk_bike: 0,
  },
} as const satisfies {
  lodgingNight: Record<Category, number>;
  mealsPerPersonDay: Record<Category, number>;
  activitiesPerPersonDay: Record<Category, number>;
  [key: string]: unknown;
};

/**
 * Per-item EXAMPLE ranges [min, max] in R$, shown next to each stop as "estimativa de exemplo".
 * Same caveat as above: fictitious until affiliates and PriceReference provide real values.
 */
export const EXAMPLE_ITEM_PRICES = {
  /** Per person, one meal with a drink. */
  meal: { mochileiro: [20, 40], economico: [35, 60], conforto: [70, 120], luxo: [150, 280] },
  /** Per person, drinks and a snack. */
  bar: { mochileiro: [20, 40], economico: [30, 60], conforto: [50, 100], luxo: [100, 200] },
  /** Per person: museums, forts and other paid attractions. */
  attraction: [0, 40],
  /** Per person: a colonial café (one fixed price for the whole table, the same in every category). */
  colonialCafe: [60, 120],
  /** Range around the per-night lodging value above. */
  lodgingSpread: [0.75, 1.35],
  /** Range around the transport estimate. */
  transportSpread: [0.8, 1.3],
} as const satisfies {
  meal: Record<Category, readonly [number, number]>;
  bar: Record<Category, readonly [number, number]>;
  attraction: readonly [number, number];
  colonialCafe: readonly [number, number];
  lodgingSpread: readonly [number, number];
  transportSpread: readonly [number, number];
};

