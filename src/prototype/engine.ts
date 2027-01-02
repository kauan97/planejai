/**
 * Prototype itinerary engine. No AI: deterministic rules over real data (OSM places, NASA POWER / NOAA
 * climate, astronomical sunset, haversine distances). Prices are EXAMPLE values (prices.ts).
 * Since 09/11/2026 the AI drafts add the spec's affinity model and hard filters on top (affinity.ts).
 */
import { localToday } from "./today";
import type { ClimateMonth, RegionId } from "../data/schemas";
import { DESTINATIONS, FULL_DAY_IDS, LISTED_IDS, townId } from "../data/destinations";
import type { RuntimePlace as Candidate, RuntimeStay } from "./runtime";
import { haversineKm } from "./cities";
import { isFastFoodChain } from "./quality";
import { pickHighlight } from "./highlight";
import { isBeerPlace, isMeatHouse, isRawHouse, isSimpleHouse, isWheatKitchen } from "./restrictions";
import { borderRoute, DEFAULT_ORIGIN, holidayCountryOf, localOriginName, normalizeName, normalizeOriginId, originById, type Airport, type Origin } from "./origins";
import { configOnly, destinationData, isLoaded, isStroll, STROLL_PREFIX, type DestinationData } from "./registry";
import { planAnchors, preferredSlots, slotKey, type AnchorDay, type AnchorPlace } from "./anchors";
import { ARCHETYPES, type Archetype } from "./archetypes";
import { destinoOf } from "./recommend";
import type { DayTrip, Destination, DestinationId, Hub } from "../data/destinations";
import type { TripParams } from "./params";
import { CUISINES, hasKids, hasSmallKids, INCLUDES, travelerCount, type Category, type Cuisine, type Include, type OUTBOUND_TIMES, type RETURN_TIMES } from "./trip";
import { localFactsOf } from "./local-facts";
import { EXAMPLE_ITEM_PRICES, EXAMPLE_PRICES } from "./prices";
import { holidayNamesIn, peaksOf, pickDates, type DateChoice } from "./dates";
import { DOG_FREE_SAND, inSeason, offSeasonIds, petBanned, placeNotes, tripNotices, type TripNotice } from "./notices";
import { describeOpeningHours, isOpenAt, parseOpeningHours, type WeekHours } from "./hours";
import { sunsetLocal } from "./sun";
import { MAX_PEAK_TRIP_MINUTES, roadPeakOn, type RoadPeak } from "./road-peaks";
import { draftBlocks, draftBonus, draftDuration, profileOf } from "./affinity";
import { hubName, regionName, strollName, TEXT, textOf, type DomainText } from "./text";
import type { Lang } from "../i18n/lang";

// ---------------------------------------------------------------------------
// Static knowledge (from the spec; sources linked in the UI)
// ---------------------------------------------------------------------------

/**
 * Destination in use. The engine is synchronous: every public entry point sets it from the trip
 * (`use(t)`) and it never changes mid-computation. Pages must not read it after an `await`; they
 * get labels through `regionLabelOf(destino, id)`.
 */
let D: DestinationData = configOnly("florianopolis");
/** Language of the trip in use, set together with D (same rule: never read after an `await`). */
let L: Lang = "pt";
let X: DomainText = TEXT.pt;
/** Loaded data of the trip's destination; config only when it was not loaded (budget comparison). */
/** Combined trips: both legs fly in and out of the same airport (tech lead, 05/12/2026), set by `withAirportOf`. */
let airportOverride: DestinationId | null = null;
const use = (t: TripParams) => {
  const id = destinoOf(t);
  L = t.lang ?? "pt";
  X = textOf(L);
  const data = isLoaded(id) ? destinationData(id) : configOnly(id);
  D = airportOverride && airportOverride !== id ? { ...data, destination: { ...data.destination, hubs: { ...data.destination.hubs, airport: DESTINATIONS[airportOverride].hubs.airport } } } : data;
  return D;
};
/**
 * Our own texts in the trip's language (stage E2, 16/12/2026). Drafts and curated reasons are written in Portuguese; in
 * Spanish they come from the destination's Spanish file, and a text without a fresh translation is left out (the rule
 * reasons, already in Spanish, remain). Never a Portuguese sentence on a Spanish page.
 */
const draftWhyOf = (id: string): string | null => (L === "pt" ? (D.drafts.get(id)?.why_templates[0] ?? null) : (D.es?.drafts[id]?.[0] ?? null));
const draftDescriptionOf = (id: string): string | null => (L === "pt" ? (D.drafts.get(id)?.description ?? null) : (D.es?.drafts[id]?.[1] ?? null));
const curatedWhyOf = (place: { id: string; tags: Record<string, string | undefined> }): string | null => {
  const pt = place.tags["roteirosc:why"] ?? null;
  return L === "pt" || !pt ? pt : (D.es?.cuisine[place.id] ?? null);
};
/** A paid program's name is a description ("Trilha guiada à ..."): Spanish when there is one. */
const localName = <P extends { id: string; name: string }>(place: P): P => {
  const name = L === "pt" ? undefined : D.es?.names[place.id];
  return name ? { ...place, name } : place;
};
/** Runs `fn` with every destination using the airport of `id` (a combined trip has one airport). */
export function withAirportOf<T>(id: DestinationId | null, fn: () => T): T {
  const before = airportOverride;
  airportOverride = id;
  try {
    return fn();
  } finally {
    airportOverride = before;
  }
}
const regionLabel = (id: string) => regionName(L, D.destination.id, id);
const neighborsOf = (id: string): string[] => [...(D.destination.regions[id]?.neighbors ?? [])];
/** Whether the engine may go by itself from a lodging in `base` to `region` (destinations.ts `zones`). */
const inZone = (base: string, region: string | null | undefined): boolean => {
  const zones = D.destination.zones;
  return !zones || !region || base === region || zones.some((z) => z.includes(base) && z.includes(region));
};
const isHighSeason = (month: number) => (D.destination.highSeason as readonly number[]).includes(month);
/** Strong midday sun on the coast (southern summer): small kids at the beach early and late. */
const strongSun = (month: number) => [11, 12, 1, 2, 3].includes(month);
/** A short walk from the beach for the ice cream tip. */
const SWEET_KM = 1.2;
/** A registered lodging outside the base's region is still suggested up to this road distance (24/12/2026). */
export const REGISTERED_NEAR_KM = 5;
/** At most this many registered lodgings' cards per version. */
export const REGISTERED_MAX = 2;
/** Without a car, how far (straight line) a local driver is worth it for one sight. */
const GUIDED_KM = 8;
/** Older travelers on a slow pace: a tasting only this close to the lodging (straight line). */
const CALM_TASTING_KM = 12;
/** The last day's programs stay this close to the lodging while there is something to see there. */
const LAST_DAY_KM = 10;
/**
 * A long drive home (São Paulo, ~9 h; tech lead, 13/12/2026: sent to Jurerê on the morning of the road): the last
 * day is one short program by the lodging, an early lunch and the road.
 */
const LONG_ROAD_HOURS = 5;
const ROAD_DAY_KM = 4;
const ROAD_DAY_PROGRAM_MINUTES = 120;
/** Same in the beach season (traffic), on trips shorter than LONG_TRIP_DAYS. */
const SEASON_KM = 15;
const LONG_TRIP_DAYS = 7;
/** From here on a sight takes half a day. */
const HALF_DAY_MINUTES = 180;
/** On the coast and in town a tasting nobody asked for is not worth a longer drive than this (Imbituba from the Silveira, 26 km). */
const AUTO_TASTING_KM = 20;
/** A colonial café farther than this from the lodging only comes in on a day already in its region. */
const CAFE_DAY_KM = 12;
/** A classic that asks for a car is still reachable by app ride or bus this close to the lodging. */
const NO_CAR_KM = 5;
/** A mountain dinner farther than this (straight line) from the lodging says so. */
const FAR_DINNER_KM = 8;
/** A club up to here is "near the lodging"; beyond it the stop says how far the ride back is. */
const NEAR_CLUB_KM = 6;
/** From this gap between lunch and the next stop, the day says the afternoon is free and what is near. */
const FREE_AFTERNOON_MINUTES = 150;
/** How far from the lunch an idea for the empty afternoon can be: a program, and an ice cream or a coffee. */
const IDEA_KM = 8;
const IDEA_TREAT_KM = 2;
const FREE_AFTERNOON_KM = 10;
/** Longest program put in an afternoon nobody planned. */
const EASY_PROGRAM_MINUTES = 150;
/** Straight line from the lodging to the center of a day's region, for a trip without a car. */
const NO_CAR_DAY_KM = 22;
/** A town the traveler named weighs like two strong tastes when choosing where to sleep. */
const NAMED_TOWN_BONUS = 5;
/** "Café perto da hospedagem": a short walk (about 8 minutes). */
const CAFE_KM = 0.6;
export const regionLabelOf = (destino: DestinationId, id: string, lang: Lang = "pt") => regionName(lang, destino, id);
/** Farther than this from every neighborhood center (a waterfall in the hills), only the region says where it is. */
const NEAR_AREA_KM = 4;
/**
 * Where a place is, as people say it (tech lead, 13/12/2026: "Norte da ilha" did not help): its neighborhood; outside
 * every mapped boundary, "perto de <the nearest one>"; else the region.
 */
export function areaLabelOf(destino: DestinationId, p: { geo: LatLng; neighborhood?: string | null; region?: string | null }, lang: Lang = "pt"): string {
  const { neighborhoods } = destinationData(destino);
  const X = textOf(lang).version;
  const own = neighborhoods.find((n) => n.id === p.neighborhood);
  const named = (n: { id: string; name: string }) => (n.name === "Centro" ? X.centerOf(townOfCentro(n.id, DESTINATIONS[destino])) : n.name);
  if (own) return named(own);
  const near = neighborhoods.map((n) => ({ n, km: haversineKm(n.geo, p.geo) })).sort((a, b) => a.km - b.km)[0];
  if (near && near.km <= NEAR_AREA_KM) return X.nearArea(named(near.n));
  // In the mountains a region is named after its town ("Centro de Urubici" for a winery 23 km away).
  if (DESTINATIONS[destino].kind === "mountain") return X.ruralArea;
  return regionLabelOf(destino, p.region ?? "", lang);
}
/** Municipality of a region: the destination's own, or the one the region declares (São Joaquim, in `urubici`). */
export const townOf = (destino: DestinationId, region: string | null | undefined): string =>
  ((DESTINATIONS[destino] as Destination).regions[region ?? ""]?.town) ?? DESTINATIONS[destino].name;
/** Same, from the version in the URL (the page title comes before the itinerary). */
export function townOfVersion(destino: DestinationId, versionId: string | null | undefined): string {
  const base = ARCHETYPES[destino].find((a) => versionId === a.id || versionId === `${a.id}-economica`)?.base;
  return townOf(destino, base?.startsWith("region:") ? base.slice("region:".length) : null);
}
export const destinationOf = (destino: DestinationId) => DESTINATIONS[destino];
/**
 * Photo of a place, only when a person picked it (photo-overrides.json) or Commons marked it as a
 * quality image. The automatic score alone let through streets and random people (09/11/2026):
 * no photo beats a bad photo.
 */
export const photoOf = (destino: DestinationId, placeId: string) => destinationData(destino).photos[placeId] ?? null;
const SOUTHERLY = /^(S|SE|SW)$/;
const NORTHERLY = /^(N|NE)$/;

// ---------------------------------------------------------------------------
// Versions ("3 versões" of the destination)
// ---------------------------------------------------------------------------

const has = <T>(list: readonly T[], value: T) => list.includes(value);

/** The flight leg: from one of the origin's airports, picked with the curated routes (data/br/airport-routes.json). */
export type FlightPlan = {
  from: Airport;
  /** Road km from the origin to its airport (0 = it is in town). */
  accessKm: number;
  /** Airport to airport, straight line. */
  km: number;
  /** null = nonstop; otherwise the usual hub, or via null when we only know it likely connects. */
  connection: { via: string | null } | null;
  /** No good source confirms the route: shown as "a confirmar". */
  unconfirmed: boolean;
};
export type Arrival = {
  mode: "flight" | "bus" | "own_car" | "local";
  /** Road km from the origin to the destination (shown as "~N km"; prices bus and car). */
  km: number;
  hours: number;
  label: string;
  reason: string;
  /** Set when mode is "flight". */
  flight: FlightPlan | null;
};

export type CostLine = { key: string; label: string; value: number; detail: string };

export type Costs = {
  lines: CostLine[];
  reserve: number;
  total: number;
  perPerson: number;
  /** Positive = over budget. */
  gap: number | null;
};

export type Version = {
  id: string;
  title: string;
  pitch: string;
  baseId: string;
  baseName: string;
  region: RegionId;
  category: Category;
  arrival: Arrival;
  local: keyof typeof EXAMPLE_PRICES.local;
  costs: Costs;
  reasons: string[];
  /** Family versions stay close to the base (no long mountain drives). */
  maxKmFromBase: number | null;
};

/** The trip's origin; its shard must be loaded (pages load it with the destination). Unknown ids fall back to São Paulo. */
export function originOf(t: TripParams): Origin {
  const origin = originById(normalizeOriginId(t.de)) ?? originById(DEFAULT_ORIGIN);
  if (!origin) throw new Error(`origem '${t.de}' não carregada: carregue a origem antes do motor`);
  return origin;
}

/** Below this, airlines do not fly between the two airports (or it never beats the road). */
const MIN_FLIGHT_KM = 300;
/** A connection only pays off on long trips: below this, only a confirmed nonstop counts. */
const MIN_CONNECTION_FLIGHT_KM = 500;
/** A drive to the airport longer than this becomes its own leg ("Lages → aeroporto de Florianópolis"). */
export const AIRPORT_ACCESS_LEG_KM = 30;
/** Longest drive to the airport we suggest; beyond it, the bus or the car goes straight to the destination. */
const MAX_ACCESS_KM = 150;
/** ...unless the trip by land is huge (Amazon, Northeast): then a long drive to a real airport still wins. */
const MAX_ACCESS_KM_FAR = 400;
const FAR_TRIP_KM = 1200;
/** Layover plus the extra leg of a connection. */
const CONNECTION_HOURS = 2.5;
/** Handicap of a medium airport whose routes nobody checked, against a checked or large one. */
const UNCHECKED_AIRPORT_HOURS = 2;
/** From here on, a flight to be confirmed beats telling the traveler to spend the day on the road. */
const UNCHECKED_AIRPORT_TRIP_KM = 900;
/** Seasonal nonstops fly in the summer high season. */
const SUMMER_MONTHS = [12, 1, 2];

/** Origin → airport by road: no destination road factor applies; longer drives wind more. */
const accessRoadKm = (straightKm: number) => Math.round(straightKm * (straightKm * 1.3 > 80 ? 1.5 : 1.3));
const accessHoursOf = (f: FlightPlan) => (f.accessKm > AIRPORT_ACCESS_LEG_KM ? f.accessKm / 70 : 0);
const flightHoursOf = (f: FlightPlan) => accessHoursOf(f) + 1.2 + f.km / 700 + 2 + (f.connection ? CONNECTION_HOURS : 0); // (drive) + flight + airport time

export type NoFlight = "no_airport" | "too_close" | "no_route";

/**
 * Best flight from the origin's airports to the destination airport, by door-to-door hours:
 * - curated airport: a nonstop when a good source confirms it (seasonal ones only in summer),
 *   else a connection via its usual hub; no service = no flight;
 * - airport out of the table: a likely connection, to be confirmed. Medium ones (the open data lists scheduled
 *   flights, nobody checked them here) only on long trips, and a checked or large airport nearby comes first.
 */
export function flightFrom(origin: Origin, month: number, tripKm: number): { plan: FlightPlan; why: null } | { plan: null; why: NoFlight } {
  const hub = D.destination.hubs.airport;
  const maxAccess = tripKm > FAR_TRIP_KM ? MAX_ACCESS_KM_FAR : MAX_ACCESS_KM;
  let best: FlightPlan | null = null;
  let bestHours = Infinity;
  let why: NoFlight = "no_airport";
  const worse = (w: NoFlight) => (why === "no_airport" || (why === "too_close" && w === "no_route") ? w : why);
  for (const { airport, km: straight } of origin.airports) {
    const accessKm = accessRoadKm(straight);
    if (accessKm > maxAccess) continue;
    const km = Math.round(haversineKm(airport, hub.geo));
    if (airport.iata === hub.iata || km < MIN_FLIGHT_KM) {
      why = worse("too_close");
      continue;
    }
    const route = airport.route;
    let plan: FlightPlan;
    if (route) {
      if (!route.service) {
        why = worse("no_route");
        continue;
      }
      const toHub = route.direct.filter(([to]) => to === hub.iata);
      const nonstop = route.sure && toHub.some(([, seasonal]) => !seasonal || SUMMER_MONTHS.includes(month));
      plan = { from: airport, accessKm, km, connection: nonstop ? null : { via: route.via }, unconfirmed: !route.sure };
    } else if (airport.size === "large" || (airport.size === "medium" && tripKm > UNCHECKED_AIRPORT_TRIP_KM)) plan = { from: airport, accessKm, km, connection: { via: null }, unconfirmed: true };
    else {
      why = worse("no_route");
      continue;
    }
    if (plan.connection && km < MIN_CONNECTION_FLIGHT_KM) {
      why = worse("too_close");
      continue;
    }
    const hours = flightHoursOf(plan) + (route || airport.size === "large" ? 0 : UNCHECKED_AIRPORT_HOURS);
    if (hours < bestHours) [best, bestHours] = [plan, hours];
  }
  return best ? { plan: best, why: null } : { plan: null, why };
}

/** "com conexão em VCP" / "provavelmente com conexão" / "" for a nonstop. */
export function connectionText(f: FlightPlan, lang: Lang = L): string {
  if (!f.connection) return "";
  return textOf(lang).arrival.connection(f.connection.via);
}

/** Average speed on the divided coastal highways (BR-101, BR-376), and how much slower the coach is. */
const HIGHWAY_KMH = 75;
const BUS_SPEED = 0.8;
/**
 * Average speed of the drive, calibrated on 80 OSRM routes (27/12/2026): the km were right, but one speed for all made the
 * mountain roads too fast (Florianópolis–Urubici 2 h 20 against 3 h 10; Lages, Chapecó and São Paulo to the coast as well).
 */
function roadKmh(origin: LatLng): number {
  const straight = haversineKm(origin, D.destination.hubs.bus.geo);
  if (D.destination.id === "urubici") return straight < 200 ? 50 : straight < 400 ? 62 : 72;
  // From the plateau and the west of SC and PR (BR-282, BR-470, BR-277) the road crosses the Serra Geral.
  if (origin.lng < -49.8 && origin.lat < -24.6 && origin.lat > -29.5) return straight < 260 ? 56 : 62;
  // The state of São Paulo and beyond: the Régis Bittencourt (BR-116).
  if (origin.lat > -24.6 && origin.lng > -48.5) return 66;
  // In and out of the Itajaí valley: BR-470, a single lane most of the way.
  if (straight < 140 && (D.destination.id === "blumenau" || haversineKm(origin, BLUMENAU) < 30)) return 58;
  return HIGHWAY_KMH;
}
const BLUMENAU: LatLng = { lat: -26.92, lng: -49.07 };

/**
 * Road km from the origin to a point of the destination. From abroad (E3): the OSRM route to the bus station
 * (border-routes.json), shifted by the straight-line difference to the point, plus the border crossings and the
 * customs estimate. In Brazil: straight line × the destination's road factor.
 */
function roadFrom(origin: Origin, to: LatLng, month: number): { km: number; kmh: number; crossings: string[]; customsHours: number } {
  const straight = (a: LatLng, b: LatLng) => haversineKm(a, b) * D.destination.roadFactor;
  const route = borderRoute(origin.id, D.destination.id, month);
  if (!route) return { km: Math.round(straight(origin, to)), kmh: roadKmh(origin), crossings: [], customsHours: 0 };
  const shift = straight(origin, to) - straight(origin, D.destination.hubs.bus.geo);
  return { km: Math.max(1, Math.round(route.km + shift)), kmh: HIGHWAY_KMH, crossings: route.crossings, customsHours: route.crossings.length * route.customsHours };
}

/**
 * The long road leg from abroad: the border goes into the same leg ("…, por Paso de los Libres–Uruguaiana: aduana
 * ~1 h 30, estimado"), with the customs time added, so the order of the legs never puts the border after home.
 */
const withBorder = (leg: ArrivalLeg, road: ReturnType<typeof roadFrom>): ArrivalLeg =>
  road.crossings.length ? { ...leg, label: `${leg.label}${X.legs.customs(road.crossings.join(X.and), fmtHours(road.customsHours))}`, minutes: leg.minutes + roundTo5(road.customsHours * 60) } : leg;
const fmtHours = (h: number) => `${Math.floor(h)} h${h % 1 ? ` ${String(Math.round((h % 1) * 60)).padStart(2, "0")}` : ""}`;

/** Waiting between two buses, when the way there takes two tickets (`data/br/deonibus.json`). An estimate, shown as such. */
const BUS_CHANGE_MINUTES = 120;
const busChanges = (origin: Origin): number => Math.max(0, (origin.buses?.[D.destination.id]?.legs.length ?? 1) - 1);
const busChangeLegs = (origin: Origin): ArrivalLeg[] =>
  busChanges(origin) ? [{ label: X.legs.busChange(origin.buses![D.destination.id]!.legs[0]!.arrives), minutes: BUS_CHANGE_MINUTES * busChanges(origin), km: null, kind: "wait" }] : [];

export function arrivalFor(t: TripParams, cheap: boolean): Arrival {
  use(t);
  const origin = originOf(t);
  const { destination } = D;
  const center = destination.hubs.bus.geo;
  const A = X.arrival;
  if (haversineKm(origin, center) < 25) return { mode: "local", km: 0, hours: 0, label: A.localLabel(destination.shortName), reason: A.localReason, flight: null };
  const road = roadFrom(origin, center, t.mes);
  const km = road.km;
  const carHours = km / road.kmh + road.customsHours;
  const busHours = km / (road.kmh * BUS_SPEED) + road.customsHours + (busChanges(origin) * BUS_CHANGE_MINUTES) / 60;
  const { plan: flight, why } = flightFrom(origin, t.mes, km);
  const flightHours = flight ? flightHoursOf(flight) : Infinity;
  const asked = t.chegada === "flight" || t.chegada === "bus" || t.chegada === "own_car" ? t.chegada : null;
  const noFlight = asked === "flight" && !flight;
  const chosen = noFlight ? null : asked;
  const fly: Arrival["mode"] = flight ? "flight" : "bus";
  // Where a car is required anyway (mountains), driving there beats flying plus a long rental drive.
  const driveThere = destination.transport.car === "required" && carHours <= 9;
  const mode: Arrival["mode"] =
    chosen ?? (driveThere ? "own_car" : null) ?? (t.locomocao === "own_car" && carHours <= 12 ? "own_car" : cheap ? (busHours <= 14 ? "bus" : fly) : busHours > 8 || (t.dias <= 3 && busHours > 5) ? fly : "bus");
  const hours = mode === "flight" ? flightHours : mode === "bus" ? busHours : carHours;
  const viaAirport = mode === "flight" && flight && flight.accessKm > AIRPORT_ACCESS_LEG_KM ? flight : null;
  const label =
    mode === "flight"
      ? A.flight(hubName(L, airportOverride ?? destination.id, "airport"), viaAirport ? viaAirport.from.city : null, flight ? connectionText(flight) : "")
      : mode === "bus"
        ? road.crossings.length
          ? A.busAbroad(hubName(L, destination.id, "bus"))
          : A.bus(hubName(L, destination.id, "bus"))
        : A.ownCar;
  const reason = noFlight
    ? why === "too_close" || carHours <= 5
      ? A.tooClose(destination.shortName, Math.round(carHours))
      : why === "no_route"
        ? A.noRoute(destination.shortName)
        : A.noAirport
    : chosen
      ? A.chosen
      : mode === "flight"
        ? A.flightWhy(Math.round(busHours), viaAirport && normalizeName(viaAirport.from.city) !== normalizeName(origin.name) ? { city: viaAirport.from.city, km: viaAirport.accessKm } : null, Boolean(flight?.unconfirmed))
        : mode === "bus"
          ? cheap
            ? A.busCheap
            : A.busWhy(Math.round(busHours))
          : A.carWhy(destination.shortName);
  return { mode, km, hours: Math.round(hours * 10) / 10, label, reason, flight: mode === "flight" ? flight : null };
}

/** No ticket time given: leaving the last stop is a guess; from when a flight or bus works comes with it. */
function assumedDeparture(leave: number, beforeMain: number, legs: ArrivalLeg[]): NonNullable<Itinerary["departure"]> {
  const ride = Math.ceil((leave + beforeMain) / 15) * 15;
  return { leaveAt: clock(leave), legs, assumed: true, ...(beforeMain > 0 && ride < 24 * 60 ? { rideFrom: clock(ride) } : {}) };
}

/** The own car stays home when the way there is by plane or bus (02/01/2027): they rent one. */
function ownCarStaysHome(t: TripParams, arrival: Arrival): boolean {
  return t.locomocao === "own_car" && (arrival.mode === "flight" || arrival.mode === "bus");
}

function localTransportFor(t: TripParams, arrival: Arrival, cheap: boolean, baseRegion: string): Version["local"] {
  if (t.locomocao !== "any" && t.locomocao !== "unknown" && !ownCarStaysHome(t, arrival)) return t.locomocao as Version["local"];
  if (arrival.mode === "own_car") return "own_car";
  const { transport } = D.destination;
  // They want a car and fly or take the bus: a rented one.
  if (t.locomocao === "own_car") return "rental_car";
  // Mountain towns: no Uber, almost no bus. Without a car the trip does not work.
  if (transport.car === "required") return "rental_car";
  // Five bus fares each way cost more than a car split by the group, and a pushchair on a city bus is a hard day (simulated users, 27/12/2026).
  const busHard = travelerCount(t) >= 5 || (travelerCount(t) >= 3 && hasSmallKids(t));
  if (cheap) return transport.transit !== "none" && !busHard ? "public_transit" : "rental_car";
  if (transport.rideHailing !== "good") return transport.walkableRegions.includes(baseRegion) && travelerCount(t) <= 2 ? "walk_bike" : "rental_car";
  return travelerCount(t) >= 3 ? "rental_car" : "ride_hailing";
}

/** The requested places ("Não quero perder") of a loaded destination; none when it is not loaded (budget comparisons). */
function requestedPlaces(t: TripParams): Candidate[] {
  const destino = destinoOf(t);
  if (!t.quero.length || !isLoaded(destino)) return [];
  return t.quero.map((id) => placeById(destino, id)).filter((p): p is Candidate => p !== null);
}

/** A regular car takes five with the driver; on an app ride, four passengers. A bigger group pays for two. */
const seatsIn = (local: Version["local"]) => (local === "ride_hailing" ? 4 : 5);
const carsFor = (local: Version["local"], people: number) => Math.max(1, Math.ceil(people / seatsIn(local)));
/** Lodgings the group needs: up to four people in each. */
export const lodgingUnits = (people: number) => Math.max(1, Math.ceil(people / 4));
/** Example price of one night for the whole group: the budget and the "por noite" on the lodging card use the same sum. */
function lodgingNightFor(category: Category, people: number): number {
  const units = lodgingUnits(people);
  return EXAMPLE_PRICES.lodgingNight[category] * (1 + Math.max(0, people / units - 2) * 0.35) * units;
}

export function costsFor(t: TripParams, category: Category, arrival: Arrival, local: Version["local"], lodgingFactor = 1): Costs {
  const P = EXAMPLE_PRICES;
  const people = travelerCount(t);
  const kidsUnder12 = t.criancas.filter((a) => a < 12).length;
  const mealPeople = people - kidsUnder12 / 2;
  const nights = Math.max(1, t.dias - 1);
  const lodgingNight = lodgingNightFor(category, people);
  const arrivalCost =
    arrival.mode === "flight" && arrival.flight
      ? (P.flightPerPerson.base + P.flightPerPerson.perKm * arrival.flight.km) * people +
        (arrival.flight.accessKm > AIRPORT_ACCESS_LEG_KM ? P.carPerKm * arrival.flight.accessKm * 2 : 0)
      : arrival.mode === "bus"
        ? P.busPerPerson.perKm * arrival.km * 2 * people
        : arrival.mode === "own_car"
          ? P.carPerKm * arrival.km * 2 * carsFor("own_car", people)
          : 0;
  const localDay = local === "public_transit" ? P.local.public_transit * people : P.local[local] * carsFor(local, people);
  // Less than 25 km from home: they sleep at home, unless they told us their lodging.
  const sleepsHome = arrival.mode === "local" && !t.hosp;
  const T = textOf(t.lang);
  const C = T.costs;
  const lines: CostLine[] = [
    { key: "arrival", label: C.arrival, value: arrivalCost, detail: arrival.label },
    { key: "lodging", label: C.lodging, value: sleepsHome ? 0 : lodgingNight * lodgingFactor * nights, detail: sleepsHome ? C.sleepsHome : C.nights(nights) },
    { key: "meals", label: C.meals, value: P.mealsPerPersonDay[category] * mealPeople * t.dias, detail: C.days(t.dias) },
    { key: "activities", label: C.activities, value: P.activitiesPerPersonDay[category] * people * t.dias, detail: C.activitiesDetail },
    { key: "local", label: C.local, value: localDay * t.dias, detail: T.local[local] },
    // Tickets of the requested attractions (example ranges, midpoint): on top of the daily estimate,
    // which covers what the engine picks. Free requests (beach, viewpoint, stroll) add nothing.
    ...requestedTickets(t, category, people),
  ].map((l) => ({ ...l, value: Math.round(l.value / 10) * 10 }));
  const subtotal = lines.reduce((s, l) => s + l.value, 0);
  const reserve = Math.round((subtotal * 0.1) / 10) * 10;
  const total = subtotal + reserve;
  return { lines, reserve, total, perPerson: Math.round(total / people), gap: t.orcamento ? total - t.orcamento : null };
}

/** The itinerary's own estimate: `toConfirm` counts the stops that may cost something and have no price source (theme parks, boat trips…; not trails). */
export type ItineraryCosts = Costs & { toConfirm: number; unpriced: string[] };

/**
 * Budget verdict from the shown range (`exampleRange`), never from its midpoint alone (PDF review, 07/12/2026:
 * "cabe, com R$ 320 de folga" while the range went R$ 1.430 over). `fits`: even the top of the range fits;
 * `maybe`: the midpoint fits, the top does not; `over`: the midpoint is over.
 */
export type BudgetFit = { kind: "fits"; slack: number } | { kind: "maybe"; overTop: number } | { kind: "over"; gap: number };
export function budgetFit(total: number, budget: number | undefined | null): BudgetFit | null {
  if (!budget) return null;
  const top = exampleRange(total)[1];
  if (top <= budget) return { kind: "fits", slack: budget - top };
  if (total <= budget) return { kind: "maybe", overTop: top - budget };
  return { kind: "over", gap: total - budget };
}

/**
 * Costs of the itinerary as it is on screen (03/12/2026: swapping, freeing or adding a stop changes the total).
 * Arrival, lodging and local transport come from the version (they do not depend on the stops); "Passeios" is
 * the sum of the stops' example ranges (midpoint) and the meals are the daily base with each planned
 * meal priced as its own restaurant. A freed meal keeps the default (people still eat). Never invents a
 * price: stops whose tag is "a confirmar" add 0 and are counted in `toConfirm`.
 */
export function itineraryCosts(t: TripParams, it: Itinerary): ItineraryCosts {
  const { version } = it;
  const category = version.category;
  const people = travelerCount(t);
  const adults = t.adultos + t.idosos;
  const mealPeople = people - t.criancas.filter((a) => a < 12).length / 2;
  const [mealMin, mealMax] = EXAMPLE_ITEM_PRICES.meal[category];
  const defaultMeal = (mealMin + mealMax) / 2;
  const mid = (tag: PriceTag) => (tag.kind === "range" ? (tag.min + tag.max) / 2 : 0);
  let mealsDelta = 0;
  let activities = 0;
  let toConfirm = 0;
  const unpriced = new Set<string>();
  for (const day of it.days)
    for (const stop of day.stops) {
      const tag = placePrice(stop.place, category, t.lang);
      if (stop.role === "meal") {
        if (tag.kind === "range") mealsDelta += (mid(tag) - defaultMeal) * mealPeople;
      } else if (stop.role === "teatime") mealsDelta += mid(tag) * mealPeople; // an extra table, on top of the day's meals
      else if (stop.role === "night") {
        if (tag.kind === "check") (toConfirm += 1), unpriced.add(stop.place.name);
        activities += mid(tag) * adults;
      }
      else {
        if (tag.kind === "check" && !tag.usuallyFree) (toConfirm += 1), unpriced.add(stop.place.name);
        activities += mid(tag) * people;
      }
    }
  const C = textOf(t.lang).costs;
  const kept = (key: string) => version.costs.lines.find((l) => l.key === key);
  const meals = EXAMPLE_PRICES.mealsPerPersonDay[category] * mealPeople * t.dias + mealsDelta;
  const lines: CostLine[] = [
    kept("arrival"),
    ...(it.ownLodging ? [] : [kept("lodging")]),
    { key: "meals", label: C.meals, value: Math.max(0, meals), detail: C.days(t.dias) },
    { key: "activities", label: C.activitiesTrip, value: activities, detail: C.activitiesTripDetail },
    kept("local"),
  ]
    .filter((l): l is CostLine => Boolean(l))
    .map((l) => ({ ...l, value: Math.round(l.value / 10) * 10 }));
  const subtotal = lines.reduce((s, l) => s + l.value, 0);
  const reserve = Math.round((subtotal * 0.1) / 10) * 10;
  const total = subtotal + reserve;
  return { lines, reserve, total, perPerson: Math.round(total / Math.max(1, people)), gap: t.orcamento ? total - t.orcamento : null, toConfirm, unpriced: [...unpriced] };
}

function requestedTickets(t: TripParams, category: Category, people: number): { key: string; label: string; value: number; detail: string }[] {
  const perPerson = requestedPlaces(t)
    .filter((p) => p.kind === "attraction" && !FULL_DAY_IDS.has(p.id))
    .map((p) => placePrice(p, category, t.lang))
    .reduce((sum, tag) => sum + (tag.kind === "range" ? (tag.min + tag.max) / 2 : 0), 0);
  const C = textOf(t.lang).costs;
  return perPerson > 0 ? [{ key: "requested", label: C.requested, value: perPerson * people, detail: C.requestedDetail }] : [];
}

export const categoryLabel = (c: Category, lang: Lang = "pt") => textOf(lang).category[c];

function categoryFor(t: TripParams, arrival: Arrival, local: Version["local"], lodgingFactor = 1): { category: Category; reason: string } {
  const V = textOf(t.lang).version;
  if (t.categoria === "mochileiro" || t.categoria === "economico" || t.categoria === "conforto" || t.categoria === "luxo") return { category: t.categoria, reason: V.categoryChosen };
  if (!t.orcamento) return { category: "conforto", reason: V.noBudget };
  for (const c of ["luxo", "conforto", "economico", "mochileiro"] as const) {
    if (costsFor(t, c, arrival, local, lodgingFactor).total <= t.orcamento) return { category: c, reason: V.bestFit(fmt(t.orcamento)) };
  }
  return { category: "economico", reason: V.noneFits };
}

/** Base of an archetype: a neighborhood, or a rural region (`region:<id>`) when there is no neighborhood. */
function baseById(id: string): { id: string; name: string; region: string; geo: LatLng } {
  return baseOf({ id, title: "", base: id, pitch: "", score: () => 0 });
}

function baseOf(a: Archetype): { id: string; name: string; region: string; geo: LatLng } {
  if (a.base.startsWith("region:")) {
    const id = a.base.slice("region:".length);
    const region = D.destination.regions[id]!;
    return { id: a.base, name: regionLabel(id), region: id, geo: region.center };
  }
  const n = D.neighborhoods.find((x) => x.id === a.base)!;
  return { id: n.id, name: n.name === "Centro" ? X.version.centerOf(townOfCentro(n.id)) : n.name, region: n.region!, geo: n.geo };
}

/**
 * Town of a "Centro" neighborhood: the import qualifies the repeated name with the town ("centro-pomerode",
 * "centro-itapema"), so the base reads "Centro de Pomerode", not "Centro de Blumenau" (travel-critic, 05/12/2026).
 */
function townOfCentro(id: string, destination: Destination = D.destination): string {
  const relations = destination.osmRelation;
  if (id === "centro" || typeof relations === "number") return destination.shortName;
  return relations.find((r) => id === `centro-${townId(r.town)}`)?.town ?? destination.shortName;
}

/** One category down for the cheaper take (Mochileiro stays). */
const STEP_DOWN: Record<Category, Category> = { luxo: "conforto", conforto: "economico", economico: "mochileiro", mochileiro: "mochileiro" };

/** A must-see beach or neighborhood this close to the lodging counts as "staying there". */
const STAY_KM = 7;
/** A ready-made base up to this much farther (on average) than the best neighborhood is still the better offer: it is curated. */
const STAY_SLACK_KM = 2;
/** Up to this many days, a base this much farther from the must-sees than the closest one goes to the end of the line. */
const SHORT_STAY_DAYS = 5;
const SHORT_STAY_SLACK_KM = 6;
/** From here on (straight line) the card says how far the must-see is. */
const FAR_WANTED_KM = 10;
/** Mapped places to stay a neighborhood needs to be offered as a base. */
const STAY_MIN_LODGING = 5;

/**
 * Where to sleep when the must-sees ask for it (tech lead, 13/12/2026: Ingleses and Santinho ticked, lodging in Santo
 * Antônio). Only beaches and neighborhoods move the base, and only when most of them are together: two beaches, or one
 * neighborhood. Sights, a park day or a list spread over the island keep the usual versions.
 */
function stayNear(t: TripParams, archetypes: Archetype[]): { archetype: Archetype; names: string[] } | null {
  const spots = requestedPlaces(t).filter((p) => p.kind === "beach" || isStroll(p));
  if (!spots.length || t.hosp) return null;
  const near = (geo: LatLng) => {
    const covered = spots.filter((p) => haversineKm(geo, p.geo) <= STAY_KM);
    return { covered, mean: covered.reduce((sum, p) => sum + haversineKm(geo, p.geo), 0) / Math.max(1, covered.length) };
  };
  const enough = (covered: Candidate[]) => covered.length * 3 >= spots.length * 2 && (covered.length >= 2 || covered.some(isStroll));
  const rooms = new Map<string, number>();
  for (const p of D.places.lodging) if (p.neighborhood && !isBoatOnly(p.geo)) rooms.set(p.neighborhood, (rooms.get(p.neighborhood) ?? 0) + 1);
  const areas = D.neighborhoods
    .filter((n) => n.region && (rooms.get(n.id) ?? 0) >= STAY_MIN_LODGING)
    .map((n) => ({ n, rooms: rooms.get(n.id)!, ...near(n.geo) }))
    .filter((a) => enough(a.covered));
  const most = Math.max(0, ...areas.map((a) => a.covered.length));
  const full = areas.filter((a) => a.covered.length === most);
  const closest = Math.min(...full.map((a) => a.mean));
  // Among neighborhoods about as close, the one with more places to stay (Ingleses before Santinho).
  const best = full.filter((a) => a.mean <= closest + 1.5).sort((a, b) => b.rooms - a.rooms || a.mean - b.mean)[0];
  const ready = archetypes
    .map((a) => ({ a, ...near(baseOf(a).geo) }))
    .filter((x) => enough(x.covered) && x.covered.length >= most && (!best || x.mean <= best.mean + STAY_SLACK_KM))
    .sort((x, y) => y.a.score(t) - x.a.score(t) || x.mean - y.mean)[0];
  const namesOf = (list: Candidate[]) => list.slice(0, 3).map((p) => p.name);
  if (ready) return { archetype: ready.a, names: namesOf(ready.covered) };
  return best ? { archetype: { id: `perto-${best.n.id}`, title: "", base: best.n.id, pitch: "", score: () => 0 }, names: namesOf(best.covered) } : null;
}

/** FNV-1a of a string: the seed of a trip's own order of registered lodgings. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The registered lodgings' cards of a version (see Itinerary.registered). */
export function registeredStays(t: TripParams, version: Version, baseGeo: LatLng, allowed: (p: Candidate) => boolean): Itinerary["registered"] {
  const seed = `${destinoOf(t)}|${t.de ?? ""}|${t.dias}|${t.adultos}|${t.criancas.join(",")}|${version.id}`;
  return D.places.lodging
    .flatMap((place) => {
      const stay = D.stays.get(place.id);
      if (!stay || !allowed(place)) return [];
      if (t.pet && !stay.offers.includes("pet")) return [];
      if (t.mobilidade && !stay.offers.includes("acessivel")) return [];
      const road = haversineKm(baseGeo, place.geo) * D.destination.roadFactor;
      const sameRegion = place.region === version.region;
      if (!sameRegion && road > REGISTERED_NEAR_KM) return [];
      return [{ place, stay, km: sameRegion ? null : Math.max(1, Math.round(road)) }];
    })
    .sort((a, b) => seedOf(`${seed}|${a.place.id}`) - seedOf(`${seed}|${b.place.id}`) || (a.place.id < b.place.id ? -1 : 1))
    .slice(0, REGISTERED_MAX);
}

export function buildVersions(t: TripParams): Version[] {
  use(t);
  const ready = ARCHETYPES[destinoOf(t)];
  const stay = stayNear(t, ready);
  const archetypes = stay && !ready.includes(stay.archetype) ? [stay.archetype, ...ready] : ready;
  // "Não quero perder": every must-see, even a single one, pulls the lodging to its side, and harder on a short trip
  // (tech lead, 13/12/2026: Barra da Lagoa in 3 days never sleeps far from it). A whole-day outing (a park, a day
  // trip, an island by boat) does not count: it takes its own day wherever they sleep.
  const wanted = requestedPlaces(t).filter((p) => !FULL_DAY_IDS.has(p.id) && !dayTripOf(p.id) && D.drafts.get(p.id)?.constraints?.access !== "boat");
  const meanKm = (a: Archetype) => (wanted.length ? wanted.reduce((sum, p) => sum + haversineKm(baseOf(a).geo, p.geo), 0) / wanted.length : 0);
  const closest = Math.min(...archetypes.map(meanKm));
  const rate = t.dias <= SHORT_STAY_DAYS ? 0.6 : t.dias <= 7 ? 0.4 : 0.25;
  const farPenalty = (a: Archetype) => meanKm(a) * rate + (t.dias <= SHORT_STAY_DAYS && meanKm(a) > closest + SHORT_STAY_SLACK_KM ? 10 : 0);
  // Only one town named ("Itapema", "Praia da Vila in Imbituba"): sleeping there goes up. With two, each gets a day.
  const townBonus = (a: Archetype) => (t.cidades.length === 1 && townOfRegion(baseOf(a).region) === t.cidades[0] ? NAMED_TOWN_BONUS : 0);
  const scoreOf = (a: Archetype) => a.score(t) - farPenalty(a) + townBonus(a);
  /** The nearest and the farthest must-see from this base, when it is worth saying. */
  const wantedNote = (geo: LatLng): string[] => {
    const byKm = wanted.map((p) => ({ name: p.name, km: haversineKm(geo, p.geo) })).sort((x, y) => x.km - y.km);
    const last = byKm.at(-1);
    if (!last) return [];
    if (last.km <= STAY_KM) return [X.version.stayPitch(byKm.slice(0, 3).map((x) => x.name))];
    return last.km > FAR_WANTED_KM ? [X.version.farWanted(last.name, Math.round(last.km * D.destination.roadFactor))] : [];
  };
  const sorted = [...archetypes].sort((a, b) => scoreOf(b) - scoreOf(a) || archetypes.indexOf(a) - archetypes.indexOf(b));
  const V = X.version;
  // "Já tenho reserva": every version starts from the traveler's hotel (name, region, local transport).
  const hotel = t.hosp ? (D.places.lodging.find((p) => p.id === t.hosp) ?? D.extras.get(t.hosp) ?? null) : null;
  const make = (a: Archetype, cheap: boolean): Version => {
    const suggested = baseOf(a);
    const base = hotel ? { ...suggested, name: hotel.name, region: (hotel.region ?? suggested.region) as RegionId, geo: hotel.geo } : suggested;
    const placed = X.archetypes[destinoOf(t)]?.[a.id] ?? (stay?.archetype === a && !ready.includes(a) ? { title: V.stayTitle(suggested.name), pitch: V.stayPitch(stay.names) } : { title: a.title, pitch: a.pitch });
    // Own hotel: the archetype's words name its own base ("no Centro", "tudo a pé"); say the style, not the place.
    const focus = hotel ? X.archetypeFocus[destinoOf(t)]?.[a.id] : undefined;
    const words = hotel ? (focus ? { title: V.hotelTitle(hotel.name, focus.short), pitch: V.hotelPitch(focus.focus) } : { title: V.stayTitle(hotel.name), pitch: placed.pitch }) : placed;
    // Economico/Mochileiro chosen (or the cheaper take): every version arrives and moves around the
    // budget way (bus up to ~14 h, local bus where there is one), not only the "gastando menos" card
    // (tech lead's test of 04/12/2026: low-cost friends from SP got a flight in the first version).
    const frugal = cheap || t.categoria === "economico" || t.categoria === "mochileiro";
    const arrival = arrivalFor(t, frugal);
    const local = localTransportFor(t, arrival, frugal, base.region);
    const chosen = categoryFor(t, arrival, local, a.lodgingFactor ?? 1);
    // The cheaper take goes one step down, not to the bottom (eval: Luxo R$ 13,7 mil → Econômico R$ 4,1 mil
    // was another product, not an alternative).
    const { category, reason } = cheap ? { category: STEP_DOWN[chosen.category], reason: V.cheapest } : chosen;
    return {
      id: cheap ? `${a.id}-economica` : a.id,
      title: cheap ? V.cheaperTitle(words.title) : words.title,
      maxKmFromBase: a.maxKmFromBase ?? null,
      pitch: words.pitch,
      baseId: base.id,
      baseName: base.name,
      region: base.region,
      category,
      arrival,
      local,
      costs: costsFor(t, category, arrival, local, a.lodgingFactor ?? 1),
      // The new base already says it in the pitch; with an own booking there is nothing to choose.
      // A choice that had to change comes first: the card shows the first and the last.
      reasons: [...(ownCarStaysHome(t, arrival) ? [V.ownCarStays] : []), ...(hotel || (stay?.archetype === a && !ready.includes(a)) ? [] : wantedNote(base.geo)), reason, arrival.reason, hotel ? V.ownBase(hotel.name) : V.base(base.name, base.name === regionLabel(base.region) ? null : regionLabel(base.region))],
    };
  };

  const ranked = sorted.filter((a) => !a.offered || a.offered(t, make(a, false), wanted.length > 0 && meanKm(a) <= closest + 1 && meanKm(a) <= FAR_WANTED_KM));
  if (stay && ranked.includes(stay.archetype)) {
    ranked.splice(ranked.indexOf(stay.archetype), 1);
    // Over the budget when the usual first one fits: still offered, second.
    const fits = (a: Archetype) => t.orcamento == null || make(a, false).costs.total <= t.orcamento;
    ranked.splice(!fits(stay.archetype) && fits(ranked[0]!) ? 1 : 0, 0, stay.archetype);
  }
  const [first, second] = ranked as [Archetype, Archetype];
  // Never two cards alike (eval: "escolha entre A e A"): a version must differ in base or in category.
  const same = (a: Version, b: Version) => a.baseId === b.baseId && a.category === b.category;
  const main = make(first, false);
  const versions = [main];
  for (const a of ranked.slice(1)) {
    const v = make(a, false);
    if (!versions.some((x) => same(x, v))) {
      versions.push(v);
      break;
    }
  }
  // Third: the one-step-cheaper take on the best match, else the next different archetype.
  const cheap = make(first, true);
  const candidates = [cheap.costs.total < main.costs.total ? cheap : null, ...ranked.slice(1).map((a) => make(a, false))].filter((v): v is Version => v !== null);
  const third = candidates.find((v) => !versions.some((x) => same(x, v))) ?? make(ranked[2] ?? second, false);
  versions.push(third);
  return versions;
}

/**
 * Cost of the first version `buildVersions` would offer in another city, from the configuration alone: in the
 * browser only the trip's destination is loaded ("Me recomende" compares all of them, choose-destination.ts).
 * Same steps as `make` above, for a trip with no requested place nor own lodging; a test keeps the two equal.
 */
export function mainVersionCost(t: TripParams, destino: DestinationId): number {
  const trip: TripParams = { ...t, destino, com: undefined, quero: [], hosp: undefined };
  use(trip);
  const frugal = trip.categoria === "economico" || trip.categoria === "mochileiro";
  const arrival = arrivalFor(trip, frugal);
  const archetypes = ARCHETYPES[destino];
  for (const a of [...archetypes].sort((x, y) => y.score(trip) - x.score(trip) || archetypes.indexOf(x) - archetypes.indexOf(y))) {
    const region = a.baseRegion ?? (a.base.startsWith("region:") ? a.base.slice("region:".length) : a.base);
    const local = localTransportFor(trip, arrival, frugal, region);
    const { category } = categoryFor(trip, arrival, local, a.lodgingFactor ?? 1);
    if (a.offered && !a.offered(trip, { category, local, arrival })) continue;
    return costsFor(trip, category, arrival, local, a.lodgingFactor ?? 1).total;
  }
  throw new Error(`destino '${destino}' sem versão para a viagem`);
}

// ---------------------------------------------------------------------------
// Budget plan: what the budget buys and the ways out (spec: "quando não fecha, diz quanto falta e as saídas")
// ---------------------------------------------------------------------------

export type BudgetExit = { id: string; label: string; total: number; patch: Partial<TripParams> };
export type BudgetPlan = {
  budget: number;
  /** fits: some version fits · tight: the cheapest is up to 15% over · over: far from it. */
  level: "fits" | "tight" | "over";
  /** Cheapest possible take on this trip (bus or car, Mochileiro, on foot or local bus). */
  floor: { total: number; lines: CostLine[]; mode: Version["arrival"]["mode"] };
  /** How much is missing for the cheapest possible take. */
  missing: number;
  /** Most days that fit the budget at the floor (0 = not even one). */
  maxDays: number;
  /** floor > 1.5 × budget: the verdict is robust even if the example prices are off. */
  firm: boolean;
  exits: BudgetExit[];
};

/** Cheapest combination for the trip as asked (same destination, days and origin). */
function floorOf(t: TripParams): { total: number; lines: CostLine[]; mode: Version["arrival"]["mode"] } {
  use(t);
  const options: (Costs & { mode: Version["arrival"]["mode"] })[] = [];
  for (const mode of ["bus", "own_car", "flight"] as const) {
    if (t.chegada !== "any" && t.chegada !== "unknown" && t.chegada !== mode) continue;
    const arrival = arrivalFor({ ...t, chegada: mode }, true);
    for (const local of ["walk_bike", "public_transit", "rental_car", "own_car"] as const) {
      if (local === "own_car" && arrival.mode !== "own_car") continue;
      if (D.destination.transport.car === "required" && (local === "walk_bike" || local === "public_transit")) continue;
      if (local === "walk_bike" && !D.destination.transport.walkableRegions.length && D.destination.transport.transit === "none") continue;
      options.push({ ...costsFor(t, "mochileiro", arrival, local), mode: arrival.mode });
    }
  }
  const best = options.sort((a, b) => a.total - b.total)[0]!;
  return { total: best.total, lines: best.lines, mode: best.mode };
}

export function budgetPlan(t: TripParams, versions: Version[]): BudgetPlan | null {
  if (!t.orcamento) return null;
  const budget = t.orcamento;
  const cheapest = Math.min(...versions.map((v) => v.costs.total));
  // The floor is never above a version on the screen (a cheap base may beat the generic floor: "faltam 220" beside "190 acima").
  const generic = floorOf(t);
  const cheapestVersion = versions.find((v) => v.costs.total === cheapest);
  const floor = cheapestVersion && cheapest < generic.total ? { total: cheapest, lines: cheapestVersion.costs.lines, mode: cheapestVersion.arrival.mode } : generic;
  let maxDays = 0;
  for (let d = t.dias; d >= 1; d--) {
    if (floorOf({ ...t, dias: d }).total <= budget) {
      maxDays = d;
      break;
    }
  }
  const level = cheapest <= budget ? "fits" : cheapest <= budget * 1.15 ? "tight" : "over";
  const exits: BudgetExit[] = [];
  const add = (id: string, label: string, patch: Partial<TripParams>) => {
    const next = { ...t, ...patch };
    const total = Math.min(...buildVersions(next).map((v) => v.costs.total));
    use(t);
    if (total < cheapest - 50) exits.push({ id, label, total, patch });
  };
  const E = textOf(t.lang).exits;
  if (maxDays >= 1 && maxDays < t.dias) add("dias", E.days(maxDays), { dias: maxDays, categoria: "mochileiro" });
  if (t.categoria !== "mochileiro") add("mochileiro", E.mochileiro, { categoria: "mochileiro" });
  if (versions.some((v) => v.arrival.mode === "flight")) add("onibus", E.bus, { chegada: "bus" });
  // The cheapest total may count on the family's own car while no version drives (simulated users, 27/12/2026): offered as a choice.
  if (!versions.some((v) => v.arrival.mode === "own_car") && floor.mode === "own_car") add("carro", E.car, { chegada: "own_car" });
  // Other destinations: their cheapest combination comes from the configuration alone (hubs,
  // transport, prices), so it works in the browser where only the trip's destination is loaded.
  // Every configured destination competes; with many of them, only the two cheapest that really save are offered.
  const others: BudgetExit[] = [];
  for (const other of LISTED_IDS) {
    if (other === destinoOf(t)) continue;
    const otherFloor = floorOf({ ...t, destino: other }).total;
    use(t);
    if (otherFloor < floor.total - 100 && otherFloor < cheapest - 50) {
      others.push({ id: `destino-${other}`, label: E.destination(DESTINATIONS[other].name), total: otherFloor, patch: { destino: other, rec: false } });
    }
  }
  exits.push(...others.sort((a, b) => a.total - b.total).slice(0, 2));
  exits.sort((a, b) => a.total - b.total);
  const roundUp = (v: number) => Math.ceil(v / 100) * 100;
  // Raising means going above what they have: when the floor already fits, the target is the cheapest version shown.
  const target = roundUp(floor.total > budget ? floor.total : cheapest);
  if (level !== "fits") exits.push({ id: "orcamento", label: E.raise(fmt(target)), total: target, patch: { orcamento: target } });
  use(t);
  return { budget, level, floor, missing: Math.max(0, floor.total - budget), maxDays, firm: floor.total > budget * 1.5, exits };
}

// ---------------------------------------------------------------------------
// Itinerary
// ---------------------------------------------------------------------------

/** How many places "Trocar" cycles through per stop (spec: the top 3, plus the one showing). */
export const SWAP_OPTIONS = 4;
/** Afternoon stops whose "Trocar" crosses kinds, and how far from the previous stop the other kinds may be. */
const MIXED_SWAP: ReadonlySet<string> = new Set(["brewery", "winery", "teatime", "treat"]);
const MIXED_SWAP_KM = 15;
/** A drive longer than this to a place the traveler moved or added gets a note. */
const LONG_HOP_MINUTES = 45;

export type Slot = "morning" | "lunch" | "afternoon" | "sunset" | "dinner" | "night";

/** What a stop is for; a swap keeps the role (a beach is replaced by a beach). */
/** "treat": ice cream or coffee in the afternoon, what "Trocar" offers for a tasting (tech lead, 13/12/2026). */
/** "teatime": a colonial café in the afternoon; "brewery"/"winery": a tour or tasting (experiences.json). */
export type Role = "trail" | "culture" | "beach" | "meal" | "sunset" | "night" | "teatime" | "brewery" | "winery" | "treat" | "tour";

export type Stop = {
  slot: Slot;
  role: Role;
  place: Candidate;
  why: string[];
  /** One sentence from the AI draft (sources: OSM/Wikidata); null when there is none. */
  description: string | null;
  /** Travel from the previous stop, or from the lodging for the first stop of the day (estimate). */
  travel: { minutes: number; km: number } | null;
  /** Where the traveler comes from: the previous stop, or the lodging for the first stop of the day. */
  from: LatLng;
  /** Suggested times ("HH:MM"), never commitments. */
  start: string;
  end: string;
  hoursNote: string;
  /** OSM hours say the place is closed at the suggested time. */
  closedAtStart: boolean;
  /** Options this stop cycles through with "Trocar" (current included), best first. */
  alternatives: string[];
  /** Next option in the cycle (wraps around to the first); null when there is no other option. */
  swapTo: string | null;
  /** Warnings for a place the traveler put there that we would not have picked (access, profile, long drive). */
  notes: string[];
  /** Asked for in "Não quero perder" (`quero`): the day was built around it. */
  requested?: boolean;
  /** The trip's high point (highlight.ts): one stop per trip, one per city in a combined trip; the text says why. */
  highlight?: string;
  /** A whole day in a theme park (destinations.ts `fullDay`): one stop from 9h30 to 17h. */
  fullDay?: true;
};

export type Day = {
  number: number;
  date: string;
  weekday: string;
  region: RegionId;
  title: string;
  /** Slots planned for the day, in order (a slot may end up without a stop). */
  slots: Slot[];
  /** Slots the traveler left free on purpose ("Deixar livre"). */
  free: Slot[];
  stops: Stop[];
  /** Suggested time to leave the lodging. */
  leaveAt: string | null;
  rainPlan: Candidate | null;
  /** Road km from the lodging, only when the rain plan is far from both the lodging and the day's program. */
  rainFarKm: number | null;
  rainSwapTo: string | null;
  /** Historical chance of rain on this calendar day (not a forecast). */
  rainChance: number | null;
  sunset: string;
  /** By priority: what can spoil the day first, what is only pleasant last. */
  tips: string[];
  /** How many of the first `tips` must never hide behind a tap. */
  mustRead: number;
  /** A free afternoon kept free on purpose, with one program near lunch for who wants it (docs/desenho-satisfacao-roteiro.md). */
  /** `note`: what is not verified there for this trip (pet, access). */
  idea: { id: string; name: string; kind: string; km: number; note: string | null } | null;
  /** "Dia mais leve" (lightDays): shown as a tag on the day, with the reason behind a tap. */
  light?: boolean;
};

export type Itinerary = {
  version: Version;
  days: Day[];
  lodging: Candidate[];
  arrivalLegs: ArrivalLeg[];
  /** Trip back home on the last day. `leaveAt` is an assumption (after the last stop), labeled as such in the UI. */
  /** `assumed`: no departure time was given, so leaving after the last stop is a guess (labeled as such). */
  departure: { leaveAt: string; legs: ArrivalLeg[]; assumed: boolean; /** Assumed only: from when a flight or bus works, with the way there and the check-in. */ rideFrom?: string } | null;
  /** "Ida e volta" by period (08/12/2026): the estimated times, with the reason when the engine chose them. */
  travel: TravelTimes;
  /** The traveler's own lodging ("Já tenho reserva"), when it is the base of the trip. */
  ownLodging: Candidate | null;
  /**
   * Registered lodgings suggested on top of "Onde ficar" (docs/desenho-hospedagem-cadastrada.md): up to
   * REGISTERED_MAX, never with an own booking. `km`: road km from the base, when it is outside the base's region.
   */
  registered: { place: Candidate; stay: RuntimeStay; km: number | null }[];
  /** Lodging neighborhood center: origin of the day and point for the weather forecast. */
  baseGeo: LatLng;
  climate: ClimateMonth | null;
  /** Set when the traveler gave only the month: why these dates. */
  dateChoice: DateChoice | null;
  windNote: string | null;
  seasonNote: string | null;
  /** Season and place notices with source (notices.ts): TPA, Réveillon, Carnaval. */
  notices: TripNotice[];
  warnings: string[];
  /** "Não quero perder": requests placed (ids) and those that did not fit (shown in Ideias). */
  requested: string[];
  unplaced: { id: string; name: string }[];
};


/** Dates of a trip (the month's best stretch when only the month is given), for the combined trip's legs. */
export function tripDatesOf(t: TripParams, today: string): { dates: string[]; choice: DateChoice | null } {
  use(t);
  return tripDates(t, today);
}

function tripDates(t: TripParams, today: string): { dates: string[]; choice: DateChoice | null } {
  // A window of months (07/12/2026) normally arrives with `inicio` (the form applies its first suggestion); a
  // link without it falls back to the window's first month when `mes` is outside it.
  const month = t.meses.length && !t.meses.includes(t.mes) ? t.meses[0]! : t.mes;
  const choice = t.inicio ? null : pickDates(month, t.dias, D.climate, today, t.lang, t.sol, holidayCountryOf(originById(normalizeOriginId(t.de))), {
    quiet: t.evitar.includes("queues") || t.evitar.includes("crowds"),
    party: t.noite.includes("party"),
  });
  const start = t.inicio ?? choice!.start;
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  return { dates: Array.from({ length: t.dias }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10)), choice };
}

// ---------------------------------------------------------------------------
// Pins: a swap replaces one stop and keeps every other stop where it was
// ---------------------------------------------------------------------------

/** Per day: one entry per slot (null = let the engine choose) and the rain plan. */
export type Pins = { stops: (string | null)[]; rain: string | null }[];

const PIN_EMPTY = "_";
const SLUG = /^[a-z0-9-]+$/;

/** "a,b,_,c~rain.d,e~_": days split by ".", slots by ",", rain plan after "~". Slugs never contain these. */
export function encodePins(pins: Pins): string {
  return pins.map((d) => `${d.stops.map((id) => id ?? PIN_EMPTY).join(",")}~${d.rain ?? PIN_EMPTY}`).join(".");
}

export function parsePins(raw: string | undefined): Pins {
  if (!raw) return [];
  const id = (v: string | undefined) => (v && v !== PIN_EMPTY && SLUG.test(v) ? v : null);
  return raw.split(".").map((day) => {
    const [stops = "", rain] = day.split("~");
    return { stops: stops.split(",").map(id), rain: id(rain) };
  });
}

/** A slot the traveler left free on purpose: the engine does not fill it. */
export const FREE_SLOT = "-";
/**
 * A slot the engine had left empty (no sunset spot left on day 6) when another stop was swapped: it stays empty.
 * Otherwise the place just rejected in "Trocar", free again, would reappear there (13/12/2026).
 */
export const GAP_SLOT = "--";

/** Pins that reproduce the itinerary exactly: each slot's place, FREE_SLOT when left free, null when empty. */
export function pinsOf(itinerary: Itinerary): Pins {
  return itinerary.days.map((d) => ({
    stops: d.slots.map((slot) => (d.free.includes(slot) ? FREE_SLOT : (d.stops.find((st) => st.slot === slot)?.place.id ?? null))),
    rain: d.rainPlan?.id ?? null,
  }));
}

export type SlotRef = { day: number; slot: Slot };
const slotIndex = (itinerary: Itinerary, ref: SlotRef) => itinerary.days[ref.day]?.slots.indexOf(ref.slot) ?? -1;
const setPin = (pins: Pins, itinerary: Itinerary, ref: SlotRef, value: string | null) => {
  const i = slotIndex(itinerary, ref);
  if (i >= 0) pins[ref.day]!.stops[i] = value;
};

/** Pins that reproduce the itinerary, with one stop (or a day's rain plan) replaced. */
export function swapPins(itinerary: Itinerary, day: number, target: { slot: Slot } | "rain", replacement: string): Pins {
  const pins = pinsOf(itinerary).map((d) => ({ ...d, stops: d.stops.map((id) => id ?? GAP_SLOT) }));
  if (target === "rain") pins[day]!.rain = replacement;
  else setPin(pins, itinerary, { day, slot: target.slot }, replacement);
  return pins;
}

/** "Deixar livre" (FREE_SLOT) or "Sugerir algo" (null: the engine fills it again). */
export function setSlotPins(itinerary: Itinerary, ref: SlotRef, value: typeof FREE_SLOT | null): Pins {
  const pins = pinsOf(itinerary);
  setPin(pins, itinerary, ref, value);
  return pins;
}

/** "Incluir" on the day's idea: the afternoon opens with it and every other stop stays put. */
export function ideaPins(itinerary: Itinerary, day: number): Pins {
  const pins = pinsOf(itinerary).map((d) => ({ ...d, stops: d.stops.map((id) => id ?? GAP_SLOT) }));
  const { idea, slots } = itinerary.days[day]!;
  const at = slots.indexOf("afternoon");
  if (idea) pins[day]!.stops.splice(at >= 0 ? at : afternoonAt(slots), at >= 0 ? 1 : 0, idea.id);
  return pins;
}
/** Where an afternoon goes in a day that has none: before the sunset, the dinner or the night. */
const afternoonAt = (slots: Slot[]): number => {
  const at = slots.findIndex((x) => x === "sunset" || x === "dinner" || x === "night");
  return at < 0 ? slots.length : at;
};

/**
 * "Mover para…": the two slots exchange what they hold (reorder within a day or change days).
 * What comes back to the source must fit its slot; otherwise the engine picks something there.
 */
export function movePins(itinerary: Itinerary, from: SlotRef, to: SlotRef): Pins {
  const pins = pinsOf(itinerary);
  const value = (ref: SlotRef) => pins[ref.day]?.stops[slotIndex(itinerary, ref)] ?? null;
  const placeAt = (ref: SlotRef) => itinerary.days[ref.day]?.stops.find((st) => st.slot === ref.slot)?.place ?? null;
  const a = value(from);
  const b = value(to);
  const back = placeAt(to);
  setPin(pins, itinerary, to, a);
  setPin(pins, itinerary, from, b === FREE_SLOT ? FREE_SLOT : back && roleFor(from.slot, back) ? b : null);
  return pins;
}

/** "＋ Adicionar": the place goes to the slot; if it was elsewhere in the trip, that slot is filled again. */
export function addPins(itinerary: Itinerary, ref: SlotRef, placeId: string): Pins {
  const pins = pinsOf(itinerary).map((d) => ({ ...d, stops: d.stops.map((id) => (id === placeId ? null : id)) }));
  setPin(pins, itinerary, ref, placeId);
  return pins;
}

/** Where a stop can go: every other slot of the trip that accepts its place. */
export function moveTargets(itinerary: Itinerary, from: SlotRef): SlotRef[] {
  const place = itinerary.days[from.day]?.stops.find((st) => st.slot === from.slot)?.place;
  if (!place) return [];
  return itinerary.days.flatMap((d, day) => d.slots.filter((slot) => (day !== from.day || slot !== from.slot) && roleFor(slot, place)).map((slot) => ({ day, slot })));
}

/** A curated place that only works in some months (experiences.json `months`, e.g. Jurerê clubs in summer). */
const inMonths = (p: Candidate, month: number) => {
  const months = p.tags["roteirosc:months"];
  return !months || months.split(",").includes(String(month));
};

/** Ice cream, açaí or a café: an afternoon stop on its own, not a meal. */
const isTreat = (p: { tags: Candidate["tags"] }) => p.tags.amenity === "ice_cream" || p.tags.amenity === "cafe" || /^(ice_cream|acai|coffee_shop|coffee)$/.test(p.tags.cuisine ?? "");
/** Kind of paid program (tours.json): a program of its own, or a place we have that is one (Ilha do Campeche by boat). */
const tourOf = (p: { tags: Candidate["tags"] }) => (p.tags["roteirosc:tour"] as TourKind | undefined) ?? null;
/** Longer than this (min), a paid program takes a whole middle day (tours.json allows up to 240 in one slot). */
const TOUR_SLOT_MINUTES = 240;
/** A paid program longer than half a day (tours.json, 14/12/2026): it takes a whole middle day, like the park. */
// Only our own programs (tours.json `programs`): a place of ours with a booking link (Ilha do Campeche, 5 h) keeps its
// morning and the lunch after it.
const wholeDayTour = (p: { id: string; tags: Candidate["tags"] }) => p.tags["roteirosc:experience"] === "tour" && tourOf(p) !== null && (D.drafts.get(p.id)?.duration_minutes.typical ?? 0) > TOUR_SLOT_MINUTES;
/** Whether a trip has room for one: 3+ days (a middle day), no baby (a whole day out, no nap: the park rule). */
const wholeDayRoom = (t: TripParams, days: number) => days >= 3 && !t.criancas.some((age) => age < 3);
const isTour = (p: { tags: Candidate["tags"] }) => p.tags["roteirosc:experience"] === "tour";
/** "Bar" for a brewery or "Restaurante" for an ice cream shop hid what a swap had changed (ux-critic, 13/12/2026). */
export function kindLabelOf(p: { kind: Candidate["kind"]; tags?: Candidate["tags"] }, lang: Lang = "pt"): string {
  const K = textOf(lang);
  const tags = p.tags ?? {};
  const experience = tags["roteirosc:experience"];
  if (experience === "brewery_visit" || experience === "winery_visit" || experience === "colonial_cafe") return K.finerKind[experience];
  const tour = tourOf({ tags });
  if (experience === "tour" && tour) return K.finerKind[tour];
  if (p.kind === "restaurant" && tags.cuisine === "acai") return K.finerKind.acai;
  if (p.kind === "restaurant" && (tags.amenity === "ice_cream" || tags.cuisine === "ice_cream")) return K.finerKind.ice_cream;
  if (p.kind === "restaurant" && (tags.amenity === "cafe" || /^(coffee_shop|coffee)$/.test(tags.cuisine ?? ""))) return K.finerKind.coffee_shop;
  return K.kind[p.kind];
}
/** Beer, wine or drinks are the point of the place (names too: most bars carry no tag). */
export const isAboutDrinks = (p: { kind: Candidate["kind"]; name: string; tags: Candidate["tags"] }) =>
  /^(brewery|winery)/.test(p.tags["roteirosc:experience"] ?? "") || (p.kind === "bar" && p.tags["roteirosc:experience"] !== "nightclub");

/** Role a place can play in a slot; null when it does not fit (a restaurant is not a morning program). */
export function roleFor(slot: Slot, p: { kind: Candidate["kind"]; tags: Candidate["tags"] }): Role | null {
  const experience = p.tags["roteirosc:experience"];
  if (slot === "afternoon" && experience === "colonial_cafe") return "teatime";
  if (slot === "afternoon" && experience === "brewery_visit") return "brewery";
  if (slot === "afternoon" && experience === "winery_visit") return "winery";
  // A winery is a tasting, never a museum morning nor a bar at night.
  if (experience === "winery_visit") return null;
  if (experience === "tour") return slot === "morning" || slot === "afternoon" ? "tour" : null;
  if (p.kind === "restaurant" && slot === "afternoon" && isTreat(p)) return "treat";
  if (p.kind === "trail" && (slot === "morning" || slot === "afternoon")) return "trail";
  if (p.kind === "beach" && (slot === "morning" || slot === "afternoon")) return "beach";
  if ((p.kind === "attraction" || p.kind === "beach") && slot === "sunset") return isSunsetSpot(p) ? "sunset" : null;
  if (p.kind === "attraction" && (slot === "morning" || slot === "afternoon")) return "culture";
  if (p.kind === "restaurant" && (slot === "lunch" || slot === "dinner")) return "meal";
  if (p.kind === "bar" && slot === "night") return "night";
  return null;
}

export type CatalogEntry = {
  id: string;
  name: string;
  kind: Candidate["kind"];
  region: string | null;
  geo: LatLng;
  tags: Candidate["tags"];
  /** Search-only place (shown with its source and town): Overture or Foursquare; undefined: curated. */
  source?: "overture" | "foursquare";
  locality?: string | null;
  /** "Passeio por <bairro>" (`bairro-<id>`): only for "Não quero perder" and "＋ Adicionar". */
  stroll?: true;
};
const CATALOG_KINDS = ["beach", "trail", "attraction", "restaurant", "bar"] as const;
/** Places the traveler can add ("＋ Adicionar"): everything the engine could schedule in the destination. */
export function catalogOf(destino: DestinationId): CatalogEntry[] {
  const data = destinationData(destino);
  const curated = CATALOG_KINDS.flatMap((kind) => data.places[kind].map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: p.tags })));
  const treats = new Map(data.sweets.map((p) => [p.id, p.tags]));
  const extras = [...data.extras.values()]
    .filter((p) => p.kind !== "lodging")
    .map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: treats.get(p.id) ?? p.tags, source: p.source === "foursquare" ? "foursquare" : "overture", locality: p.locality }));
  const strolls = [...data.strolls.values()].map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: p.tags, stroll: true }));
  return [...curated, ...strolls, ...extras];
}

/** Any place the traveler can name: curated, stroll or (once loaded) search-only. */
export function placeById(destino: DestinationId, id: string): Candidate | null {
  const data = destinationData(destino);
  return data.strolls.get(id) ?? data.sweets.find((p) => p.id === id) ?? data.extras.get(id) ?? Object.values(data.places).flat().find((p) => p.id === id) ?? null;
}

const isClassic = (p: Candidate) => p.wikidata !== null || p.tags.wikipedia !== undefined;
// Overture places (two sources, no review yet) fill gaps; reviewed OSM places come first on a tie.
/** Checked by us, with a source (reputation.json): worth more than any tag. Without evidence a place stays, below these (tech lead, 13/12/2026).
 *  3 and not 4: almost the same share of checked meals, with more houses in the itineraries. */
const REPUTATION_POINTS = 3;
/** A beach, a trail, a viewpoint or a waterfall needs no review to be worth the visit: only businesses and attractions compete on it. */
const isOpenAir = (p: Candidate) => p.kind === "beach" || p.kind === "trail" || p.tags.tourism === "viewpoint" || p.tags.natural !== undefined || p.tags.waterway !== undefined;
const reputation = (p: Candidate) => (p.tags["roteirosc:rep"] === "ok" && !isOpenAir(p) ? REPUTATION_POINTS : 0);
/** Poorly received in more than one source: only by the traveler's own choice. */
const avoided = (p: Candidate) => p.tags["roteirosc:rep"] === "avoid";
const completeness = (p: Candidate) =>
  reputation(p) +
  (p.source === "overture" ? -1 : 0) +
  (p.tags.opening_hours ? 2 : 0) + (p.tags.website || p.tags["contact:website"] || p.tags["contact:instagram"] ? 1 : 0) + (p.wikidata ? 2 : 0) + (p.wikidata?.has_image ? 1 : 0) + (p.tags.cuisine ? 1 : 0);

function crowdBias(t: TripParams, p: Candidate, month: number): number {
  const classic = isClassic(p);
  let s = 0;
  if (t.conhece === "first_time" || t.badalado === "popular") s += classic ? 3 : 0;
  if (t.conhece === "knows_well" || t.badalado === "hidden") s += classic ? -2 : 2;
  if (t.evitar.includes("crowds") && classic && isHighSeason(month)) s -= 2;
  return s;
}

const isSurf = (p: Candidate) => (p.tags.sport ?? "").includes("surf");
const isBigPark = (p: Candidate) => p.tags.leisure === "park" && (p.wikidata !== null || /parque/i.test(p.name));
const isRealAttraction = (p: Candidate) =>
  // Rural sights (waterfalls, peaks) have a region but no neighborhood.
  p.region !== null &&
  (p.tags.tourism !== undefined || p.tags.historic !== undefined || p.tags.amenity === "marketplace" || p.tags.waterway === "waterfall" || p.tags.natural === "peak" || isBigPark(p)) &&
  !/^ba[ií]a /i.test(p.name);
const isIndoor = (p: Candidate) => p.tags.tourism === "museum" || p.tags.tourism === "gallery" || p.tags.tourism === "aquarium" || p.tags.amenity === "marketplace" || p.tags.historic === "church";
const isViewpoint = (p: Candidate) => p.tags.tourism === "viewpoint";
/** A viewpoint, or a sight people go up at the end of the day (runtime.ts SUNSET_SPOTS: Cristo Luz, the Big Wheel). */
const isSunsetSpot = (p: { tags: Candidate["tags"] }) => p.tags.tourism === "viewpoint" || p.tags["roteirosc:sunset"] === "yes";
const isCafe = (p: Candidate) => p.tags.amenity === "cafe" || p.tags.cuisine === "coffee_shop";

/** Groups that should not get beaches reachable only by trail or boat. */
const needsEasyAccess = (t: TripParams) => hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.gest || t.evitar.includes("hard_trails");

/**
 * Lifeguard post of the season on this date (beach-structure.json, CBMSC): the season ("2026/27") or null.
 * Outside its dates (pre and post season, or a stale file) we say nothing.
 */
export function lifeguardSeason(p: { tags: Candidate["tags"] }, date: string | undefined): string | null {
  const tag = p.tags["roteirosc:lifeguard"];
  if (!tag || !date) return null;
  const [season, from, to] = tag.split("|");
  return season && from && to && date >= from && date <= to ? season : null;
}

/** Groups that should prefer a beach with a lifeguard (approved design, 16/12/2026). */
const wantsLifeguard = (t: TripParams) => t.criancas.some((age) => age < 12) || t.idosos > 0 || t.gest;
/** A bonus, never a filter: a beach left out of the file is "we do not know", not "no lifeguard". */
const LIFEGUARD_BONUS = 2;

function beachScore(t: TripParams, p: Candidate, month: number, date?: string): number | null {
  // A pregnant traveler (gest, 07/12/2026) gets the same calm sea as small children.
  const smallKids = hasSmallKids(t) || t.gest;
  // Wheelchair (PDF review, 07/12/2026: Moçambique for a wheelchair user): surf means open sand and a steep beach.
  if (t.mobilidade && isSurf(p)) return null;
  if ((t.evitar.includes("rough_sea") || smallKids) && isSurf(p)) return smallKids ? null : -5;
  const F = localFactsOf(D.destination.id as DestinationId);
  // Known rough sea (local facts): never with children or older travelers, last resort for "mar agitado, não".
  if (F.rough.has(p.id)) {
    if (t.criancas.some((age) => age < 12) || t.idosos > 0 || t.gest || t.mobilidade) return null;
    if (t.evitar.includes("rough_sea")) return -5;
  }
  if (F.beachAccess[p.id] && needsEasyAccess(t)) return null;
  // Naturist beaches are never picked by the engine: only when the traveler asks for one (request or pin).
  if (F.naturism.has(p.id)) return null;
  let s = crowdBias(t, p, month) + completeness(p);
  if (F.beachAccess[p.id] && !trailAllowed(t)) s -= 3;
  if (wantsLifeguard(t) && lifeguardSeason(p, date)) s += LIFEGUARD_BONUS;
  if (has(t.lugares, "beach_lively")) s += isSurf(p) || isClassic(p) ? 2 : 0;
  // Quiet beach asked (or crowds to avoid): a packed beach is the last resort, not a tie (50-profile eval).
  if (has(t.lugares, "beach_quiet") || t.evitar.includes("crowds")) s += F.crowded.has(p.id) ? -6 : isClassic(p) ? 0 : 2;
  // Calm asked, or an older traveler: a surf beach is the last resort (Mole for "praia calma", 27/12/2026).
  if (isSurf(p) && (has(t.lugares, "beach_quiet") || t.idosos > 0) && !has(t.lugares, "beach_lively")) s -= 5;
  return s;
}

/**
 * Trail level (Personalizar): the draft's effort (0–1) as a ceiling for "leve" and "média", a bonus for
 * "pesada". A trail without effort data never passes the "leve" filter (no guess). null = excluded.
 */
function trailLevelFit(t: TripParams, effort: number | undefined): number | null {
  if (t.trilha === "leve") return effort !== undefined && effort <= 0.35 ? 1 : null;
  if (t.trilha === "media") return effort !== undefined && effort > 0.65 ? null : 0;
  if (t.trilha === "pesada") return effort !== undefined ? effort * 3 : 0;
  return 0;
}

function trailAllowed(t: TripParams): boolean {
  if (t.evitar.includes("hard_trails") && t.ritmo === "relaxed") return false;
  if (hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.gest) return false;
  return has(t.lugares, "nature") || t.conhece === "knows_well" || t.badalado === "hidden";
}

const CUISINE_FOR: Record<string, RegExp> = {
  raiz: /seafood|fish|regional|brazilian|barbecue/,
  local: /seafood|fish|regional|portuguese|german|italian|trout|fondue/,
  fine_dining: /seafood|italian|japanese|french|steak/,
  quiet: /./,
};

/** The OSM/Overture `cuisine` values behind each kind of food the traveler can like or skip (09/12/2026). */
export const CUISINE_MATCH: Record<Cuisine, RegExp> = {
  japanese: /japanese|sushi/,
  pizza_pasta: /pizza|pasta|italian/,
  steak_house: /steak_house|barbecue|barbeque|churrasc/,
  burger: /burger/,
  seafood: /seafood|fish|oyster/,
};
export const cuisineIs = (p: Candidate, kind: Cuisine) => CUISINE_MATCH[kind].test(p.tags.cuisine ?? "");

/**
 * Most houses carry no `cuisine` tag, but the name often says what they serve ("Rancho do Camarão", "Temakeria"). Read
 * only to skip a kind, never to promise one (tech lead, 29/12/2026). Tested on the plain name (no accents, lowercase).
 */
const SKIP_NAME: Partial<Record<Cuisine, RegExp>> = {
  japanese: /\bsush|\btemak|\bpokes?\b|\bizakaya|\bnikkei\b|\bsashimi|\bjapa(n|s|\b)|\boriental\b|\brobata\b/,
  seafood: /\bcamar(ao|oes)\b|\bostra|\bpeix|\bpescad|\btainha|\bmarisc(o|os|aria)\b|\blagosta|\bgaroupa|\banchova|\bmexilh|\bsiri\b|\blula\b|\bcalamar|\bbacalh|\btrut|\b(frutos?|sabor(es)?|delicias) do mar\b/,
  pizza_pasta: /\bpizz|\bcantina\b(?! d[oa]\b)|\btrattoria|\bmassas\b|\bspaghett/,
  steak_house: /\bchurrasc|\bsteak|\bparrill|\bespet/,
  burger: /burger|\bhamburg/,
};
/** A trout house counts as fish only when trout is what it is about: "fondue;trout" and "steak_house;trout" have other mains. */
const SKIP_TAG: Partial<Record<Cuisine, RegExp>> = { japanese: /hawaiian|poke/, seafood: /^trout/ };
/** The name is a guess: "Cantina Santa Maria Parrilla", tagged as a steak house, is not an Italian one. */
const namedAs = (p: Candidate, kind: Cuisine) =>
  Boolean(SKIP_NAME[kind]?.test(plainName(p.name))) && !(kind === "pizza_pasta" && p.tags.cuisine && !/\bpizz/.test(plainName(p.name)));
/**
 * On the coast a "regional" house usually serves fish, and so do a petiscaria or a rancho. Whoever skips seafood does not
 * get one whose menu we have not checked (tech lead, 29/12/2026). Only used to leave a house out, never shown as a fact.
 */
const VAGUE_TAG = /^(regional|brazilian|local)(;(regional|brazilian|local))*$/;
const COAST_NAME = /\bpetisc|\brancho\b(?! lanches)|\b(cozinha|tempero|sabor(es)?|delicias) da ilha\b|\bdo mar\b/;
/** The name already says it is another kind of food. */
const OTHER_FOOD_NAME = /\bminas\b|\bmineir|\bbauru\b|\bgrill\b|\bmamma\b|\bnordestin|\bpizz|\bburger|\bchurrasc/;
const mayServeSeafood = (p: Candidate) => {
  const facts = localFactsOf(D.destination.id as DestinationId);
  if (facts.seafoodHouses?.has(p.id) || facts.uncheckedMenu?.has(p.id)) return true;
  if (!facts.signatureCuisine?.test("seafood") || OTHER_FOOD_NAME.test(plainName(p.name))) return false;
  return p.tags.cuisine ? VAGUE_TAG.test(p.tags.cuisine) : COAST_NAME.test(plainName(p.name));
};
export const skipsCuisine = (p: Candidate, kind: Cuisine) =>
  cuisineIs(p, kind) || Boolean(SKIP_TAG[kind]?.test(p.tags.cuisine ?? "")) || namedAs(p, kind) ||
  (kind === "seafood" && mayServeSeafood(p));
/**
 * A house of a kind the traveler asked to skip. Sushi, temaki and poke are fish: skipping seafood leaves them out too,
 * unless the traveler asked for Japanese food (tech lead, 30/12/2026).
 */
export const isSkipped = (t: { cozinha: Cuisine[]; semcozinha: Cuisine[] }, p: Candidate) =>
  t.semcozinha.some((kind) => skipsCuisine(p, kind) || (kind === "seafood" && !t.cozinha.includes("japanese") && skipsCuisine(p, "japanese")));

/** Kinds of food with enough places in the loaded destination (3+) to be worth offering in "Personalizar". */
export function cuisineOptions(t: TripParams): Cuisine[] {
  use(t);
  const places = D.places.restaurant ?? [];
  return CUISINES.filter((kind) => places.filter((p) => cuisineIs(p, kind)).length >= 3);
}

/**
 * `liked`: this meal may follow the traveler's taste (the engine decides which: one dinner a day, at most half of
 * the nights). A liked kind is worth more than the city's signature dish; a skipped kind costs more than any bonus.
 */
const plainName = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SNACK_NAME = /dog\b|\bdogao|\blanches?\b|\blanchonete|\bpaste(l|lao|laria|is)\b|\bpadaria|\bpanificadora|\bpao\b/;
/** Açaí and ice cream shops are a snack, not lunch or dinner. */
const SWEET_NAME = /\bacai(go|teria|ts)?\b|\bsorvet|\bgelat|milk ?shake/;
/** Beach clubs: a summer party by day, not a meal in the low season nor with children (13/12/2026). */
const BEACH_CLUB = /\bbeach club\b|cafe de la musique|\bammo beach\b/;
/** A coffee shop (not a bistro, a "café e restaurante" nor a colonial café): fine by day, not a dinner (13/12/2026). */
const COFFEE_NAME = /\bcafe(s|teria|haus|zao|cito)?\b|\bcoffe+\b|\bkaffee\b|\bhavanna\b|\bconfeitaria\b/;
/** A pizzeria that says no more than that opens at night in most of these towns: without known hours, not a lunch (14/12/2026). */
const PIZZERIA = /\bpizza(ria)?s?\b/;
const nightPizzeria = (p: Candidate) => !p.tags.opening_hours && PIZZERIA.test(plainName(p.name)) && !/restaurante|buffet|\bbar\b/.test(plainName(p.name));
const ALSO_MEALS = /restaurante|bistro|crep|pizz|burg|grill|buffet|gastro|colonial|\bbar\b/;
const isCoffeeHouse = (p: Candidate) => {
  const name = plainName(p.name);
  return (COFFEE_NAME.test(name) && !ALSO_MEALS.test(name)) || /^(coffee|coffee_shop)$/.test(p.tags.cuisine ?? "");
};
/** The house's name without the kind of place: "Restaurante Casa do Camarão" and "Casa do Camarão - Centro". */
const brandOf = (name: string) => plainName(name).replace(/\b(restaurante|pizzaria|churrascaria|bar|grill)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const sameBrand = (a: string, b: string) => b.length >= 6 && (a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `));

const isVegFriendly = (p: Candidate) =>
  p.tags["diet:vegetarian"] === "yes" || p.tags["diet:vegetarian"] === "only" || p.tags["diet:vegan"] === "yes" || /vegetarian|vegan/.test(p.tags.cuisine ?? "");

/** Nowhere near a road (Costa da Lagoa): reached by boat or on foot, whatever the straight line says. */
const isBoatOnly = (geo: LatLng) => Boolean(localFactsOf(D.destination.id as DestinationId).boatOnly?.some((a) => haversineKm(a, geo) <= a.km));

function restaurantScore(t: TripParams, p: Candidate, slot: Slot, tight = false, liked = false, signatureFull = false, cheap = tight): number | null {
  const cuisine = p.tags.cuisine ?? "";
  // Cafés are not a main meal; a fast-food chain is never the engine's pick (searchable, see quality.ts).
  if ((slot === "lunch" || slot === "dinner") && isCafe(p)) return null;
  if (isFastFoodChain(p.name) || isBoatOnly(p.geo)) return null;
  let s = completeness(p);
  if (t.evitar.includes("crowds") && localFactsOf(D.destination.id as DestinationId).crowded.has(p.id)) s -= 12;
  // Health and restrictions weigh more than any taste or signature dish (simulated users, 27/12/2026).
  if (t.restricoes.includes("gluten_free") && isWheatKitchen(p)) s -= 14;
  if (t.gest && (isRawHouse(p) || isBeerPlace(p))) s -= 14;
  for (const style of t.comida) if (CUISINE_FOR[style]?.test(cuisine)) s += 5;
  if (t.restricoes.includes("vegetarian") || t.restricoes.includes("vegan")) {
    s += isVegFriendly(p) ? 4 : isMeatHouse(p) ? -12 : 0;
  }
  if (hasKids(t) && /pizza/.test(cuisine) && !t.cozinha.length) s += 1;
  // With small kids it weighs less (the kids may not eat it), and on a tight budget it never pulls a pricier kind.
  if (liked && t.cozinha.some((kind) => cuisineIs(p, kind)) && !(tight && mealMid(p) > MIDDLE_MEAL)) s += hasSmallKids(t) ? 4 : 8;
  // Tight budget: the signature bonus never pulls the default meal to a pricier kind of place (seafood, 05/12/2026).
  const facts = localFactsOf(D.destination.id as DestinationId);
  const signature = facts.signatureCuisine?.test(cuisine);
  if (facts.plainMeal?.has(p.id)) s -= 5;
  if (cheap) s += cheapHouse(p);
  if (signature && !(cheap && mealMid(p) > MIDDLE_MEAL)) s += (facts.signatureWeight ?? 5) - (signatureFull ? 5 : 0);
  return s;
}

/** Cuisine family for variety (sushi and japanese are the same meal; so are pasta;pizza and pizza). */
const CUISINE_ALIAS: Record<string, string> = { sushi: "japanese", pasta: "pizza", burger: "burger", hamburger: "burger" };
export function cuisineFamily(cuisine: string | undefined): string | null {
  const first = (cuisine ?? "").split(";")[0]?.trim();
  return first ? (CUISINE_ALIAS[first] ?? first) : null;
}

type Pick = { place: Candidate; score: number };

/**
 * Best candidate across the given regions (the first one is the day's region and gets a bonus),
 * trading score for distance. `kmWeight` is high for meals (eat where you are) and low for sights.
 */
/** `kind`: what the leg is (icon, and which leg is the long one); never read from the label, which changes by language. */
export type ArrivalLeg = { label: string; minutes: number; km: number | null; kind: "flight" | "bus" | "car" | "wait" | "landing" | "transfer" };


/**
 * Door-to-lodging breakdown of the arrival, so the total time is explainable. All estimates:
 * flight = straight line at ~750 km/h + 40 min of taxi/climb; road = 1.25 × straight line.
 */
const transferByOf = (local: Version["local"]) => X.legs.transferBy[local];

export function arrivalLegs(t: TripParams, arrival: Arrival, to: { lat: number; lng: number }, baseName: string, month: number, local: Version["local"]): ArrivalLeg[] {
  use(t);
  if (arrival.mode === "local") return [];
  const origin = originOf(t);
  const transferBy = transferByOf(local);
  const hop = (from: { lat: number; lng: number }) => travel(from, to, month, local === "walk_bike" ? "public_transit" : local)!;
  if (arrival.mode === "flight" && arrival.flight) {
    const airport: Hub = D.destination.hubs.airport;
    const f = arrival.flight;
    const fixed = airport.transfer;
    const transfer = fixed ? { km: fixed.km, minutes: isHighSeason(month) ? fixed.highSeasonMinutes : fixed.minutes } : hop(airport.geo);
    const G = X.legs;
    return [
      ...(f.accessKm > AIRPORT_ACCESS_LEG_KM
        ? [{ label: G.toAirportOfOrigin(localOriginName(origin.name, L), f.from.city, f.from.iata), minutes: roundTo5((f.accessKm / 70) * 60), km: f.accessKm, kind: "transfer" as const }]
        : []),
      { label: G.early(f.from.city), minutes: 90, km: null, kind: "wait" },
      { label: G.flight(`${f.from.city} (${f.from.iata})`, hubName(L, airportOverride ?? D.destination.id, "airport"), connectionText(f), f.unconfirmed), minutes: flightMinutes(f), km: f.km, kind: "flight" },
      { label: G.landing, minutes: 30, km: null, kind: "landing" },
      { label: G.airportTo(baseName, transferBy), minutes: transfer.minutes, km: transfer.km, kind: "transfer" },
    ];
  }
  if (arrival.mode === "bus") {
    const bus: Hub = D.destination.hubs.bus;
    const station = hubName(L, D.destination.id, "bus");
    const road = roadFrom(origin, bus.geo, month);
    const km = road.km;
    const transfer = hop(bus.geo);
    const legs: ArrivalLeg[] = [
      withBorder({ label: X.legs.bus(localOriginName(origin.name, L), station), minutes: roundTo5((km / (road.kmh * BUS_SPEED)) * 60), km, kind: "bus" }, road),
      ...busChangeLegs(origin),
      { label: X.legs.stationTo(station, baseName, transferBy), minutes: transfer.minutes, km: transfer.km, kind: "transfer" },
    ];
    return legs.filter((leg) => leg.km === null || leg.km >= 1); // the bus already stops at the base
  }
  const road = roadFrom(origin, to, month);
  return [withBorder({ label: X.legs.car(localOriginName(origin.name, L), baseName), minutes: roundTo5((road.km / road.kmh) * 60), km: road.km, kind: "car" }, road)];
}

/** The way back, mirrored from the arrival: transfer to the hub, check-in buffer, then the long leg. */
export function departureLegs(t: TripParams, arrival: Arrival, from: LatLng, fromName: string, month: number, local: Version["local"]): ArrivalLeg[] {
  use(t);
  if (arrival.mode === "local") return [];
  const origin = originOf(t);
  const { hubs } = D.destination;
  const by = transferByOf(local);
  const hop = (to: LatLng) => travel(from, to, month, local === "walk_bike" ? "public_transit" : local)!;
  if (arrival.mode === "flight" && arrival.flight) {
    const f = arrival.flight;
    const fixed = hubs.airport.transfer;
    const transfer = fixed ? { km: fixed.km, minutes: isHighSeason(month) ? fixed.highSeasonMinutes : fixed.minutes } : hop(hubs.airport.geo);
    const G = X.legs;
    return [
      { label: G.toAirport(fromName, by), minutes: transfer.minutes, km: transfer.km, kind: "transfer" },
      { label: G.checkIn, minutes: 120, km: null, kind: "wait" },
      { label: G.flight(hubName(L, airportOverride ?? D.destination.id, "airport"), `${f.from.city} (${f.from.iata})`, connectionText(f), f.unconfirmed), minutes: flightMinutes(f), km: f.km, kind: "flight" },
      ...(f.accessKm > AIRPORT_ACCESS_LEG_KM
        ? [{ label: G.airportHome(f.from.city, localOriginName(origin.name, L)), minutes: roundTo5((f.accessKm / 70) * 60), km: f.accessKm, kind: "transfer" as const }]
        : []),
    ];
  }
  if (arrival.mode === "bus") {
    const transfer = hop(hubs.bus.geo);
    const station = hubName(L, D.destination.id, "bus");
    const road = roadFrom(origin, hubs.bus.geo, month);
    const km = road.km;
    return [
      ...(transfer.km >= 1 ? [{ label: X.legs.toStation(fromName, station, by), minutes: transfer.minutes, km: transfer.km, kind: "transfer" as const }] : []),
      { label: X.legs.busEarly, minutes: 30, km: null, kind: "wait" },
      withBorder({ label: X.legs.bus(station, localOriginName(origin.name, L)), minutes: roundTo5((km / (road.kmh * BUS_SPEED)) * 60), km, kind: "bus" }, road),
      ...busChangeLegs(origin),
    ];
  }
  const road = roadFrom(origin, from, month);
  return [withBorder({ label: X.legs.car(fromName, localOriginName(origin.name, L)), minutes: roundTo5((road.km / road.kmh) * 60), km: road.km, kind: "car" }, road)];
}

const flightMinutes = (f: FlightPlan) => roundTo5(40 + (f.km / 750) * 60 + (f.connection ? CONNECTION_HOURS * 60 : 0));
const roundTo5 = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

/** Candidates across the given regions, best first. */
function rankIn(
  pool: Candidate[],
  regions: RegionId[],
  excluded: (id: string) => boolean,
  near: { lat: number; lng: number } | null,
  score: (p: Candidate) => number | null,
  maxKm = 12,
  kmWeight = 0.4,
  next: LatLng | null = null,
): Pick[] {
  const options: Pick[] = [];
  for (const place of pool) {
    const regionIndex = place.region ? regions.indexOf(place.region) : -1;
    if (regionIndex < 0 || excluded(place.id)) continue;
    // Distance first: it is cheap and rules out most of the pool before scoring.
    const km = near ? haversineKm(near, place.geo) : 0;
    if (near && km > maxKm) continue;
    const base = score(place);
    if (base === null) continue;
    const kmNext = next ? haversineKm(next, place.geo) : 0;
    options.push({ place, score: base + (regionIndex === 0 ? 2 : 0) - (km + kmNext) * kmWeight });
  }
  return options.sort((a, b) => b.score - a.score || (a.place.id < b.place.id ? -1 : 1));
}

/** Points for the places a version promises in its name (archetypes.ts); at 4, three versions still missed theirs. Never beats a filter. */
const SIGNATURE_BONUS = 7;
/** How far below the best one (in points; 1.2 = 1 km) a restaurant can be and still enter the draw. Calibrated on the 80 profiles. */
const DRAW_MARGIN = 3;
/** Once the city's dish had its days, any nearby house will do: a wider draw (Urubici, 13/12/2026). */
const DRAW_MARGIN_FREE = 5;
/** And never this much farther than the best one, in a straight line. */
const DRAW_EXTRA_KM = 1.5;

/** FNV-1a: the same text always gives the same number, on every device. */
function hashOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  // Final mix: without it, texts that differ only at the end come out in almost the same order.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Seed of the restaurant draw (13/12/2026, docs/desenho-variedade-restaurantes.md): only what the traveler does not
 * change in "Personalizar", so a new pace or budget does not shuffle every meal.
 */
const drawSeed = (t: TripParams) => [t.destino, t.de ?? "", t.dias, t.mes, t.adultos, t.criancas.join("-"), t.idosos].join("|");

/** Road distance ≈ 1.3 × straight line. Every short distance on the screen uses it, so the card and the leg above it agree. */
const roadBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => haversineKm(a, b) * 1.3;

/** Island speeds: ~40 km/h, ~26 km/h in high season. */
function travel(from: { lat: number; lng: number } | null, to: { lat: number; lng: number }, month: number, local: Version["local"]) {
  if (!from) return null;
  const km = roadBetween(from, to);
  // Long transfers run on highways, not town streets; the mountain ones climb (Florianópolis airport to Urubici: ~3 h, OSRM).
  const road = km > 40 ? (D.destination.kind === "mountain" ? 50 : 65) : isHighSeason(month) && D.destination.kind === "beach" ? 26 : 40;
  const speed = road * (local === "public_transit" ? 0.55 : local === "walk_bike" ? 0.35 : 1);
  return { km: Math.round(km * 10) / 10, minutes: Math.max(5, Math.round(((km / speed) * 60) / 5) * 5) };
}

const OUTDOORS = (p: Candidate) => p.kind === "beach" || p.kind === "trail" || isViewpoint(p);

function hoursNote(p: Candidate, open: boolean | null): string {
  const H = X.hours;
  if (OUTDOORS(p)) return p.kind === "trail" ? H.trailBack : "";
  const raw = p.tags.opening_hours;
  // Unknown hours: a restaurant says so inside "Por que aqui?" (13/12/2026); for the rest, the "Antes de ir" checklist covers it once.
  if (!raw) return p.kind === "restaurant" ? H.check : "";
  const plain = describeOpeningHours(raw, L);
  if (!plain) return H.check;
  const hours = plain.charAt(0).toUpperCase() + plain.slice(1);
  const source = p.tags["roteirosc:hours"] ? H.guides : "OpenStreetMap";
  if (open === true) return H.open(hours, source);
  if (open === false) return H.maybeClosed(hours, source);
  return H.plain(hours, source);
}

const hoursCache = new Map<string, WeekHours | null>();
const hoursOf = (p: Candidate) => {
  if (!hoursCache.has(p.id)) hoursCache.set(p.id, p.tags.opening_hours ? parseOpeningHours(p.tags.opening_hours) : null);
  return hoursCache.get(p.id)!;
};
/** Known closed at that time: excluded from selection (unknown hours stay eligible, flagged "confira"). */
const knownClosed = (p: Candidate, weekday: number, minutes: number) => !OUTDOORS(p) && isOpenAt(hoursOf(p), weekday, minutes) === false;

// ---------------------------------------------------------------------------
// Suggested schedule
// ---------------------------------------------------------------------------

function anchorOf(t: TripParams, slot: Slot, sunsetMin: number): number {
  const late = t.horario === "late" || t.evitar.includes("early_wake_up");
  switch (slot) {
    case "morning":
      return late ? 10 * 60 : 9 * 60;
    case "lunch":
      return late ? 13 * 60 : 12 * 60 + 30;
    case "afternoon":
      // "Pausa depois do almoço" (small kids' nap, Personalizar): 13h–15h free, the afternoon starts at 15h30.
      return t.soneca === "sim" ? 15 * 60 + 30 : 14 * 60 + 30;
    case "sunset":
      return sunsetMin - 45;
    case "dinner":
      // Intense: straight from the sunset to dinner. Otherwise there is time to go back, shower and rest.
      // Children under 10: dinner right after the sunset, by 20h at the latest (summer sunsets are past 19h).
      // Up to 5 years old (product-critic, 10/12/2026: 20h is past a toddler's bedtime): 18h30, or 19h after a summer sunset.
      if (t.criancas.some((age) => age <= 5)) return Math.min(19 * 60, Math.max(18 * 60 + 30, sunsetMin + 30));
      if (t.criancas.some((age) => age < 10)) return Math.min(20 * 60, Math.max(19 * 60, sunsetMin + 30));
      // "Jantar e cama" or older travelers: dinner by 19h30 at the latest (eval: 20h10 for a 72-year-old).
      if (t.noite.includes("early_night") || t.idosos > 0) return Math.min(19 * 60 + 30, Math.max(18 * 60 + 30, sunsetMin + 20));
      return t.ritmo === "intense" ? Math.max(19 * 60 + 30, sunsetMin + 30) : Math.max(20 * 60, sunsetMin + 75);
    case "night":
      return 21 * 60 + 30;
  }
}

/** Hours behind Santa Catarina: the schedules are all in the time of the destination. */
const HOURS_BEHIND: Record<string, 1 | 2> = { AM: 1, RO: 1, RR: 1, MT: 1, MS: 1, AC: 2 };
/** The morning after a nightclub starts later (simulated users, 27/12/2026: trail at 9h after a club). */
const AFTER_CLUB_START = 10 * 60 + 30;
/** From the end of the colonial café to dinner. */
const AFTER_CAFE_MINUTES = 150;
/** A beach with a cold sea is a walk, not an afternoon in the water. */
const COLD_BEACH_MINUTES = 120;

/** Landing (or getting off the bus) → out exploring: luggage, transfer and check-in. */
const ARRIVAL_SETTLE_MINUTES = 120;
/** Rough length of each slot, to know what fits before leaving on the last day. */
const SLOT_LENGTH: Record<Slot, number> = { morning: 180, lunch: 90, afternoon: 150, sunset: 65, dinner: 90, night: 120 };

/** Typical time spent, in minutes. The sunset stop lasts until 20 min after the sun goes down. */
function durationOf(role: Role, slot: Slot): number {
  if (role === "trail") return 210;
  if (role === "beach") return slot === "morning" ? 180 : 150;
  if (role === "culture") return 90;
  if (role === "meal") return 90;
  if (role === "night") return 120;
  if (role === "teatime" || role === "brewery" || role === "winery") return 90;
  if (role === "treat") return 45;
  if (role === "tour") return 120; // the program's own duration wins (draft)
  return 65;
}

const clock = (minutes: number) => {
  const m = ((Math.round(minutes / 5) * 5) % (24 * 60) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * "Ida e volta" (08/12/2026, tech lead + product/UX/travel critics): leaving home and leaving the destination by
 * period, never an hour (nobody knows it before buying). Each period is a nominal time, labeled as an estimate;
 * a ticket time (`chega`/`parte`, "Já tenho reserva") always wins. "unknown" = "Me recomende": the engine picks and
 * says why (road traffic as "costuma", never as a fact; no bus or flight timetable is promised).
 */
const OUTBOUND_LEAVE: Record<(typeof OUTBOUND_TIMES)[number], number> = { madrugada: 5 * 60, manha: 8 * 60, tarde: 13 * 60, noite: 19 * 60 };
const RETURN_LEAVE: Record<(typeof RETURN_TIMES)[number], number> = { manha: 10 * 60, tarde: 15 * 60, noite: 20 * 60 };
/** Latest arrival kept on day 1 (a later one means the trip ends after midnight: day 1 is only the arrival). */
const LAST_ARRIVAL = 23 * 60 + 55;

export type TravelTimes = {
  /** `nextDay`: past midnight and already morning, so the road takes the whole of day 1. */
  outbound: { leaveHome: string; arrive: string; afterMidnight: boolean; nextDay: boolean; reason: string | null } | null;
  back: { leave: string; reason: string | null } | null;
};

/** `busy`: the road usually fills (high season, a long weekend, the weekend itself); only then the traffic reasons. */
const DAY_MINUTES = 24 * 60;
/** Door to door from here on, the trip does not fit in one day at the wheel, nor leave an evening on day 1. */
const LONG_ROAD_MINUTES = 12 * 60;
const DINNER_ONLY_MINUTES = 10 * 60;
/** Hours at the wheel in a day before it is wiser to sleep on the way. */
/** How far Beto Carrero may be to be worth a day out, by road. */
const PARK_NEXT_DOOR_KM = 80;
const DRIVING_DAY_HOURS = 9;

/** Nights on the way when the road does not fit in a day at the wheel. */
const roadNights = (minutes: number) => Math.max(1, Math.ceil(minutes / 60 / DRIVING_DAY_HOURS) - 1);

/** "01:00" → 1: the reasons word the hour themselves ("da 1h", "das 9h"). */
const hourLabel = (hhmm: string) => Number(hhmm.slice(0, 2));

function travelTimes(
  t: TripParams,
  mode: Arrival["mode"],
  doorToDoor: number,
  busy: { out: boolean; back: boolean },
  peaks: { out: RoadPeak | null; back: RoadPeak | null } = { out: null, back: null },
): { chega?: string; parte?: string; travel: TravelTimes } {
  const W = X.travelTimes;
  // A concessionaire's peak forecast for that day (road-peaks.ts): by car and not too far, leave once it is over.
  const peakFor = (peak: RoadPeak | null) => (mode === "own_car" && peak && doorToDoor <= MAX_PEAK_TRIP_MINUTES ? peak : null);
  const peakOut = peakFor(peaks.out);
  const peakBack = peakFor(peaks.back);
  const travel: TravelTimes = { outbound: null, back: null };
  if (mode === "local") return { travel };
  let chega: string | undefined;
  let parte: string | undefined;
  if (!t.chega && t.ida !== "any" && doorToDoor > 0) {
    const auto = t.ida === "unknown";
    // Me recomende: by car, early (the road on a holiday or in season usually jams late morning); otherwise in the
    // morning, so day 1 still has an afternoon.
    // Bus or flight (travel-critic, 08/12/2026): aim at arriving by ~14h, between 5h and 8h; a long trip cannot.
    const leave =
      auto && peakOut
        ? toMinutes(peakOut.to)
        : t.ida === "unknown"
          ? mode === "own_car"
            ? doorToDoor >= 240
              ? 5 * 60 + 30
              : 7 * 60
            : Math.min(8 * 60, Math.max(5 * 60, 14 * 60 - doorToDoor))
          : OUTBOUND_LEAVE[t.ida];
    const arrive = leave + doorToDoor;
    const afterMidnight = arrive > LAST_ARRIVAL;
    chega = clock(Math.min(arrive, LAST_ARRIVAL - 5));
    const reason = !auto
      ? null
      : peakOut
        ? W.peakOut(hourLabel(peakOut.from), hourLabel(peakOut.to))
        : mode === "own_car"
          ? busy.out
            ? W.autoCarOut
            : W.autoCarOutCalm
          : arrive > 15 * 60
            ? W.autoOutLate
            : W.autoOut;
    travel.outbound = { leaveHome: clock(leave), arrive: afterMidnight ? clock(arrive) : chega, afterMidnight, nextDay: arrive >= DAY_MINUTES + 6 * 60, reason };
  }
  // A full day at the wheel and no preference: after breakfast, not a midnight arrival (simulated users, 27/12/2026).
  const longBack = !t.parte && mode === "own_car" && (t.volta === "any" || t.volta === "unknown") && doorToDoor >= DRIVING_DAY_HOURS * 60;
  if (longBack) {
    // Up to a day at the wheel: early enough to get home by ~19h. Beyond it there is a night on the way, so after breakfast.
    const overnight = doorToDoor >= LONG_ROAD_MINUTES;
    const leave = overnight ? 9 * 60 : Math.floor(Math.max(6 * 60, Math.min(9 * 60, 19 * 60 - doorToDoor)) / 15) * 15;
    parte = clock(leave + 90);
    travel.back = { leave: clock(leave), reason: overnight ? W.autoCarBackSplit(Math.round(doorToDoor / 60), roadNights(doorToDoor)) : W.autoCarBackLong(Math.round(doorToDoor / 60)) };
  } else if (!t.parte && t.volta !== "any") {
    const auto = t.volta === "unknown";
    const leave = auto && peakBack ? toMinutes(peakBack.to) : t.volta === "unknown" ? (mode === "own_car" ? 14 * 60 : 15 * 60) : RETURN_LEAVE[t.volta];
    // `parte` is the main leg's time: a flight leaves ~3 h after the traveler does, a bus ~1h30 (as in daySlots).
    parte = clock(Math.min(leave + (mode === "flight" ? 180 : 90), LAST_ARRIVAL - 5));
    const backReason = peakBack ? W.peakBack(hourLabel(peakBack.from), hourLabel(peakBack.to)) : mode === "own_car" ? (busy.back ? W.autoCarBack : W.autoCarBackCalm) : W.autoBack;
    travel.back = { leave: clock(leave), reason: auto ? backReason : null };
  }
  return { chega, parte, travel };
}


/** Id of the town a region belongs to; the destination's own id in the main one. */
const townOfRegion = (id: string): string => {
  const town = D.destination.regions[id]?.town;
  return town ? townId(town) : D.destination.id;
};

/** The region of a named town with the most to do, when it has enough for a day. */
function regionOfTown(town: string): RegionId | null {
  const programs = (id: string) => [...D.places.beach, ...D.places.attraction, ...D.places.trail].filter((p) => p.region === id).length;
  const best = Object.keys(D.destination.regions).filter((id) => townOfRegion(id) === town).sort((a, b) => programs(b) - programs(a))[0];
  return best && programs(best) >= 3 ? (best as RegionId) : null;
}

function dayRegions(t: TripParams, base: RegionId, windFrom: string | null): RegionId[] {
  const { destination } = D;
  const regionIds = Object.keys(destination.regions);
  // Beach days follow the wind (spec, island rule): one side is sheltered from southerly wind, the other from northerly.
  const sides = destination.windSides;
  const sheltered: RegionId | null = sides && windFrom && SOUTHERLY.test(windFrom) ? sides.southerly : sides && windFrom && NORTHERLY.test(windFrom) ? sides.northerly : null;
  const order: RegionId[] = [base];
  const wish: RegionId[] = [];
  if (sheltered) wish.push(sheltered);
  if (destination.id === "florianopolis") {
    if (has(t.lugares, "culture") || has(t.lugares, "gastronomy") || t.conhece === "first_time") wish.push("centro");
    if (has(t.lugares, "beach_lively") || t.conhece === "first_time") wish.push("lagoa", "leste");
    if (has(t.lugares, "beach_quiet") || has(t.lugares, "nature")) wish.push("sul");
  }
  // Filler days: neighbors of the base first, so nobody crosses the destination without a reason.
  wish.push(...neighborsOf(base), ...regionIds.filter((r) => inZone(base, r)));
  // Small kids, seniors or a slow pace: stay around the base instead of crossing the destination every day.
  const stayClose = hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.gest || t.ritmo === "relaxed";
  const allowed = stayClose ? new Set<RegionId>([base, ...neighborsOf(base)]) : null;
  // A region with almost nothing to do (Rio do Rastro: only the day trip) never gets a day of its own (eval: "dia livre").
  const programs = (r: RegionId) => [...D.places.beach, ...D.places.attraction, ...D.places.trail].filter((p) => p.region === r).length;
  for (const r of wish) if (!order.includes(r) && (!allowed || allowed.has(r)) && programs(r) >= 3) order.push(r);
  return Array.from({ length: t.dias }, (_, i) => order[i % order.length]!);
}

/**
 * Day of the marriage proposal: the middle of the trip, never the arrival rush nor the way back
 * (two-day trips: the first evening).
 */
export const proposalDay = (total: number) => (total <= 2 ? 0 : Math.floor((total - 1) / 2));

/**
 * "Dia mais leve" (interview feedback + tech lead, 06/12/2026): almost every trip gets a calmer day in the middle,
 * on the first build, not only when asked. One program in the morning near the lodging, lunch and dinner.
 *   - from 5 days; from 4 with small kids, older travelers, reduced mobility or a pet;
 *   - an intense pace keeps its rhythm unless the trip has 7+ days and nobody needs it (two adults, no kids, no pet);
 *   - 8+ days: two lighter days, spaced; never the first or the last day, nor the proposal day;
 *   - "relaxed" days are already light; "folga=nao" keeps the pace; "folga=sim" forces it from 4 days.
 */
/** Friday and Saturday: the nights a club is likely to open (none publishes a full calendar in our data). */
const isClubNight = (date: string, after = 0) => [5, 6].includes((new Date(`${date}T12:00:00Z`).getUTCDay() + after) % 7);

/** The night out of a "Balada" trip on a calmer pace: the eve of the last day (or the first night of a 2-day trip), never a lighter day. */
export function partyNight(t: TripParams, total: number, start?: string): number {
  if (total < 2) return -1;
  const light = lightDays(t, total);
  // Clubs open on weekends: with the dates, the last Friday or Saturday night of the stay comes first (27/12/2026).
  if (start) for (let i = total - 2; i >= 0; i--) if (!light.has(i) && isClubNight(start, i)) return i;
  for (let i = Math.max(0, total - 2); i >= 0; i--) if (!light.has(i)) return i;
  return -1;
}

export function lightDays(t: TripParams, total: number): Set<number> {
  if (t.folga === "nao" || t.ritmo === "relaxed") return new Set();
  const needsRest = hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.gest || t.pet;
  const min = t.folga === "sim" || needsRest ? 4 : t.ritmo === "intense" ? 7 : 5;
  if (total < min) return new Set();
  const avoid = t.ocasiao === "proposal" ? proposalDay(total) : -1;
  const pick = (at: number) => (at === avoid ? (at + 1 < total - 1 ? at + 1 : at - 1) : at);
  const days = total >= 8 ? [Math.floor(total / 3), Math.floor((2 * total) / 3)] : [Math.floor(total / 2)];
  return new Set(days.map(pick).filter((i) => i > 0 && i < total - 1));
}

function slotsFor(t: TripParams, index: number, total: number, arrival: Arrival, start?: string): Slot[] {
  const late = t.horario === "late" || t.evitar.includes("early_wake_up");
  const nightOut = t.noite.includes("live_music") || t.noite.includes("party");
  let slots: Slot[] =
    t.ritmo === "intense"
      ? ["morning", "lunch", "afternoon", "sunset", "dinner"]
      : t.ritmo === "relaxed"
        ? late
          ? ["lunch", "afternoon", "dinner"]
          : ["morning", "lunch", "dinner"]
        : ["morning", "lunch", "sunset", "dinner"];
  if (t.noite.includes("sunset_drinks") && !slots.includes("sunset")) slots.splice(slots.indexOf("dinner"), 0, "sunset");
  // Small kids: a sunset every evening means late bedtimes and tired kids; at most two, on alternate days
  // (50-profile eval pending item, 05/12/2026). Asked sunsets (sunset_drinks, proposal) stay.
  if (hasSmallKids(t) && !t.noite.includes("sunset_drinks") && (index % 2 === 0 || index > 3)) slots = slots.filter((s) => s !== "sunset");
  // A bar after dinner only fits an intense pace; a balanced day ends at dinner (back to the
  // lodging, shower, rest). Balanced night owls get the bar as an optional tip instead.
  if (nightOut && t.ritmo === "intense") slots.push("night");
  // "Balada" asked (tech lead, 06/12/2026): one night out on any pace, the night before the last day.
  else if (t.noite.includes("party") && index === partyNight(t, total, start)) slots.push("night");
  // Known arrival/departure times (the traveler's tickets) filter by the clock later, in buildItinerary.
  if (index === 0 && arrival.hours > 3 && !t.chega) slots = slots.filter((s) => s !== "morning" && s !== "lunch");
  if (index === total - 1 && total > 1 && !t.parte) slots = slots.filter((s) => s === "morning" || s === "lunch");
  // "Dia mais leve": one morning program near the lodging, lunch and dinner (lightDays).
  if (lightDays(t, total).has(index)) slots = slots.filter((s) => s === "morning" || s === "lunch" || s === "dinner");
  // The proposal: a viewpoint at sunset, then dinner, on its day.
  if (t.ocasiao === "proposal" && index === proposalDay(total)) {
    if (!slots.includes("dinner")) slots.push("dinner");
    if (!slots.includes("sunset")) slots.splice(slots.indexOf("dinner"), 0, "sunset");
  }
  return slots.length ? slots : ["lunch"];
}

type DayCtx = { nearby: RegionId[]; region: RegionId; date: string; weekday: number; sunsetMin: number; first: boolean; last: boolean; light?: boolean; /** The day of a town named in the text: its programs come from that town. */ town?: boolean; /** No sunset stop before dinner: they go back to the lodging, rest and dine near it. */ homeFirst?: boolean };

/** Mountain days were waterfall after waterfall (simulated users, 27/12/2026): each one already in the trip makes the next less likely. */
const WATERFALL_REPEAT = 0.8;
const isWaterfall = (p: Candidate) => p.tags.waterway === "waterfall" || /^(cachoeira|cascata|salto)\b/i.test(p.name);

export type BuildOptions = {
  /** Places the traveler rejected ("Trocar"): never suggested again. */
  skip?: Set<string>;
  pins?: Pins;
  /** ISO date used to pick dates when only the month is given (injectable for tests). */
  today?: string;
  /** Guides: always the best meal of each slot. The draw and the limit of the city's dish spread travelers among houses; a page has one example. */
  noDraw?: boolean;
  /** The trip starts after hours on the road from another city of ours (combo.ts). */
  afterDrive?: boolean;
};

/** The curated day trip of the current destination with this place, if any (destinations.ts `dayTrips`). */
const dayTripOf = (placeId: string) => (D.destination.dayTrips ?? []).find((d) => d.place === placeId);
/** Drive to a day trip from the region of the lodging. */
const tripMinutes = (trip: DayTrip, base: string): number => trip.driveMinutesFrom?.[base] ?? trip.driveMinutes;

export function buildItinerary(t: TripParams, version: Version, options: BuildOptions = {}): Itinerary {
  use(t);
  const skip = options.skip ?? new Set<string>();
  const pins = options.pins ?? [];
  const { dates, choice } = tripDates(t, options.today ?? localToday());
  const month = Number(dates[0]!.slice(5, 7));
  // "Já tenho reserva": the traveler's hotel is the base; otherwise the version's neighborhood. The whole trip
  // is re-planned around it (02/12/2026): the region of each day, the climate and wind, the neighborhood bonus
  // and the distances all start from the hotel, not from the version's suggested neighborhood.
  const ownLodging = t.hosp ? (D.places.lodging.find((p) => p.id === t.hosp) ?? D.extras.get(t.hosp) ?? null) : null;
  const versionBase = baseById(version.baseId);
  const base = ownLodging ? { id: ownLodging.id, name: ownLodging.name, region: ownLodging.region ?? versionBase.region, geo: ownLodging.geo } : versionBase;
  const baseName = ownLodging ? ownLodging.name : version.baseName;
  const baseRegion = (base.region ?? version.region) as RegionId;
  /** The neighborhood whose places carry the base's identity: the hotel's own one when there is a hotel. */
  const baseNeighborhood = ownLodging ? (ownLodging.neighborhood ?? null) : version.baseId;
  // "Ida e volta" by period: estimated times that work like a ticket's for the first and last day (a ticket wins).
  const ticket = { chega: t.chega, parte: t.parte };
  const doorToDoor = arrivalLegs(t, version.arrival, base.geo, baseName, month, version.local).reduce((sum, l) => sum + l.minutes, 0);
  const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
  const crowded = isHighSeason(month) || t.feriado;
  const timed = travelTimes(t, version.arrival.mode, doorToDoor, {
    out: crowded || weekday(dates[0]!) === 5 || weekday(dates[0]!) === 6,
    back: crowded || weekday(dates.at(-1)!) === 0,
  }, {
    out: roadPeakOn(dates[0]!, originOf(t), base.geo),
    back: roadPeakOn(dates.at(-1)!, originOf(t), base.geo),
  });
  t = { ...t, chega: t.chega ?? timed.chega, parte: t.parte ?? timed.parte };
  const climate = D.climate.find((c) => c.region === baseRegion && c.month === month) ?? D.climate.find((c) => c.region === version.region && c.month === month) ?? null;
  const windFrom = climate?.wind_from ?? null;
  const used = new Set(skip);
  /**
   * The city's dish in half of the days (two meals at least), then the other houses compete (13/12/2026): with no
   * limit, every trip to Urubici went through the same four trout and fondue houses.
   */
  let signatureMeals = 0;
  const signatureFull = () => !options.noDraw && signatureMeals >= Math.max(2, Math.ceil(t.dias / 2));
  const cuisineUses = new Map<string, number>();
  // "O que vocês gostam de comer" (09/12/2026): one dinner a day follows the taste, on at most half of the nights,
  // so a family that loves sushi does not get sushi every night. `dayNow` is the day being built.
  const likedDays = new Set<number>();
  const likedCap = Math.ceil(dates.length / 2);
  let dayNow = 0;
  const likedOpen = (slot: Slot) => slot === "dinner" && t.cozinha.length > 0 && !likedDays.has(dayNow) && likedDays.size < likedCap;
  let cuisineMissNoted = false;
  const tightBudget = t.orcamento != null && version.costs.total > t.orcamento * 0.9;
  const cheapTrip = tightBudget || version.category === "mochileiro" || version.category === "economico";
  const pinned = new Set(pins.flatMap((d) => [...d.stops, d.rain]).filter((id): id is string => id !== null));
  /** Pinned places are reserved for their own slot, so no other slot takes them first. */
  const taken = (id: string) => used.has(id) || pinned.has(id) || anchored.has(id);
  // Out of season (a summer fair in July): never picked by the engine; a pin or a request still places it.
  for (const id of offSeasonIds(dates[0]!)) if (!pinned.has(id) && !t.quero.includes(id)) used.add(id);
  /** The other places of the same visit (one trail, one park): out, unless asked for or pinned. */
  const closeVisit = (id: string) => {
    for (const group of D.destination.sameVisit ?? [])
      if (group.includes(id)) for (const other of group) if (other !== id && !pinned.has(other) && !t.quero.includes(other)) used.add(other);
  };
  for (const id of [...pinned, ...t.quero]) closeVisit(id);
  const regions = [...dayRegions(t, baseRegion, windFrom)];
  const lightSet = lightDays(t, regions.length);
  // The last day too, when nothing fixed it elsewhere: its region was far from the lodging on some lengths of trip.
  if (regions.length > 1 && version.arrival.mode !== "local" && ![baseRegion, ...neighborsOf(baseRegion)].includes(regions.at(-1)!)) regions[regions.length - 1] = baseRegion;
  // Without a car, a day never lands in another town far from the lodging: from Pomerode, a day in Garcia (south of
  // Blumenau) found neither a sight nor a lunch within reach (13/12/2026).
  const fitsCar = version.local === "own_car" || version.local === "rental_car";
  if (!fitsCar)
    regions.forEach((id, i) => {
      const center = D.destination.regions[id]?.center;
      const otherTown = D.destination.regions[id]?.town !== D.destination.regions[baseRegion]?.town;
      if (otherTown && center && haversineKm(center, base.geo) > NO_CAR_DAY_KM) regions[i] = baseRegion;
    });
  // A rebuild after "Trocar" has no anchoring: the day keeps the region of the sight that opens it, so its options
  // stay the ones of that day (a day in Pomerode offered Blumenau's after one swap, 13/12/2026).
  pins.forEach((d, i) => {
    const sight = d.stops.map((id) => (id ? D.places.attraction.find((p) => p.id === id) ?? D.places.beach.find((p) => p.id === id) ?? D.places.trail.find((p) => p.id === id) : undefined)).find((p) => p !== undefined);
    if (i < regions.length && sight?.region && !neighborsOf(regions[i]!).concat(regions[i]!).includes(sight.region)) regions[i] = sight.region;
  });
  // A lighter day stays in the lodging's own region (little driving, back to rest early).
  for (const i of lightDays(t, regions.length)) if (i < regions.length) regions[i] = baseRegion;
  const warnings: string[] = [];
  /** Places in the version's own neighborhood carry its identity (oysters and sunset in Santo Antônio). */
  const profile = profileOf(t);
  const fitCtx = { category: version.category, hasCar: version.local === "own_car" || version.local === "rental_car", needsEasyAccess: needsEasyAccess(t) };
  /**
   * No car where the town has neither Uber nor bus (Urubici, 12/12/2026): the sights near the lodging come in by day,
   * with a local agency or driver (a note on the stop), instead of days with meals only.
   */
  const byGuide = D.destination.transport.car === "required" && !fitCtx.hasCar;
  const guided = (p: Candidate) => byGuide && p.kind === "attraction" && D.drafts.get(p.id)?.constraints?.requires_car === true && haversineKm(base.geo, p.geo) <= GUIDED_KM;
  const fitOf = (slot: Slot, p: Candidate) => (slot !== "sunset" && guided(p) ? { ...fitCtx, hasCar: true } : fitCtx);
  /**
   * An empty meal gets a second and a third look (13/12/2026, docs/plano-melhorias-2026-12.md item 17):
   * 1 = a lighter day or a rural lodging accepts a longer drive, and a luxury trip a reviewed comfort house;
   * 2 = a luxury dinner also takes a house nobody reviewed, never a snack bar nor a coffee shop.
   */
  let mealReach: 0 | 1 | 2 = 0;
  /** They drive home for hours on the last day. */
  const roadHome = version.arrival.mode === "own_car" && doorToDoor >= LONG_ROAD_HOURS * 60;
  const lastDayKm = roadHome ? ROAD_DAY_KM : LAST_DAY_KM;
  /** While filling that last day, nothing beyond ROAD_DAY_KM: a stroll by the lodging beats a drive ("Trocar" may go farther). */
  let strictRoadDay = false;
  /** Draft filter + bonus per place and slot, fixed for the whole itinerary (null = ruled out). */
  const fitCache = new Map<string, number | null>();
  const draftFit = (slot: Slot, p: Candidate): number | null => {
    const key = `${slot}|${p.id}|${mealReach}`;
    let fit = fitCache.get(key);
    if (fit === undefined) {
      const draft = D.drafts.get(p.id);
      // Luxo dinner only from reviewed drafts: an unreviewed OSM restaurant may be a snack bar (tech lead, 05/12/2026).
      // A curated house (cuisine-curated.json) was read about on the web, so it fills that gap instead of an empty dinner
      // (13/12/2026: two of three luxury dinners in Balneário were empty). Its price range stays the house's own.
      const known = version.category === "luxo" && ((p.tags["roteirosc:cuisine"] === "curated" && !/burger/.test(p.tags.cuisine ?? "")) || (mealReach > 0 && Boolean(draft)) || (mealReach === 2 && !isSnackHouse(p) && !isCoffeeHouse(p)));
      const fitFor = known ? { ...fitOf(slot, p), category: "conforto" as const } : fitOf(slot, p);
      const blocked = draft ? draftBlocks(t, draft, fitOf(slot, p)) !== null && draftBlocks(t, draft, fitFor) !== null : false;
      fit = !draft ? (version.category === "luxo" && slot === "dinner" && !known ? null : 0) : blocked ? null : draftBonus(profile, draft, slot);
      fitCache.set(key, fit);
    }
    return fit;
  };
  /** Draft filters and affinity on top of the rule score; places without a draft score neutral. */
  /**
   * What the version's name promises (Pântano do Sul, Quatro Ilhas, Cascata do Avencal) comes before a place of the same worth.
   * Only on the days planned for its region: it must not pull the lagoon's day back to the south (guide review, 28/12/2026).
   */
  const signature = new Set((ARCHETYPES[D.destination.id as DestinationId] ?? []).find((a) => version.id === a.id || version.id.startsWith(`${a.id}-`))?.signature);
  const withBase = (slot: Slot, p: Candidate, score: number | null) => {
    if (score === null || (version.maxKmFromBase !== null && mealReach === 0 && haversineKm(base.geo, p.geo) > version.maxKmFromBase)) return null;
    if (t.pet && petBanned(p.id)) return null;
    // A cold walk over wet rocks is no program for small children or a pregnant traveler (travel-critic, 28/12/2026).
    if ((hasSmallKids(t) || t.gest) && month >= 5 && month <= 10 && localFactsOf(D.destination.id as DestinationId).wetRocks?.has(p.id)) return null;
    const bonus = draftFit(slot, p);
    if (bonus === null) return null;
    // "Programas grátis primeiro" (Personalizar): free with a source (beach, viewpoint, fee=no) up, paid down.
    // Mochileiro gets the same bias without asking: free programs first (50-profile eval, 04/12/2026).
    const freeFirst = t.gratis === "free" || version.category === "mochileiro";
    // A ticketed sight at sunset (Cristo Luz, the Big Wheel) has free viewpoints in its place.
    if (freeFirst && p.tags["roteirosc:sunset"] === "yes") return null;
    const free = freeFirst && slot !== "lunch" && slot !== "dinner" && slot !== "night" ? (placePrice(p, version.category).kind === "free" ? 2 : placePrice(p, version.category).kind === "range" ? -4 : 0) : 0;
    const meal = slot === "lunch" || slot === "dinner" || slot === "night";
    return score + (baseNeighborhood !== null && p.neighborhood === baseNeighborhood && (meal || p.region === regions[dayNow]) ? 3 : 0) + (signature.has(p.id) && p.region === regions[dayNow] ? SIGNATURE_BONUS : 0) + bonus + free;
  };
  const mountain = D.destination.kind === "mountain";
  /** "Sem dirigir à noite" (Personalizar, only offered with a car): sunset and dinner close to the lodging. */
  const noNightDrive = t.dirigir === "sem_noite";
  /** The arrival day after hours on the road (moving day of two cities): sunset and dinner by the new lodging (travel-critic, 28/12/2026). */
  const settlingIn = (ctx: DayCtx) => ctx.first && options.afterDrive === true;
  /** Nobody alone, old, pregnant or without a car wants to cross town after dinner (27/12/2026). Small kids eat early, where they are. */
  const homeForDinner = travelerCount(t) === 1 || t.idosos > 0 || t.gest || version.local === "public_transit" || version.local === "walk_bike";
  /**
   * A viewpoint that is a detour from the day's program and also far from the lodging, at the end of the day
   * (simulated users, 27/12/2026: 23 km by app for a sunset). Without a car the way back is the ride or the bus.
   */
  const duskKm = version.local === "walk_bike" ? 4 : version.local === "own_car" || version.local === "rental_car" ? 14 : 9;
  // Without a car the way back is a ride at night: near the previous stop is not enough (travel-critic, 28/12/2026).
  const ownWheels = version.local === "own_car" || version.local === "rental_car";
  const farAtDusk = (p: Candidate, near: LatLng | null) => t.ocasiao !== "proposal" && haversineKm(p.geo, base.geo) > duskKm && (!near || !ownWheels || haversineKm(p.geo, near) > 6);
  // Places the traveler can pin: the curated ones and, once loaded, the search-only ones (Overture).
  // The engine never picks a search-only place by itself: they are not in D.places (the pools).
  const byId = new Map<string, Candidate>([...D.extras.values(), ...D.sweets, ...D.strolls.values(), ...Object.values(D.places).flat()].map((p) => [p.id, p]));

  /** "Cervejaria e vinícola" under "Nada disso", or "não bebo" in the text: none comes in by itself nor in "Trocar". */
  const noAlcohol = t.evitar.includes("alcohol");
  const dietAsk = t.restricoes.length ? X.notes.checkDiet(t.restricoes.map((r) => X.dietAsk[r])) : null;
  /** Out of every pool then: bars, choperias, breweries, wineries and the beer museum (27/12/2026). */
  const drinksPlace = (p: Candidate) => noAlcohol && p.kind !== "lodging" && (isAboutDrinks(p) || isBeerPlace(p));
  /** A club on a weekday only when the stay has no Friday or Saturday night, and then with a warning. */
  const weekendStay = dates.slice(0, -1).some((d) => isClubNight(d));
  const clubNight = (ctx: DayCtx) => !weekendStay || isClubNight(ctx.date);
  type Spec = { pool: Candidate[]; regions: RegionId[]; score: (p: Candidate) => number | null; maxKm: number; kmWeight: number; near: LatLng | null; lastResort?: boolean; draw?: (ranked: Pick[], near: LatLng | null) => Pick[] };

  /** Candidate pool and scoring for a role; `near` is where the traveler is coming from. */
  /** Not a calm morning: trails, boat tours, places reached by trail or boat, day trips (Ilha do Campeche on the "leve" day). */
  const notCalm = (p: Candidate) => {
    const access = D.drafts.get(p.id)?.constraints?.access;
    return p.kind === "trail" || access === "trail" || access === "boat" || p.id in localFactsOf(D.destination.id as DestinationId).beachAccess || dayTripOf(p.id) !== undefined;
  };
  const nearLodging = (score: (p: Candidate) => number | null, maxKm: number) => (p: Candidate) => (haversineKm(base.geo, p.geo) > maxKm ? null : score(p));
  /** "Dia mais leve": calm places only, within 8 km of the lodging. */
  const specFor = (role: Role, slot: Slot, ctx: DayCtx, near: LatLng | null): Spec[] => {
    const raw = specForRaw(role, slot, ctx, near);
    // The day of a town they named: its own sights first, wherever the lodging is; the usual search only when they run out.
    if (ctx.town && (role === "beach" || role === "culture" || role === "trail" || role === "sunset")) {
      const center = D.destination.regions[ctx.region]!.center;
      const own = raw.map((sp) => ({ ...sp, regions: [ctx.region], near: center }));
      // São Joaquim has viewpoints and wineries, no museum in our data: a viewpoint by day beats leaving the town out.
      const views: Spec = { pool: D.places.attraction ?? [], regions: [ctx.region], score: (p) => (isViewpoint(p) && !notCalm(p) && !knownClosed(p, ctx.weekday, anchorOf(t, slot, ctx.sunsetMin)) ? withBase(slot, p, completeness(p)) : null), maxKm: 15, kmWeight: 0.4, near: center };
      return [...own, ...(role === "culture" ? [views] : []), ...raw];
    }
    // The last day starts and ends near the lodging (bags, the road home), and in the beach season nobody crosses
    // the destination for a beach (13/12/2026): first what is close, the usual radius only when that runs out.
    const daytime = role === "beach" || role === "culture" || role === "trail";
    const close = daytime && (ctx.last || (D.destination.kind === "beach" && isHighSeason(month) && dates.length < LONG_TRIP_DAYS)) ? raw.map((sp) => ({ ...sp, score: nearLodging(sp.score, ctx.last ? lastDayKm : SEASON_KM), ...(ctx.last && roadHome ? { regions: [...new Set([...sp.regions, base.region!, ...neighborsOf(base.region!)])], near: base.geo } : {}) })) : [];
    const specs = strictRoadDay && daytime ? close : [...close, ...raw];
    if (!ctx.light || (role === "meal" && mealReach > 0)) return specs;
    if (role === "trail") return [];
    // A lighter day has one program, so it must fit the hour: no night fair in the morning (travel-critic, 06/12/2026).
    const offHour = (p: Candidate) => {
      if (p.kind !== "attraction") return false;
      const slots = D.drafts.get(p.id)?.best_slots;
      return Boolean(slots?.length) && !slots!.includes(slot);
    };
    // Without kids, the one calm program is not a children's park (dinosaur park for two seniors, travel-critic).
    const noKids = !(t.criancas ?? []).length;
    const kidsPlace = (p: Candidate) => noKids && p.kind === "attraction" && (D.drafts.get(p.id)?.affinity?.kids ?? 0) >= 0.7 && (D.drafts.get(p.id)?.affinity?.culture ?? 0) < 0.5;
    // High season at the beach: a packed beach is not a calm morning (Campeche, Mole in January; tech lead, 06/12/2026).
    const facts = localFactsOf(D.destination.id as DestinationId);
    const packed = (p: Candidate) =>
      p.kind === "beach" && D.destination.kind === "beach" && isHighSeason(month) && (facts.crowded.has(p.id) || (D.drafts.get(p.id)?.affinity?.crowd ?? 0) > 0.5);
    // In its season, the season's own spot anchors the calm day (whales from land in Garopaba, July to November).
    const spots = facts.seasonSpots && inSeason(facts.seasonSpots, dates[0]!) ? facts.seasonSpots.ids : null;
    // Lunch by the morning's beach, then back to rest: near the lodging it was a detour the other way (Daniela, 10 km).
    const lunchThere = role === "meal" && slot === "lunch";
    const score = (sp: Spec) => (p: Candidate) => {
      if (notCalm(p) || offHour(p) || kidsPlace(p) || packed(p)) return null;
      const v = sp.score(p);
      return v !== null && spots?.has(p.id) ? v + 4 : v;
    };
    return specs.map((sp) => ({ ...sp, score: score(sp), maxKm: Math.min(sp.maxKm, 8), near: lunchThere ? sp.near : base.geo }));
  };
  const specForRaw = (role: Role, slot: Slot, ctx: DayCtx, near: LatLng | null): Spec[] => {
    // A wheel at 9h, a summer fair at 14h30 (13/12/2026): a sight with a reviewed time of day never comes before it.
    const laterOnly = (p: Candidate) => {
      const best = D.drafts.get(p.id)?.best_slots;
      return Boolean(best?.length) && !best!.includes("morning") && !(slot === "afternoon" && best!.includes("afternoon"));
    };
    const anchor = anchorOf(t, slot, ctx.sunsetMin);
    // A meal needs the house open for another 45 min: dinner at 20h30 where it closes at 21h (Blumenau, 13/12/2026).
    const open = (p: Candidate) => !knownClosed(p, ctx.weekday, anchor) && !(role === "meal" && knownClosed(p, ctx.weekday, anchor + 44));
    // Reached by a trail or a boat (not `requires_daylight`: the drafts set it on almost every viewpoint).
    const darkDescent = (p: Candidate) => {
      const access = D.drafts.get(p.id)?.constraints?.access;
      return access === "trail" || access === "boat";
    };
    switch (role) {
      case "trail":
        return [{ pool: D.places.trail, regions: ctx.nearby, score: (p) => withBase(slot, p, trailLevelFit(t, D.drafts.get(p.id)?.affinity?.effort) === null ? null : completeness(p) + crowdBias(t, p, month) + trailLevelFit(t, D.drafts.get(p.id)?.affinity?.effort)!), maxKm: 25, kmWeight: 0.4, near }];
      case "tour":
        // "Trocar" on a paid program: the other ones nearby, then the sights of that time of day.
        return [
          { pool: (D.places.attraction ?? []).filter(isTour), regions: ctx.nearby, score: (p) => withBase(slot, p, inMonths(p, month) && tourFits(t, p) && open(p) ? completeness(p) : null), maxKm: 20, kmWeight: 0.4, near },
          ...specFor("culture", slot, ctx, near),
        ];
      case "culture":
        return [{ pool: D.places.attraction, regions: ctx.nearby, score: (p) => withBase(slot, p, isRealAttraction(p) && !isViewpoint(p) && p.tags["roteirosc:experience"] !== "winery_visit" && !FULL_DAY_IDS.has(p.id) && !laterOnly(p) && open(p) ? completeness(p) + crowdBias(t, p, month) - (mountain && isWaterfall(p) ? WATERFALL_REPEAT * [...used].filter((id) => byId.has(id) && isWaterfall(byId.get(id)!)).length : 0) : null), maxKm: 12, kmWeight: 0.4, near }];
      case "beach":
        return [{ pool: D.places.beach, regions: ctx.nearby, score: (p) => withBase(slot, p, beachScore(t, p, month, ctx.date)), maxKm: 30, kmWeight: 0.4, near }];
      case "sunset":
        // Mountains (travel-critic, 03/12/2026): the drive back after the sunset is in the dark, on curves and
        // often in fog or frost, so the sunset is always close to the lodging; places with controlled access
        // and visiting hours (Morro da Igreja, ICMBio) are never a sunset stop. Nor a viewpoint reached by a
        // trail or a boat (Pedra do Morro do Lampião, Pico da Coroa): the way down would be in the
        // dark (travel-critic, 06/12/2026).
        return [{ pool: D.places.attraction, regions: ctx.nearby, score: (p) => withBase(slot, p, (isSunsetSpot(p) || p.tags.natural === "peak") && open(p) && p.tags.waterway !== "waterfall" && p.region && !localFactsOf(D.destination.id as DestinationId).noSunset.has(p.id) && !darkDescent(p) && !farAtDusk(p, near) ? completeness(p) + 1 : null), maxKm: noNightDrive ? 8 : mountain ? (ctx.first ? 8 : 12) : settlingIn(ctx) ? 6 : 20, kmWeight: 0.4, near: mountain || noNightDrive || settlingIn(ctx) ? base.geo : near },
          // Who asked for the sunset and has no viewpoint nearby gets a beach facing west (simulated users, 27/12/2026: a
          // pregnant traveler in Jurerê asked for it and got none in four days).
          ...(t.noite.includes("sunset_drinks") ? [{ pool: D.places.beach, regions: ctx.nearby, score: (p: Candidate) => withBase(slot, p, isSunsetSpot(p) && !darkDescent(p) && !isBoatOnly(p.geo) ? completeness(p) + 1 : null), maxKm: noNightDrive ? 8 : 16, kmWeight: 0.4, near: noNightDrive ? base.geo : near }] : []),
        ];
      case "night": {
        // A curated brewery (experiences.json) is the bar people travel for: it leads among the bars nearby.
        // A nightclub only for "Balada" (and then it leads, up to 30 km from the lodging); never a winery at night.
        const party = t.noite.includes("party");
        const bar = (p: Candidate) => {
          const exp = p.tags["roteirosc:experience"];
          if (exp === "nightclub" && !clubNight(ctx)) return null;
          if (exp === "winery_visit" || (exp === "nightclub" && (!party || !inMonths(p, month))) || isBoatOnly(p.geo) || !open(p) || isSkipped(t, p)) return null;
          return completeness(p) + (exp === "nightclub" ? 3 : exp ? 1.5 : 0);
        };
        const club = (p: Candidate) => (p.tags["roteirosc:experience"] === "nightclub" ? bar(p) : null);
        return [
          { pool: D.places.bar, regions: ctx.nearby, score: (p) => withBase(slot, p, bar(p)), maxKm: 6, kmWeight: 1.2, near: near ?? base.geo },
          ...(party ? [{ pool: D.places.bar, regions: [ctx.region, ...Object.keys(D.destination.regions).filter((r) => r !== ctx.region)], score: club, maxKm: 30, kmWeight: 0.2, near: base.geo }] : []),
        ];
      }
      case "treat": {
        // Ice cream while it is warm, coffee when it is cold (no ice cream in a mountain winter); açaí is the last choice.
        const warm = mountain ? month === 12 || month <= 3 : month >= 10 || month <= 4;
        const treat = (p: Candidate) => {
          if (!isTreat(p) || isSnackHouse(p) || !open(p)) return null;
          const cuisine = p.tags.cuisine;
          const cold = cuisine === "ice_cream" || cuisine === "acai" || p.tags.amenity === "ice_cream";
          if (cold && mountain && !warm) return null;
          return (p.tags["roteirosc:why"] ? 3 : 0) + (cuisine === "acai" ? -1 : cold ? (warm ? 3 : 0) : warm ? 1 : 3);
        };
        return [
          { pool: [...D.sweets, ...(D.places.restaurant ?? [])], regions: ctx.nearby, score: treat, maxKm: 5, kmWeight: 0.8, near: near ?? base.geo },
          { pool: [...D.sweets, ...(D.places.restaurant ?? [])], regions: ctx.nearby, score: treat, maxKm: 12, kmWeight: 0.8, near: near ?? base.geo },
        ];
      }
      case "teatime":
      case "brewery":
      case "winery": {
        // "Trocar" on a colonial café, a brewery or a winery visit: the other curated ones of the same kind.
        const tag = role === "teatime" ? "colonial_cafe" : role === "winery" ? "winery_visit" : "brewery_visit";
        const curated = (p: Candidate) => (p.tags["roteirosc:experience"] === tag && !(noAlcohol && isAboutDrinks(p)) && inMonths(p, month) && open(p) ? completeness(p) : null);
        const pools = [D.places.restaurant, D.places.bar, D.places.attraction];
        return pools.map((pool) => ({ pool, regions: ctx.nearby, score: curated, maxKm: 40, kmWeight: 0.3, near: near ?? base.geo }));
      }
      case "meal": {
        // Eat where you are: near the previous stop; dinner near the lodging only when the day ends close to it.
        const from = near ?? base.geo;
        const nearBase = slot === "dinner" && (mountain || noNightDrive || homeForDinner || ctx.homeFirst || settlingIn(ctx) || haversineKm(from, base.geo) <= 8);
        const mealRegions = nearBase ? [base.region!, ...neighborsOf(base.region!)] : ctx.nearby;
        // Variety: each earlier meal of the same cuisine costs 2 points (three pizzerias in a row, Blumenau, 05/12/2026).
        const repeat = (p: Candidate) => 2 * (cuisineUses.get(cuisineFamily(p.tags.cuisine) ?? "") ?? 0);
        const anyHouse = (p: Candidate) => {
          const s = open(p) ? restaurantScore(t, p, slot, tightBudget, likedOpen(slot), signatureFull(), cheapTrip) : null;
          return withBase(slot, p, s === null ? null : s - repeat(p) - misfit(slot, p));
        };
        // A kind to skip is a rule, not a taste: it was 12 points off and still came nearby (tech lead, 29/12/2026).
        const score = (p: Candidate) => (isSkipped(t, p) ? null : anyHouse(p));
        // Only when nothing else is around does it come back, rather than an empty meal; "Trocar" never offers it.
        // Last of all the looks: a luxury dinner first takes a house nobody reviewed (four seafood dinners came back, 29/12/2026).
        const lastResort = (maxKm: number, from: LatLng): Spec[] =>
          t.semcozinha.length && mealReach === 2 ? [{ pool: D.places.restaurant, regions: mealRegions, score: anyHouse, maxKm, kmWeight: 1.2, near: from, lastResort: true }] : [];
        const draw = !options.noDraw ? drawMeals(slot) : undefined;
        // Mountain nights: frost and fog on curvy roads, so dinner stays within a few km of the lodging.
        if (mountain && slot === "dinner") {
          return [
            { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 3, kmWeight: 1.2, near: base.geo, draw },
            { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 8, kmWeight: 1.2, near: base.geo, draw },
            // A rural base (Urubici "refúgio", ~12 km from the town) had empty dinners: the town is the last resort.
            { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 15, kmWeight: 1.2, near: base.geo, draw },
            ...lastResort(15, base.geo),
          ];
        }
        return [
          { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 6, kmWeight: 1.2, near: nearBase ? base.geo : from, draw },
          { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 15, kmWeight: 1.2, near: homeForDinner && nearBase ? base.geo : from, draw },
          // Last resort for lunch: a waterfall with no restaurant around (Xaxim, Urubici) sends them back toward the town.
          ...(mealReach > 0 && slot === "lunch" ? [{ pool: D.places.restaurant, regions: [base.region!, ...neighborsOf(base.region!)], score, maxKm: 22, kmWeight: 1.2, near: from, draw }] : []),
          // Skipping a kind in a fishing village: a longer drive to another kitchen beats the kind they asked to skip.
          ...(t.semcozinha.length ? [{ pool: D.places.restaurant, regions: [...new Set([...mealRegions, base.region!, ...neighborsOf(base.region!)])], score, maxKm: noNightDrive && slot === "dinner" ? 15 : 22, kmWeight: 1.2, near: homeForDinner && nearBase ? base.geo : from, draw }] : []),
          ...lastResort(15, homeForDinner && nearBase ? base.geo : from),
        ];
      }
    }
  };

  /**
   * Points off for a meal that does not suit the hour or repeats a house (travel-critic, 13/12/2026): a hot dog stand
   * or a bakery for dinner, a place reviewed for lunch only at night, two units of the same chain in one trip. It is
   * a weight, not a filter: in a town with nothing else open, it still beats an empty meal.
   */
  const romanticTrip = t.ocasiao === "honeymoon" || t.ocasiao === "proposal";
  const misfit = (slot: Slot, p: Candidate): number => {
    const best = D.drafts.get(p.id)?.best_slots ?? [];
    const snack = isSnackHouse(p);
    const sweet = SWEET_NAME.test(plainName(p.name)) || /^(ice_cream|acai|dessert)$/.test(p.tags.cuisine ?? "");
    const brand = brandOf(p.name);
    const sameHouse = brand.length >= 6 && [...used].some((id) => {
      const other = id === p.id ? undefined : byId.get(id);
      return other?.kind === "restaurant" && sameBrand(brand, brandOf(other.name));
    });
    return (sweet || (snack && (slot === "dinner" || version.category === "luxo" || version.category === "conforto")) ? 8 : 0) + (isSimpleHouse(p) && !t.comida.length && !t.cozinha.includes("burger") && (romanticTrip || version.category === "luxo" || (version.category === "conforto" && slot === "dinner" && !hasKids(t))) ? (romanticTrip && slot === "dinner" ? 10 : 6) : 0) + (slot === "dinner" && (best.length > 0 ? !best.includes("dinner") : isCoffeeHouse(p)) ? 8 : 0) + (slot === "lunch" && nightPizzeria(p) ? 8 : 0) + (sameHouse ? 12 : 0) + (BEACH_CLUB.test(plainName(p.name)) && (t.criancas.length > 0 || month > 3 && month < 12) ? 8 : 0);
  };

  /**
   * Places almost as good as the best one come in an order drawn from the trip itself, so similar trips do not all
   * get the same two restaurants. What the traveler asked for, the city's dish and the distance are never traded.
   */
  const seed = drawSeed(t);
  const drawMeals = (slot: Slot) => (ranked: Pick[], near: LatLng | null): Pick[] => {
    const top = ranked[0];
    if (!top) return ranked;
    const signature = localFactsOf(D.destination.id as DestinationId).signatureCuisine;
    const wanted = (p: Candidate) => {
      const cuisine = p.tags.cuisine ?? "";
      return [
        ...t.comida.map((style) => CUISINE_FOR[style]?.test(cuisine) ?? false),
        likedOpen(slot) && t.cozinha.some((kind) => cuisineIs(p, kind)),
        isVegFriendly(p) && (t.restricoes.includes("vegetarian") || t.restricoes.includes("vegan")),
        !signatureFull() && (signature?.test(cuisine) ?? false),
      ];
    };
    const best = wanted(top.place);
    // Nor does the draw trade a restaurant for a hot dog stand or a coffee shop (Balneário and Jurerê, 13/12/2026).
    const light = (p: Candidate) => isSnackHouse(p) || isCoffeeHouse(p);
    const asGood = (p: Candidate) => {
      const own = wanted(p);
      if (light(p) && !light(top.place)) return false;
      // Nor a checked place for one without evidence.
      if (reputation(p) < reputation(top.place)) return false;
      return best.every((yes, i) => !yes || own[i]);
    };
    const km = (p: Candidate) => (near ? haversineKm(near, p.geo) : 0);
    const close = ranked.filter((o) => top.score - o.score <= (signatureFull() ? DRAW_MARGIN_FREE : DRAW_MARGIN) && asGood(o.place) && km(o.place) <= km(top.place) + DRAW_EXTRA_KM && (!cheapTrip || mealMid(o.place) <= mealMid(top.place)));
    const order = new Map(close.map((o) => [o.place.id, hashOf(`${seed}|${o.place.id}`)]));
    const first = close.reduce((a, b) => (order.get(b.place.id)! > order.get(a.place.id)! ? b : a));
    return [first, ...ranked.filter((o) => o !== first)];
  };

  /** Candidates of one spec, best first (the drawn one first when the spec has a draw). */
  const rankSpec = (sp: Spec, exclude: (id: string) => boolean, next: LatLng | null): Pick[] => {
    const ranked = rankIn(sp.pool.filter((p) => !avoided(p) && !drinksPlace(p)), sp.regions, exclude, sp.near, sp.score, sp.maxKm, sp.kmWeight, next);
    return sp.draw ? sp.draw(ranked, sp.near) : ranked;
  };

  /** Up to `n` options across the specs in order (narrow radius first), without repeats. */
  const rank = (specs: Spec[], exclude: (id: string) => boolean, next: LatLng | null, n: number): Candidate[] => {
    const out: Candidate[] = [];
    for (const sp of specs) {
      if (sp.lastResort && out.length) break;
      for (const o of rankSpec(sp, exclude, next)) {
        if (!out.some((p) => p.id === o.place.id)) out.push(o.place);
        if (out.length >= n) return out;
      }
    }
    return out;
  };

  const pick = (specs: Spec[], exclude: (id: string) => boolean, next: LatLng | null = null): Candidate | null => {
    for (const sp of specs) {
      const found = rankSpec(sp, exclude, next)[0]?.place;
      if (found) return found;
    }
    return null;
  };

  const W = X.why;
  const whyFor = (role: Role, slot: Slot, place: Candidate, ctx: DayCtx, near: LatLng | null, prevSlot: Slot | null = null): string[] => {
    switch (role) {
      case "trail":
        return [...W.trail];
      case "culture":
        if (place.tags.waterway === "waterfall") return [W.waterfall];
        if (place.tags.natural === "peak") return [W.peak];
        if (isViewpoint(place)) return [W.viewpoint];
        if (place.tags.tourism === "museum" || place.tags.historic) return [isClassic(place) ? W.classicCity : W.history];
        if (isClassic(place)) return [W.classicCity];
        return slot === "afternoon" && themeOf(dayNow) === "easy" ? [W.easyAfternoon] : [];
      case "beach":
        return beachWhy(t, place, ctx.region, windFrom, ctx.date);
      case "sunset":
        return [place.kind === "beach" ? W.sunsetBeach : W.sunset];
      case "night":
        if (place.tags["roteirosc:experience"] === "nightclub") return [haversineKm(place.geo, base.geo) <= NEAR_CLUB_KM ? W.nightclub : W.nightclubFar(Math.round(haversineKm(place.geo, base.geo) * D.destination.roadFactor)), W.nightclubAge];
        return place.tags["roteirosc:experience"] ? [W.brewery, ...W.night] : [...W.night];
      case "treat":
        return [...(curatedWhyOf(place) ? [curatedWhyOf(place)!] : []), W.treat];
      case "teatime":
        return [W.colonialCafe];
      case "brewery":
        return t.criancas.length ? [W.breweryVisit, W.breweryKids] : [W.breweryVisit];
      case "tour":
        return [W.tour[tourOf(place) ?? "guided_tour"]];
      case "winery":
        return t.criancas.length ? [W.winery, W.wineryKids] : [W.winery];
      case "meal": {
        const from = near ?? base.geo;
        const nearBase = slot === "dinner" && (haversineKm(from, base.geo) <= 8 || (ctx.homeFirst === true && haversineKm(place.geo, base.geo) <= 8));
        return restaurantWhy(t, place, prevSlot, nearBase ? base.geo : from, nearBase);
      }
    }
  };

  /**
   * The draft's first reason leads (it knows the place); the rule reasons follow, without repeats.
   * In Spanish the lead comes from the Spanish file (stage E2); without a translation only the rule reasons remain.
   */
  const withDraftWhy = (place: Candidate, why: string[]): string[] => {
    // A curated reason already says the kind of food: "Cozinha: ..." right after would repeat it.
    // "Cozinha alemã e chope" is no reason for who asked for no alcohol.
    const sober = (text: string | null) => (text && noAlcohol && /chope|cerveja|cerveza|chopp|vinho|vino\b|drink|trago/i.test(text) ? null : text);
    const curated = sober(curatedWhyOf(place));
    const lead = curated ?? sober(draftWhyOf(place.id));
    const kindPrefix = X.why.cuisine("");
    return lead ? [lead, ...why.filter((w) => w !== lead && !(curated && w.startsWith(kindPrefix)) && !BARE_DISTANCE.test(w))].slice(0, 4) : why;
  };

  /** Runs `find` again with a wider reach while it comes back short (meals only). */
  const widening = <T,>(role: Role, find: () => T, short: (found: T) => boolean): T => {
    let found = find();
    for (const reach of [1, 2] as const) {
      if (role !== "meal" || !short(found)) break;
      mealReach = reach;
      found = find();
    }
    mealReach = 0;
    return found;
  };

  /** Why a place the traveler put in a slot is not one we would pick: access, profile, closed, far. */
  const pinnedNotes = (slot: Slot, role: Role, p: Candidate, ctx: DayCtx, near: LatLng | null): string[] => {
    const draft = D.drafts.get(p.id);
    const blocked = draft ? draftBlocks(t, draft, fitOf(slot, p)) : null;
    const fits = () => specFor(role, slot, ctx, near).some((sp) => sp.score(p) !== null);
    // A meal found by the wider reach is ours too: after a "Trocar" it comes back as a pin.
    if (widening(role, fits, (ok) => !ok)) return [];
    if (blocked) return [X.notes.blocked(blocked)];
    if (!fits()) return [X.notes.outside];
    return [];
  };

  const isRainSpot = (p: Candidate) => {
    const draft = D.drafts.get(p.id);
    // Open-air "museums" (Fortaleza de São José, Costão do Santinho) are no shelter: the reviewed draft says so (13/12/2026).
    if (draft && (draftBlocks(t, draft, fitCtx) || draft.weather.rain_ok === false)) return false;
    return isRealAttraction(p) && (p.tags.tourism === "museum" || p.tags.tourism === "gallery" || (isIndoor(p) && isClassic(p)) || (draft?.weather.rain_ok === true && isIndoor(p)));
  };
  const RAIN_KM = 12;
  /** Near the day's first program, then near the lodging; anywhere in reach (`far`) only when both are empty. */
  const rainNear = (stops: Stop[]): LatLng[] => {
    const program = stops.find((s) => s.role !== "meal" && s.role !== "night");
    return [...(program ? [program.place.geo] : []), base.geo];
  };
  const rainSpec = (ctx: DayCtx, stops: Stop[], far: boolean): Spec[] => {
    const spec = { pool: D.places.attraction, regions: [...ctx.nearby, "centro"].filter((r) => ctx.nearby.includes(r) || inZone(baseRegion, r)), score: (p: Candidate) => (isRainSpot(p) ? completeness(p) : null), maxKm: RAIN_KM, kmWeight: 0.4 };
    return far ? [{ ...spec, near: null }] : rainNear(stops).map((near) => ({ ...spec, near }));
  };
  /** A museum up to 25 km from the lodging (the Centro, from the south of the island) is a better rainy day than a café next door. */
  const RAIN_DRIVE_KM = 25;
  const rainDrive = (ctx: DayCtx): Spec[] => rainSpec(ctx, [], true).map((spec) => ({ ...spec, near: base.geo, maxKm: RAIN_DRIVE_KM }));
  /** Every museum around is already in the trip (Urubici had the same one on four days; simulated users, 27/12/2026): a café, open mid-afternoon. */
  const isRainCafe = (p: Candidate) => isCafe(p) && !p.tags["roteirosc:experience"] && !avoided(p) && !isFastFoodChain(p.name);
  const rainCafeSpec = (ctx: DayCtx, stops: Stop[]): Spec[] =>
    rainSpec(ctx, stops, false).map((spec) => ({ ...spec, pool: D.places.restaurant, score: (p: Candidate) => (isRainCafe(p) && !knownClosed(p, ctx.weekday, 16 * 60) ? completeness(p) : null) }));

  /** The park day (index) and the park placed in it; -1 / null when the trip has none. */
  let parkDay = -1;
  const afternoonsTipped = new Set<string>();
  // Tips by priority (review, 28/12/2026: "split the drive in two days" was behind "Mais 5 avisos", under the sunset time).
  const urgentTips = new Set<string>();
  const pleasantTips = new Set<string>();
  const urgent = (tip: string) => (urgentTips.add(tip), tip);
  const pleasant = (tip: string) => (pleasantTips.add(tip), tip);
  let rainlessSaid = false;
  let anchoredPark: string | null = null;
  /** An afternoon opened on a regular day for a request ("Não quero perder") that fit nowhere else. */
  const opened = new Map<number, Slot[]>();
  const withAfternoon = (slots: Slot[]): Slot[] => {
    if (slots.includes("afternoon")) return slots;
    const at = afternoonAt(slots);
    return [...slots.slice(0, at), "afternoon", ...slots.slice(at)];
  };
  /** Slots of a day: arrival and return days lose what does not fit around the tickets. */
  /**
   * What the traveler came for shows on the days, not only in the ranking (simulated users, 27/12/2026: "história e
   * cultura" got the same beach trip as everyone else). A balanced middle day gets an afternoon of the theme; a
   * relaxed trip, with no afternoon, gets it on every other morning.
   * "easy" (28/12/2026: 51 of 163 days had an empty afternoon): nobody asked for a theme and nobody needs the rest, so
   * the afternoon gets a short program by the lunch. Small kids, older or pregnant travelers keep it free, with an idea.
   */
  const needsRest = hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.gest;
  const themeOf = (index: number): "culture" | "treat" | "easy" | null => {
    if (index === 0 || index >= dates.length - 1 || lightDays(t, dates.length).has(index)) return null;
    const culture = has(t.lugares, "culture");
    const food = has(t.lugares, "gastronomy");
    if (culture && (!food || index % 2 === 1)) return "culture";
    if (food && (culture || index % 3 !== 0)) return "treat";
    return t.ritmo !== "relaxed" && t.ritmo !== "intense" && !needsRest ? "easy" : null;
  };
  const daySlots = (index: number, sunsetMin: number): Slot[] => {
    let slots = slotsFor(t, index, dates.length, version.arrival, dates[0]);
    // No alcohol: bars and clubs are out of every pool, so the evening ends at dinner (27/12/2026).
    if (noAlcohol) slots = slots.filter((x) => x !== "night");
    // Park day: the park from the morning to late afternoon (lunch inside), then dinner and the night as usual.
    if (index === parkDay) return ["morning", ...slots.filter((x) => x === "dinner" || x === "night")];
    // Opened for a request now, or by an earlier build whose pins ("fixo") reproduce that day: same slots again.
    const dayPins = pins[index];
    if (opened.get(index)?.includes("afternoon") || (dayPins && dayPins.stops.length !== slots.length && dayPins.stops.length === withAfternoon(slots).length)) slots = withAfternoon(slots);
    // A link saved before the theme afternoon keeps the slots it was built with.
    // Reduced mobility: a day of five stops only when they asked for an intense pace (27/12/2026).
    else if (t.ritmo !== "relaxed" && !(t.mobilidade && t.ritmo !== "intense") && !slots.includes("afternoon") && themeOf(index) && !(dayPins && dayPins.stops.length === slots.length)) slots = withAfternoon(slots);
    // Ten hours or more on the way and no time given: day 1 is the dinner, not a sunset nobody would reach.
    if (index === 0 && !t.chega && version.arrival.mode !== "local" && doorToDoor >= DINNER_ONLY_MINUTES && slots.includes("dinner") && !(dayPins && dayPins.stops.length === slots.length)) slots = ["dinner"];
    if (index === 0 && t.chega && version.arrival.mode !== "local") {
      const readyAt = toMinutes(t.chega) + ARRIVAL_SETTLE_MINUTES;
      slots = slots.filter((slot) => anchorOf(t, slot, sunsetMin) >= readyAt);
    }
    if (index === dates.length - 1 && dates.length > 1 && t.parte && version.arrival.mode !== "local") {
      const leaveBy = toMinutes(t.parte) - (version.arrival.mode === "flight" ? 180 : 90);
      slots = slots.filter((slot) => anchorOf(t, slot, sunsetMin) + SLOT_LENGTH[slot] <= leaveBy);
    }
    return slots;
  };

  // "Não quero perder": place the requests first (day and slot), then the engine fills around them.
  // What the traveler fixed by hand ("fixo") wins: a request already pinned somewhere is not placed again.
  const requestedIds = new Set(t.quero.filter((id) => byId.has(id)));
  // Curated classics (destinations.ts `highlights`): anchored like a request in a fresh itinerary, never marked as one.
  const hasCarHere = version.local === "own_car" || version.local === "rental_car";
  /** Older travelers on a slow pace, or reduced mobility: no long drive that nobody asked for. */
  const calmTrip = (t.idosos > 0 && t.ritmo === "relaxed") || t.mobilidade;
  const highlightIds = new Set(
    pins.length || options.skip?.size
      ? []
      : (D.destination.highlights ?? [])
          .filter((h) => byId.has(h.place) && inZone(baseRegion, byId.get(h.place)!.region) && !requestedIds.has(h.place) && (!h.needsCar || hasCarHere || (D.destination.transport.car !== "required" && haversineKm(byId.get(h.place)!.geo, base.geo) <= NO_CAR_KM)) && dates.length >= h.minDays && !t.criancas.some((age) => age < h.minKidAge))
          .filter((h) => !(h.notCalm && calmTrip))
          .filter((h) => !drinksPlace(byId.get(h.place)!))
          // No animals on Ilha do Campeche (guide dogs only); nor another island by boat in its place.
          .filter((h) => !(t.pet && (h.group === "island" || petBanned(h.place))))
          .filter((h) => !h.farMinDays || haversineKm(byId.get(h.place)!.geo, base.geo) <= CAFE_DAY_KM || (hasCarHere && dates.length >= h.farMinDays))
          .filter((h) => !(h.paid && (t.gratis === "free" || version.category === "mochileiro")))
          // A beach the group would never get (surf with small kids, open sea with older travelers) is not a classic for it.
          .filter((h) => byId.get(h.place)!.kind !== "beach" || beachScore(t, byId.get(h.place)!, month) !== null)
          .filter((h) => !h.months || h.months.includes(Number((dates[0] ?? "").slice(5, 7))))
          .filter((h) => !h.interests || t.lugares.length === 0 || h.interests.some((i) => t.lugares.includes(i)))
          .filter((h) => {
            const draft = D.drafts.get(h.place);
            return !(draft && draftBlocks(t, draft, fitCtx));
          })
          // One per group: the first that fits (curated order), never two islands by boat.
          .filter((h, i, all) => !h.group || all.findIndex((x) => x.group === h.group) === i)
          .map((h) => h.place),
  );
  const wineBase = D.destination.wineBases?.includes(baseRegion) ?? false;
  const isTasting = (id: string) => /^(winery|brewery)_visit$/.test(byId.get(id)?.tags["roteirosc:experience"] ?? "");
  // The day trip that comes in by itself from this lodging (destinations.ts `autoFrom`); elsewhere it is only offered.
  const autoTrip =
    !pins.length && hasCarHere && t.criancas.length === 0 && !t.gest && !t.mobilidade && t.idosos === 0
      ? ((D.destination.dayTrips ?? []).find((d) => d.autoFrom?.includes(baseRegion) && dates.length >= (d.autoMinDays ?? d.minDays) && byId.has(d.place) && !pinned.has(d.place) && !options.skip?.has(d.place))?.place ?? null)
      : null;
  // Breweries and colonial cafés (experiences.json, tech lead 06/12/2026): in a fresh itinerary, one colonial café
  // per trip in the Vale and the mountains (never on the beach coast), and one brewery tour or tasting for a
  // group of adults; both in an afternoon, the one nearest the lodging. Asked for by name, they come as requests.
  const experienceIds = new Set<string>();
  /** A whole-day program ticked in "Incluir": it takes the park day (below). */
  let wholeDayTourId: string | null = null;
  /** The ones the traveler ticked ("Incluir"): they go in before our own classics. */
  const askedExperiences = new Set<string>();
  // Unlike the highlights, also after a "Trocar" (skip): the afternoon it opened must stay, or the days reshuffle.
  if (!pins.length && dates.length >= 2) {
    const nearest = (tag: string) =>
      [...(D.places.restaurant ?? []), ...(D.places.bar ?? []), ...(D.places.attraction ?? [])]
        .filter((p) => p.tags["roteirosc:experience"] === tag && inZone(baseRegion, p.region) && inMonths(p, month) && !requestedIds.has(p.id) && !experienceIds.has(p.id) && !pinned.has(p.id) && !options.skip?.has(p.id))
        .sort((a, b) => haversineKm(a.geo, base.geo) - haversineKm(b.geo, base.geo))[0];
    // "Incluir" (Personalizar, 07/12/2026): the kinds the traveler ticked come in even where the engine would not offer
    // them (a colonial café on the coast, a winery outside the mountains, a 2-day trip); a tasting still never with
    // children or a pregnant traveler.
    const adultsOnly = t.criancas.length === 0 && !t.gest;
    const cafe = D.destination.kind !== "beach" || t.inclui.includes("colonial_cafe") ? nearest("colonial_cafe") : undefined;
    if (cafe) experienceIds.add(cafe.id);
    const asked = adultsOnly && !noAlcohol ? t.inclui.flatMap((k) => (k === "brewery" || k === "winery" ? [nearest(INCLUDE_TAG[k])] : [])) : [];
    // Boat, adventure, guided tour: also with children, as long as the program takes them. One already in the trip
    // (Ilha do Campeche, a classic) is the boat trip asked for, not a second one.
    for (const kind of t.inclui) {
      if (!isTourKind(kind)) continue;
      const there = [...highlightIds, ...requestedIds].find((id) => tourOf(byId.get(id) ?? { tags: {} }) === kind);
      const place: Candidate | undefined = there ? byId.get(there)! : nearestTour(t, kind, base, baseRegion, month, fitCtx, (id) => pinned.has(id) || Boolean(options.skip?.has(id)), wholeDayRoom(t, dates.length) && !autoTrip && !wholeDayTourId);
      if (!place) continue;
      if (wholeDayTour(place)) wholeDayTourId = place.id;
      else if (!requestedIds.has(place.id)) experienceIds.add(place.id);
      askedExperiences.add(place.id);
    }
    for (const p of asked) if (p) {
      experienceIds.add(p.id);
      askedExperiences.add(p.id);
    }
    // Wineries asked for on a longer trip: a second one, when there is another nearby (simulated users, 27/12/2026).
    if (adultsOnly && !noAlcohol && t.inclui.includes("winery") && dates.length >= 4) {
      const second = nearest("winery_visit");
      if (second && haversineKm(second.geo, base.geo) <= AUTO_TASTING_KM) experienceIds.add(second.id);
    }
    if (cafe && t.inclui.includes("colonial_cafe")) askedExperiences.add(cafe.id);
    // One tasting per trip for adults.
    // Never an automatic tasting nor a club for a pregnant traveler (gest, 07/12/2026): asked by name, still a request.
    const reachable = hasCarHere || D.destination.transport.car !== "required"; // Urubici without a car: no Uber to a winery 23 km away
    // Only with a sign that they enjoy it (tech lead, 13/12/2026: a brewery for someone who hardly drinks). A bar with
    // live music or a sunset drink is not that sign: that very traveler had ticked both. So a brewery comes in when asked
    // for ("Incluir"); a winery, on a romantic trip or for food lovers in the mountains.
    const romantic = t.ocasiao === "honeymoon" || t.ocasiao === "proposal";
    const wine = () => (romantic || (D.destination.kind === "mountain" && has(t.lugares, "gastronomy")) ? nearest("winery_visit") : undefined);
    const tasting = adultsOnly && !noAlcohol && reachable && !asked.length && dates.length >= 3 ? wine() : undefined;
    if (tasting && (mountain || haversineKm(tasting.geo, base.geo) <= AUTO_TASTING_KM) && !(calmTrip && haversineKm(tasting.geo, base.geo) > CALM_TASTING_KM)) experienceIds.add(tasting.id);
    // A lodging among the wineries (destinations.ts `wineBases`): one tasting per free middle day, the nearest ones.
    if (wineBase && adultsOnly && !noAlcohol && dates.length >= 3) {
      for (let left = dates.length - 2 - (autoTrip ? 1 : 0) - [...experienceIds].filter(isTasting).length; left > 0; left--) {
        const next = nearest("winery_visit");
        if (!next) break;
        experienceIds.add(next.id);
      }
    }
    // "Balada": the nightclub nearest the lodging (up to 30 km), on the night out (partyNight or every night of an intense pace).
    // In season, the summer clubs (experiences.json `months`, Jurerê, Green Valley) are what people come for: they lead.
    const seasonal = t.noite.includes("party")
      ? (D.places.bar ?? []).filter((p) => p.tags["roteirosc:experience"] === "nightclub" && p.tags["roteirosc:months"] && inMonths(p, month) && haversineKm(p.geo, base.geo) <= 30).sort((a, b) => haversineKm(a.geo, base.geo) - haversineKm(b.geo, base.geo))[0]
      : undefined;
    const club = t.noite.includes("party") && !t.gest ? (seasonal ?? nearest("nightclub")) : undefined;
    if (club && haversineKm(club.geo, base.geo) <= 30) experienceIds.add(club.id);
  }
  for (const id of experienceIds) highlightIds.add(id);
  for (const id of highlightIds) requestedIds.add(id);
  const isRequest = (id: string) => requestedIds.has(id) && !highlightIds.has(id);

  // Park day (destinations.ts `fullDay`, e.g. Beto Carrero in the BC trip): asked for ("Não quero perder"),
  // or offered to families (3+ days) in the family version or when they want lively places or travel with
  // friends. Never on the arrival or return day; the driest of the other days (the park's own calendar
  // is on its site, and the tip says to confirm it before buying).
  // A day trip (destinations.ts `dayTrips`, e.g. the Rio do Rastro from Urubici) takes the same whole middle day,
  // but only when the traveler accepted it ("Pôr no roteiro" puts it in "quero"): never offered by itself here.
  // Already placed by an earlier build and pinned ("fixo": any Trocar/Mover pins the whole itinerary) as the
  // first stop of a day: that day stays the park day. Without this, one swap elsewhere turned the park day into
  // a regular day and its pins fell into the wrong slots (the whole day changed; bug of 08/12/2026).
  const wholeDayIds = new Set([...(D.destination.dayTrips ?? []).map((d) => d.place), ...(D.destination.fullDay ?? []).map((f) => f.place), ...(D.places.attraction ?? []).filter(wholeDayTour).map((p) => p.id)]);
  const pinnedParkDay = dates.length >= 3 ? pins.findIndex((d, index) => index > 0 && index < dates.length - 1 && d.stops.length > 0 && wholeDayIds.has(d.stops[0] ?? "") && byId.has(d.stops[0]!)) : -1;
  if (pinnedParkDay >= 0) {
    const id = pins[pinnedParkDay]!.stops[0]!;
    parkDay = pinnedParkDay;
    const region = byId.get(id)!.region;
    if (region) regions[parkDay] = region;
    requestedIds.delete(id);
    anchoredPark = id;
  }
  const tripId = (D.destination.dayTrips ?? []).map((d) => d.place).find((id) => (requestedIds.has(id) || id === autoTrip) && byId.has(id) && !pinned.has(id));
  const parks = (D.destination.fullDay ?? []).map((f) => f.place).filter((id) => byId.has(id) && !pinned.has(id));
  // A park asked for by name comes before a whole-day program; the program before a park we would offer ourselves.
  const parkId = tripId ?? parks.find((id) => requestedIds.has(id)) ?? (wholeDayTourId && byId.has(wholeDayTourId) && !pinned.has(wholeDayTourId) ? wholeDayTourId : undefined) ?? parks[0];
  if (parkDay < 0 && parkId && dates.length >= 3) {
    const draft = D.drafts.get(parkId);
    const fits = !(draft && draftBlocks(t, draft, fitCtx));
    // A baby (under 3) never gets the park by default: a whole day of lines and sun, no nap (travel-critic, 02/12/2026).
    const baby = t.criancas.some((age) => age < 3);
    const wanted = requestedIds.has(parkId) || parkId === wholeDayTourId || (parkId === autoTrip && fits) || (!tripId && fits && hasKids(t) && !baby && (version.id === "familia" || has(t.lugares, "beach_lively") || t.ocasiao === "friends"));
    if (wanted) {
      const park = byId.get(parkId)!;
      const candidates = dates.map((date, index) => ({ date, index })).filter(({ index }) => index > 0 && index < dates.length - 1);
      // The driest day. No weekday preference: the park closes on some weekdays in parts of the year
      // (travel-critic, 01/12/2026) and we have no sourced calendar; the tip says to confirm.
      const scoreOf = ({ date }: { date: string }) => -(D.climate.find((c) => c.region === park.region && c.month === month)?.rain_chance_by_day[Number(date.slice(8, 10)) - 1] ?? 0);
      const best = [...candidates].sort((a, b) => scoreOf(b) - scoreOf(a) || a.index - b.index)[0];
      if (best) {
        parkDay = best.index;
        if (park.region) regions[parkDay] = park.region;
        requestedIds.delete(parkId); // placed here, not by the anchor planner
        anchoredPark = parkId;
      }
    }
  }
  // A whole-day program visits places of ours (the Urubici tour: Morro da Igreja, Avencal…): not again on another day.
  for (const id of anchoredPark && wholeDayTour(byId.get(anchoredPark)!) ? (byId.get(anchoredPark)!.tags["roteirosc:covers"] ?? "").split(",").filter(Boolean) : []) {
    used.add(id);
    requestedIds.delete(id);
  }
  const anchorAt = new Map<string, string>();
  const anchorUnplaced: string[] = [];
  if (requestedIds.size) {
    const sunsets = dates.map((date) => toMinutes(sunsetLocal(date, base.geo.lat, base.geo.lng)));
    const weekdays = dates.map((date) => new Date(`${date}T12:00:00Z`).getUTCDay());
    const anchorDays: AnchorDay[] = dates.map((date, index) => ({
      slots: daySlots(index, sunsets[index]!),
      region: regions[index]!,
      rainChance: D.climate.find((c) => c.region === regions[index] && c.month === month)?.rain_chance_by_day[Number(date.slice(8, 10)) - 1] ?? null,
      edge: (index === 0 && version.arrival.mode !== "local") || (index === dates.length - 1 && dates.length > 1),
      extra: (index === 0 && version.arrival.mode !== "local") || (index === dates.length - 1 && dates.length > 1) || index === parkDay ? [] : (["afternoon"] as Slot[]),
    }));
    const anchorPlaces: AnchorPlace[] = [...requestedIds]
      .filter((id) => !pinned.has(id))
      .map((id) => {
        const p = byId.get(id)!;
        const preferred = preferredSlots(p.kind, isSunsetSpot(p) || p.tags.natural === "peak", isStroll(p)).filter((slot) => roleFor(slot, p) !== null);
        // A classic keeps its reviewed time of day (the Corvo Branco cut: morning, never the sunset slot).
        if (experienceIds.has(id) && tourOf(p)) return { id, kind: p.kind, region: p.region, geo: p.geo, slots: ((D.drafts.get(id)?.best_slots ?? ["morning", "afternoon"]) as Slot[]).filter((slot) => roleFor(slot, p) !== null), optional: true, asked: true };
        if (experienceIds.has(id)) return { id, kind: p.kind, region: p.region, geo: p.geo, slots: (p.tags["roteirosc:experience"] === "nightclub" ? ["night"] : ["afternoon"]) as Slot[], optional: true, asked: askedExperiences.has(id), ...(p.tags["roteirosc:experience"] === "colonial_cafe" && haversineKm(p.geo, base.geo) > CAFE_DAY_KM ? { ownRegion: t.inclui.includes("colonial_cafe") ? ("prefer" as const) : ("require" as const) } : {}) };
        const reviewed = highlightIds.has(id) ? (D.drafts.get(id)?.best_slots ?? []).filter((slot): slot is Slot => roleFor(slot as Slot, p) !== null) : [];
        return { id, kind: p.kind, region: p.region, geo: p.geo, slots: reviewed.length ? reviewed : preferred };
      });
    const plan = planAnchors(anchorPlaces, anchorDays, {
      neighbors: (r) => neighborsOf(r),
      // The lighter day takes no boat trip, trail or day trip, even a curated classic (Ilha do Campeche).
      // Nor a colonial café or a brewery: the lighter day keeps its free afternoon.
      // A half-day sight we add ourselves (the cable car) is not for the morning of the way home; asked for, it may be.
      isOpen: (id, day, slot) => !(byId.get(id)!.tags["roteirosc:experience"] === "nightclub" && weekendStay && !isClubNight(dates[day]!)) && !(roadHome && highlightIds.has(id) && day === dates.length - 1 && (byId.get(id)!.kind === "trail" || haversineKm(byId.get(id)!.geo, base.geo) > ROAD_DAY_KM)) && !(highlightIds.has(id) && day === dates.length - 1 && version.arrival.mode !== "local" && byId.get(id)!.kind === "attraction" && (D.drafts.get(id)?.duration_minutes.typical ?? 0) >= HALF_DAY_MINUTES) && !(lightSet.has(day) && (notCalm(byId.get(id)!) || (experienceIds.has(id) && !(wineBase && isTasting(id))))) && !knownClosed(byId.get(id)!, weekdays[day]!, anchorOf(t, slot, sunsets[day]!)),
      fixed: (day, slot) => {
        if (day === parkDay && slot === "morning") return true;
        const dayPins = pins[day];
        const i = anchorDays[day]!.slots.indexOf(slot);
        return Boolean(dayPins && dayPins.stops.length === anchorDays[day]!.slots.length && i >= 0 && dayPins.stops[i] !== null);
      },
    });
    for (const [key, id] of plan.at) anchorAt.set(key, id);
    for (const [day, region] of plan.regions) regions[day] = region;
    for (const [day, slots] of plan.opened) opened.set(day, slots);
    anchorUnplaced.push(...plan.unplaced);
  }
  // Towns named in the text ("Blumenau e Pomerode", 27/12/2026): each gets a day in the middle, after the requests are
  // placed. Our own classics give way; without a car, only within the usual reach. What does not fit is said by asked.ts.
  const townDays = new Set<number>();
  if (!pins.length) {
    for (const town of t.cidades) {
      const known = town === D.destination.id ? D.destination.shortName : Object.values(D.destination.regions).find((r) => r.town && townId(r.town) === town)?.town;
      if (!known || regions.some((id) => townOfRegion(id) === town)) continue;
      const region = regionOfTown(town);
      const reachable = region !== null && (fitsCar || haversineKm(D.destination.regions[region]!.center, base.geo) <= NO_CAR_DAY_KM);
      const placed = (i: number) => [...anchorAt].filter(([key]) => Number(key.split("|")[0]) === i);
      const free = regions
        .map((_, i) => i)
        .filter((i) => i > 0 && i < regions.length - 1 && i !== parkDay && !lightSet.has(i) && !placed(i).some(([, id]) => requestedIds.has(id) && !highlightIds.has(id)))
        .filter((i) => {
          // Never the only day of another town they named.
          const own = townOfRegion(regions[i]!);
          return !t.cidades.includes(own) || regions.filter((id) => townOfRegion(id) === own).length > 1;
        });
      const day = [...free].sort((i, j) => placed(i).length - placed(j).length || Number(regions[j] === baseRegion) - Number(regions[i] === baseRegion))[0];
      if (region && reachable && day !== undefined) {
        for (const [key] of placed(day)) anchorAt.delete(key);
        regions[day] = region;
        townDays.add(day);
      }
    }
  }
  /** Requests are reserved for their own slot, so no other slot takes them first. */
  const anchored = new Set(anchorAt.values());

  const ctxs: DayCtx[] = [];
  let roadTipShown = false;
  /** Sea safety for families: said once, on the first day with a beach (legal review of 01/12/2026). */
  let seaTipShown = false;
  /** The previous day's rain plan, so a reused indoor spot never comes on two days in a row. */
  let lastRain: string | null = null;
  /** Bars already suggested in the "esticar a noite" tip: a different one each night. */
  const barsTipped = new Set<string>();
  /** Beach slots so far: with a cold sea (< 20 °C) one is enough, the rest go to sights (travel-critic, 02/12/2026). */
  let trailDone = false;
  let westBeachDone = false;
  let clubLastNight = false;
  let beachStops = 0;
  // Cold sea: one beach day, unless the beach is what they came for (a surfer in June got a single beach in five days; simulated users, 27/12/2026).
  const coldBeachCap = (has(t.lugares, "beach_lively") || has(t.lugares, "beach_quiet")) && !hasSmallKids(t) && t.idosos === 0 ? Math.ceil(dates.length / 2) : 1;
  let easyTreat = false;
  /** Short programs by the lunch for an afternoon nobody planned; free ones only when money is short. */
  const easySpecs = (role: "culture" | "treat", ctx: DayCtx, lunch: LatLng): Spec[] =>
    specFor(role, "afternoon", ctx, lunch).map((sp) => ({
      ...sp,
      near: lunch,
      maxKm: Math.min(sp.maxKm, FREE_AFTERNOON_KM),
      score: (p: Candidate) => {
        if (haversineKm(lunch, p.geo) > FREE_AFTERNOON_KM || isSunsetSpot(p) || p.id === "rampa-parapente" || draftDuration(D.drafts.get(p.id), 90) > EASY_PROGRAM_MINUTES) return null;
        if (role === "culture" && (tightBudget || t.gratis === "free" || version.category === "mochileiro") && placePrice(p, version.category).kind !== "free") return null;
        return sp.score(p);
      },
    }));
  const days: Day[] = dates.map((date, index) => {
    dayNow = index;
    const region = regions[index]!;
    const weekdayIndex = new Date(`${date}T12:00:00Z`).getUTCDay();
    const sunset = sunsetLocal(date, base.geo.lat, base.geo.lng);
    let slots = daySlots(index, toMinutes(sunset));
    const ctx: DayCtx = { nearby: [region, ...neighborsOf(region)], region, date, weekday: weekdayIndex, sunsetMin: toMinutes(sunset), first: index === 0, last: index > 0 && index === dates.length - 1 && version.arrival.mode !== "local", light: lightSet.has(index), town: townDays.has(index) };
    ctxs.push(ctx);
    // Tickets: day 1 starts after landing, the transfer and check-in; the last day ends in time to leave.
    const dayPins = pins[index]?.stops.length === slots.length ? pins[index] : undefined;
    const stops: Stop[] = [];
    // Every day starts at the lodging, so the first stop is weighed by the distance from it
    // (without this, a day could open 80 min away when its own region ran out of beaches).
    let last: LatLng | null = base.geo;

    const free: Slot[] = [];
    const add = (slot: Slot, role: Role, place: Candidate | null, notes: string[] = [], pinned = false) => {
      if (!place) return;
      used.add(place.id);
      closeVisit(place.id);
      const family = slot === "lunch" || slot === "dinner" ? cuisineFamily(place.tags.cuisine) : null;
      if ((slot === "lunch" || slot === "dinner") && localFactsOf(D.destination.id as DestinationId).signatureCuisine?.test(place.tags.cuisine ?? "")) signatureMeals++;
      if (family) cuisineUses.set(family, (cuisineUses.get(family) ?? 0) + 1);
      // The taste the traveler gave: say it on the dinner that follows it, or once that none is near.
      let liked: Cuisine | undefined;
      if (role === "meal" && likedOpen(slot) && !pinned) {
        liked = t.cozinha.find((kind) => cuisineIs(place!, kind));
        const anyNear = () => (D.places.restaurant ?? []).some((r) => t.cozinha.some((kind) => cuisineIs(r, kind)) && haversineKm(r.geo, place!.geo) <= 6);
        if (liked) likedDays.add(index);
        else if (!cuisineMissNoted && !anyNear()) {
          notes = [...notes, X.notes.noCuisineNear(X.cuisinePref[t.cozinha[0]!])];
          cuisineMissNoted = true;
        }
      }
      // A stroll shows as "Passeio por <bairro>" in the trip's language.
      if (isStroll(place)) place = { ...place, name: strollName(L, place.name, D.destination.shortName) };
      const from = last ?? base.geo;
      const moved = travel(from, place.geo, month, guided(place) ? "rental_car" : version.local);
      if (guided(place)) notes = [...notes, X.notes.guided];
      // Rural lodging: the nearest reviewed dinner may be in town, a mountain drive in the dark both ways.
      if (slot === "dinner" && mountain && haversineKm(base.geo, place.geo) > FAR_DINNER_KM) notes = [...notes, X.notes.farDinner];
      if (pinned && moved && moved.minutes > LONG_HOP_MINUTES) notes = [...notes, X.notes.hop(moved.minutes)];
      // Reached only by boat or trail: the road time stops at the pier or the trailhead (PDF review, 07/12/2026: Saquinho "~15 min").
      if (localFactsOf(D.destination.id as DestinationId).beachAccess[place.id] || isBoatOnly(place.geo)) notes = [...notes, X.notes.accessCrossing];
      // A tasting on a car trip: whoever drives does not drink (Lei Seca: zero tolerance). PDF review, 07/12/2026.
      if ((role === "winery" || role === "brewery") && (version.local === "rental_car" || version.local === "own_car")) notes = [...notes, X.notes.driver];
      // No diet or access data for almost every place: said on the stop, not only at the top (simulated users, 27/12/2026).
      if (role === "meal" && dietAsk) notes = [...notes, dietAsk];
      if (t.mobilidade) notes = [...notes, place.kind === "beach" ? X.notes.checkBeachAccess : X.notes.checkAccess];
      if (t.pet && place.kind !== "beach" && !isStroll(place)) notes = [...notes, X.notes.checkPet];
      if (t.pet && place.kind === "beach" && DOG_FREE_SAND.includes(D.destination.id)) notes = [...notes, X.notes.noDogsOnSand];
      if (slot === "night" && place.tags["roteirosc:experience"] === "nightclub") notes = [...notes, place.tags["roteirosc:months"] ? X.notes.clubSeason : isClubNight(date) ? X.notes.clubRide : X.notes.clubWeekday];
      // "Trilha A–B" ends somewhere else: the car stays at the start (simulated users, 27/12/2026).
      if (role === "trail" && /–/.test(place.name)) notes = [...notes, X.notes.oneWayTrail];
      if (slot === "night" && place.kind === "bar" && place.tags["roteirosc:experience"] !== "nightclub" && (version.local === "rental_car" || version.local === "own_car")) notes = [...notes, X.notes.barRide];
      const tour = tourOf(place);
      // An island we already had carries its own warning (notices.ts): the general one would say it twice.
      if (tour && isTour(place)) notes = [...notes, X.notes.tour[tour]];
      if (place.tags["roteirosc:height"]) notes = [...notes, X.notes.minHeight(place.tags["roteirosc:height"])];
      stops.push({
        slot, role, place: localName(place), why: withDraftWhy(place, whyFor(role, slot, place, ctx, last, stops.at(-1)?.slot ?? null)), description: draftDescriptionOf(place.id), travel: travel(from, place.geo, month, version.local), from,
        start: "", end: "", hoursNote: "", closedAtStart: false, alternatives: [], swapTo: null, notes,
        ...(isRequest(place.id) ? { requested: true, why: [W.requested(regionLabel(place.region ?? region)), ...withDraftWhy(place, whyFor(role, slot, place, ctx, last, stops.at(-1)?.slot ?? null))].slice(0, 4) } : {}),
      });
      if (liked) {
        const added = stops.at(-1)!;
        // "Vocês pediram japonês" says it; "Cozinha: japonesa" would repeat it.
        const kindPrefix = X.why.cuisine("");
        added.why = [X.why.cuisineAsked(X.cuisinePref[liked]), ...added.why.filter((w) => !w.startsWith(kindPrefix))].slice(0, 4);
      }
      last = place.geo;
    };

    const dayAnchor = slots
      .map((slot) => byId.get(anchorAt.get(slotKey(index, slot)) ?? ""))
      .find((p) => p !== undefined && !experienceIds.has(p.id) && p.region === region && region !== baseRegion && haversineKm(p.geo, base.geo) > CAFE_DAY_KM);
    slots.forEach((slot, slotIndex) => {
      const pinnedId = dayPins?.stops[slotIndex];
      if (pinnedId === FREE_SLOT) return void free.push(slot);
      if (pinnedId === GAP_SLOT) return;
      const pinnedPlace = pinnedId ? byId.get(pinnedId) : undefined;
      const pinnedRole = pinnedPlace ? roleFor(slot, pinnedPlace) : null;
      const parkHere = index === parkDay && slot === "morning" && anchoredPark !== null && !used.has(anchoredPark) && (!pinnedId || pinnedId === anchoredPark);
      if (!parkHere && pinnedPlace && pinnedRole && !used.has(pinnedPlace.id)) return add(slot, pinnedRole, pinnedPlace, pinnedNotes(slot, pinnedRole, pinnedPlace, ctx, last), true);
      if (parkHere && anchoredPark) {
        const park = byId.get(anchoredPark)!;
        add(slot, "culture", park);
        const stop = stops[stops.length - 1]!;
        stop.fullDay = true;
        const trip = dayTripOf(anchoredPark);
        const lead = trip ? W.dayTrip(trip.town, tripMinutes(trip, baseRegion)) : wholeDayTour(park) ? W.tourDay : W.parkDay;
        stop.why = [lead, ...stop.why.filter((w) => w !== lead)].slice(0, 4);
        // One drive time on the card: the curated one, not the straight-line estimate of `travel` ("~45 min" next to "~65 min").
        if (trip && stop.travel) stop.travel = { ...stop.travel, minutes: tripMinutes(trip, baseRegion) };
        if (t.quero.includes(anchoredPark)) stop.requested = true;
        last = base.geo; // after a day in the park, dinner near the lodging (never on the park's side of the BR-101)
        return;
      }
      const anchorPlace = byId.get(anchorAt.get(slotKey(index, slot)) ?? "");
      const anchorRole = anchorPlace ? roleFor(slot, anchorPlace) : null;
      // A request keeps only what matters: a profile/access conflict said plainly (kept because they asked), never "outside our suggestions".
      if (anchorPlace && anchorRole && !used.has(anchorPlace.id)) {
        const draft = D.drafts.get(anchorPlace.id);
        const blocked = draft ? draftBlocks(t, draft, fitCtx) : null;
        if (highlightIds.has(anchorPlace.id)) {
          // A classic: a normal stop, with its curated warning (road works, fog) when there is one.
          const note = D.destination.highlights?.find((h) => h.place === anchorPlace.id)?.note;
          return add(slot, anchorRole, anchorPlace, note ? [note[L]] : []);
        }
        return add(slot, anchorRole, anchorPlace, blocked ? [X.notes.requestedBlocked(blocked)] : [], true);
      }

      // The first stop of a day set around a classic in another town (Pomerode from Blumenau) is looked for over there.
      const here = stops.length === 0 && dayAnchor ? dayAnchor.geo : last;
      if (ctx.last && roadHome && (slot === "morning" || slot === "afternoon")) {
        strictRoadDay = true;
        const beach = D.destination.kind === "beach" ? pick(specFor("beach", slot, ctx, base.geo), taken) : null;
        const sight = beach ?? pick(specFor("culture", slot, ctx, base.geo), taken);
        strictRoadDay = false;
        if (sight) return add(slot, roleFor(slot, sight) ?? "culture", sight);
        const stroll = D.strolls.get(`${STROLL_PREFIX}${baseNeighborhood}`);
        if (stroll && !taken(stroll.id)) return add(slot, "culture", stroll);
      }
      const theme = themeOf(index);
      if (theme && slot === "afternoon" && t.ritmo !== "relaxed") {
        // A program of half a day or more in the morning (Anhatomirim) already fills it.
        if (stops.some((s) => s.slot === "morning" && draftDuration(D.drafts.get(s.place.id), 0) >= 240)) return;
        if (theme !== "easy") return add(slot, theme, pick(specFor(theme, slot, ctx, here), taken));
        const lunchAt = stops.find((s) => s.slot === "lunch")?.place.geo;
        const sight = lunchAt ? pick(easySpecs("culture", ctx, lunchAt), taken) : null;
        if (sight) return add(slot, "culture", sight);
        // One coffee or ice cream stop per trip is a treat; every afternoon it would be filler.
        const treat = lunchAt && !easyTreat ? pick(easySpecs("treat", ctx, lunchAt), taken) : null;
        if (treat) easyTreat = true;
        return add(slot, "treat", treat);
      }
      if (theme === "culture" && slot === "morning" && t.ritmo === "relaxed" && index % 2 === 1) {
        const sight = pick(specFor("culture", slot, ctx, here), taken);
        if (sight) return add(slot, "culture", sight);
      }
      if (slot === "morning" || slot === "afternoon") {
        // Never on the way home (simulated users, 27/12/2026): the even mornings catch up when no trail came in yet.
        const wantTrail = !ctx.last && trailAllowed(t) && slot === "morning" && (index % 2 === 1 || (index > 0 && !trailDone));
        const trail = wantTrail ? pick(specFor("trail", slot, ctx, here), taken) : null;
        if (trail) {
          trailDone = true;
          return add(slot, "trail", trail);
        }
        // "Grátis primeiro": the afternoon is not forced into a (usually paid) attraction; beaches and viewpoints come first.
        const wantCulture = t.gratis !== "free" && version.category !== "mochileiro" && slot === "afternoon" && (has(t.lugares, "culture") || region === "centro");
        const attraction = wantCulture ? pick(specFor("culture", slot, ctx, here), taken) : null;
        if (attraction) return add(slot, "culture", attraction);
        const seaTemp = D.climate.find((c) => c.region === region && c.month === month)?.sea_temp_c;
        if (seaTemp != null && seaTemp < 20 && beachStops >= coldBeachCap) {
          const sight = pick(specFor("culture", slot, ctx, here), taken);
          if (sight) return add(slot, "culture", sight);
        }
        // The dog may not step on the sand (Floripa): after the first beach, a trail or an open-air sight goes first (simulated users, 27/12/2026).
        if (t.pet && beachStops > 0 && DOG_FREE_SAND.includes(D.destination.id)) {
          const outdoors = (specs: Spec[]) => specs.map((sp) => ({ ...sp, score: (p: Candidate) => (isIndoor(p) ? null : sp.score(p)) }));
          const walk = (slot === "morning" && !ctx.last && trailAllowed(t) ? pick(specFor("trail", slot, ctx, here), taken) : null) ?? pick(outdoors(specFor("culture", slot, ctx, here)), taken);
          if (walk) return add(slot, walk.kind === "trail" ? "trail" : "culture", walk);
        }
        const beach = pick(specFor("beach", slot, ctx, here), taken);
        if (beach) {
          beachStops++;
          return add(slot, "beach", beach);
        }
        // No beach (mountains) or none left nearby: an attraction (waterfall, viewpoint, museum), then a trail.
        const sight = pick(specFor("culture", slot, ctx, here), taken);
        if (sight) return add(slot, "culture", sight);
        return add(slot, "trail", trailAllowed(t) ? pick(specFor("trail", slot, ctx, here), taken) : null);
      }
      const role: Role = slot === "lunch" || slot === "dinner" ? "meal" : slot === "sunset" ? "sunset" : "night";
      // Lunch on the way to the classic of the afternoon (Vila Germânica), not back across town.
      const beforeAfternoon = slot === "lunch" ? (byId.get(anchorAt.get(slotKey(index, "afternoon")) ?? "")?.geo ?? null) : null;
      // Hours between the last visit and dinner (Pomerode at 16h, dinner at 20h30, lodging 30 km away): home first.
      // After a sunset or a full-day park they go straight to dinner. Kept in `ctx`, so "Trocar" looks in the same place.
      if (slot === "dinner") ctx.homeFirst = stops.length > 0 && !stops.some((s) => s.slot === "sunset" || s.fullDay);
      // Asked for the sunset: from the 2nd day on, one of them is on the sand of a beach facing west, not only viewpoints.
      const westBeach = role === "sunset" && index > 0 && !westBeachDone && t.noite.includes("sunset_drinks") ? pick(specFor(role, slot, ctx, here).slice(1), taken) : null;
      if (westBeach) westBeachDone = true;
      // The short program of the afternoon never costs the sunset: what is not near it may still be near the lunch.
      const lunchGeo = role === "sunset" && theme === "easy" ? stops.find((s) => s.slot === "lunch")?.place.geo : undefined;
      add(slot, role, westBeach ?? widening(role, () => pick(specFor(role, slot, ctx, here), taken, beforeAfternoon), (p) => p === null) ?? (lunchGeo ? pick(specFor(role, slot, ctx, lunchGeo), taken) : null));
    });

    // Nothing good by the lunch: the afternoon stays free, as it was, instead of an empty slot.
    if (!dayPins && themeOf(index) === "easy" && !free.includes("afternoon") && !stops.some((s) => s.slot === "afternoon")) slots = slots.filter((x) => x !== "afternoon");

    // Suggested schedule: each stop starts at its anchor or when the traveler gets there, whichever is later.
    let clockMin: number | null = null;
    let leaveAt: string | null = null;
    for (const stop of stops) {
      // Summer trails start early: strong sun from mid-morning, and the trail is emptier.
      const summerKids = stop.role === "beach" && (hasSmallKids(t) || t.gest) && strongSun(month) && D.destination.kind === "beach";
      // Mountain winter: fog and frost on the heights in the morning (views from ~10h); restaurants close early, dinner ~19h.
      const mountainWinter = D.destination.kind === "mountain" && [6, 7, 8].includes(month);
      const heights = stop.slot === "morning" && (isViewpoint(stop.place) || stop.place.tags.natural === "peak");
      const trip = stop.fullDay ? dayTripOf(stop.place.id) : undefined;
      const seaTempHere = stop.role === "beach" ? D.climate.find((c) => c.region === stop.place.region && c.month === month)?.sea_temp_c : null;
      const coldBeach = seaTempHere != null && seaTempHere < 20;
      const anchor =
        clubLastNight && stop.slot === "morning" && !stop.fullDay
          ? Math.max(AFTER_CLUB_START, anchorOf(t, stop.slot, ctx.sunsetMin))
          : stop.fullDay
          ? trip ? 8 * 60 + tripMinutes(trip, baseRegion) : wholeDayTour(stop.place) ? (tourOf(stop.place) === "adventure" && isHighSeason(month) && D.destination.kind === "beach" ? 7 * 60 + 30 : 8 * 60 + 30) : 9 * 60 + 30 // a day trip: leave at 8h, there after the drive
          : mountainWinter && heights
          ? Math.max(anchorOf(t, stop.slot, ctx.sunsetMin), 10 * 60)
          : mountainWinter && stop.slot === "dinner"
            ? Math.max(19 * 60, ctx.sunsetMin + 60)
            : stop.role === "trail" && stop.slot === "morning" && isHighSeason(month) && D.destination.kind === "beach"
          ? Math.min(anchorOf(t, stop.slot, ctx.sunsetMin), 7 * 60 + 30)
          : summerKids
            ? stop.slot === "morning" ? 8 * 60 : 15 * 60 + 30 // strong sun 10h–15h: beach early and late
            : stop.role === "teatime"
              ? Math.max(anchorOf(t, stop.slot, ctx.sunsetMin), 15 * 60 + 30) // the colonial café is a late-afternoon table
              : anchorOf(t, stop.slot, ctx.sunsetMin);
      const earlyLunch = ctx.last && roadHome && stop.slot === "lunch" && t.horario !== "late";
      const arrive: number | null = clockMin === null ? null : clockMin + (stop.travel?.minutes ?? 0);
      // A colonial café is a meal: dinner an hour later was too soon (simulated users, 27/12/2026).
      const cafe = stop.slot === "dinner" ? stops.find((s) => s.role === "teatime" && s.end) : undefined;
      const hungryAt = cafe ? Math.min(20 * 60, toMinutes(cafe.end) + AFTER_CAFE_MINUTES) : 0;
      const departs = stop.place.tags["roteirosc:from"] ? toMinutes(stop.place.tags["roteirosc:from"]) : 0;
      const startMin: number = departs && stop.slot === "morning" ? Math.max(departs, anchor, arrive ?? 0) : arrive === null ? anchor : Math.max(earlyLunch ? 12 * 60 : anchor, arrive, hungryAt);
      if (clockMin === null) leaveAt = clock(startMin - (stop.travel?.minutes ?? 0));
      const endMin: number =
        stop.fullDay
          ? trip ? 15 * 60 + 30 : wholeDayTour(stop.place) ? startMin + D.drafts.get(stop.place.id)!.duration_minutes.typical : 17 * 60 // a day trip: head back mid-afternoon, on the road with daylight
          : stop.role === "sunset" ? Math.max(startMin + 30, ctx.sunsetMin + 20) : summerKids && stop.slot === "morning" ? startMin + 150 : startMin + (stop.role === "tour" || tourOf(stop.place) === "boat" ? (D.drafts.get(stop.place.id)?.duration_minutes.typical ?? durationOf(stop.role, stop.slot)) : stop.role === "meal" || stop.role === "night" || stop.role === "teatime" ? durationOf(stop.role, stop.slot) : draftDuration(D.drafts.get(stop.place.id), durationOf(stop.role, stop.slot)));
      const shortProgram = ctx.last && roadHome && stop.slot === "morning" && !stop.requested;
      const roadDayEnd = Math.min(endMin, shortProgram ? startMin + ROAD_DAY_PROGRAM_MINUTES : endMin, coldBeach ? startMin + COLD_BEACH_MINUTES : endMin, clubLastNight && stop.slot === "morning" && !stop.fullDay ? 13 * 60 : endMin);
      let open = OUTDOORS(stop.place) ? null : isOpenAt(hoursOf(stop.place), weekdayIndex, startMin);
      // Open at the start but closing before the end (PDF review, 07/12/2026: dinner 20h–21h30 at a place closing at 21h):
      // the stop ends at closing time when 45 min or more are left; otherwise it is flagged like a closed place.
      let endAt = roadDayEnd;
      if (open === true && isOpenAt(hoursOf(stop.place), weekdayIndex, roadDayEnd - 1) === false) {
        let close = roadDayEnd - 15;
        while (close > startMin && isOpenAt(hoursOf(stop.place), weekdayIndex, close - 1) === false) close -= 15;
        if (close - startMin >= 45) endAt = close;
        else open = false;
      }
      // "Volte antes de escurecer" only when the trail ends within 2 h of sunset, not on a morning walk back by 11h.
      const note = stop.place.kind === "trail" && endAt < ctx.sunsetMin - 120 ? "" : hoursNote(stop.place, open);
      Object.assign(stop, { start: clock(startMin), end: clock(endAt), hoursNote: note, closedAtStart: open === false });
      clockMin = endAt;
    }

    clubLastNight = stops.some((s) => s.place.tags["roteirosc:experience"] === "nightclub");
    const pinnedRain = pins[index]?.rain ? byId.get(pins[index]!.rain!) : undefined;
    // A day of meals only (arrival at night, departure after lunch) has nothing for rain to cancel.
    const outdoorDay = stops.some((s) => s.role !== "meal" && s.role !== "night");
    // Few indoor spots (Balneário has two): a spot can come back on a later day, never on the next one.
    const repeated = (id: string) => id === lastRain || pinned.has(id) || stops.some((s) => s.place.id === id);
    const rainPlan = !outdoorDay
      ? null
      : pinnedRain && (isRainSpot(pinnedRain) || isRainCafe(pinnedRain)) && !used.has(pinnedRain.id)
        ? pinnedRain
        : (pick(rainSpec(ctx, stops, false), taken) ?? pick(rainDrive(ctx), taken) ?? pick(rainCafeSpec(ctx, stops), taken) ?? pick(rainSpec(ctx, stops, false), repeated) ?? pick(rainSpec(ctx, stops, true), taken) ?? pick(rainSpec(ctx, stops, true), repeated));
    const rainFarKm = rainPlan && rainNear(stops).every((from) => haversineKm(from, rainPlan.geo) > RAIN_KM) ? Math.round(haversineKm(base.geo, rainPlan.geo) * 1.3) : null;
    if (rainPlan) {
      used.add(rainPlan.id);
      closeVisit(rainPlan.id);
    }
    lastRain = rainPlan?.id ?? null;
    const tips: string[] = [];
    if (outdoorDay && !rainPlan && !rainlessSaid) {
      rainlessSaid = true;
      tips.push(X.tips.noRainPlan);
    }
    // "Evitar" a kind of food: the tag is missing on most restaurants, so said once and never as a promise.
    if (index === 0 && t.semcozinha.length) tips.push(X.tips.checkMenu);
    if (index === 0 && t.gest) tips.push(urgent(X.tips.pregnantFood));
    // SC-401 is the road to the north of the island (spec: ~60k vehicles/day, up to 90k in season).
    // Said once, on the first day it applies: repeated every day it pushed each day's stops down.
    // Only on a day out (a beach or a tour in the north): an arrival with dinner only is not a beach rush hour.
    if (!roadTipShown && outdoorDay && D.destination.id === "florianopolis" && baseRegion !== "norte" && isHighSeason(month) && stops.some((st) => st.place.region === "norte" && st.role !== "meal" && st.role !== "night")) {
      tips.push(X.tips.sc401);
      roadTipShown = true;
    }
    if (stops.some((s) => s.slot === "sunset")) tips.push(pleasant(X.tips.sunset(sunset)));
    const proposalSpot = t.ocasiao === "proposal" && index === proposalDay(dates.length) ? stops.find((s) => s.slot === "sunset") : undefined;
    if (proposalSpot) {
      proposalSpot.why = [W.proposal, ...proposalSpot.why].slice(0, 4);
      const proposalDinner = stops.find((s) => s.slot === "dinner");
      tips.push(X.tips.proposal(sunset, proposalDinner ? proposalDinner.place.name : null));
    }
    const fullDayStop = stops.find((s) => s.fullDay);
    const fullDayTrip = fullDayStop ? dayTripOf(fullDayStop.place.id) : undefined;
    if (fullDayTrip) tips.push(fullDayTrip.tip[L]);
    else if (fullDayStop && wholeDayTour(fullDayStop.place)) tips.push(X.tips.tourDay);
    else if (fullDayStop) {
      tips.push(X.tips.parkDay);
      if (version.local !== "rental_car" && version.local !== "own_car") tips.push(X.tips.parkNoCar);
    }
    // The sun break also for a pregnant traveler (travel-critic, 07/12/2026).
    // Only when the day has a morning beach: "praia cedo" on a day that starts at 13h contradicted it (persona eval, 07/12/2026).
    if (strongSun(month) && D.destination.kind === "beach" && (hasSmallKids(t) || t.gest || t.idosos > 0) && stops.some((s) => s.role === "beach" && s.slot === "morning")) {
      tips.push(X.tips.kidsSun);
    }
    if (!seaTipShown && t.criancas.some((age) => age < 13) && stops.some((s) => s.place.kind === "beach")) {
      tips.push(urgent(X.tips.kidsSea));
      seaTipShown = true;
    }
    if (isHighSeason(month) && D.destination.kind === "beach" && stops.some((s) => s.role === "trail")) tips.push(X.tips.trailSummer);
    if (D.destination.kind === "mountain" && [6, 7, 8].includes(month)) tips.push(urgent(X.tips.mountainCold));
    if (ctx.last && roadHome && stops.length) {
      // Leaving after lunch, they get home late at night: say when, and how to change it (travel-critic, 13/12/2026).
      const home = toMinutes(stops.at(-1)!.end) + 45 + doorToDoor;
      tips.push(urgent(X.tips.roadDay(Math.round(doorToDoor / 60)) + (home >= 21 * 60 && t.volta === "any" ? X.tips.roadLate(home >= 24 * 60) : "")));
    }
    if (ctx.last && version.arrival.mode === "bus" && !ticket.parte && doorToDoor >= DRIVING_DAY_HOURS * 60) tips.push(X.tips.busDay(Math.round(doorToDoor / 60)));
    const wantsNight = !noAlcohol && (t.noite.includes("live_music") || t.noite.includes("party"));
    const dinner = stops.find((s) => s.slot === "dinner");
    if (wantsNight && t.ritmo !== "intense" && dinner) {
      const bar = pick(specFor("night", "night", ctx, dinner.place.geo), (id) => taken(id) || barsTipped.has(id));
      if (bar) barsTipped.add(bar.id);
      if (bar) tips.push(pleasant(X.tips.nightOut(bar.name, roadBetween(dinner.place.geo, bar.geo))));
    }

    // "Pôr do sol com drink" asked: the sunset alone is half of it (simulated users, 27/12/2026). The bar nearest to the viewpoint, once each.
    const dusk = !noAlcohol && !t.gest && t.noite.includes("sunset_drinks") ? stops.find((s) => s.slot === "sunset") : undefined;
    const drinks = dusk && pick(specFor("night", "night", ctx, dusk.place.geo), (id) => taken(id) || barsTipped.has(id) || haversineKm(dusk.place.geo, byId.get(id)?.geo ?? dusk.place.geo) > DRINKS_KM);
    if (dusk && drinks) {
      barsTipped.add(drinks.id);
      tips.push(pleasant(X.tips.sunsetDrinks(drinks.name, haversineKm(dusk.place.geo, drinks.geo))));
    }

    const mainStop = stops.find((st) => st.place.kind !== "restaurant" && st.place.kind !== "bar") ?? stops[0];
    // The day's title is its main program, never a restaurant or bar (PDF review, 07/12/2026: "Dia 3: Montês").
    const titleStop = stops.find((s) => s.place.kind === "beach" || s.place.kind === "trail") ?? (mainStop && mainStop.place.kind !== "restaurant" && mainStop.place.kind !== "bar" ? mainStop : null);
    const shownRegion = mainStop?.place.region ?? region;
    const dayClimate = D.climate.find((c) => c.region === shownRegion && c.month === Number(date.slice(5, 7)));
    if (dayClimate?.sea_temp_c != null && dayClimate.sea_temp_c < 20 && stops.some((s) => s.place.kind === "beach")) {
      tips.push(X.tips.coldSea(Math.round(dayClimate.sea_temp_c), hasSmallKids(t)));
    }
    return {
      number: index + 1,
      date,
      weekday: X.weekdays[weekdayIndex]!,
      region: shownRegion,
      title: index === 0 && version.arrival.mode !== "local" ? X.day.arrival(regionLabel(shownRegion)) : ctx.last && !stops.length && !free.length && version.arrival.mode !== "local" ? X.day.back : titleStop ? `${titleStop.place.name}` : regionLabel(shownRegion),
      slots,
      free,
      stops,
      leaveAt,
      rainPlan,
      rainFarKm,
      rainSwapTo: null,
      rainChance: dayClimate?.rain_chance_by_day[Number(date.slice(8, 10)) - 1] ?? null,
      sunset,
      tips,
      mustRead: 0,
      idea: null,
      ...(lightDays(t, dates.length).has(index) && index !== parkDay ? { light: true } : {}),
    };
  });

  // The empty afternoon is on purpose (rest, a slow pace): one program nearby, a tap away, for who wants more. Chosen
  // with every day ready: before, an idea could be the next day's waterfall (review, 28/12/2026).
  days.forEach((day, index) => {
    const lunch = day.stops.find((s) => s.slot === "lunch");
    const after = lunch && day.stops[day.stops.indexOf(lunch) + 1];
    if (!lunch || !after || after.slot === "afternoon" || day.free.includes("afternoon") || toMinutes(after.start) - toMinutes(lunch.end) < FREE_AFTERNOON_MINUTES) return;
    const ctx = ctxs[index]!;
    const skip = (id: string) => taken(id) || afternoonsTipped.has(id);
    // Ice cream four afternoons running, one of them 6 km away, is not a program (simulated users, 28/12/2026).
    const farther = (km: number) => (id: string) => roadBetween(lunch.place.geo, byId.get(id)!.geo) > km;
    const [tooFar, notWorthIt] = [farther(IDEA_KM), farther(IDEA_TREAT_KM)];
    const extra =
      pick(easySpecs("culture", ctx, lunch.place.geo), (id) => skip(id) || tooFar(id)) ??
      pick(easySpecs("treat", ctx, lunch.place.geo), (id) => skip(id) || notWorthIt(id) || afternoonsTipped.has(byId.get(id)!.kind));
    if (!extra) return;
    afternoonsTipped.add(extra.id);
    afternoonsTipped.add(extra.kind);
    day.idea = {
      id: extra.id,
      name: localName(extra).name,
      kind: kindLabelOf(extra, L).toLowerCase(),
      km: roadBetween(lunch.place.geo, extra.geo),
      note: t.mobilidade ? X.notes.checkAccess : t.pet ? X.notes.checkPet : null,
    };
  });

  /**
   * "Trocar" cycles through a fixed list per stop (spec: the top options of each slot): the best
   * places for that role and slot, not used anywhere else, close to both neighbors. The list does
   * not depend on which option is showing, so after the last one the traveler is back at the first.
   */
  const cycle = (options: Candidate[], current: string): string | null => {
    const ids = options.map((p) => p.id);
    if (!ids.includes(current)) ids.unshift(current);
    return ids.length > 1 ? ids[(ids.indexOf(current) + 1) % ids.length]! : null;
  };
  /**
   * A brewery, a winery, a colonial café or an ice cream is one way to spend an afternoon, so "Trocar" also offers the
   * others (tech lead, 13/12/2026: who does not drink only got another brewery): a sweet stop, a sight or a beach
   * nearby, and the same kind last.
   */
  const mixedSwap = (stop: Stop, ctx: DayCtx, next: LatLng | null, elsewhere: (id: string) => boolean): Candidate[] => {
    const of = (role: Role, n: number) => rank(specFor(role, "afternoon", ctx, stop.from), (id) => elsewhere(id) || id === stop.place.id, next, n).filter((p) => haversineKm(stop.from, p.geo) <= MIXED_SWAP_KM);
    const treats = of("treat", 2);
    const beachDay = D.destination.kind === "beach" && (month >= 11 || month <= 3);
    const programs = beachDay ? [...of("beach", 1), ...of("culture", 1)] : of("culture", 2);
    const same = stop.role === "treat" ? [] : of(stop.role, 1);
    const list = [...(stop.role === "teatime" ? same : []), ...treats.slice(0, 1), ...programs.slice(0, 1), ...(stop.role === "teatime" ? [] : same), ...treats.slice(1), ...programs.slice(1)];
    return [stop.place, ...[...new Map(list.map((p) => [p.id, p])).values()].slice(0, SWAP_OPTIONS - 1)];
  };
  days.forEach((day, i) => {
    const ctx = ctxs[i]!;
    day.stops.forEach((stop, k) => {
      const next = day.stops[k + 1]?.place.geo ?? null;
      const prev = stop.from;
      const elsewhere = (id: string) => id !== stop.place.id && used.has(id);
      const options = MIXED_SWAP.has(stop.role)
        ? mixedSwap(stop, ctx, next, elsewhere)
        : widening(stop.role, () => rank(specFor(stop.role, stop.slot, ctx, prev), elsewhere, next, SWAP_OPTIONS), (list) => list.length < 2);
      stop.alternatives = options.map((p) => p.id);
      stop.swapTo = cycle(options, stop.place.id);
    });
    if (day.rainPlan) {
      const current = day.rainPlan.id;
      day.rainSwapTo = cycle(rank([...rainSpec(ctx, day.stops, false), ...(isRainCafe(day.rainPlan) ? rainCafeSpec(ctx, day.stops) : []), ...(day.rainFarKm === null ? [] : rainSpec(ctx, day.stops, true))], (id) => id !== current && used.has(id), null, SWAP_OPTIONS), current);
    }
  });

  if ((t.restricoes.includes("vegetarian") || t.restricoes.includes("vegan")) && !days.some((d) => d.stops.some((s) => s.why.some((w) => w.includes("vegetarian"))))) {
    warnings.push(X.warnings.vegetarian);
  }
  if (t.restricoes.includes("lactose_free")) warnings.unshift(X.warnings.lactose);
  // Cross-contamination makes a celiac ill: the first thing to read, not a footnote.
  if (t.restricoes.includes("gluten_free")) warnings.unshift(X.warnings.gluten);

  const lodgingTypes: Record<Category, string[]> = { mochileiro: ["hostel", "camp_site"], economico: ["hostel", "guest_house", "camp_site"], conforto: ["guest_house", "hotel", "apartment", "chalet"], luxo: ["hotel"] };
  // Mapped examples in steps (04/12/2026: Taquaras has pousadas, but OSM maps only one hotel there):
  // the base neighborhood, then its region, then the neighbor regions. The search link covers the rest.
  // Overture examples (name states the type) come after OSM and never stand for luxo.
  const ofCategory = (p: Candidate) => lodgingTypes[version.category].includes(p.tags.tourism ?? "") && !(p.source === "overture" && version.category === "luxo");
  // A house that says how many it sleeps (owner picks, 23/12/2026) is never shown to a bigger party.
  const party = travelerCount(t);
  // Overture and Foursquare examples come after the mapped ones; an owner pick stands on its OSM street, with them.
  const secondHand = (p: Candidate) => (p.source && p.source !== "owner" ? 1 : 0);
  const fits = (p: Candidate) => !p.tags.capacity || Number(p.tags.capacity) >= party;
  // Houses approved in "Cadastre seu negócio" come first (tech lead, 23/12/2026: a benefit for registering, never paid),
  // said on the screen; never past avoid, capacity, category or a boat-only place.
  const registered = (p: Candidate) => (p.tags["roteirosc:owner"] ? 1 : 0);
  const rankLodging = (list: Candidate[]) => list.filter((p) => !avoided(p) && !isBoatOnly(p.geo) && fits(p)).sort((a, b) => registered(b) - registered(a) || reputation(b) - reputation(a) || secondHand(a) - secondHand(b) || completeness(b) - completeness(a) || (a.id < b.id ? -1 : 1)).slice(0, 3);
  const steps: ((p: Candidate) => boolean)[] = [
    // A registered house of the base's region joins the base neighborhood's list (Sertãozinho for a Zimbros base).
    (p) => (version.baseId.startsWith("region:") ? p.region === version.region : p.neighborhood === version.baseId || (registered(p) === 1 && p.region === version.region)),
    (p) => p.region === version.region,
    (p) => neighborsOf(version.region).includes(p.region ?? ""),
  ];
  // Registered lodgings (tech lead, 24/12/2026): a card above the booking buttons, in the base's region or a short
  // drive from it; never past avoid, a boat-only place, capacity, category, a pet or a mobility need the owner did not
  // tick. Several fit: an order of their own for each trip (stable on reload), never by clicks or by who came first.
  const cards = ownLodging ? [] : registeredStays(t, version, versionBase.geo, (p) => !avoided(p) && !isBoatOnly(p.geo) && fits(p) && ofCategory(p));
  const shown = new Set(cards.map((r) => r.place.id));
  const lodging = steps.map((inArea) => rankLodging(D.places.lodging.filter((p) => inArea(p) && ofCategory(p) && !shown.has(p.id)))).find((l) => l.length) ?? [];
  if (!lodging.length) warnings.push(X.warnings.noLodging(categoryLabel(version.category, L), version.baseName));
  // Urubici without a car (50-profile eval, 04/12/2026): the trip is built, but it has to say how it works.
  if (D.destination.transport.car === "required" && (version.local === "public_transit" || version.local === "walk_bike" || version.local === "ride_hailing")) warnings.unshift(X.warnings.noCar(D.destination.shortName));
  // Bus to a car-only town with no transport answer: the car is an assumption, said up front (PDF review, 07/12/2026).
  else if (D.destination.transport.car === "required" && version.arrival.mode === "bus" && version.local === "rental_car" && (t.locomocao === "any" || t.locomocao === "unknown")) warnings.unshift(X.warnings.busNeedsCar(D.destination.shortName));
  // Peak week, long weekend or 12 June for two: said at the top, while there is still time to book.
  const busy = [...peaksOf(dates[0]!, dates.length, L), ...holidayNamesIn(dates, L), ...(party === 2 && !t.criancas.length && dates.some((d) => d.endsWith("-06-12")) ? [X.dates.valentines] : [])];
  if (busy.length) warnings.unshift(X.dates.datesCrowded([...new Set(busy)].join(X.and)));
  if (t.mobilidade) warnings.unshift(X.warnings.mobility);

  const sides = D.destination.windSides;
  const windNote =
    windFrom && sides
      ? X.notesTrip.wind(
          X.months[month - 1]!,
          X.wind[windFrom] ?? windFrom,
          SOUTHERLY.test(windFrom) ? { kind: "south", region: regionLabel(sides.southerly) } : NORTHERLY.test(windFrom) ? { kind: "north", region: regionLabel(sides.northerly) } : null,
        )
      : null;
  const seasonNote = isHighSeason(month)
    ? D.destination.kind === "mountain"
      ? X.notesTrip.mountainSeason
      : X.notesTrip.beachSeason
    : month === 7
      ? X.notesTrip.july
      : null;

  const arrival = arrivalLegs(t, version.arrival, base.geo, baseName, month, version.local);
  const lastStop = days[days.length - 1]?.stops.at(-1);
  // The way back starts where the last day ends, not at the lodging (Jurerê → airport is not Lagoa → airport).
  const departureLegsList = departureLegs(t, version.arrival, lastStop?.place.geo ?? base.geo, lastStop?.place.name ?? baseName, month, version.local);
  // With a ticket: leave so that the legs before the trip home (transfer, check-in) end at its time.
  // Without: an assumption shown as such, 45 min after the last stop (bags, check-out).
  const main = departureLegsList.findIndex((l) => l.kind === "flight" || l.kind === "bus" || l.kind === "car");
  const beforeMain = departureLegsList.slice(0, Math.max(0, main)).reduce((sum, l) => sum + l.minutes, 0);
  const departure = departureLegsList.length
    ? t.parte && version.arrival.mode !== "local"
      ? { leaveAt: timed.travel.back ? timed.travel.back.leave : clock(toMinutes(t.parte) - beforeMain), legs: departureLegsList, assumed: !ticket.parte }
      : assumedDeparture((lastStop ? toMinutes(lastStop.end) : 12 * 60) + 45, beforeMain, departureLegsList)
    : null;
  const placedIds = new Set(days.flatMap((d) => d.stops.filter((st) => st.requested).map((st) => st.place.id)));
  const unplaced = [...requestedIds]
    .filter((id) => !placedIds.has(id) && !highlightIds.has(id))
    .map((id) => byId.get(id)!)
    .map((p) => ({ id: p.id, name: isStroll(p) ? strollName(L, p.name, D.destination.shortName) : p.name }));
  const hasCarTrip = version.arrival.mode === "own_car" || version.local === "own_car" || version.local === "rental_car";
  const stopIds = new Set(days.flatMap((d) => d.stops.map((st) => st.place.id)));
  // A day tip repeated word for word on later days ("Frio de serra…", "Sol forte…") is said once, on its first day.
  const saidTips = new Set<string>();
  for (const d of days) {
    d.tips = d.tips.filter((tip) => !saidTips.has(tip));
    for (const tip of d.tips) saidTips.add(tip);
  }
  // One warning per subject (PDF review, 07/12/2026: the Corvo Branco road said three times on one stop): the place's
  // curated notes join into one line, and an older note about the same road (SC-370, BR-101…) gives way to it.
  const roadOf = (text: string) => text.match(/\b(?:SC|BR)-\d+/)?.[0] ?? null;
  // Only the first note shows on the card: what can spoil the visit comes before what is good to know.
  const minor = [X.notes.guided, X.notes.farDinner, X.notes.driver, X.notes.checkAccess, X.notes.checkBeachAccess, X.notes.checkPet, ...(dietAsk ? [dietAsk] : []), ...t.cozinha.map((kind) => X.notes.noCuisineNear(X.cuisinePref[kind]))];
  const weigh = (n: string) => minor.indexOf(n) + 1;
  for (const d of days)
    for (const st of d.stops) {
      const curated = placeNotes(st.place.id, { month, pet: t.pet, start: dates[0]!, tripPlaces: stopIds }, L);
      if (!curated.length) {
        st.notes = [...st.notes].sort((a, b) => weigh(a) - weigh(b));
        continue;
      }
      const roads = new Set(curated.map(roadOf).filter(Boolean));
      const petKnown = curated.some((n) => /\bpets?\b|cachorro|mascota|perro/i.test(n));
      st.notes = [...st.notes.filter((n) => !roads.has(roadOf(n)) && !(petKnown && n === X.notes.checkPet)), curated.join(" ")].sort((a, b) => weigh(a) - weigh(b));
    }
  const notices = tripNotices({ destino: D.destination.id, dates, hasCar: hasCarTrip, pet: t.pet, placeIds: stopIds }, L);
  void anchorUnplaced; // the final list also catches requests whose slot vanished (tickets) or were moved by hand
  // "Café perto da hospedagem" (tech lead, 06/12/2026): on day 1, the nearest café within a short walk of the
  // lodging (OSM or Overture confirmed by Foursquare: two sources, like the ice cream tip). Not a colonial café.
  const cafeNear = (D.places.restaurant ?? [])
    .filter((p) => isCafe(p) && !p.tags["roteirosc:experience"] && !avoided(p))
    .map((p) => ({ p, km: haversineKm(base.geo, p.geo) }))
    .filter((c) => c.km <= CAFE_KM)
    .sort((a, b) => a.km - b.km)[0];
  // On the first day with a morning (an evening arrival has no time for it: persona eval, 07/12/2026).
  const cafeDay = days.find((d) => d.stops[0]?.start && d.stops[0].start < "12:00") ?? days[1] ?? days[0];
  if (cafeNear && cafeDay) cafeDay.tips.push(pleasant(X.tips.cafeNearby(cafeNear.p.name, Math.max(50, Math.round((cafeNear.km * 1000) / 50) * 50))));
  // The theme park next door, for a long stay with kids and a car (simulated users, 27/12/2026: five kids, a week, not a word about it).
  const park = DESTINATIONS["balneario-camboriu"].regions.penha;
  if (park && D.destination.id !== "balneario-camboriu" && !t.com && days.length >= 5 && t.criancas.some((age) => age >= 3) && (version.local === "rental_car" || version.local === "own_car")) {
    const parkKm = haversineKm(base.geo, park.center) * D.destination.roadFactor;
    if (parkKm <= PARK_NEXT_DOOR_KM) days[Math.floor(days.length / 2)]!.tips.push(pleasant(X.tips.parkNextDoor(Math.round(parkKm / 5) * 5)));
  }
  // A colonial café is a meal of its own: the day's dinner can be light.
  for (const day of days) if (day.stops.some((s) => s.role === "teatime")) day.tips.push(pleasant(X.tips.colonialLight));
  // "Sorvete por perto" (05/12/2026, tech lead): summer beach days get the nearest ice cream or açaí with two
  // sources (Overture + Foursquare) within a short walk of the beach; a different one each day.
  if (strongSun(month) && D.destination.kind === "beach" && D.sweets.length) {
    const offered = new Set<string>();
    for (const day of days) {
      const beach = [...day.stops].reverse().find((s) => s.role === "beach");
      if (!beach) continue;
      const near = D.sweets.filter((x) => x.tags.cuisine !== "coffee_shop")
        .filter((x) => !offered.has(x.id))
        .map((x) => ({ x, km: haversineKm(beach.place.geo, x.geo) }))
        .filter((c) => c.km <= SWEET_KM)
        .sort((a, b) => a.km - b.km)[0];
      if (!near) continue;
      offered.add(near.x.id);
      day.tips.push(pleasant(X.tips.sweets(near.x.name, Math.max(50, Math.round((near.km * 1000) / 50) * 50), beach.place.name)));
    }
  }
  const longDrive = version.arrival.mode === "own_car" && doorToDoor >= LONG_ROAD_MINUTES;
  if (!t.chega && days[0]) {
    if (longDrive) days[0].tips.unshift(urgent(X.travelTimes.splitRoad(Math.round(doorToDoor / 60), roadNights(doorToDoor))));
    else if (version.arrival.mode !== "local" && doorToDoor >= LONG_ROAD_MINUTES) days[0].tips.unshift(urgent(X.travelTimes.eveBefore));
  }
  const out = timed.travel.outbound;
  // Lunchtime spent on the road: nobody had said it (simulated users, 27/12/2026).
  if (out && days[0] && version.arrival.mode !== "flight" && !out.afterMidnight && out.leaveHome < "11:00" && out.arrive > "14:30") days[0].tips.push(X.travelTimes.roadLunch);
  const groupSize = travelerCount(t);
  const behind = HOURS_BEHIND[originOf(t).region];
  if (days[0] && behind) days[0].tips.push(urgent(X.tips.timeZone(behind)));
  if (days[0] && groupSize === 1 && version.arrival.mode !== "local" && version.local !== "rental_car" && version.local !== "own_car" && days[0].stops.some((s) => s.slot === "dinner")) days[0].tips.push(X.tips.solo);
  if (groupSize === 2 && !t.criancas.length) for (const d of days) if (d.date.endsWith("-06-12") && d.stops.some((s) => s.slot === "dinner")) d.tips.unshift(X.tips.valentinesDinner);
  if (days[0] && ["rental_car", "own_car", "ride_hailing"].includes(version.local) && carsFor(version.local, groupSize) > 1) days[0].tips.push(X.tips.bigGroup(groupSize, version.local as "rental_car" | "own_car" | "ride_hailing"));
  // Rental rules (age, license time, credit card) differ by company: said to groups of adults, where the driver may be young.
  if (days[0] && version.local === "rental_car" && !t.criancas.length && !t.idosos) days[0].tips.push(pleasant(X.tips.rentalRules));
  // Day 1 by the clock: arriving early (check-in is usually mid-afternoon) or after dark in the mountains.
  if (t.chega && days[0] && version.arrival.mode !== "local") {
    const at = toMinutes(t.chega);
    const late = timed.travel.outbound?.afterMidnight ?? false;
    // After dark by the day's own sunset (travel-critic: 18h is still daylight in a Urubici December).
    if (D.destination.kind === "mountain" && (late || at >= toMinutes(days[0].sunset) + 20)) days[0].tips.unshift(urgent([6, 7, 8].includes(month) ? X.travelTimes.mountainNightWinter : X.travelTimes.mountainNight));
    if (longDrive) days[0].tips.unshift(urgent(X.travelTimes.splitRoad(Math.round(doorToDoor / 60), roadNights(doorToDoor))));
    else if (timed.travel.outbound?.nextDay) days[0].tips.unshift(urgent(X.travelTimes.eveBefore));
    else if (late) days[0].tips.unshift(urgent(version.arrival.mode === "own_car" ? `${X.travelTimes.lateNight} ${X.travelTimes.restStop}` : X.travelTimes.lateNight));
    else if (at >= 21 * 60) days[0].tips.unshift(X.travelTimes.lateCheckIn);
    if (at < 11 * 60) days[0].tips.unshift(X.travelTimes.earlyCheckIn);
  }
  const weight = (tip: string) => (urgentTips.has(tip) ? 0 : pleasantTips.has(tip) ? 2 : 1);
  for (const day of days) {
    day.tips.sort((a, b) => weight(a) - weight(b));
    day.mustRead = day.tips.filter((tip) => urgentTips.has(tip)).length;
  }
  // Whoever lives here and sleeps at home has no lodging to be near (simulated users, 27/12/2026). A guide's example
  // (`noDraw`) starts in the city only to skip the way there: it still speaks of the reader's lodging.
  if (version.arrival.mode === "local" && !t.hosp && !options.noDraw) {
    const own = textOf(t.lang).fromStart;
    for (const day of days) {
      day.tips = day.tips.map(own);
      for (const stop of day.stops) stop.why = stop.why.map(own);
    }
  }
  // The mountain dinner far from the lodging is one warning per trip, on the first night it happens.
  let farSaid = false;
  for (const st of days.flatMap((d) => d.stops)) {
    if (!st.notes.includes(X.notes.farDinner)) continue;
    if (farSaid) st.notes = st.notes.filter((n) => n !== X.notes.farDinner);
    farSaid = true;
  }
  const best = pickHighlight({
    days,
    romantic: romanticTrip,
    curated: new Set((D.destination.highlights ?? []).map((h) => h.place)),
    isClassic,
    filler: W.easyAfternoon,
    // Never sold as the best of the trip: a beach too cold to swim, too rough for the kids or closed to the dog, or a mountain dirt road with children.
    // A city square is a stroll between two programs, not what the trip will be remembered for.
    skip: (st) =>
      /^praca-/.test(st.place.id) ||
      (st.role === "beach" && (D.climate.find((c) => c.region === st.place.region && c.month === month)?.sea_temp_c ?? 99) < 20) ||
      st.notes.includes(X.notes.noDogsOnSand) ||
      (hasSmallKids(t) && isSurf(st.place)) ||
      (t.criancas.length > 0 && st.place.id === "serra-corvo-branco"),
    kmFromBase: (st) => haversineKm(base.geo, st.place.geo),
  });
  if (best) best.stop.highlight = X.highlight[best.reason];
  return { version, days, lodging, registered: cards, arrivalLegs: arrival, departure, travel: timed.travel, ownLodging, baseGeo: base.geo, climate, dateChoice: choice, windNote, seasonNote, notices, warnings, requested: [...placedIds], unplaced };
}

function beachWhy(t: TripParams, p: Candidate, region: RegionId, windFrom: string | null, date: string): string[] {
  const W = textOf(t.lang).why;
  const why: string[] = [];
  const sides = D.destination.windSides;
  if (sides && windFrom && SOUTHERLY.test(windFrom) && region === sides.southerly) why.push(W.windSouth);
  if (sides && windFrom && NORTHERLY.test(windFrom) && region === sides.northerly) why.push(W.windNorth);
  if (isSurf(p)) why.push(W.surf);
  if (isClassic(p) && (t.conhece === "first_time" || t.badalado === "popular")) why.push(W.classicFirst);
  const F = localFactsOf(D.destination.id as DestinationId);
  if (!isClassic(p) && !F.crowded.has(p.id) && (t.badalado === "hidden" || t.conhece === "knows_well")) why.push(W.lessKnown);
  if (!why.length) why.push(W.nearRest(regionLabel(p.region ?? region)));
  const access = F.beachAccess[p.id];
  if (access) why.push(textOf(t.lang).beachAccess[D.destination.id]?.[p.id] ?? access.note);
  if (F.naturism.has(p.id)) why.push(W.naturism);
  // First of the rules' reasons, so it lands right after the draft's line (the PDF shows two): only in season, only for the groups it matters to.
  const season = wantsLifeguard(t) ? lifeguardSeason(p, date) : null;
  if (season) why.unshift(W.lifeguard(season));
  return why;
}

/** `prevSlot`: the stop before this meal that day (null: it starts from the lodging), so the distance names the right place. */
/** "A 3,3 km do passeio da manhã": the travel leg above the card already says it, so it never follows a real reason. */
/** "Sem pegar estrada de novo" only holds close by. */
const NEAR_DINNER_KM = 4;
const BARE_DISTANCE = /^A [\d,]+ km /;

function restaurantWhy(t: TripParams, p: Candidate, prevSlot: Slot | null, near: { lat: number; lng: number }, nearLodging: boolean): string[] {
  const T = textOf(t.lang);
  const W = T.why;
  const why: string[] = [];
  const cuisine = p.tags.cuisine;
  // A raw OSM value ("beef_bowl") never reaches the screen: without a translation, it is left out (13/12/2026).
  const kinds = [...new Set((cuisine ?? "").split(";").flatMap((c) => T.cuisine[c.trim()] ?? []))];
  // Same reference as the travel leg drawn above the stop (the previous stop), so the numbers agree.
  const km = Math.max(0.1, Math.round(roadBetween(near, p.geo) * 10) / 10);
  const where = nearLodging && km <= NEAR_DINNER_KM ? W.nearLodging(km) : nearLodging ? W.kmFromLodging(km) : prevSlot === null ? W.kmFromLodging(km) : W.kmFrom(km, prevSlot === "morning");
  // One line on the card, "Cozinha: pizza · a 0,8 km…": alone behind "Por que aqui?" neither is an argument (tech lead, 13/12/2026).
  why.push(kinds.length ? `${W.cuisine(kinds.join(", "))} · ${where.charAt(0).toLowerCase()}${where.slice(1)}` : where);
  for (const style of t.comida) if (CUISINE_FOR[style]?.test(cuisine ?? "") && style !== "quiet") {
    why.push(W.food);
    break;
  }
  if (p.tags["diet:vegetarian"] === "yes" || p.tags["diet:vegetarian"] === "only") why.push(W.vegetarian);
  return why;
}

/** One formatter for all: `toLocaleString` with options builds a new one per call, slow with hundreds of prices. */
const wholeNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
export const fmt = (value: number) => wholeNumber.format(value);
/** Example values are shown as a range, never as one "exact" number: −12% to +15%, rounded to R$ 10. */
/** "R$ 5.760 – 7.530": spaced dash that never wraps away from the first number. */
export const rangeLabel = ([min, max]: [number, number]) => `R$ ${fmt(min)}\u00a0– ${fmt(max)}`;
export function exampleRange(value: number): [number, number] {
  const r = (v: number) => Math.round(v / 10) * 10;
  return [r(value * 0.88), r(value * 1.15)];
}

export const mapsUrl = (p: { geo: { lat: number; lng: number } }) => `https://www.google.com/maps/search/?api=1&query=${p.geo.lat},${p.geo.lng}`;
type LatLng = { lat: number; lng: number };
/** Directions from the previous stop (or the lodging), never always from the lodging. */
export const directionsUrl = (from: LatLng, to: LatLng) =>
  `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}`;
/** The whole day in Google Maps: lodging → stops in order (the URL API takes up to 9 waypoints). */
export const dayRouteUrl = (base: LatLng | null, stops: LatLng[], local?: Version["local"]) => {
  if (!stops.length) return null;
  // 5 decimals (~1 m): a shorter URL, so the PDF's QR code of the day stays small and easy to scan.
  const ll = (p: LatLng) => `${+p.lat.toFixed(5)},${+p.lng.toFixed(5)}`;
  const last = stops[stops.length - 1]!;
  const waypoints = stops.slice(0, -1).slice(0, 9).map(ll).join("|");
  // No origin (arrival day: the traveler may not be at the lodging yet): Maps starts where the phone is.
  // On foot, the walking route (travel-critic, 06/12/2026); transit takes no waypoints in Maps, so the other
  // ways keep Maps' default and the traveler switches there.
  return `https://www.google.com/maps/dir/?api=1${base ? `&origin=${ll(base)}` : ""}&destination=${ll(last)}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}${local === "walk_bike" ? "&travelmode=walking" : ""}`;
};
/** Waze opens straight into navigation to the place (app or site). */
export const wazeUrl = (to: LatLng) => `https://waze.com/ul?ll=${to.lat},${to.lng}&navigate=yes`;
/** Google shows rating and review count on the listing; we link instead of copying them (terms forbid storing). */
/** Google search for the place in its own city (it used to be fixed to Florianópolis, wrong for Urubici and Bombinhas). */
export const reviewsUrl = (p: Candidate, city: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${city}`)}`;
export const websiteOf = (p: Candidate) => p.tags.website ?? p.tags["contact:website"] ?? null;

// ---------------------------------------------------------------------------
// Per-item price tags. Facts when we have them (public beach, OSM fee=no); otherwise an EXAMPLE range.
// ---------------------------------------------------------------------------

export type PriceTag =
  | { kind: "free"; label: string }
  | { kind: "range"; min: number; max: number; unit: string; /** Ours, without a source. */ example: boolean; source?: PriceSource }
  /** No price in our data. `usuallyFree`: trails and churches, not something to set money aside for. */
  | { kind: "check"; label: string; usuallyFree?: true };

const roundPrice = (v: number) => (v >= 200 ? Math.round(v / 50) * 50 : Math.round(v / 5) * 5);
const range = (min: number, max: number, unit: string): PriceTag => ({ kind: "range", min: roundPrice(min), max: roundPrice(max), unit, example: true });

/** Example meal ranges move with the kind of place: a pizzeria is cheaper than a seafood house. */
function cuisineFactor(cuisine: string, cafe: boolean): number {
  if (/^(ice_cream|acai)$/.test(cuisine)) return 0.3; // a cone or a bowl, not a light meal
  if (cafe || /coffee_shop|ice_cream|bakery/.test(cuisine)) return 0.5;
  if (/pizza|burger|sandwich|pastel|empanada/.test(cuisine)) return 0.75;
  if (/japanese|sushi|french|fine_dining|steak_house/.test(cuisine)) return 1.25;
  if (/seafood|fish|oysters/.test(cuisine)) return 1.15;
  return 1;
}

const isSnackHouse = (p: Candidate) => SNACK_NAME.test(plainName(p.name)) || /fast_food|hot_dog/.test(p.tags.cuisine ?? "");

const PRICE_ORDER: Category[] = ["mochileiro", "economico", "conforto", "luxo"];
/** Our range for the level of the house, from its reviewed draft; without one, the middle. Never the trip's category. */
function houseRange(p: Candidate): readonly [number, number] {
  const H = EXAMPLE_ITEM_PRICES.house;
  if (isSnackHouse(p)) return H.cheap;
  const reviewed = (D.drafts.get(p.id)?.categories ?? []).map((c) => PRICE_ORDER.indexOf(c));
  if (!reviewed.length) return H.middle;
  const [low, top] = [Math.min(...reviewed), Math.max(...reviewed)];
  if (top <= 1) return H.cheap;
  if (low <= 1) return top === 3 ? H.wide : H.middle;
  if (low === 3) return H.luxury;
  return top === 3 ? H.upscale : H.comfort;
}

export type PriceSource = { basis: "main_dish" | "fixed_price"; origin: "menu" | "owner"; date: string };
const isoToday = () => new Date().toISOString().slice(0, 10);
/** `roteirosc:price` (meal-prices.json), while it is valid: 12 months from the day it was measured. */
function sourcedPrice(p: Candidate, today: string): { min: number; max: number; source: PriceSource } | null {
  const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\|(main_dish|fixed_price)\|(menu|owner)\|(\d{4})(-\d{2}-\d{2})$/.exec(p.tags["roteirosc:price"] ?? "");
  if (!m || today >= `${Number(m[5]) + 1}${m[6]}`) return null;
  return { min: Number(m[1]), max: Number(m[2]), source: { basis: m[3] as PriceSource["basis"], origin: m[4] as PriceSource["origin"], date: `${m[5]}${m[6]}` } };
}

/** What a meal costs at this house, per person: its own menu when we have it, or our estimate. The same in any trip. */
export function mealRange(p: Candidate, today = isoToday()): { min: number; max: number; source?: PriceSource } {
  const own = sourcedPrice(p, today);
  if (own) return own;
  const [min, max] = houseRange(p);
  const f = cuisineFactor(p.tags.cuisine ?? "", p.tags.amenity === "cafe");
  const r5 = (v: number) => Math.round(v / 5) * 5;
  return { min: r5(min * f), max: r5(max * f) };
}
const mealMid = (p: Candidate) => {
  const { min, max } = mealRange(p);
  return (min + max) / 2;
};
/** The middle of a house we know nothing about: above it, a tight trip does not go for a taste alone. */
const MIDDLE_MEAL = 70;
/** Cheap trips lean to the cheaper house (up to 8 points for, 10 against): as strong as a cuisine asked for, never a filter. */
const cheapHouse = (p: Candidate) => Math.max(-10, Math.min(8, (MIDDLE_MEAL - mealMid(p)) / 3));

/** Open public places with no gate: a square, the public market, a bridge, a street, dunes. "Preço a confirmar" there read as a mistake (27/12/2026). */
const OPEN_PUBLIC_IDS = new Set(["primeira-calcada-pavimentada-de-santa-catarina", "velha-figueira", "trilha-dunas-da-joaquina", "dunas-da-ribanceira", "centrinho-do-rosa", "ponte-hercilio-luz", "ponte-de-ferro", "portal-da-vila-germanica", "piscina-natural-da-sepultura"]);
const isOpenPublic = (p: Candidate) =>
  OPEN_PUBLIC_IDS.has(p.id) || (p.kind === "attraction" && p.tags.fee !== "yes" && (p.tags.amenity === "marketplace" || (p.tags.leisure === "park" && /^pra[cç]a /i.test(p.name))));

/** `category` only prices the lodging: a meal, a drink or a ticket costs the same in any trip. */
export function placePrice(p: Candidate, category: Category, lang: Lang = "pt", today = isoToday()): PriceTag {
  const P = textOf(lang).price;
  if (isStroll(p)) return { kind: "free", label: P.stroll };
  if (p.tags["roteirosc:experience"] === "colonial_cafe") return range(...EXAMPLE_ITEM_PRICES.colonialCafe, P.perPerson);
  if (p.tags["roteirosc:experience"] === "brewery_visit") return { kind: "check", label: P.breweryVisit };
  if (p.tags["roteirosc:experience"] === "winery_visit") return { kind: "check", label: P.wineryVisit };
  if (p.tags["roteirosc:experience"] === "nightclub") return { kind: "check", label: P.nightclub };
  if (isTour(p)) return { kind: "check", label: P.tour };
  // Theme parks: no source for the ticket price, so no example range either (never invent a price).
  if (FULL_DAY_IDS.has(p.id)) return { kind: "check", label: P.park };
  if (p.tags.fee === "no") return { kind: "free", label: P.freeOsm };
  if (p.kind === "beach") return { kind: "free", label: P.freeBeach };
  if (isOpenPublic(p)) return { kind: "free", label: P.openPublic };
  // A viewpoint with a ticket (Mirante Eco 360, OSM fee=yes) is not free (travel-critic, 06/12/2026).
  if (isViewpoint(p)) return p.tags.fee === "yes" ? range(...EXAMPLE_ITEM_PRICES.attraction, P.perPerson) : { kind: "free", label: P.free };
  if (p.kind === "trail") return { kind: "check", label: P.trail, usuallyFree: true };
  if (p.kind === "restaurant") {
    // No rounding here: a menu's price is shown as it is.
    const { min, max, source } = mealRange(p, today);
    return { kind: "range", min, max, unit: source ? P.perPerson : P.perPersonGuess, example: !source, ...(source ? { source } : {}) };
  }
  if (p.kind === "bar") return range(...EXAMPLE_ITEM_PRICES.bar, P.perPersonGuess);
  // Public monuments, memorials and street art: no ticket (50-profile eval: "Monumento à Rendeira R$ 0–40").
  if (p.kind === "attraction" && (/^(monument|memorial)$/.test(p.tags.historic ?? "") || p.tags.tourism === "artwork")) return { kind: "free", label: P.free };
  // Attraction without a known fee: "a confirmar" (50-profile eval: "R$ 0–40" told the traveler nothing and
  // inflated or deflated the sum). Churches keep their own wording.
  if (p.kind === "attraction") return p.tags.historic === "church" ? { kind: "check", label: P.church, usuallyFree: true } : p.tags.fee === "yes" ? range(...EXAMPLE_ITEM_PRICES.attraction, P.perPerson) : { kind: "check", label: P.unknown };
  if (p.kind === "lodging") return lodgingPrice(category, lang);
  return { kind: "check", label: P.unknown };
}

export function lodgingPrice(category: Category, lang: Lang = "pt", people = 2): PriceTag {
  const night = lodgingNightFor(category, people);
  const units = lodgingUnits(people);
  const [lo, hi] = EXAMPLE_ITEM_PRICES.lodgingSpread;
  return range(night * lo, night * hi, units > 1 ? textOf(lang).price.perNightUnits(units) : textOf(lang).price.perNight);
}

/** Arrival cost per person, from the same estimate used in the budget. */
export function arrivalPrice(t: TripParams, version: Version): PriceTag | null {
  const line = version.costs.lines.find((l) => l.key === "arrival");
  if (!line || version.arrival.mode === "local") return null;
  const people = Math.max(1, travelerCount(t));
  const [lo, hi] = EXAMPLE_ITEM_PRICES.transportSpread;
  const perPerson = version.arrival.mode === "own_car" ? line.value : line.value / people;
  const P = textOf(t.lang).price;
  return range(perPerson * lo, perPerson * hi, version.arrival.mode === "own_car" ? P.roundTripCar : P.roundTripPerson);
}


// ---------------------------------------------------------------------------
// Day trips (destinations.ts `dayTrips`): offered once, after the itinerary is ready (02/12/2026)
// ---------------------------------------------------------------------------

export type DayTripOffer = { place: string; name: string; town: string; driveMinutes: number; tip: string; why: string };

/**
 * The day trip to offer for this trip, or null. Product, travel and UX agreed: at most one per trip, only with
 * a car, enough days, no child under the trip's minimum age, not a relaxed pace, and interests that match (or
 * none chosen). Never when it is already in the itinerary or was asked for.
 */
/** experiences.json tag of each "Incluir" chip (Personalizar, 07/12/2026). */
const INCLUDE_TAG: Record<Exclude<Include, TourKind>, string> = { brewery: "brewery_visit", colonial_cafe: "colonial_cafe", winery: "winery_visit" };

/**
 * "Incluir" chips this trip can offer: only kinds with a curated place in the destination (experiences.json), never
 * a tasting with children or a pregnant traveler. The chip only makes the engine put one in; it never invents a place.
 */
export function includeOptions(t: TripParams): Include[] {
  use(t);
  const places = [...(D.places.restaurant ?? []), ...(D.places.bar ?? []), ...(D.places.attraction ?? [])];
  return INCLUDES.filter((kind) => {
    if (isTourKind(kind)) return (D.places.attraction ?? []).some((p) => tourOf(p) === kind && tourFits(t, p));
    if (kind !== "colonial_cafe" && (t.criancas.length > 0 || t.gest)) return false;
    return places.some((p) => p.tags["roteirosc:experience"] === INCLUDE_TAG[kind]);
  });
}

type TourKind = Extract<Include, "boat" | "adventure" | "guided_tour">;
const isTourKind = (kind: Include): kind is TourKind => kind === "boat" || kind === "adventure" || kind === "guided_tour";

/** Who the program takes. Pregnancy: no boat nor adventure; a pet only where the page accepts it. */
function tourFits(t: TripParams, p: Candidate): boolean {
  if (t.gest && tourOf(p) !== "guided_tour") return false;
  // A baby on a boat with a show and no shade to sleep in: not something to offer (27/12/2026).
  if (tourOf(p) === "boat" && t.criancas.some((age) => age < 2)) return false;
  if (p.tags["roteirosc:group"] && travelerCount(t) > Number(p.tags["roteirosc:group"])) return false;
  // Hanging from a cable: never offered with reduced mobility unless the page says it takes everyone.
  if (t.mobilidade && tourOf(p) === "adventure" && D.drafts.get(p.id)?.constraints?.wheelchair !== true) return false;
  if (t.pet && (petBanned(p.id) || D.drafts.get(p.id)?.constraints?.pet === false)) return false;
  // A minimum height (Sky Bike, 1,40 m): most children reach it around 10. The card says the height, never an age.
  if (p.tags["roteirosc:height"] && t.criancas.some((age) => age < HEIGHT_AGE)) return false;
  const draft = D.drafts.get(p.id);
  return !(draft && draftBlocks(t, draft, { category: t.categoria === "any" || t.categoria === "unknown" ? "conforto" : t.categoria, hasCar: true, needsEasyAccess: needsEasyAccess(t) }));
}

const HEIGHT_AGE = 10;
/** How far from the lodging a program can start, and how many km being bookable online is worth between two of them. */
const TOUR_KM = 35;
const BOOKABLE_KM = 3;
/**
 * The program of a kind for this lodging: the nearest; between two about as near, the one with a booking page (the
 * traveler can settle it now). The engine does not know which platform it is nor whether it pays us.
 */
function nearestTour(t: TripParams, kind: TourKind, base: { geo: LatLng }, baseRegion: string, month: number, ctx: { category: Category; hasCar: boolean; needsEasyAccess: boolean }, out: (id: string) => boolean, wholeDay: boolean): Candidate | undefined {
  const cost = (p: Candidate) => haversineKm(p.geo, base.geo) - (p.tags["roteirosc:book"] ? BOOKABLE_KM : 0);
  return (D.places.attraction ?? [])
    .filter((p) => tourOf(p) === kind && !out(p.id) && (wholeDay || !wholeDayTour(p)) && inMonths(p, month) && tourFits(t, p) && inZone(baseRegion, p.region) && haversineKm(p.geo, base.geo) <= TOUR_KM)
    .filter((p) => {
      const draft = D.drafts.get(p.id);
      return !(draft && draftBlocks(t, draft, ctx)) && (ctx.hasCar || D.destination.transport.car !== "required");
    })
    .sort((a, b) => cost(a) - cost(b) || (a.id < b.id ? -1 : 1))[0];
}

export type TourOffer = { kind: TourKind; id: string; name: string; wholeDay: boolean };
/** One paid program offered after the itinerary is ready, like the day trip (which comes first). */
const TOUR_INTERESTS: Record<TourKind, readonly string[]> = { boat: ["beach_lively", "beach_quiet", "nature"], adventure: ["nature"], guided_tour: ["culture"] };
/** Cold months: no boat offered by us (asked for, it still comes in). */
const COLD_SEA_MONTHS = [6, 7, 8];
/** How far from the sunset the bar for the drink can be. */
const DRINKS_KM = 6;

export function tourOffer(t: TripParams, version: Version, itinerary: Itinerary): TourOffer | null {
  use(t);
  if (itinerary.days.length < 3 || t.inclui.length >= 3 || t.gratis === "free" || version.category === "mochileiro" || dayTripOffer(t, version, itinerary)) return null;
  const inTrip = itinerary.days.flatMap((d) => d.stops.map((s) => tourOf(s.place)));
  const month = Number(itinerary.days[0]!.date.slice(5, 7));
  const base = baseById(version.baseId);
  const ctx = { category: version.category, hasCar: version.local === "own_car" || version.local === "rental_car", needsEasyAccess: needsEasyAccess(t) };
  for (const kind of ["boat", "adventure", "guided_tour"] as const) {
    // A boat with music and a full deck is not for who asked to stay away from crowds.
    if (kind === "boat" && t.evitar.includes("crowds")) continue;
    if (inTrip.includes(kind) || t.inclui.includes(kind) || (kind === "boat" && COLD_SEA_MONTHS.includes(month))) continue;
    if (t.lugares.length && !TOUR_INTERESTS[kind].some((i) => (t.lugares as readonly string[]).includes(i))) continue;
    const place = nearestTour(t, kind, base, version.region, month, ctx, () => false, wholeDayRoom(t, itinerary.days.length) && !itinerary.days.some((d) => d.stops.some((s) => s.fullDay)));
    if (place) return { kind, id: place.id, name: localName(place).name, wholeDay: wholeDayTour(place) };
  }
  return null;
}

export function dayTripOffer(t: TripParams, version: Version, itinerary: Itinerary): DayTripOffer | null {
  use(t);
  const hasCar = version.local === "rental_car" || version.local === "own_car";
  if (!hasCar || t.ritmo === "relaxed") return null;
  for (const trip of D.destination.dayTrips ?? []) {
    const place = placeById(D.destination.id as DestinationId, trip.place);
    if (!place || t.quero.includes(trip.place)) continue;
    if (itinerary.days.length < trip.minDays) continue;
    if (t.criancas.some((age) => age < trip.minKidAge)) continue;
    if (t.lugares.length && !trip.interests.some((i) => (t.lugares as readonly string[]).includes(i))) continue;
    if (itinerary.days.some((d) => d.stops.some((s) => s.place.id === trip.place))) continue;
    return { place: trip.place, name: place.name, town: trip.town, driveMinutes: tripMinutes(trip, version.region), tip: trip.tip[L], why: draftWhyOf(trip.place) ?? "" };
  }
  return null;
}
