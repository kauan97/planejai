/**
 * "Me recomende" for new trips (13/12/2026, docs/desenho-me-recomende.md): who cannot go out, who matches more,
 * then the budget. Chosen once, at "Montando", and written in the URL (`destino=<city>&rec=1`), so an edit in the
 * itinerary never changes the city. Old links with `destino=auto` follow recommend.ts, frozen.
 * The engine must not import this file (it imports the engine).
 */
import { LISTED_IDS, type DestinationId } from "../data/destinations";
import { noCarChosen } from "./combo-pairs";
import { mainVersionCost } from "./engine";
import type { TripParams } from "./params";
import { textOf } from "./text";

export type DestinationChoice = {
  id: DestinationId;
  /** The next option, one tap away on the suggestions screen; the better match when the budget ruled it out. */
  second: DestinationId | null;
  /** The main version fits the traveler's budget (null: no budget given, or its cost is not known yet). */
  fits: boolean | null;
  /** A better match left out because its main version went over the budget. */
  overBudget: DestinationId | null;
};

type Points = Partial<Record<DestinationId, number>>;

const BEACH: readonly DestinationId[] = ["florianopolis", "bombinhas", "balneario-camboriu", "garopaba"];
/** No way to see the place without driving (same reading as combo-pairs.ts `needsCar`). */
const NEEDS_CAR: readonly DestinationId[] = ["urubici", "bombinhas", "garopaba"];
/** Fewer days than this and the drive up the mountains eats the trip. */
const MOUNTAIN_MIN_DAYS = 3;

/** 0–3 per interest (tech lead, 13/12/2026). */
const INTEREST: Record<TripParams["lugares"][number], Points> = {
  beach_quiet: { bombinhas: 3, garopaba: 2, florianopolis: 1, "balneario-camboriu": 1 },
  beach_lively: { florianopolis: 3, "balneario-camboriu": 3, bombinhas: 1, garopaba: 1 },
  nature: { urubici: 3, florianopolis: 2, bombinhas: 2, garopaba: 2, "balneario-camboriu": 1, blumenau: 1 },
  culture: { blumenau: 3, florianopolis: 2 },
  gastronomy: { florianopolis: 3, "balneario-camboriu": 2, blumenau: 2, urubici: 2 },
};
const WARM: Points = { florianopolis: 2, bombinhas: 2, "balneario-camboriu": 2, garopaba: 2 };
const WINTER: Points = { urubici: 3, blumenau: 1 };
const CALM_SEA: Points = { bombinhas: 3, "balneario-camboriu": 1 };
const KIDS: Points = { "balneario-camboriu": 2, bombinhas: 1, blumenau: 1 };
const PARTY: Points = { florianopolis: 3, "balneario-camboriu": 3, urubici: -2 };
const ROMANCE: Points = { urubici: 2, garopaba: 1 };
const CROWDED: Points = { "balneario-camboriu": -2, bombinhas: -2, florianopolis: -1 };
/** Right whales close to the shore (season and source: local-facts.ts of Garopaba; tech lead, 13/12/2026). */
const WHALES: Points = { garopaba: 2 };
const inWhaleSeason = (t: TripParams) => [8, 9, 10].includes(monthOf(t));
/** Only breaks ties: the most varied city. */
const TIE: Points = { florianopolis: 0.5 };

const monthOf = (t: TripParams) => (t.inicio ? Number(t.inicio.slice(5, 7)) : t.mes);
const isWinter = (t: TripParams) => [6, 7, 8].includes(monthOf(t));
const wantsBeach = (t: TripParams) => t.lugares.includes("beach_lively") || t.lugares.includes("beach_quiet");
/** Up to 3 years old: the sea must be calm. Older kids are handled by KIDS (`hasSmallKids` in trip.ts goes to 7). */
const hasToddler = (t: TripParams) => t.criancas.some((age) => age <= 3);
const needsCalmSea = (t: TripParams) => hasToddler(t) || t.gest || t.evitar.includes("rough_sea");
const hasOlderKids = (t: TripParams) => t.criancas.some((age) => age >= 4 && age <= 12);

function possible(t: TripParams, id: DestinationId): boolean {
  if (noCarChosen(t.locomocao) && NEEDS_CAR.includes(id)) return false;
  if (needsCalmSea(t) && id === "garopaba") return false;
  if (wantsBeach(t) && !BEACH.includes(id)) return false;
  return id !== "urubici" || t.dias >= MOUNTAIN_MIN_DAYS;
}

/** Cities for this trip, best match first (the budget is not looked at here). */
export function rankDestinations(t: TripParams): DestinationId[] {
  const month = monthOf(t);
  const rules: Points[] = [TIE, ...t.lugares.map((l) => INTEREST[l])];
  if ([12, 1, 2, 3].includes(month)) rules.push(WARM);
  if (isWinter(t)) rules.push(WINTER);
  if (inWhaleSeason(t)) rules.push(WHALES);
  if (needsCalmSea(t)) rules.push(CALM_SEA);
  if (hasOlderKids(t)) rules.push(KIDS);
  if (t.noite.includes("party")) rules.push(PARTY);
  if (t.ocasiao === "honeymoon" || t.ocasiao === "proposal") rules.push(ROMANCE);
  if (t.evitar.includes("crowds") && [12, 1, 2].includes(month)) rules.push(CROWDED);
  const points = (id: DestinationId) => rules.reduce((sum, r) => sum + (r[id] ?? 0), 0);
  const ids = (LISTED_IDS as readonly DestinationId[]).filter((id) => possible(t, id));
  return ids.length ? ids.sort((a, b) => points(b) - points(a)) : ["florianopolis"];
}

/**
 * The city, the next option and what the budget did. `originReady`: the origin is loaded, so costs can be
 * compared; without it (download failed) the best match wins, as with no budget.
 * The budget only changes the city when the change solves it: costs are close between cities, except in the
 * mountains (rental car), so moving to a slightly cheaper one that does not fit either would be a worse trip.
 */
export function chooseDestination(t: TripParams, originReady: boolean): DestinationChoice {
  const ranked = rankDestinations(t);
  const best = ranked[0]!;
  const budget = t.orcamento;
  if (!budget || !originReady) return { id: best, second: ranked[1] ?? null, fits: null, overBudget: null };
  const fitting = ranked.filter((id) => mainVersionCost(t, id) <= budget);
  const id = fitting[0] ?? best;
  if (id !== best) return { id, second: best, fits: true, overBudget: best };
  return { id, second: fitting[1] ?? ranked[1] ?? null, fits: fitting.length > 0, overBudget: null };
}

/** Why this city, from the trip alone (no cost: the traveler may change the budget later). */
export function cityReason(t: TripParams, id: DestinationId): string {
  const R = textOf(t.lang).recommend;
  const noCar = noCarChosen(t.locomocao);
  if (id === "bombinhas") return R.calm;
  if (id === "urubici" && isWinter(t)) return R.winter;
  if (id === "garopaba" && inWhaleSeason(t)) return R.whales;
  if (id === "blumenau" && noCar && isWinter(t)) return R.winterNoCar;
  // Beto Carrero is in Penha, ~30 km away: not a promise for who has no car.
  const reason = id === "balneario-camboriu" && hasOlderKids(t) && !noCar ? R.kidsBc : R.city[id];
  return noCar && !NEEDS_CAR.includes(id) ? `${reason}${R.noCar}` : reason;
}
