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
  /**
   * Calibrated on 29/12/2026 with what the engine's own meals cost by the level of the house (`house` below), so the
   * suggestion card and the opened itinerary agree. Recalibrate when the house ranges or their weights change.
   */
  mealsPerPersonDay: { mochileiro: 100, economico: 120, conforto: 170, luxo: 240 },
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
  /** One meal of the daily base above: what a planned meal replaces in the total (its midpoint). Never shown. */
  meal: { mochileiro: [45, 65], economico: [50, 70], conforto: [60, 95], luxo: [70, 100] },
  /**
   * Per person, one meal, by the level of the HOUSE (docs/desenho-preco-restaurantes.md, 29/12/2026): the same in any trip.
   * Ours, without a source: always shown as an estimate.
   */
  house: { cheap: [35, 60], middle: [50, 90], wide: [50, 120], comfort: [70, 120], upscale: [100, 180], luxury: [150, 280] },
  /** Per person, drinks and a snack: one range, the same in every category. */
  bar: [40, 80],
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
  house: Record<"cheap" | "middle" | "wide" | "comfort" | "upscale" | "luxury", readonly [number, number]>;
  bar: readonly [number, number];
  attraction: readonly [number, number];
  colonialCafe: readonly [number, number];
  lodgingSpread: readonly [number, number];
  transportSpread: readonly [number, number];
};

