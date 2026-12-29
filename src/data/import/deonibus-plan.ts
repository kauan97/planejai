/**
 * Which DeÔnibus tickets take someone from a city to a destination (pure part of `npm run data:deonibus`).
 *
 * Learned on 28/12/2026 (a user in Caraguatatuba got a 404 to Balneário Camboriú): their page exists per
 * ROUTE, not per city, and only for the routes in their public sitemap; and some listed routes have no bus
 * on sale at all (every route to Bombinhas). So a link only ships when the route is in the sitemap and had
 * buses on sale when checked.
 */
import { haversineKm } from "../../prototype/cities";
import { normalizeName, type BusLeg, type BusPlan } from "../../prototype/origins";

export type City = { id: string; name: string; region: string; geo: { lat: number; lng: number } };

export const cityBase = (c: Pick<City, "name" | "region">) => `${normalizeName(c.name).replace(/[^a-z0-9]+/g, "-")}-${c.region.toLowerCase()}`;

/** Big stations where a change of bus makes sense. */
export const BUS_HUBS = [
  "sao-paulo-sp", "campinas-sp", "ribeirao-preto-sp", "sorocaba-sp", "registro-sp", "curitiba-pr", "londrina-pr", "maringa-pr", "cascavel-pr", "ponta-grossa-pr", "guarapuava-pr", "foz-do-iguacu-pr",
  "porto-alegre-rs", "passo-fundo-rs", "caxias-do-sul-rs", "santa-maria-rs", "florianopolis-sc", "joinville-sc", "balneario-camboriu-sc", "itajai-sc", "blumenau-sc", "lages-sc", "chapeco-sc", "criciuma-sc", "joacaba-sc", "rio-do-sul-sc",
  "rio-de-janeiro-rj", "belo-horizonte-mg", "brasilia-df", "goiania-go", "campo-grande-ms",
];
/** Where the online ticket ends when nothing is sold to the destination itself. */
export const GATEWAYS: Record<string, string[]> = {
  bombinhas: ["balneario-camboriu-sc", "itapema-sc"],
  urubici: ["florianopolis-sc", "lages-sc"],
  garopaba: ["florianopolis-sc"],
  "balneario-camboriu": ["itajai-sc"],
};
/** A change may lengthen the trip this much (straight line), never send people the wrong way. */
export const detourOk = (viaKm: number, directKm: number) => viaKm <= Math.max(directKm * 1.35, directKm + 120);
/** How far the neighbor city may be (straight line). */
export const NEIGHBOR_KM = 80;

/** Whole-city forms and main stations; neighborhoods and airports are left out. */
const FORM = /^(.+?-[a-z]{2})(?:-(todos|rodoviaria.*|terminal.*))?$/;
const formRank = (slug: string) => (slug.endsWith("-todos") ? 0 : /-(rodoviaria|terminal)-/.test(slug) ? 2 : 1);

/** "caraguatatuba-sp>sao-paulo-sp" → the listed slug pairs, whole-city forms first. */
export function indexRoutes(pairs: [string, string][], bases: ReadonlySet<string>): Map<string, [string, string][]> {
  const baseOf = (slug: string) => {
    const base = FORM.exec(slug)?.[1];
    return base && bases.has(base) ? base : null;
  };
  const out = new Map<string, [string, string][]>();
  for (const [from, to] of pairs) {
    const [a, b] = [baseOf(from), baseOf(to)];
    if (!a || !b || a === b) continue;
    const key = `${a}>${b}`;
    const list = out.get(key);
    if (list) list.push([from, to]);
    else out.set(key, [[from, to]]);
  }
  for (const list of out.values()) list.sort((x, y) => formRank(x[0]) + formRank(x[1]) - formRank(y[0]) - formRank(y[1]) || x.join().localeCompare(y.join()));
  return out;
}

export type Planner = {
  cities: ReadonlyMap<string, City>;
  routes: ReadonlyMap<string, [string, string][]>;
  /** The first listed form with buses on sale, or null. */
  sold: (key: string) => Promise<[string, string] | null>;
};

async function legOf(p: Planner, a: string, b: string): Promise<BusLeg | null> {
  if (!p.routes.has(`${a}>${b}`)) return null;
  const pair = await p.sold(`${a}>${b}`);
  if (!pair) return null;
  const back = (p.routes.get(`${b}>${a}`) ?? []).some(([f, t]) => f === pair[1] && t === pair[0]);
  return { from: pair[0], to: pair[1], leaves: p.cities.get(a)!.name, arrives: p.cities.get(b)!.name, back };
}

/** Direct, else one change at the hub with the smallest detour. */
async function reach(p: Planner, a: string, b: string): Promise<BusLeg[] | null> {
  const direct = await legOf(p, a, b);
  if (direct) return [direct];
  const [from, to] = [p.cities.get(a)!, p.cities.get(b)!];
  const straight = haversineKm(from.geo, to.geo);
  const hubs = BUS_HUBS.filter((h) => h !== a && h !== b && p.routes.has(`${a}>${h}`) && p.routes.has(`${h}>${b}`))
    .map((h) => ({ h, km: haversineKm(from.geo, p.cities.get(h)!.geo) + haversineKm(p.cities.get(h)!.geo, to.geo) }))
    .filter(({ km }) => detourOk(km, straight))
    .sort((x, y) => x.km - y.km);
  for (const { h } of hubs.slice(0, 5)) {
    const second = await legOf(p, h, b);
    const first = second && (await legOf(p, a, h));
    if (first) return [first, second];
  }
  return null;
}

/** The tickets from a city to a destination: to it, or to the big station near it. */
export async function planTrip(p: Planner, origin: string, destination: { id: string; base: string }): Promise<BusPlan | null> {
  if (origin === destination.base) return null;
  const straight = await reach(p, origin, destination.base);
  if (straight) return { legs: straight };
  const gateways = (GATEWAYS[destination.id] ?? []).filter((g) => p.cities.has(g));
  if (gateways.includes(origin)) return null;
  const options: BusLeg[][] = [];
  for (const g of gateways) {
    const legs = await reach(p, origin, g);
    if (legs) options.push(legs);
  }
  // The first gateway wins a tie: it is the one with more buses and rides onward.
  const best = options.sort((x, y) => x.length - y.length)[0];
  return best ? { legs: best } : null;
}

/** Cities with nothing on sale borrow the plan of the nearest one that has it. */
export function borrowFromNeighbor(city: City, planned: { city: City; plan: BusPlan }[], destinationGeo: City["geo"]): BusPlan | null {
  const straight = haversineKm(city.geo, destinationGeo);
  const near = planned
    .map((x) => ({ ...x, km: haversineKm(city.geo, x.city.geo) }))
    // Close to the destination a neighbor adds nothing: people take a ride or a local bus.
    .filter((x) => x.km <= NEIGHBOR_KM && x.km < straight && !x.plan.start)
    .sort((x, y) => x.km - y.km || x.city.id.localeCompare(y.city.id))[0];
  return near ? { start: near.city.name, legs: near.plan.legs } : null;
}

/** Routes we link that their sitemap no longer lists: each one is a button that opens a 404. The way back is the same page (returnDate). */
export function missingRoutes(plans: Record<string, Record<string, BusPlan>>, published: [string, string][]): { total: number; missing: string[] } {
  const live = new Set(published.map(([from, to]) => `${from}/${to}`));
  const ours = new Set(Object.values(plans).flatMap((byDest) => Object.values(byDest).flatMap((p) => p.legs.map((l) => `${l.from}/${l.to}`))));
  return { total: ours.size, missing: [...ours].filter((r) => !live.has(r)).sort() };
}
