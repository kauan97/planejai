/**
 * Prototype itinerary engine. No AI: deterministic rules over real data (OSM places, Open-Meteo
 * climate, astronomical sunset, haversine distances). Prices are EXAMPLE values (prices.ts).
 * Since 09/11/2026 the AI drafts add the spec's affinity model and hard filters on top (affinity.ts).
 */
import type { ClimateMonth, RegionId } from "../data/schemas";
import { DESTINATIONS } from "../data/destinations";
import type { RuntimePlace as Candidate } from "./runtime";
import { haversineKm } from "./cities";
import { DEFAULT_ORIGIN, normalizeOriginId, originById, type Airport, type Origin } from "./origins";
import { configOnly, destinationData, isLoaded, type DestinationData } from "./registry";
import { ARCHETYPES, type Archetype } from "./archetypes";
import { destinoOf } from "./recommend";
import type { DestinationId, Hub } from "../data/destinations";
import type { TripParams } from "./params";
import { hasKids, hasSmallKids, travelerCount, type Category } from "./trip";
import { BEACH_ACCESS, CROWDED_BEACHES, NATURISM_BEACHES } from "./local-facts";
import { EXAMPLE_ITEM_PRICES, EXAMPLE_PRICES } from "./prices";
import { pickDates, type DateChoice } from "./dates";
import { describeOpeningHours, isOpenAt, parseOpeningHours, type WeekHours } from "./hours";
import { sunsetLocal } from "./sun";
import { draftBlocks, draftBonus, draftDuration, profileOf } from "./affinity";

// ---------------------------------------------------------------------------
// Static knowledge (from the spec; sources linked in the UI)
// ---------------------------------------------------------------------------

export const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/**
 * Destination in use. The engine is synchronous: every public entry point sets it from the trip
 * (`use(t)`) and it never changes mid-computation. Pages must not read it after an `await`; they
 * get labels through `regionLabelOf(destino, id)`.
 */
let D: DestinationData = configOnly("florianopolis");
/** Loaded data of the trip's destination; config only when it was not loaded (budget comparison). */
const use = (t: TripParams) => {
  const id = destinoOf(t);
  return (D = isLoaded(id) ? destinationData(id) : configOnly(id));
};
const regionLabel = (id: string) => D.destination.regions[id]?.label ?? id;
const neighborsOf = (id: string): string[] => [...(D.destination.regions[id]?.neighbors ?? [])];
const isHighSeason = (month: number) => (D.destination.highSeason as readonly number[]).includes(month);
export const regionLabelOf = (destino: DestinationId, id: string) => (DESTINATIONS[destino].regions as Record<string, { label: string }>)[id]?.label ?? id;
export const destinationOf = (destino: DestinationId) => DESTINATIONS[destino];
/**
 * Photo of a place, only when a person picked it (photo-overrides.json) or Commons marked it as a
 * quality image. The automatic score alone let through streets and random people (09/11/2026):
 * no photo beats a bad photo.
 */
export const photoOf = (destino: DestinationId, placeId: string) => destinationData(destino).photos[placeId] ?? null;
const SOUTHERLY = /^(S|SE|SW)$/;
const NORTHERLY = /^(N|NE)$/;
const CUISINE_PT: Record<string, string> = {
  seafood: "frutos do mar", fish: "peixes", regional: "regional", brazilian: "brasileira", pizza: "pizza", sushi: "sushi",
  japanese: "japonesa", italian: "italiana", steak_house: "churrascaria", barbecue: "churrasco", burger: "hambúrguer",
  mexican: "mexicana", portuguese: "portuguesa", coffee_shop: "café", vegetarian: "vegetariana", vegan: "vegana",
  arab: "árabe", chinese: "chinesa", french: "francesa", international: "internacional", oysters: "ostras", ice_cream: "sorvete",
};
const WIND_LABEL: Record<string, string> = { N: "norte", NE: "nordeste", E: "leste", SE: "sudeste", S: "sul", SW: "sudoeste", W: "oeste", NW: "noroeste" };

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
 * - airport out of the table: large ones get a likely connection, the others no flight (we do not know the routes).
 */
export function flightFrom(origin: Origin, month: number, tripKm: number): { plan: FlightPlan; why: null } | { plan: null; why: NoFlight } {
  const hub = D.destination.hubs.airport;
  const maxAccess = tripKm > FAR_TRIP_KM ? MAX_ACCESS_KM_FAR : MAX_ACCESS_KM;
  let best: FlightPlan | null = null;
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
    } else if (airport.size === "large") plan = { from: airport, accessKm, km, connection: { via: null }, unconfirmed: true };
    else {
      why = worse("no_route");
      continue;
    }
    if (plan.connection && km < MIN_CONNECTION_FLIGHT_KM) {
      why = worse("too_close");
      continue;
    }
    if (!best || flightHoursOf(plan) < flightHoursOf(best)) best = plan;
  }
  return best ? { plan: best, why: null } : { plan: null, why };
}

/** "com conexão em VCP" / "provavelmente com conexão" / "" for a nonstop. */
export function connectionText(f: FlightPlan): string {
  if (!f.connection) return "";
  return f.connection.via ? `com conexão em ${f.connection.via}` : "provavelmente com conexão";
}

export function arrivalFor(t: TripParams, cheap: boolean): Arrival {
  use(t);
  const origin = originOf(t);
  const { destination } = D;
  const center = destination.hubs.bus.geo;
  if (haversineKm(origin, center) < 25) return { mode: "local", km: 0, hours: 0, label: `Você já está em ${destination.shortName}`, reason: "Sem deslocamento até o destino", flight: null };
  const km = Math.round(haversineKm(origin, center) * destination.roadFactor); // straight line → road
  const carHours = km / 75;
  const busHours = km / 60;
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
      ? `Voo até o ${destination.hubs.airport.short}${viaAirport ? `, saindo de ${viaAirport.from.city}` : ""}${flight?.connection ? `, ${connectionText(flight)}` : ""}`
      : mode === "bus"
        ? `Ônibus até ${destination.hubs.bus.short.startsWith("centro") ? "o " : "a "}${destination.hubs.bus.short}`
        : "Carro próprio";
  const reason = noFlight
    ? why === "too_close" || carHours <= 5
      ? `Daqui ${destination.shortName} fica a ~${Math.round(carHours)} h de estrada; voar não compensa`
      : why === "no_route"
        ? `Não encontramos voo regular para ${destination.shortName} saindo dos aeroportos perto de você`
        : "Não há aeroporto com voo regular perto de você"
    : chosen
      ? "Você escolheu esse transporte"
      : mode === "flight"
        ? `De ônibus seriam ~${Math.round(busHours)} h de estrada; voando sobra mais tempo no destino${viaAirport ? `. O aeroporto com voo mais conveniente é o de ${viaAirport.from.city} (~${viaAirport.accessKm} km)` : ""}${flight?.unconfirmed ? ". Rota a confirmar: confira os voos antes de comprar" : ""}`
        : mode === "bus"
          ? cheap
            ? "A opção mais barata para chegar"
            : `~${Math.round(busHours)} h de estrada, sem gastar com passagem aérea`
          : `Você vai circular de carro por ${destination.shortName}`;
  return { mode, km, hours: Math.round(hours * 10) / 10, label, reason, flight: mode === "flight" ? flight : null };
}

function localTransportFor(t: TripParams, arrival: Arrival, cheap: boolean, baseRegion: string): Version["local"] {
  if (t.locomocao !== "any" && t.locomocao !== "unknown") return t.locomocao as Version["local"];
  if (arrival.mode === "own_car") return "own_car";
  const { transport } = D.destination;
  // Mountain towns: no Uber, almost no bus. Without a car the trip does not work.
  if (transport.car === "required") return "rental_car";
  if (cheap) return transport.transit !== "none" ? "public_transit" : "rental_car";
  if (transport.rideHailing !== "good") return transport.walkableRegions.includes(baseRegion) && travelerCount(t) <= 2 ? "walk_bike" : "rental_car";
  return travelerCount(t) >= 3 ? "rental_car" : "ride_hailing";
}

export function costsFor(t: TripParams, category: Category, arrival: Arrival, local: Version["local"], lodgingFactor = 1): Costs {
  const P = EXAMPLE_PRICES;
  const people = travelerCount(t);
  const kidsUnder12 = t.criancas.filter((a) => a < 12).length;
  const mealPeople = people - kidsUnder12 / 2;
  const nights = Math.max(1, t.dias - 1);
  const units = Math.ceil(people / 4);
  const perUnitPeople = people / units;
  const lodgingNight = P.lodgingNight[category] * (1 + Math.max(0, perUnitPeople - 2) * 0.35) * units;
  const arrivalCost =
    arrival.mode === "flight" && arrival.flight
      ? (P.flightPerPerson.base + P.flightPerPerson.perKm * arrival.flight.km) * people +
        (arrival.flight.accessKm > AIRPORT_ACCESS_LEG_KM ? P.carPerKm * arrival.flight.accessKm * 2 : 0)
      : arrival.mode === "bus"
        ? P.busPerPerson.perKm * arrival.km * 2 * people
        : arrival.mode === "own_car"
          ? P.carPerKm * arrival.km * 2
          : 0;
  const localDay = local === "public_transit" ? P.local.public_transit * people : P.local[local];
  const lines: CostLine[] = [
    { key: "arrival", label: "Chegada", value: arrivalCost, detail: arrival.label },
    { key: "lodging", label: "Hospedagem", value: lodgingNight * lodgingFactor * nights, detail: `${nights} noite${nights > 1 ? "s" : ""}` },
    { key: "meals", label: "Alimentação", value: P.mealsPerPersonDay[category] * mealPeople * t.dias, detail: `${t.dias} dias` },
    { key: "activities", label: "Passeios", value: P.activitiesPerPersonDay[category] * people * t.dias, detail: "entradas e passeios pagos" },
    { key: "local", label: "Locomoção no destino", value: localDay * t.dias, detail: LOCAL_LABEL[local] },
  ].map((l) => ({ ...l, value: Math.round(l.value / 10) * 10 }));
  const subtotal = lines.reduce((s, l) => s + l.value, 0);
  const reserve = Math.round((subtotal * 0.1) / 10) * 10;
  const total = subtotal + reserve;
  return { lines, reserve, total, perPerson: Math.round(total / people), gap: t.orcamento ? total - t.orcamento : null };
}

export const LOCAL_LABEL: Record<Version["local"], string> = {
  rental_car: "Carro alugado",
  own_car: "Carro próprio",
  ride_hailing: "Uber / 99",
  public_transit: "Ônibus urbano",
  walk_bike: "Bike e a pé",
};

const CATEGORY_LABEL: Record<Category, string> = { mochileiro: "Mochileiro", economico: "Econômico", conforto: "Conforto", luxo: "Luxo" };
export const categoryLabel = (c: Category) => CATEGORY_LABEL[c];

function categoryFor(t: TripParams, arrival: Arrival, local: Version["local"], lodgingFactor = 1): { category: Category; reason: string } {
  if (t.categoria === "economico" || t.categoria === "conforto" || t.categoria === "luxo") return { category: t.categoria, reason: "A categoria que você escolheu" };
  if (!t.orcamento) return { category: "conforto", reason: "Sem orçamento informado, montamos em Conforto" };
  for (const c of ["luxo", "conforto", "economico", "mochileiro"] as const) {
    if (costsFor(t, c, arrival, local, lodgingFactor).total <= t.orcamento) return { category: c, reason: `A melhor categoria que cabe nos seus R$ ${fmt(t.orcamento)}` };
  }
  return { category: "economico", reason: "Nenhuma categoria cabe no orçamento informado" };
}

/** Base of an archetype: a neighborhood, or a rural region (`region:<id>`) when there is no neighborhood. */
function baseById(id: string): { id: string; name: string; region: string; geo: LatLng } {
  return baseOf({ id, title: "", base: id, pitch: "", score: () => 0 });
}

function baseOf(a: Archetype): { id: string; name: string; region: string; geo: LatLng } {
  if (a.base.startsWith("region:")) {
    const id = a.base.slice("region:".length);
    const region = D.destination.regions[id]!;
    return { id: a.base, name: region.label, region: id, geo: region.center };
  }
  const n = D.neighborhoods.find((x) => x.id === a.base)!;
  return { id: n.id, name: n.name === "Centro" ? `Centro de ${D.destination.shortName}` : n.name, region: n.region!, geo: n.geo };
}

export function buildVersions(t: TripParams): Version[] {
  use(t);
  const archetypes = ARCHETYPES[destinoOf(t)];
  const ranked = [...archetypes].sort((a, b) => b.score(t) - a.score(t) || archetypes.indexOf(a) - archetypes.indexOf(b));
  const [first, second] = ranked as [Archetype, Archetype];

  const make = (a: Archetype, cheap: boolean): Version => {
    const base = baseOf(a);
    const arrival = arrivalFor(t, cheap);
    const local = localTransportFor(t, arrival, cheap, base.region);
    const { category, reason } = cheap
      ? { category: t.categoria === "mochileiro" ? ("mochileiro" as const) : ("economico" as const), reason: "A versão mais em conta" }
      : categoryFor(t, arrival, local, a.lodgingFactor ?? 1);
    return {
      id: cheap ? `${a.id}-economica` : a.id,
      title: cheap ? `${a.title}, gastando menos` : a.title,
      maxKmFromBase: a.maxKmFromBase ?? null,
      pitch: a.pitch,
      baseId: base.id,
      baseName: base.name,
      region: base.region,
      category,
      arrival,
      local,
      costs: costsFor(t, category, arrival, local, a.lodgingFactor ?? 1),
      reasons: [reason, arrival.reason, base.name === regionLabel(base.region) ? `Base em ${base.name}` : `Base em ${base.name} (${regionLabel(base.region)})`],
    };
  };

  const main = make(first, false);
  const versions = [main, make(second, false)];
  // Third: the cheapest take on the best match (unless the main one is already the cheapest).
  const cheap = make(first, true);
  versions.push(cheap.costs.total < main.costs.total ? cheap : make(ranked[2]!, false));
  return versions;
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
  floor: { total: number; lines: CostLine[] };
  /** How much is missing for the cheapest possible take. */
  missing: number;
  /** Most days that fit the budget at the floor (0 = not even one). */
  maxDays: number;
  /** floor > 1.5 × budget: the verdict is robust even if the example prices are off. */
  firm: boolean;
  exits: BudgetExit[];
};

/** Cheapest combination for the trip as asked (same destination, days and origin). */
function floorOf(t: TripParams): { total: number; lines: CostLine[] } {
  use(t);
  const options: Costs[] = [];
  for (const mode of ["bus", "own_car", "flight"] as const) {
    if (t.chegada !== "any" && t.chegada !== "unknown" && t.chegada !== mode) continue;
    const arrival = arrivalFor({ ...t, chegada: mode }, true);
    for (const local of ["walk_bike", "public_transit", "rental_car", "own_car"] as const) {
      if (local === "own_car" && arrival.mode !== "own_car") continue;
      if (D.destination.transport.car === "required" && (local === "walk_bike" || local === "public_transit")) continue;
      if (local === "walk_bike" && !D.destination.transport.walkableRegions.length && D.destination.transport.transit === "none") continue;
      options.push(costsFor(t, "mochileiro", arrival, local));
    }
  }
  const best = options.sort((a, b) => a.total - b.total)[0]!;
  return { total: best.total, lines: best.lines };
}

export function budgetPlan(t: TripParams, versions: Version[]): BudgetPlan | null {
  if (!t.orcamento) return null;
  const budget = t.orcamento;
  const cheapest = Math.min(...versions.map((v) => v.costs.total));
  const floor = floorOf(t);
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
  if (maxDays >= 1 && maxDays < t.dias) add("dias", `Ficar ${maxDays} dia${maxDays > 1 ? "s" : ""}, no modo mais econômico`, { dias: maxDays, categoria: "mochileiro" });
  if (t.categoria !== "mochileiro") add("mochileiro", "Hospedagem mochileiro (hostel, cozinha própria)", { categoria: "mochileiro" });
  if (versions.some((v) => v.arrival.mode === "flight")) add("onibus", "Ir de ônibus", { chegada: "bus" });
  // Other destinations: their cheapest combination comes from the configuration alone (hubs,
  // transport, prices), so it works in the browser where only the trip's destination is loaded.
  for (const other of ["florianopolis", "bombinhas", "urubici"] as const) {
    if (other === destinoOf(t)) continue;
    const otherFloor = floorOf({ ...t, destino: other }).total;
    use(t);
    if (otherFloor < floor.total - 100 && otherFloor < cheapest - 50) {
      exits.push({ id: `destino-${other}`, label: `Trocar por ${DESTINATIONS[other].name}`, total: otherFloor, patch: { destino: other } });
    }
  }
  exits.sort((a, b) => a.total - b.total);
  const roundUp = (v: number) => Math.ceil(v / 100) * 100;
  if (level !== "fits") exits.push({ id: "orcamento", label: `Subir o orçamento para R$ ${fmt(roundUp(floor.total))}`, total: roundUp(floor.total), patch: { orcamento: roundUp(floor.total) } });
  use(t);
  return { budget, level, floor, missing: Math.max(0, floor.total - budget), maxDays, firm: floor.total > budget * 1.5, exits };
}

// ---------------------------------------------------------------------------
// Itinerary
// ---------------------------------------------------------------------------

/** How many places "Trocar" cycles through per stop (spec: the top 3, plus the one showing). */
export const SWAP_OPTIONS = 4;
/** A drive longer than this to a place the traveler moved or added gets a note. */
const LONG_HOP_MINUTES = 45;

export type Slot = "morning" | "lunch" | "afternoon" | "sunset" | "dinner" | "night";
export const SLOT_LABEL: Record<Slot, string> = { morning: "Manhã", lunch: "Almoço", afternoon: "Tarde", sunset: "Pôr do sol", dinner: "Jantar", night: "Noite" };
const SLOT_ICON: Record<Slot, string> = { morning: "☀️", lunch: "🍽️", afternoon: "🌤️", sunset: "🌅", dinner: "🍷", night: "🌙" };
export const slotIcon = (s: Slot) => SLOT_ICON[s];

/** What a stop is for; a swap keeps the role (a beach is replaced by a beach). */
export type Role = "trail" | "culture" | "beach" | "meal" | "sunset" | "night";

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
  rainSwapTo: string | null;
  /** Historical chance of rain on this calendar day (not a forecast). */
  rainChance: number | null;
  sunset: string;
  tips: string[];
};

export type Itinerary = {
  version: Version;
  days: Day[];
  lodging: Candidate[];
  arrivalLegs: ArrivalLeg[];
  /** Trip back home on the last day. `leaveAt` is an assumption (after the last stop), labeled as such in the UI. */
  /** `assumed`: no departure time was given, so leaving after the last stop is a guess (labeled as such). */
  departure: { leaveAt: string; legs: ArrivalLeg[]; assumed: boolean } | null;
  /** The traveler's own lodging ("Já tenho reserva"), when it is the base of the trip. */
  ownLodging: Candidate | null;
  /** Lodging neighborhood center: origin of the day and point for the weather forecast. */
  baseGeo: LatLng;
  climate: ClimateMonth | null;
  /** Set when the traveler gave only the month: why these dates. */
  dateChoice: DateChoice | null;
  windNote: string | null;
  seasonNote: string | null;
  warnings: string[];
};

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function tripDates(t: TripParams, today: string): { dates: string[]; choice: DateChoice | null } {
  const choice = t.inicio ? null : pickDates(t.mes, t.dias, D.climate, today);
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
  const pins = pinsOf(itinerary);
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

/** Role a place can play in a slot; null when it does not fit (a restaurant is not a morning program). */
export function roleFor(slot: Slot, p: { kind: Candidate["kind"]; tags: Candidate["tags"] }): Role | null {
  if (p.kind === "trail" && (slot === "morning" || slot === "afternoon")) return "trail";
  if (p.kind === "beach" && (slot === "morning" || slot === "afternoon")) return "beach";
  if (p.kind === "attraction" && slot === "sunset") return p.tags.tourism === "viewpoint" ? "sunset" : null;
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
  /** "overture": search-only place (shown with its source and town); undefined: curated. */
  source?: "overture";
  locality?: string | null;
};
const CATALOG_KINDS = ["beach", "trail", "attraction", "restaurant", "bar"] as const;
/** Places the traveler can add ("＋ Adicionar"): everything the engine could schedule in the destination. */
export function catalogOf(destino: DestinationId): CatalogEntry[] {
  const data = destinationData(destino);
  const curated = CATALOG_KINDS.flatMap((kind) => data.places[kind].map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: p.tags })));
  const extras = [...data.extras.values()]
    .filter((p) => p.kind !== "lodging")
    .map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: p.tags, source: "overture", locality: p.locality }));
  return [...curated, ...extras];
}

const isClassic = (p: Candidate) => p.wikidata !== null || p.tags.wikipedia !== undefined;
const completeness = (p: Candidate) =>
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
const isIndoor = (p: Candidate) => p.tags.tourism === "museum" || p.tags.tourism === "gallery" || p.tags.amenity === "marketplace" || p.tags.historic === "church";
const isViewpoint = (p: Candidate) => p.tags.tourism === "viewpoint";
const isCafe = (p: Candidate) => p.tags.amenity === "cafe" || p.tags.cuisine === "coffee_shop";

/** Groups that should not get beaches reachable only by trail or boat. */
const needsEasyAccess = (t: TripParams) => hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.evitar.includes("hard_trails");

function beachScore(t: TripParams, p: Candidate, month: number): number | null {
  const smallKids = hasSmallKids(t);
  if ((t.evitar.includes("rough_sea") || smallKids) && isSurf(p)) return smallKids ? null : -5;
  if (BEACH_ACCESS[p.id] && needsEasyAccess(t)) return null;
  if (NATURISM_BEACHES.has(p.id) && hasKids(t)) return null;
  let s = crowdBias(t, p, month) + completeness(p);
  if (BEACH_ACCESS[p.id] && !trailAllowed(t)) s -= 3;
  if (has(t.lugares, "beach_lively")) s += isSurf(p) || isClassic(p) ? 2 : 0;
  if (has(t.lugares, "beach_quiet")) s += isClassic(p) || CROWDED_BEACHES.has(p.id) ? 0 : 2;
  return s;
}

function trailAllowed(t: TripParams): boolean {
  if (t.evitar.includes("hard_trails") && t.ritmo === "relaxed") return false;
  if (hasSmallKids(t) || t.idosos > 0 || t.mobilidade) return false;
  return has(t.lugares, "nature") || t.conhece === "knows_well" || t.badalado === "hidden";
}

const CUISINE_FOR: Record<string, RegExp> = {
  raiz: /seafood|fish|regional|brazilian|barbecue/,
  local: /seafood|fish|regional|portuguese|german|italian|trout|fondue/,
  fine_dining: /seafood|italian|japanese|french|steak/,
  quiet: /./,
};

function restaurantScore(t: TripParams, p: Candidate, slot: Slot): number | null {
  const cuisine = p.tags.cuisine ?? "";
  // Cafés are not a main meal.
  if ((slot === "lunch" || slot === "dinner") && isCafe(p)) return null;
  let s = completeness(p);
  for (const style of t.comida) if (CUISINE_FOR[style]?.test(cuisine)) s += 5;
  if (t.restricoes.includes("vegetarian") || t.restricoes.includes("vegan")) {
    const veg = p.tags["diet:vegetarian"] === "yes" || p.tags["diet:vegetarian"] === "only" || p.tags["diet:vegan"] === "yes" || /vegetarian|vegan/.test(cuisine);
    s += veg ? 4 : 0;
  }
  if (hasKids(t) && /pizza/.test(cuisine)) s += 1;
  return s;
}

type Pick = { place: Candidate; score: number };

/**
 * Best candidate across the given regions (the first one is the day's region and gets a bonus),
 * trading score for distance. `kmWeight` is high for meals (eat where you are) and low for sights.
 */
export type ArrivalLeg = { label: string; minutes: number; km: number | null };


/**
 * Door-to-lodging breakdown of the arrival, so the total time is explainable. All estimates:
 * flight = straight line at ~750 km/h + 40 min of taxi/climb; road = 1.25 × straight line.
 */
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const transferByOf = (local: Version["local"]) =>
  local === "public_transit" ? "de ônibus" : local === "rental_car" ? "de carro alugado" : local === "walk_bike" ? "de ônibus ou Uber" : local === "own_car" ? "de carro" : "de Uber ou táxi";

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
    return [
      ...(f.accessKm > AIRPORT_ACCESS_LEG_KM
        ? [{ label: `${origin.name} → aeroporto de ${f.from.city} (${f.from.iata}), de carro ou transfer`, minutes: roundTo5((f.accessKm / 70) * 60), km: f.accessKm }]
        : []),
      { label: `Chegar ao aeroporto de ${f.from.city} com antecedência`, minutes: 90, km: null },
      { label: `Voo ${f.from.city} (${f.from.iata}) → ${airport.short}${f.connection ? `, ${connectionText(f)}` : ""}${f.unconfirmed ? " (a confirmar)" : ""}`, minutes: flightMinutes(f), km: f.km },
      { label: "Desembarque e bagagem", minutes: 30, km: null },
      { label: `Aeroporto → ${baseName} (${transferBy})`, minutes: transfer.minutes, km: transfer.km },
    ];
  }
  if (arrival.mode === "bus") {
    const bus: Hub = D.destination.hubs.bus;
    const km = Math.round(haversineKm(origin, bus.geo) * D.destination.roadFactor);
    const transfer = hop(bus.geo);
    return [
      { label: `Ônibus ${origin.name} → ${bus.short}`, minutes: roundTo5((km / 60) * 60), km },
      { label: `${capitalize(bus.short)} → ${baseName} (${transferBy})`, minutes: transfer.minutes, km: transfer.km },
    ].filter((leg) => leg.km === null || leg.km >= 1); // the bus already stops at the base
  }
  const km = Math.round(haversineKm(origin, to) * D.destination.roadFactor);
  return [{ label: `Carro ${origin.name} → ${baseName}`, minutes: roundTo5((km / 75) * 60), km }];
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
    return [
      { label: `${fromName} → aeroporto (${by})`, minutes: transfer.minutes, km: transfer.km },
      { label: "Check-in e embarque: chegue 2 h antes do voo", minutes: 120, km: null },
      { label: `Voo ${hubs.airport.short} → ${f.from.city} (${f.from.iata})${f.connection ? `, ${connectionText(f)}` : ""}${f.unconfirmed ? " (a confirmar)" : ""}`, minutes: flightMinutes(f), km: f.km },
      ...(f.accessKm > AIRPORT_ACCESS_LEG_KM
        ? [{ label: `Aeroporto de ${f.from.city} → ${origin.name}, de carro ou transfer`, minutes: roundTo5((f.accessKm / 70) * 60), km: f.accessKm }]
        : []),
    ];
  }
  if (arrival.mode === "bus") {
    const transfer = hop(hubs.bus.geo);
    const km = Math.round(haversineKm(origin, hubs.bus.geo) * D.destination.roadFactor);
    return [
      ...(transfer.km >= 1 ? [{ label: `${fromName} → ${hubs.bus.short} (${by})`, minutes: transfer.minutes, km: transfer.km }] : []),
      { label: "Chegue 30 min antes do ônibus", minutes: 30, km: null },
      { label: `Ônibus ${hubs.bus.short} → ${origin.name}`, minutes: roundTo5(km), km },
    ];
  }
  const km = Math.round(haversineKm(origin, from) * D.destination.roadFactor);
  return [{ label: `Carro ${fromName} → ${origin.name}`, minutes: roundTo5((km / 75) * 60), km }];
}

const flightMinutes = (f: FlightPlan) => roundTo5(40 + (f.km / 750) * 60 + (f.connection ? CONNECTION_HOURS * 60 : 0));
const roundTo5 = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

/** Candidates across the given regions, best first (see bestIn). */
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

function bestIn(...args: Parameters<typeof rankIn>): Candidate | null {
  return rankIn(...args)[0]?.place ?? null;
}

/** Road distance ≈ 1.3 × straight line; island speeds: ~40 km/h, ~26 km/h in high season. */
function travel(from: { lat: number; lng: number } | null, to: { lat: number; lng: number }, month: number, local: Version["local"]) {
  if (!from) return null;
  const km = haversineKm(from, to) * 1.3;
  // Long transfers (airport two hours away from a mountain town) run on highways, not town streets.
  const road = km > 40 ? 65 : isHighSeason(month) && D.destination.kind === "beach" ? 26 : 40;
  const speed = road * (local === "public_transit" ? 0.55 : local === "walk_bike" ? 0.35 : 1);
  return { km: Math.round(km * 10) / 10, minutes: Math.max(5, Math.round(((km / speed) * 60) / 5) * 5) };
}

const OUTDOORS = (p: Candidate) => p.kind === "beach" || p.kind === "trail" || isViewpoint(p);

function hoursNote(p: Candidate, open: boolean | null): string {
  if (OUTDOORS(p)) return p.kind === "trail" ? "Volte antes de escurecer" : "";
  const raw = p.tags.opening_hours;
  // Unknown hours: no line per item (the "Antes de ir" checklist covers it once).
  if (!raw) return "";
  const plain = describeOpeningHours(raw);
  if (!plain) return "Confira o horário antes de ir";
  const hours = plain.charAt(0).toUpperCase() + plain.slice(1);
  if (open === true) return `Aberto nesse horário · ${hours} (fonte: OpenStreetMap)`;
  if (open === false) return `Pode estar fechado nesse horário · ${hours} (fonte: OpenStreetMap). Confira antes de ir`;
  return `${hours} (fonte: OpenStreetMap). Confira antes de ir`;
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
      return 14 * 60 + 30;
    case "sunset":
      return sunsetMin - 45;
    case "dinner":
      // Intense: straight from the sunset to dinner. Otherwise there is time to go back, shower and rest.
      return t.ritmo === "intense" ? Math.max(19 * 60 + 30, sunsetMin + 30) : Math.max(20 * 60, sunsetMin + 75);
    case "night":
      return 21 * 60 + 30;
  }
}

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
  return 65;
}

const clock = (minutes: number) => {
  const m = ((Math.round(minutes / 5) * 5) % (24 * 60) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));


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
  wish.push(...neighborsOf(base), ...regionIds);
  // Small kids, seniors or a slow pace: stay around the base instead of crossing the destination every day.
  const stayClose = hasSmallKids(t) || t.idosos > 0 || t.mobilidade || t.ritmo === "relaxed";
  const allowed = stayClose ? new Set<RegionId>([base, ...neighborsOf(base)]) : null;
  for (const r of wish) if (!order.includes(r) && (!allowed || allowed.has(r))) order.push(r);
  return Array.from({ length: t.dias }, (_, i) => order[i % order.length]!);
}

/**
 * Day of the marriage proposal: the middle of the trip, never the arrival rush nor the way back
 * (two-day trips: the first evening).
 */
export const proposalDay = (total: number) => (total <= 2 ? 0 : Math.floor((total - 1) / 2));

function slotsFor(t: TripParams, index: number, total: number, arrival: Arrival): Slot[] {
  const late = t.horario === "late" || t.evitar.includes("early_wake_up");
  const nightOut = t.noite === "live_music" || t.noite === "party";
  let slots: Slot[] =
    t.ritmo === "intense"
      ? ["morning", "lunch", "afternoon", "sunset", "dinner"]
      : t.ritmo === "relaxed"
        ? late
          ? ["lunch", "afternoon", "dinner"]
          : ["morning", "lunch", "dinner"]
        : ["morning", "lunch", "sunset", "dinner"];
  if (t.noite === "sunset_drinks" && !slots.includes("sunset")) slots.splice(slots.indexOf("dinner"), 0, "sunset");
  // A bar after dinner only fits an intense pace; a balanced day ends at dinner (back to the
  // lodging, shower, rest). Balanced night owls get the bar as an optional tip instead.
  if (nightOut && t.ritmo === "intense") slots.push("night");
  // Known arrival/departure times (the traveler's tickets) filter by the clock later, in buildItinerary.
  if (index === 0 && arrival.hours > 3 && !t.chega) slots = slots.filter((s) => s !== "morning" && s !== "lunch");
  if (index === total - 1 && total > 1 && !t.parte) slots = slots.filter((s) => s === "morning" || s === "lunch");
  // The proposal: a viewpoint at sunset, then dinner, on its day.
  if (t.ocasiao === "proposal" && index === proposalDay(total)) {
    if (!slots.includes("dinner")) slots.push("dinner");
    if (!slots.includes("sunset")) slots.splice(slots.indexOf("dinner"), 0, "sunset");
  }
  return slots.length ? slots : ["lunch"];
}

type DayCtx = { nearby: RegionId[]; region: RegionId; weekday: number; sunsetMin: number; first: boolean };

export type BuildOptions = {
  /** Places the traveler rejected ("Trocar"): never suggested again. */
  skip?: Set<string>;
  pins?: Pins;
  /** ISO date used to pick dates when only the month is given (injectable for tests). */
  today?: string;
};

export function buildItinerary(t: TripParams, version: Version, options: BuildOptions = {}): Itinerary {
  use(t);
  const skip = options.skip ?? new Set<string>();
  const pins = options.pins ?? [];
  const { dates, choice } = tripDates(t, options.today ?? new Date().toISOString().slice(0, 10));
  const month = Number(dates[0]!.slice(5, 7));
  const climate = D.climate.find((c) => c.region === version.region && c.month === month) ?? null;
  const windFrom = climate?.wind_from ?? null;
  const used = new Set(skip);
  const pinned = new Set(pins.flatMap((d) => [...d.stops, d.rain]).filter((id): id is string => id !== null));
  /** Pinned places are reserved for their own slot, so no other slot takes them first. */
  const taken = (id: string) => used.has(id) || pinned.has(id);
  const regions = dayRegions(t, version.region, windFrom);
  const warnings: string[] = [];
  // "Já tenho reserva": the traveler's hotel is the base; otherwise the version's neighborhood.
  const ownLodging = t.hosp ? (D.places.lodging.find((p) => p.id === t.hosp) ?? D.extras.get(t.hosp) ?? null) : null;
  const versionBase = baseById(version.baseId);
  const base = ownLodging ? { id: ownLodging.id, name: ownLodging.name, region: ownLodging.region ?? versionBase.region, geo: ownLodging.geo } : versionBase;
  const baseName = ownLodging ? ownLodging.name : version.baseName;
  /** Places in the version's own neighborhood carry its identity (oysters and sunset in Santo Antônio). */
  const profile = profileOf(t);
  const fitCtx = { category: version.category, hasCar: version.local === "own_car" || version.local === "rental_car", needsEasyAccess: needsEasyAccess(t) };
  /** Draft filter + bonus per place and slot, fixed for the whole itinerary (null = ruled out). */
  const fitCache = new Map<string, number | null>();
  const draftFit = (slot: Slot, p: Candidate): number | null => {
    const key = `${slot}|${p.id}`;
    let fit = fitCache.get(key);
    if (fit === undefined) {
      const draft = D.drafts.get(p.id);
      fit = !draft ? 0 : draftBlocks(t, draft, fitCtx) ? null : draftBonus(profile, draft, slot);
      fitCache.set(key, fit);
    }
    return fit;
  };
  /** Draft filters and affinity on top of the rule score; places without a draft score neutral. */
  const withBase = (slot: Slot, p: Candidate, score: number | null) => {
    if (score === null || (version.maxKmFromBase !== null && haversineKm(base.geo, p.geo) > version.maxKmFromBase)) return null;
    const bonus = draftFit(slot, p);
    return bonus === null ? null : score + (p.neighborhood === version.baseId ? 3 : 0) + bonus;
  };
  const mountain = D.destination.kind === "mountain";
  // Places the traveler can pin: the curated ones and, once loaded, the search-only ones (Overture).
  // The engine never picks a search-only place by itself: they are not in D.places (the pools).
  const byId = new Map<string, Candidate>([...D.extras.values(), ...Object.values(D.places).flat()].map((p) => [p.id, p]));

  type Spec = { pool: Candidate[]; regions: RegionId[]; score: (p: Candidate) => number | null; maxKm: number; kmWeight: number; near: LatLng | null };

  /** Candidate pool and scoring for a role; `near` is where the traveler is coming from. */
  const specFor = (role: Role, slot: Slot, ctx: DayCtx, near: LatLng | null): Spec[] => {
    const open = (p: Candidate) => !knownClosed(p, ctx.weekday, anchorOf(t, slot, ctx.sunsetMin));
    switch (role) {
      case "trail":
        return [{ pool: D.places.trail, regions: ctx.nearby, score: (p) => withBase(slot, p, completeness(p) + crowdBias(t, p, month)), maxKm: 25, kmWeight: 0.4, near }];
      case "culture":
        return [{ pool: D.places.attraction, regions: ctx.nearby, score: (p) => withBase(slot, p, isRealAttraction(p) && !isViewpoint(p) && open(p) ? completeness(p) + crowdBias(t, p, month) : null), maxKm: 12, kmWeight: 0.4, near }];
      case "beach":
        return [{ pool: D.places.beach, regions: ctx.nearby, score: (p) => withBase(slot, p, beachScore(t, p, month)), maxKm: 30, kmWeight: 0.4, near }];
      case "sunset":
        return [{ pool: D.places.attraction, regions: ctx.nearby, score: (p) => withBase(slot, p, (isViewpoint(p) || p.tags.natural === "peak") && p.tags.waterway !== "waterfall" && p.region ? completeness(p) + 1 : null), maxKm: mountain && ctx.first ? 8 : 20, kmWeight: 0.4, near: mountain && ctx.first ? base.geo : near }];
      case "night":
        return [{ pool: D.places.bar, regions: ctx.nearby, score: (p) => withBase(slot, p, open(p) ? completeness(p) : null), maxKm: 6, kmWeight: 1.2, near: near ?? base.geo }];
      case "meal": {
        // Eat where you are: near the previous stop; dinner near the lodging only when the day ends close to it.
        const from = near ?? base.geo;
        const nearBase = slot === "dinner" && (mountain || haversineKm(from, base.geo) <= 8);
        const mealRegions = nearBase ? [base.region!, ...neighborsOf(base.region!)] : ctx.nearby;
        const score = (p: Candidate) => withBase(slot, p, open(p) ? restaurantScore(t, p, slot) : null);
        // Mountain nights: frost and fog on curvy roads, so dinner stays within a few km of the lodging.
        if (mountain && slot === "dinner") {
          return [
            { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 3, kmWeight: 1.2, near: base.geo },
            { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 8, kmWeight: 1.2, near: base.geo },
          ];
        }
        return [
          { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 6, kmWeight: 1.2, near: nearBase ? base.geo : from },
          { pool: D.places.restaurant, regions: mealRegions, score, maxKm: 15, kmWeight: 1.2, near: from },
        ];
      }
    }
  };

  /** Up to `n` options across the specs in order (narrow radius first), without repeats. */
  const rank = (specs: Spec[], exclude: (id: string) => boolean, next: LatLng | null, n: number): Candidate[] => {
    const out: Candidate[] = [];
    for (const sp of specs) {
      for (const o of rankIn(sp.pool, sp.regions, exclude, sp.near, sp.score, sp.maxKm, sp.kmWeight, next)) {
        if (!out.some((p) => p.id === o.place.id)) out.push(o.place);
        if (out.length >= n) return out;
      }
    }
    return out;
  };

  const pick = (specs: Spec[], exclude: (id: string) => boolean, next: LatLng | null = null): Candidate | null => {
    for (const sp of specs) {
      const found = bestIn(sp.pool, sp.regions, exclude, sp.near, sp.score, sp.maxKm, sp.kmWeight, next);
      if (found) return found;
    }
    return null;
  };

  const whyFor = (role: Role, slot: Slot, place: Candidate, ctx: DayCtx, near: LatLng | null): string[] => {
    switch (role) {
      case "trail":
        return ["Você curte trilha e natureza", "Saia cedo: trilha pede luz do dia para voltar"];
      case "culture":
        if (place.tags.waterway === "waterfall") return ["Cachoeira da região"];
        if (place.tags.natural === "peak") return ["Ponto alto, com vista da região"];
        if (isViewpoint(place)) return ["Mirante com vista"];
        if (place.tags.tourism === "museum" || place.tags.historic) return [isClassic(place) ? "Um clássico da cidade (tem página na Wikipédia)" : "Para conhecer a história do lugar"];
        return isClassic(place) ? ["Um clássico da cidade (tem página na Wikipédia)"] : [];
      case "beach":
        return beachWhy(t, place, ctx.region, windFrom);
      case "sunset":
        return ["Mirante para ver o sol se pôr"];
      case "night":
        return ["Perto de onde vocês jantaram", "Música ao vivo: ainda não temos essa informação, confira"];
      case "meal": {
        const from = near ?? base.geo;
        const nearBase = slot === "dinner" && haversineKm(from, base.geo) <= 8;
        return restaurantWhy(t, place, slot, nearBase ? base.geo : from, nearBase);
      }
    }
  };

  /** The draft's first reason leads (it knows the place); the rule reasons follow, without repeats. */
  const withDraftWhy = (place: Candidate, why: string[]): string[] => {
    const lead = D.drafts.get(place.id)?.why_templates[0];
    return lead ? [lead, ...why.filter((w) => w !== lead)].slice(0, 4) : why;
  };

  /** Why a place the traveler put in a slot is not one we would pick: access, profile, closed, far. */
  const pinnedNotes = (slot: Slot, role: Role, p: Candidate, ctx: DayCtx, near: LatLng | null): string[] => {
    const draft = D.drafts.get(p.id);
    const blocked = draft ? draftBlocks(t, draft, fitCtx) : null;
    if (blocked) return [`Escolha sua, fora do que indicaríamos (${blocked}): confira antes de ir`];
    if (!specFor(role, slot, ctx, near).some((sp) => sp.score(p) !== null)) return ["Escolha sua, fora das nossas sugestões para este dia: confira acesso e horário"];
    return [];
  };

  const isRainSpot = (p: Candidate) => {
    const draft = D.drafts.get(p.id);
    if (draft && draftBlocks(t, draft, fitCtx)) return false;
    return isRealAttraction(p) && (p.tags.tourism === "museum" || p.tags.tourism === "gallery" || (isIndoor(p) && isClassic(p)) || (draft?.weather.rain_ok === true && isIndoor(p)));
  };
  const rainSpec = (ctx: DayCtx): Spec[] => [{ pool: D.places.attraction, regions: [...ctx.nearby, "centro"], score: (p) => (isRainSpot(p) ? completeness(p) : null), maxKm: 12, kmWeight: 0.4, near: null }];

  const ctxs: DayCtx[] = [];
  let roadTipShown = false;
  const days: Day[] = dates.map((date, index) => {
    const region = regions[index]!;
    const weekdayIndex = new Date(`${date}T12:00:00Z`).getUTCDay();
    const sunset = sunsetLocal(date, base.geo.lat, base.geo.lng);
    const ctx: DayCtx = { nearby: [region, ...neighborsOf(region)], region, weekday: weekdayIndex, sunsetMin: toMinutes(sunset), first: index === 0 };
    ctxs.push(ctx);
    let slots = slotsFor(t, index, dates.length, version.arrival);
    // Tickets: day 1 starts after landing, the transfer and check-in; the last day ends in time to leave.
    if (index === 0 && t.chega && version.arrival.mode !== "local") {
      const readyAt = toMinutes(t.chega) + ARRIVAL_SETTLE_MINUTES;
      slots = slots.filter((slot) => anchorOf(t, slot, toMinutes(sunset)) >= readyAt);
    }
    if (index === dates.length - 1 && dates.length > 1 && t.parte && version.arrival.mode !== "local") {
      const leaveBy = toMinutes(t.parte) - (version.arrival.mode === "flight" ? 180 : 90);
      slots = slots.filter((slot) => anchorOf(t, slot, toMinutes(sunset)) + SLOT_LENGTH[slot] <= leaveBy);
    }
    const dayPins = pins[index]?.stops.length === slots.length ? pins[index] : undefined;
    const stops: Stop[] = [];
    // Every day starts at the lodging, so the first stop is weighed by the distance from it
    // (without this, a day could open 80 min away when its own region ran out of beaches).
    let last: LatLng | null = base.geo;

    const free: Slot[] = [];
    const add = (slot: Slot, role: Role, place: Candidate | null, notes: string[] = [], pinned = false) => {
      if (!place) return;
      used.add(place.id);
      const from = last ?? base.geo;
      const moved = travel(from, place.geo, month, version.local);
      if (pinned && moved && moved.minutes > LONG_HOP_MINUTES) notes = [...notes, `~${moved.minutes} min do programa anterior`];
      stops.push({
        slot, role, place, why: withDraftWhy(place, whyFor(role, slot, place, ctx, last)), description: D.drafts.get(place.id)?.description ?? null, travel: travel(from, place.geo, month, version.local), from,
        start: "", end: "", hoursNote: "", closedAtStart: false, alternatives: [], swapTo: null, notes,
      });
      last = place.geo;
    };

    slots.forEach((slot, slotIndex) => {
      const pinnedId = dayPins?.stops[slotIndex];
      if (pinnedId === FREE_SLOT) return void free.push(slot);
      const pinnedPlace = pinnedId ? byId.get(pinnedId) : undefined;
      const pinnedRole = pinnedPlace ? roleFor(slot, pinnedPlace) : null;
      if (pinnedPlace && pinnedRole && !used.has(pinnedPlace.id)) return add(slot, pinnedRole, pinnedPlace, pinnedNotes(slot, pinnedRole, pinnedPlace, ctx, last), true);

      if (slot === "morning" || slot === "afternoon") {
        const wantTrail = trailAllowed(t) && slot === "morning" && index % 2 === 1;
        const trail = wantTrail ? pick(specFor("trail", slot, ctx, last), taken) : null;
        if (trail) return add(slot, "trail", trail);
        const wantCulture = slot === "afternoon" && (has(t.lugares, "culture") || region === "centro");
        const attraction = wantCulture ? pick(specFor("culture", slot, ctx, last), taken) : null;
        if (attraction) return add(slot, "culture", attraction);
        const beach = pick(specFor("beach", slot, ctx, last), taken);
        if (beach) return add(slot, "beach", beach);
        // No beach (mountains) or none left nearby: an attraction (waterfall, viewpoint, museum), then a trail.
        const sight = pick(specFor("culture", slot, ctx, last), taken);
        if (sight) return add(slot, "culture", sight);
        return add(slot, "trail", trailAllowed(t) ? pick(specFor("trail", slot, ctx, last), taken) : null);
      }
      const role: Role = slot === "lunch" || slot === "dinner" ? "meal" : slot === "sunset" ? "sunset" : "night";
      add(slot, role, pick(specFor(role, slot, ctx, last), taken));
    });

    // Suggested schedule: each stop starts at its anchor or when the traveler gets there, whichever is later.
    let clockMin: number | null = null;
    let leaveAt: string | null = null;
    for (const stop of stops) {
      // Summer trails start early: strong sun from mid-morning, and the trail is emptier.
      const summerKids = stop.role === "beach" && hasSmallKids(t) && isHighSeason(month) && D.destination.kind === "beach";
      const anchor =
        stop.role === "trail" && stop.slot === "morning" && isHighSeason(month) && D.destination.kind === "beach"
          ? Math.min(anchorOf(t, stop.slot, ctx.sunsetMin), 7 * 60 + 30)
          : summerKids
            ? stop.slot === "morning" ? 8 * 60 : 15 * 60 + 30 // strong sun 10h–15h: beach early and late
            : anchorOf(t, stop.slot, ctx.sunsetMin);
      const arrive: number | null = clockMin === null ? null : clockMin + (stop.travel?.minutes ?? 0);
      const startMin: number = arrive === null ? anchor : Math.max(anchor, arrive);
      if (clockMin === null) leaveAt = clock(startMin - (stop.travel?.minutes ?? 0));
      const endMin: number =
        stop.role === "sunset" ? Math.max(startMin + 30, ctx.sunsetMin + 20) : summerKids && stop.slot === "morning" ? startMin + 150 : startMin + (stop.role === "meal" || stop.role === "night" ? durationOf(stop.role, stop.slot) : draftDuration(D.drafts.get(stop.place.id), durationOf(stop.role, stop.slot)));
      const open = OUTDOORS(stop.place) ? null : isOpenAt(hoursOf(stop.place), weekdayIndex, startMin);
      Object.assign(stop, { start: clock(startMin), end: clock(endMin), hoursNote: hoursNote(stop.place, open), closedAtStart: open === false });
      clockMin = endMin;
    }

    const pinnedRain = pins[index]?.rain ? byId.get(pins[index]!.rain!) : undefined;
    const rainPlan = pinnedRain && isRainSpot(pinnedRain) && !used.has(pinnedRain.id) ? pinnedRain : pick(rainSpec(ctx), taken);
    if (rainPlan) used.add(rainPlan.id);
    const tips: string[] = [];
    // SC-401 is the road to the north of the island (spec: ~60k vehicles/day, up to 90k in season).
    // Said once, on the first day it applies: repeated every day it pushed each day's stops down.
    if (!roadTipShown && D.destination.id === "florianopolis" && isHighSeason(month) && stops.some((st) => st.place.region === "norte")) {
      tips.push("Temporada: a SC-401, que leva ao Norte da Ilha, trava nos horários de praia; saia até as 8h");
      roadTipShown = true;
    }
    if (stops.some((s) => s.slot === "sunset")) tips.push(`Pôr do sol por volta das ${sunset}`);
    const proposalSpot = t.ocasiao === "proposal" && index === proposalDay(dates.length) ? stops.find((s) => s.slot === "sunset") : undefined;
    if (proposalSpot) {
      proposalSpot.why = ["Bom lugar para o pedido: vista aberta no fim da tarde", ...proposalSpot.why].slice(0, 4);
      const proposalDinner = stops.find((s) => s.slot === "dinner");
      tips.push(
        `Dia do pedido: chegue ao mirante uns 30 min antes do pôr do sol (${sunset}) e ${proposalDinner ? `reserve o jantar no ${proposalDinner.place.name} com antecedência` : "reserve um jantar perto da hospedagem com antecedência"}`,
      );
    }
    if (isHighSeason(month) && D.destination.kind === "beach" && hasSmallKids(t) && stops.some((s) => s.role === "beach")) {
      tips.push("Sol forte das 10h às 15h: praia cedo e no fim da tarde, almoço e descanso na sombra no meio do dia");
    }
    if (isHighSeason(month) && D.destination.kind === "beach" && stops.some((s) => s.role === "trail")) tips.push("Trilha no verão: comece cedo, leve água, protetor e chapéu");
    if (D.destination.kind === "mountain" && [6, 7, 8].includes(month)) tips.push("Frio de serra: manhãs com geada e neblina; leve casaco, gorro e luvas, e confira a estrada antes de subir aos mirantes");
    const wantsNight = t.noite === "live_music" || t.noite === "party";
    const dinner = stops.find((s) => s.slot === "dinner");
    if (wantsNight && t.ritmo !== "intense" && dinner) {
      const bar = pick(specFor("night", "night", ctx, dinner.place.geo), taken);
      if (bar) tips.push(`Quer esticar a noite? ${bar.name} fica a ${haversineKm(dinner.place.geo, bar.geo).toFixed(1).replace(".", ",")} km do jantar (opcional)`);
    }

    const titleStop = stops.find((s) => s.place.kind === "beach" || s.place.kind === "trail") ?? stops[0];
    const mainStop = stops.find((st) => st.place.kind !== "restaurant" && st.place.kind !== "bar") ?? stops[0];
    const shownRegion = mainStop?.place.region ?? region;
    const dayClimate = D.climate.find((c) => c.region === shownRegion && c.month === Number(date.slice(5, 7)));
    if (dayClimate?.sea_temp_c != null && dayClimate.sea_temp_c < 20 && stops.some((s) => s.place.kind === "beach")) {
      tips.push(`Mar frio nesta época (~${Math.round(dayClimate.sea_temp_c)}°): praia para caminhar e ver a paisagem${hasSmallKids(t) ? "; leve agasalho para as crianças" : ""}`);
    }
    return {
      number: index + 1,
      date,
      weekday: WEEKDAYS[weekdayIndex]!,
      region: shownRegion,
      title: index === 0 && version.arrival.mode !== "local" ? `Chegada · ${regionLabel(shownRegion)}` : titleStop ? `${titleStop.place.name}` : regionLabel(shownRegion),
      slots,
      free,
      stops,
      leaveAt,
      rainPlan,
      rainSwapTo: null,
      rainChance: dayClimate?.rain_chance_by_day[Number(date.slice(8, 10)) - 1] ?? null,
      sunset,
      tips,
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
  days.forEach((day, i) => {
    const ctx = ctxs[i]!;
    day.stops.forEach((stop, k) => {
      const next = day.stops[k + 1]?.place.geo ?? null;
      const prev = stop.from;
      const elsewhere = (id: string) => id !== stop.place.id && used.has(id);
      const options = rank(specFor(stop.role, stop.slot, ctx, prev), elsewhere, next, SWAP_OPTIONS);
      stop.alternatives = options.map((p) => p.id);
      stop.swapTo = cycle(options, stop.place.id);
    });
    if (day.rainPlan) {
      const current = day.rainPlan.id;
      day.rainSwapTo = cycle(rank(rainSpec(ctx), (id) => id !== current && used.has(id), null, SWAP_OPTIONS), current);
    }
  });

  if ((t.restricoes.includes("vegetarian") || t.restricoes.includes("vegan")) && !days.some((d) => d.stops.some((s) => s.why.some((w) => w.includes("vegetarian"))))) {
    warnings.push("Ainda temos poucos restaurantes com opção vegetariana confirmada no mapa. Confira o cardápio antes de ir.");
  }

  const lodgingTypes: Record<Category, string[]> = { mochileiro: ["hostel"], economico: ["hostel", "guest_house"], conforto: ["guest_house", "hotel", "apartment"], luxo: ["hotel"] };
  const lodging = D.places.lodging
    .filter((p) => (version.baseId.startsWith("region:") ? p.region === version.region : p.neighborhood === version.baseId) && lodgingTypes[version.category].includes(p.tags.tourism ?? ""))
    .sort((a, b) => completeness(b) - completeness(a) || (a.id < b.id ? -1 : 1))
    .slice(0, 3);
  if (!lodging.length) warnings.push(`Ainda não temos hospedagens ${categoryLabel(version.category).toLowerCase()} mapeadas em ${version.baseName}.`);

  const sides = D.destination.windSides;
  const windNote =
    windFrom && sides
      ? `Em ${MONTHS[month - 1]}, o vento costuma vir de ${WIND_LABEL[windFrom]} (média de 10 anos). ${SOUTHERLY.test(windFrom) ? `Com vento sul, as praias do ${regionLabel(sides.southerly)} ficam mais protegidas.` : NORTHERLY.test(windFrom) ? `Com vento norte, as praias do ${regionLabel(sides.northerly)} ficam mais protegidas.` : "Esse vento não favorece um lado da ilha; escolhemos praias pelo seu perfil."}`
      : null;
  const seasonNote = isHighSeason(month)
    ? D.destination.kind === "mountain"
      ? "Alta temporada de inverno: pousadas e restaurantes lotam nos fins de semana de frio; reserve com antecedência."
      : "Alta temporada: filas, trânsito e reservas obrigatórias em muitos restaurantes."
    : month === 7
      ? "Férias escolares de julho (as datas variam por estado): mais famílias viajando, reserve a hospedagem com antecedência."
      : null;

  const arrival = arrivalLegs(t, version.arrival, base.geo, baseName, month, version.local);
  const lastStop = days[days.length - 1]?.stops.at(-1);
  // The way back starts where the last day ends, not at the lodging (Jurerê → airport is not Lagoa → airport).
  const departureLegsList = departureLegs(t, version.arrival, lastStop?.place.geo ?? base.geo, lastStop?.place.name ?? baseName, month, version.local);
  // With a ticket: leave so that the legs before the trip home (transfer, check-in) end at its time.
  // Without: an assumption shown as such, 45 min after the last stop (bags, check-out).
  const main = departureLegsList.findIndex((l) => /^(Voo|Ônibus|Carro)\b/.test(l.label));
  const beforeMain = departureLegsList.slice(0, Math.max(0, main)).reduce((sum, l) => sum + l.minutes, 0);
  const departure = departureLegsList.length
    ? t.parte && version.arrival.mode !== "local"
      ? { leaveAt: clock(toMinutes(t.parte) - beforeMain), legs: departureLegsList, assumed: false }
      : { leaveAt: clock((lastStop ? toMinutes(lastStop.end) : 12 * 60) + 45), legs: departureLegsList, assumed: true }
    : null;
  return { version, days, lodging, arrivalLegs: arrival, departure, ownLodging, baseGeo: base.geo, climate, dateChoice: choice, windNote, seasonNote, warnings };
}

function beachWhy(t: TripParams, p: Candidate, region: RegionId, windFrom: string | null): string[] {
  const why: string[] = [];
  const sides = D.destination.windSides;
  if (sides && windFrom && SOUTHERLY.test(windFrom) && region === sides.southerly) why.push("Protegida do vento sul, comum neste mês");
  if (sides && windFrom && NORTHERLY.test(windFrom) && region === sides.northerly) why.push("Protegida do vento norte, comum neste mês");
  if (isSurf(p)) why.push("Praia de surfe, com ondas");
  if (isClassic(p) && (t.conhece === "first_time" || t.badalado === "popular")) why.push("Um clássico para quem vem pela primeira vez");
  if (!isClassic(p) && !CROWDED_BEACHES.has(p.id) && (t.badalado === "hidden" || t.conhece === "knows_well")) why.push("Menos conhecida pelos turistas");
  if (!why.length) why.push(`${regionLabel(p.region ?? region)}, perto do resto do dia`);
  const access = BEACH_ACCESS[p.id];
  if (access) why.push(access.note);
  if (NATURISM_BEACHES.has(p.id)) why.push("Praia oficial de naturismo");
  return why;
}

function restaurantWhy(t: TripParams, p: Candidate, slot: Slot, near: { lat: number; lng: number }, nearLodging: boolean): string[] {
  const why: string[] = [];
  const cuisine = p.tags.cuisine;
  if (cuisine) why.push(`Cozinha: ${cuisine.split(";").map((c) => CUISINE_PT[c.trim()] ?? c.trim().replace(/_/g, " ")).join(", ")}`);
  for (const style of t.comida) if (CUISINE_FOR[style]?.test(cuisine ?? "") && style !== "quiet") {
    why.push("Combina com o jeito que vocês gostam de comer");
    break;
  }
  const km = Math.max(0.1, Math.round(haversineKm(near, p.geo) * 10) / 10);
  // Same reference as the travel leg drawn above the stop (the previous stop), so the numbers agree.
  why.push(nearLodging ? "Perto da sua hospedagem, para jantar sem pegar estrada de novo" : `A ${km.toString().replace(".", ",")} km ${slot === "lunch" ? "do passeio da manhã" : "do programa anterior"}`);
  if (p.tags["diet:vegetarian"] === "yes" || p.tags["diet:vegetarian"] === "only") why.push("Tem opção vegetariana (OpenStreetMap)");
  return why.length ? why : ["Perto do roteiro do dia"];
}

export const fmt = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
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
export const dayRouteUrl = (base: LatLng, stops: LatLng[]) => {
  if (!stops.length) return null;
  const last = stops[stops.length - 1]!;
  const waypoints = stops.slice(0, -1).slice(0, 9).map((p) => `${p.lat},${p.lng}`).join("|");
  return `https://www.google.com/maps/dir/?api=1&origin=${base.lat},${base.lng}&destination=${last.lat},${last.lng}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}`;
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
  | { kind: "range"; min: number; max: number; unit: string; example: true }
  | { kind: "check"; label: string };

const roundPrice = (v: number) => (v >= 200 ? Math.round(v / 50) * 50 : Math.round(v / 5) * 5);
const range = (min: number, max: number, unit: string): PriceTag => ({ kind: "range", min: roundPrice(min), max: roundPrice(max), unit, example: true });

/** Example meal ranges move with the kind of place: a pizzeria is cheaper than a seafood house. */
function cuisineFactor(cuisine: string, cafe: boolean): number {
  if (cafe || /coffee_shop|ice_cream|bakery/.test(cuisine)) return 0.5;
  if (/pizza|burger|sandwich|pastel|empanada/.test(cuisine)) return 0.75;
  if (/japanese|sushi|french|fine_dining|steak_house/.test(cuisine)) return 1.25;
  if (/seafood|fish|oysters/.test(cuisine)) return 1.15;
  return 1;
}

export function placePrice(p: Candidate, category: Category): PriceTag {
  if (p.tags.fee === "no") return { kind: "free", label: "Gratuito (OpenStreetMap)" };
  if (p.kind === "beach") return { kind: "free", label: "Gratuito: praia é de acesso público" };
  if (isViewpoint(p)) return { kind: "free", label: "Gratuito" };
  if (p.kind === "trail") return { kind: "check", label: "Em geral sem ingresso: confira" };
  if (p.kind === "restaurant") {
    const [min, max] = EXAMPLE_ITEM_PRICES.meal[category];
    const f = cuisineFactor(p.tags.cuisine ?? "", p.tags.amenity === "cafe");
    const r10 = (v: number) => Math.round(v / 5) * 5;
    return range(r10(min * f), r10(max * f), "por pessoa");
  }
  if (p.kind === "bar") {
    const [min, max] = EXAMPLE_ITEM_PRICES.bar[category];
    return range(min, max, "por pessoa");
  }
  if (p.kind === "attraction") return p.tags.historic === "church" ? { kind: "check", label: "Em geral gratuito: confira" } : range(...EXAMPLE_ITEM_PRICES.attraction, "por pessoa");
  if (p.kind === "lodging") return lodgingPrice(category);
  return { kind: "check", label: "Preço a confirmar" };
}

export function lodgingPrice(category: Category): PriceTag {
  const night = EXAMPLE_PRICES.lodgingNight[category];
  const [lo, hi] = EXAMPLE_ITEM_PRICES.lodgingSpread;
  return range(night * lo, night * hi, "por noite");
}

/** Arrival cost per person, from the same estimate used in the budget. */
export function arrivalPrice(t: TripParams, version: Version): PriceTag | null {
  const line = version.costs.lines.find((l) => l.key === "arrival");
  if (!line || version.arrival.mode === "local") return null;
  const people = Math.max(1, travelerCount(t));
  const [lo, hi] = EXAMPLE_ITEM_PRICES.transportSpread;
  const perPerson = version.arrival.mode === "own_car" ? line.value : line.value / people;
  return range(perPerson * lo, perPerson * hi, version.arrival.mode === "own_car" ? "ida e volta, o carro" : "ida e volta, por pessoa");
}

