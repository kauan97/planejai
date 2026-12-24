/**
 * Destination data the engine reads, shared by the server and the browser. Who loads it differs:
 * data.ts on the server (tests, future public pages), load-client.ts in the browser (itinerary).
 * The engine only reads from here, so it runs the same on both sides.
 */
import { DESTINATIONS, type Destination, type DestinationId } from "../data/destinations";
import type { CandidateKind, ClimateMonth } from "../data/schemas";
import type { RuntimeData, RuntimeDraft, RuntimeExtras, RuntimePhoto, RuntimePlace, RuntimeSpanish, RuntimeStay } from "./runtime";

export type DestinationData = {
  destination: Destination;
  places: Record<CandidateKind, RuntimePlace[]>;
  neighborhoods: RuntimeData["neighborhoods"];
  climate: ClimateMonth[];
  photos: Record<string, RuntimePhoto>;
  /** Draft by place id; places without one score neutral. */
  drafts: Map<string, RuntimeDraft>;
  /**
   * Search-only places (Overture): found by "＋ Adicionar" and "Já tenho reserva", usable when the
   * traveler picks them, never recommended by the engine. Empty until loaded (registerExtras).
   */
  extras: Map<string, RuntimePlace & { locality: string | null }>;
  extrasLoaded: boolean;
  /**
   * "Passeio por <bairro>": one pseudo-place per neighborhood (`bairro-<id>`, an attraction tagged
   * `planejai=stroll`), usable only when the traveler asks for it ("Não quero perder"), never picked by the engine.
   */
  strolls: Map<string, RuntimePlace>;
  /** Ice cream, açaí and cafés for an afternoon stop (and the summer tip after the beach): never a meal, so out of `places`. */
  sweets: RuntimePlace[];
  /** Registered lodgings' cards by place id (the place itself is in `places.lodging`). */
  stays: Map<string, RuntimeStay>;
  /**
   * Spanish of our Portuguese texts (stage E2): the draft's reason and description, the curated cuisine reason, the
   * programs' names. Null until loaded (registerSpanish); a text without Spanish falls back to the rule reasons.
   */
  es: RuntimeSpanish | null;
};

export const STROLL_PREFIX = "bairro-";
export const isStroll = (p: { tags: Record<string, string | undefined> }) => p.tags.planejai === "stroll";
const strollsOf = (raw: RuntimeData): Map<string, RuntimePlace> =>
  new Map(
    raw.neighborhoods
      .filter((n) => n.region !== null)
      .map((n): [string, RuntimePlace] => [
        `${STROLL_PREFIX}${n.id}`,
        { id: `${STROLL_PREFIX}${n.id}`, kind: "attraction", name: n.name, geo: n.geo, neighborhood: n.id, region: n.region, tags: { planejai: "stroll" }, wikidata: null } as RuntimePlace,
      ]),
  );

const loaded = new Map<DestinationId, DestinationData>();

/** Registers the runtime file of a destination (already parsed JSON). */
export function register(id: DestinationId, raw: RuntimeData): DestinationData {
  const data: DestinationData = {
    destination: DESTINATIONS[id],
    places: raw.places as DestinationData["places"],
    neighborhoods: raw.neighborhoods,
    climate: raw.climate,
    photos: raw.photos,
    drafts: new Map(raw.drafts.map((d) => [d.id, d])),
    extras: loaded.get(id)?.extras ?? new Map(),
    extrasLoaded: loaded.get(id)?.extrasLoaded ?? false,
    strolls: strollsOf(raw),
    es: loaded.get(id)?.es ?? null,
    stays: new Map((raw.stays ?? []).map((st) => [st.id, st])),
    sweets: (raw.sweets ?? []).map(([sid, name, lat, lng, region, neighborhood, cuisine, why]) => ({
      id: sid,
      kind: "restaurant",
      name,
      geo: { lat, lng },
      region,
      neighborhood,
      tags: { amenity: cuisine === "coffee_shop" ? "cafe" : "ice_cream", cuisine, ...(why ? { "roteirosc:why": why } : {}) },
      wikidata: null,
      source: "overture" as const,
    })),
  };
  loaded.set(id, data);
  return data;
}

export const isLoaded = (id: DestinationId) => loaded.has(id);

/** Adds the search-only places of a loaded destination (the browser fetches them when needed). */
export function registerExtras(id: DestinationId, raw: RuntimeExtras): void {
  const data = loaded.get(id);
  if (!data) throw new Error(`destino '${id}' não carregado antes da busca`);
  data.extras = new Map(
    raw.places.map(([pid, name, kind, lat, lng, region, locality, from]) => [pid, { id: pid, name, kind, geo: { lat, lng }, region, neighborhood: null, tags: {}, wikidata: null, locality, source: from === "f" ? ("foursquare" as const) : ("overture" as const) }]),
  );
  data.extrasLoaded = true;
}
/** Adds the Spanish texts of a loaded destination (the Spanish pages fetch them with the data). */
export function registerSpanish(id: DestinationId, raw: RuntimeSpanish): void {
  const data = loaded.get(id);
  if (!data) throw new Error(`destino '${id}' não carregado antes do espanhol`);
  data.es = raw;
}
export const spanishLoaded = (id: DestinationId) => loaded.get(id)?.es != null;
/** Whether a place id is known (curated or, once loaded, search-only). */
export function knowsPlace(id: DestinationId, placeId: string): boolean {
  const data = loaded.get(id);
  if (!data) return false;
  return data.extras.has(placeId) || data.strolls.has(placeId) || data.sweets.some((p) => p.id === placeId) || Object.values(data.places).some((list) => list.some((p) => p.id === placeId));
}
export const extrasLoaded = (id: DestinationId) => loaded.get(id)?.extrasLoaded ?? false;
export const loadedData = (id: DestinationId) => loaded.get(id);

/** Data of a destination already loaded (pages and components load it before calling the engine). */
export function destinationData(id: DestinationId): DestinationData {
  const data = loaded.get(id);
  if (!data) throw new Error(`destino '${id}' não carregado: carregue os dados antes do motor`);
  return data;
}

/**
 * Only the configuration of a destination that is not loaded: enough for the budget comparison
 * across destinations (it needs hubs and transport, not places). Reading places from it is a bug.
 */
export function configOnly(id: DestinationId): DestinationData {
  const fail = (): never => {
    throw new Error(`destino '${id}' não carregado: carregue os dados antes do motor`);
  };
  return {
    destination: DESTINATIONS[id],
    get places() {
      return fail();
    },
    get neighborhoods() {
      return fail();
    },
    get climate() {
      return fail();
    },
    get photos() {
      return fail();
    },
    get stays() {
      return fail();
    },
    get drafts() {
      return fail();
    },
    extras: new Map(),
    extrasLoaded: false,
    strolls: new Map(),
    sweets: [],
    es: null,
  };
}
