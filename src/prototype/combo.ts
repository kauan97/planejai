/**
 * Combined trips, stage A (docs/desenho-cidades-combinadas.md, approved 05/12/2026): two cities on the coast.
 * A combination is two single-city itineraries joined by a moving day, so the engine, the curation and the
 * versions are reused as they are:
 *   - leg 1 runs from day 1 to the moving day (its last day keeps the morning and lunch);
 *   - leg 2 runs from the moving day (it starts when the traveler arrives, after the drive) to the end;
 *   - the order ends near where the traveler arrived (same airport both ways, tech lead's decision);
 *   - each city gets at least 2 nights; the city the traveler picked first gets the extra night.
 */
import { localToday } from "./today";
import { DESTINATIONS, type DestinationId } from "../data/destinations";
import { haversineKm } from "./cities";
import { buildItinerary, buildVersions, itineraryCosts, originOf, tripDatesOf, withAirportOf, type BuildOptions, type Itinerary, type ItineraryCosts, type Pins, type Version } from "./engine";
import { EXAMPLE_PRICES } from "./prices";
import comboRoutes from "../../data/br/combo-routes.json";
import type { TripParams } from "./params";
import { travelerCount } from "./trip";

export { comboMinDays, comboPair, combinableWith, noCarChosen } from "./combo-pairs";
import { comboMinDays, comboPair, noCarChosen } from "./combo-pairs";
const MIN_NIGHTS = 2;
/** The mountains need 3 nights: the arrival and the moving day leave little time otherwise (travel-critic, 05/12/2026). */
const minNightsOf = (id: DestinationId) => (DESTINATIONS[id].kind === "mountain" ? 3 : MIN_NIGHTS);

/** Whether the trip is a valid combination right now (pair offered, enough days). */
export function isCombo(t: TripParams): t is TripParams & { destino: DestinationId; com: DestinationId } {
  if (!t.com || t.destino === "auto" || t.com === t.destino) return false;
  const min = comboMinDays(t.destino, t.com, t.inicio ? Number(t.inicio.slice(5, 7)) : t.mes, t.criancas);
  return min !== null && t.dias >= min && !(comboPair(t.destino, t.com)!.needsCar && noCarChosen(t.locomocao));
}

export type ComboLeg = { destino: DestinationId; trip: TripParams; days: number; nights: number; firstDay: number };
export type ComboPlan = { legs: [ComboLeg, ComboLeg]; airportOf: DestinationId | null };

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/**
 * Order and nights. Flying: one airport (Floripa's when Floripa is in the pair, else Navegantes) and the
 * last city is the one by that airport. Otherwise the last city is the one nearest home (shorter drive
 * back, tired, on the last day).
 */
/** Middle of a destination's regions. */
function center(id: DestinationId) {
  const regions = Object.values(DESTINATIONS[id].regions) as { center: { lat: number; lng: number } }[];
  return { lat: regions.reduce((s, r) => s + r.center.lat, 0) / regions.length, lng: regions.reduce((s, r) => s + r.center.lng, 0) / regions.length };
}

export function planCombo(t: TripParams, flying: boolean): ComboPlan | null {
  if (!isCombo(t)) return null;
  const a = t.destino;
  const b = t.com;
  const airportOf: DestinationId | null = flying ? (a === "florianopolis" || b === "florianopolis" ? "florianopolis" : a === "balneario-camboriu" || b === "balneario-camboriu" ? "balneario-camboriu" : a) : null;
  let last: DestinationId;
  if (airportOf) {
    const hub = DESTINATIONS[airportOf].hubs.airport.geo;
    last = haversineKm(center(a), hub) <= haversineKm(center(b), hub) ? a : b;
  } else {
    const home = originOf(t);
    last = haversineKm(center(a), home) <= haversineKm(center(b), home) ? a : b;
  }
  const first = last === a ? b : a;
  const nights = t.dias - 1;
  // The city picked first (destino) gets the extra night; never under 2 each.
  const nightsA = Math.max(minNightsOf(a), Math.min(nights - minNightsOf(b), Math.ceil(nights / 2)));
  const nightsOf = (id: DestinationId) => (id === a ? nightsA : nights - nightsA);
  const n1 = nightsOf(first);
  const n2 = nightsOf(last);
  const start = t.inicio;
  // With Bombinhas the trip goes by car: a rented one unless the traveler drives their own (needsCar).
  const needsCar = comboPair(a, b)!.needsCar && t.locomocao === "any" && t.chegada !== "own_car";
  const base = { ...t, com: undefined, ...(needsCar ? { locomocao: "rental_car" as const } : {}) };
  const leg1: ComboLeg = {
    destino: first,
    nights: n1,
    days: n1 + 1,
    firstDay: 0,
    // The moving day is leg 1's last day: no ticket home (parte) there, the trip goes on.
    trip: { ...base, destino: first, dias: n1 + 1, parte: undefined, quero: t.quero },
  };
  const leg2: ComboLeg = {
    destino: last,
    nights: n2,
    days: n2 + 1,
    firstDay: n1,
    trip: { ...base, destino: last, dias: n2 + 1, inicio: start ? addDays(start, n1) : undefined, quero: t.quero },
  };
  return { legs: [leg1, leg2], airportOf };
}

export type Transfer = { from: string; to: string; fromCity: string; toCity: string; km: number; minutes: number; byCar: boolean; leaveAt: string; arriveAt: string; cost: number; /** The road takes the lunch hour. */ lunchOnRoad: boolean; heavyTraffic: boolean; busToBombinhas: boolean; mountain: boolean };

const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(Math.round(minutes % 60)).padStart(2, "0")}`;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const round5 = (n: number) => Math.round(n / 5) * 5;

export type ComboItinerary = Itinerary & {
  combo: { legs: { destino: DestinationId; name: string; version: Version; itinerary: Itinerary; firstDay: number; days: number; nights: number }[]; transfer: Transfer; movingDay: number };
};

/**
 * The combined itinerary. `version` is the chosen version of the city picked first (destino); the other city
 * takes its own first version. Pins are global per day; the moving day's pins split at leg 1's slots.
 */
export function buildCombo(t: TripParams, chosen: Version | null, options: BuildOptions = {}): ComboItinerary | null {
  const probe = isCombo(t) ? buildVersions({ ...t, com: undefined }) : [];
  const head = chosen ?? probe[0];
  if (!head) return null;
  // One set of dates for the whole trip (only the month given: the best stretch for all the days), then each leg.
  const whole = tripDatesOf({ ...t, com: undefined }, options.today ?? localToday());
  const plan = planCombo({ ...t, inicio: whole.dates[0] }, head.arrival.mode === "flight");
  if (!plan) return null;
  const [l1, l2] = plan.legs;
  return withAirportOf(plan.airportOf, () => {
    const versionFor = (leg: ComboLeg) => {
      const list = buildVersions(leg.trip);
      return (leg.destino === t.destino && chosen ? list.find((v) => v.id === chosen.id) : null) ?? list[0]!;
    };
    const v1 = versionFor(l1);
    const pins = options.pins ?? [];
    // The moving day's traffic decides how much of that day stays in the first city.
    const date = addDays(l1.trip.inicio ?? whole.dates[0]!, l1.days - 1);
    const month = Number(date.slice(5, 7));
    // The coast's high season jams the BR-101; the mountains' winter season does not (bug: Floripa–Urubici in June took 6h30).
    const high = [l1.destino, l2.destino].some((id) => DESTINATIONS[id].kind !== "mountain" && (DESTINATIONS[id].highSeason as readonly number[]).includes(month));
    // Peak (26/12–05/01) and summer weekends jam the BR-101 even more.
    const mmdd = date.slice(5, 10);
    const peak = mmdd >= "12-26" || mmdd <= "01-05";
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const traffic = !high ? 1 : peak ? 2 : weekday === 0 || weekday === 6 ? 1.8 : 1.6;
    // Heavy traffic: only the morning in the first city, leave right after it, lunch on the way (travel-critic).
    // `parte` trims the last day by the clock (the leg's own trip home is dropped, so it only shapes that day).
    // Long drives (~3 h or more, Urubici and Blumenau with the far coast) also leave after the morning: never
    // arriving after dark on a mountain road (05/12/2026).
    const v2early = versionFor(l2);
    const earlyKey = [`${l1.destino}:${v1.baseId}`, `${l2.destino}:${v2early.baseId}`].sort().join("|");
    const earlyRoute = (comboRoutes.routes as Record<string, { km: number; minutes: number } | undefined>)[earlyKey];
    const longDrive = (earlyRoute ? earlyRoute.minutes : haversineKm(center(l1.destino), center(l2.destino)) * 1.3) * traffic >= 170;
    const leaveBy = traffic > 1 || longDrive ? { parte: v1.arrival.mode === "flight" ? "16:00" : "14:00" } : {};
    const pins1: Pins = pins.slice(0, l1.days);
    const it1 = buildItinerary({ ...l1.trip, ...leaveBy }, v1, { ...options, pins: pins1 });
    const lastDay1 = it1.days[it1.days.length - 1]!;
    const lastStop1 = lastDay1.stops[lastDay1.stops.length - 1];
    let leaveAt = Math.max(toMin(lastStop1 ? lastStop1.end : "11:00") + 30, traffic > 1 || longDrive ? 9 * 60 + 30 : 11 * 60);
    // Moving day: the drive between the two lodging areas (straight line × road factor, slower in high season).
    // Leaving the island (bridges, Via Expressa) makes the road longer than the coast's factor (travel-critic).
    const island = l1.destino === "florianopolis" || l2.destino === "florianopolis";
    const roadFactor = Math.max(DESTINATIONS[l1.destino].roadFactor, DESTINATIONS[l2.destino].roadFactor, island ? 1.45 : 1.3);
    const v2probe = versionFor(l2);
    // Road km and free-flow time between the two bases (OSRM, data/br/combo-routes.json); the straight line ×
    // road factor only when a base is not in the table (the traveler's own hotel).
    const routeKey = [`${l1.destino}:${v1.baseId}`, `${l2.destino}:${v2probe.baseId}`].sort().join("|");
    const route = !t.hosp ? (comboRoutes.routes as Record<string, { km: number; minutes: number } | undefined>)[routeKey] : undefined;
    const km = route ? route.km : Math.round(haversineKm(it1.baseGeo, buildItinerary({ ...l2.trip, chega: "15:00" }, v2probe, { today: options.today }).baseGeo) * roadFactor);
    // OSRM is free flow: +15% for towns and lights, +10 min to load the car; then the season's traffic.
    const byCar = v1.local === "own_car" || v1.local === "rental_car" || v1.arrival.mode === "own_car";
    // By bus: +30 min from the bus station to the lodging (travel-critic, 05/12/2026).
    const minutes = (route ? round5((route.minutes * 1.15 + 10) * traffic) : round5(((km / 55) * 60 + (island ? 25 : 15)) * traffic)) + (byCar ? 0 : 30);
    // Up the mountains: arrive by 16h from April to September (fog, frost, early dark) and by 17h otherwise; the
    // stops of the first city that no longer fit become free (travel-critic, 05/12/2026).
    const mountain = DESTINATIONS[l1.destino].kind === "mountain" || DESTINATIONS[l2.destino].kind === "mountain";
    if (DESTINATIONS[l2.destino].kind === "mountain") {
      const arriveBy = month >= 4 && month <= 9 ? 16 * 60 : 17 * 60;
      if (leaveAt + minutes > arriveBy) {
        leaveAt = Math.max(8 * 60, arriveBy - minutes);
        const late = lastDay1.stops.filter((st) => toMin(st.end) > leaveAt - 15);
        lastDay1.stops = lastDay1.stops.filter((st) => !late.includes(st));
        lastDay1.free = [...lastDay1.free, ...late.map((st) => st.slot).filter((slot) => !lastDay1.free.includes(slot))];
      }
    }
    const arriveAt = Math.max(leaveAt + minutes, 14 * 60);
    // One car for the whole trip: the second city moves the same way as the first (travel-critic).
    const carLocal = v1.local === "own_car" || v1.local === "rental_car" ? v1.local : null;
    const t2: TripParams = { ...l2.trip, chega: clock(arriveAt), ...(carLocal && t.locomocao === "any" ? { locomocao: carLocal } : {}) };
    const v2 = versionFor({ ...l2, trip: t2 });
    // Pins of leg 2: its first day takes what is left of the moving day after leg 1's slots.
    const moving = pins[l1.days - 1];
    const pins2: Pins = moving ? [{ stops: moving.stops.slice(lastDay1.slots.length), rain: moving.rain }, ...pins.slice(l1.days)] : pins.slice(l1.days);
    const it2 = buildItinerary(t2, v2, { ...options, pins: pins2, afterDrive: true });
    const people = Math.max(1, travelerCount(t));
    const cost = byCar ? km * EXAMPLE_PRICES.carPerKm : km * EXAMPLE_PRICES.busPerPerson.perKm * people;
    const transfer: Transfer = {
      from: it1.version.baseName,
      to: it2.version.baseName,
      fromCity: DESTINATIONS[l1.destino].shortName,
      toCity: DESTINATIONS[l2.destino].shortName,
      km,
      minutes,
      byCar,
      leaveAt: clock(leaveAt),
      arriveAt: clock(arriveAt),
      cost: Math.round(cost / 10) * 10,
      lunchOnRoad: leaveAt <= 12 * 60 + 30 && leaveAt + minutes >= 13 * 60 + 30,
      heavyTraffic: traffic > 1,
      mountain,
      // Without a car, Bombinhas means an intercity bus to Porto Belo/Itajaí and a local one (travel-critic).
      busToBombinhas: !byCar && (l1.destino === "bombinhas" || l2.destino === "bombinhas"),
    };
    // One list of days: leg 1, the moving day (leg 1's morning + leg 2's afternoon), leg 2.
    const first2 = it2.days[0]!;
    // A program after the move: the rainy plan is in the city they sleep in, not in the one left behind (travel-critic, 28/12/2026).
    const rain = first2.stops.some((st) => st.role !== "meal" && st.role !== "night") ? { rainPlan: first2.rainPlan, rainFarKm: first2.rainFarKm, rainSwapTo: first2.rainSwapTo } : {};
    const movingDay = { ...lastDay1, slots: [...lastDay1.slots, ...first2.slots], free: [...lastDay1.free, ...first2.free], stops: [...lastDay1.stops, ...first2.stops], sunset: first2.sunset, ...rain };
    const days = [...it1.days.slice(0, -1), movingDay, ...it2.days.slice(1)].map((d, i) => ({ ...d, number: i + 1 }));
    const merged: ComboItinerary = {
      ...it1,
      dateChoice: whole.choice,
      days,
      // "Vou ficar aqui" sets one base for the whole trip, not for two cities yet: the registered ones stay first
      // in each city's list, with their tag, as before the card.
      lodging: [...it1.registered.map((r) => r.place), ...it1.lodging, ...it2.registered.map((r) => r.place), ...it2.lodging],
      registered: [],
      departure: it2.departure,
      notices: [...it1.notices, ...it2.notices.filter((n) => !it1.notices.some((m) => m.id === n.id))],
      warnings: [...it1.warnings, ...it2.warnings],
      requested: [...it1.requested, ...it2.requested],
      unplaced: [...it1.unplaced, ...it2.unplaced].filter((u) => !it1.requested.includes(u.id) && !it2.requested.includes(u.id)).filter((u, i, all) => all.findIndex((x) => x.id === u.id) === i),
      combo: {
        legs: [
          { destino: l1.destino, name: DESTINATIONS[l1.destino].shortName, version: it1.version, itinerary: it1, firstDay: 0, days: l1.days, nights: l1.nights },
          { destino: l2.destino, name: DESTINATIONS[l2.destino].shortName, version: it2.version, itinerary: it2, firstDay: l1.days - 1, days: l2.days, nights: l2.nights },
        ],
        transfer,
        movingDay: l1.days - 1,
      },
    };
    return merged;
  });
}

/** Costs of a combined trip: the arrival once, each city's lodging and days, and the drive between them. */
export function comboCosts(t: TripParams, it: ComboItinerary): ItineraryCosts {
  const [a, b] = it.combo.legs;
  const ca = itineraryCosts({ ...t, com: undefined, destino: a!.destino, dias: a!.days }, a!.itinerary);
  const cb = itineraryCosts({ ...t, com: undefined, destino: b!.destino, dias: b!.days, chega: undefined }, b!.itinerary);
  const lines = ca.lines.map((l) => {
    if (l.key === "arrival") return l;
    const other = cb.lines.find((m) => m.key === l.key);
    return other ? { ...l, value: l.value + other.value } : l;
  });
  for (const l of cb.lines) if (l.key !== "arrival" && !lines.some((m) => m.key === l.key)) lines.push(l);
  lines.push({ key: "transfer", label: `${it.combo.transfer.fromCity} → ${it.combo.transfer.toCity}`, value: it.combo.transfer.cost, detail: `~${it.combo.transfer.km} km` });
  const subtotal = lines.reduce((s, l) => s + l.value, 0);
  const reserve = Math.round((subtotal * 0.1) / 10) * 10;
  const total = subtotal + reserve;
  const people = Math.max(1, travelerCount(t));
  return { lines, reserve, total, perPerson: Math.round(total / people), gap: t.orcamento ? total - t.orcamento : null, toConfirm: ca.toConfirm + cb.toConfirm, unpriced: [...new Set([...ca.unpriced, ...cb.unpriced])] };
}
