/**
 * What the traveler asked for and what each ask became (28/12/2026, docs/desenho-satisfacao-roteiro.md, point 3): on
 * which days it is, or why it is not there. Read by the top of the itinerary and by the PDF's summary (brief.ts).
 * Only from the trip and the itinerary: a reason is a rule that did apply, or a neutral line; never a guess.
 */
import { DESTINATIONS, townId, type DestinationId } from "../data/destinations";
import { haversineKm } from "./cities";
import { cuisineIs, placeById, type Itinerary, type Stop } from "./engine";
import type { TripParams } from "./params";
import { isStroll } from "./registry";
import { strollName, textOf } from "./text";

export type Asked = {
  key: string;
  label: string;
  /** The first stop of each day that answers it. */
  days: { n: number; slot: Stop["slot"] }[];
  everyDay?: true;
  /** Only when it is on no day. */
  reason?: string;
};

type Leg = { destino: DestinationId; firstDay: number };
const TASTING = /^(winery|brewery)_visit$/;
/** The engine's reach without a car, day trips aside (engine.ts NO_CAR_DAY_KM). */
const NO_CAR_KM = 22;

export function asked(t: TripParams, it: Itinerary, options: { edited?: boolean } = {}): Asked[] {
  const T = textOf(t.lang);
  const B = T.brief;
  const W = B.whyNot;
  const combo = "combo" in it ? (it as Itinerary & { combo: { legs: Leg[] } }).combo.legs : null;
  const cities = combo ? combo.map((l) => l.destino) : t.destino === "auto" ? [] : [t.destino];
  const month = Number(it.days[0]?.date.slice(5, 7) ?? t.mes);
  const hasCar = it.version.local === "own_car" || it.version.local === "rental_car";
  const daysWith = (test: (s: Stop) => boolean) =>
    it.days.flatMap((d) => {
      const stop = d.stops.find(test);
      return stop ? [{ n: d.number, slot: stop.slot }] : [];
    });

  const out: Asked[] = [];
  const add = (key: string, label: string, days: Asked["days"], reason: () => string) =>
    out.push(days.length ? { key, label, days } : { key, label, days, reason: options.edited ? W.edited : reason() });
  const noDrinks = () => (t.criancas.length ? W.kids : t.gest ? W.gest : t.evitar.includes("alcohol") ? W.alcohol : null);

  for (const id of t.quero) {
    const days = daysWith((s) => s.place.id === id);
    const left = it.unplaced.find((u) => u.id === id);
    const city = cities.find((c) => placeById(c, id));
    const place = city ? placeById(city, id) : null;
    const name = left?.name ?? (place && city ? (isStroll(place) ? strollName(t.lang, place.name, DESTINATIONS[city].shortName) : place.name) : null);
    if (!name) continue;
    add(`quero:${id}`, name, days, () => {
      const months = place?.tags["roteirosc:months"];
      if (TASTING.test(place?.tags["roteirosc:experience"] ?? "") && noDrinks()) return noDrinks()!;
      if (months && !months.split(",").map(Number).includes(month)) return W.season;
      if (place && !hasCar && haversineKm(place.geo, it.baseGeo) > NO_CAR_KM) return W.noCar;
      return W.noRoom;
    });
  }

  if (!combo && t.destino !== "auto") {
    const city = DESTINATIONS[t.destino];
    const regions: Record<string, { label: string; town?: string }> = city.regions;
    const townOf = (region: string) => (regions[region]?.town ? townId(regions[region]!.town!) : t.destino);
    for (const town of t.cidades) {
      const name = town === t.destino ? city.shortName : Object.values(regions).find((r) => r.town && townId(r.town) === town)?.town;
      if (!name) continue;
      const days = daysWith((s) => s.place.region !== null && townOf(s.place.region) === town);
      add(`cidade:${town}`, name, days, () => (it.days.length < 3 ? W.townShort : hasCar ? W.noRoom : W.townNoCar));
      if (days.length > 1 && days.length === it.days.filter((d) => d.stops.length).length) out.at(-1)!.everyDay = true;
    }
  }

  const experience = { brewery: "brewery", colonial_cafe: "teatime", winery: "winery" } as const;
  for (const kind of t.inclui) {
    const tour = kind === "boat" || kind === "adventure" || kind === "guided_tour";
    add(
      kind,
      B.labels[kind],
      daysWith((s) => (tour ? s.place.tags["roteirosc:tour"] === kind : s.role === experience[kind])),
      () => ((kind === "brewery" || kind === "winery") && noDrinks()) || (it.days.length < 2 ? W.short : W.none),
    );
  }
  if (t.noite.includes("party")) add("party", B.labels.party, daysWith((s) => s.place.tags["roteirosc:experience"] === "nightclub"), () => (t.gest ? W.gest : W.none));
  if (t.noite.includes("sunset_drinks")) add("sunset_drinks", B.labels.sunset_drinks, daysWith((s) => s.role === "sunset"), () => W.sunset);
  if (t.ocasiao === "proposal") add("proposal", B.labels.proposal, daysWith((s) => s.role === "sunset" && s.why.includes(T.why.proposal)), () => W.sunset);
  for (const kind of t.cozinha) add(`cozinha:${kind}`, T.cuisinePref[kind].replace(/^./, (c) => c.toUpperCase()), daysWith((s) => s.role === "meal" && cuisineIs(s.place, kind)), () => W.none);
  return out;
}
