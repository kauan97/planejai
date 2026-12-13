/**
 * Splits a destination's candidates into batches for the offline AI enrichment (stage D).
 *
 *   npm run data:enrich:prepare -- --dest=florianopolis [--size=25]
 *
 * Writes .cache/enrich/<dest>/in/batch-NNN.json (slim candidates) and a manifest. Order: beaches,
 * trails and attractions first (they shape the itinerary), then the restaurants and bars picked by
 * select.ts (cap per city, enough around every base). Run it after data:foursquare, so closed places
 * stay out. Lodging is left out: it comes from booking partners.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId } from "../destinations";
import { Candidate, CANDIDATES_DIR, DRAFTS_DIR, FOURSQUARE_FILE, FoursquareFile, NEIGHBORHOOD_CANDIDATES_FILE, NeighborhoodCandidate, PlaceDraft, type CandidateKind } from "../schemas";
import { ARCHETYPES } from "../../prototype/archetypes";
import { LOCAL_FACTS } from "../../prototype/local-facts";
import { isPresentable } from "../../prototype/quality";
import { pickForDrafts } from "./select";

const { values } = parseArgs({ options: { dest: { type: "string", default: "florianopolis" }, size: { type: "string", default: "25" } } });

const KINDS: CandidateKind[] = ["beach", "trail", "attraction", "restaurant", "bar"];

if (!isDestinationId(values.dest)) throw new Error(`destino desconhecido: ${values.dest}`);
const destination = DESTINATIONS[values.dest];
const size = Number(values.size);
const done = new Set<string>();
const draftsDir = join(destination.dataDir, DRAFTS_DIR);
for (const kind of KINDS) {
  const path = join(draftsDir, `${kind}.json`);
  if (existsSync(path)) for (const d of PlaceDraft.array().parse(JSON.parse(readFileSync(path, "utf8")))) done.add(d.id);
}

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const neighborhoods = NeighborhoodCandidate.array().parse(readJson(join(destination.dataDir, CANDIDATES_DIR, NEIGHBORHOOD_CANDIDATES_FILE)));
const regions: Record<string, { center: { lat: number; lng: number } }> = destination.regions;
/** Where the versions of the trip sleep: meals are needed around each of these points. */
const bases = [...new Set(ARCHETYPES[destination.id].map((a) => a.base))].map((base) => {
  const geo = base.startsWith("region:") ? regions[base.slice("region:".length)]?.center : neighborhoods.find((n) => n.id === base)?.geo;
  if (!geo) throw new Error(`base sem coordenada em archetypes.ts: ${base}`);
  return geo;
});
const foursquarePath = join(destination.dataDir, FOURSQUARE_FILE);
if (!existsSync(foursquarePath)) console.warn("Aviso: sem foursquare.json; rode data:foursquare antes, para não gastar rascunho com lugar fechado.");
const closed = new Set(existsSync(foursquarePath) ? FoursquareFile.parse(readJson(foursquarePath)).closed.map((c) => c.id) : []);

const queue: Candidate[] = [];
for (const kind of KINDS) {
  const list = Candidate.array()
    .parse(readJson(join(destination.dataDir, CANDIDATES_DIR, `${kind}.json`)))
    .filter((c) => isPresentable(c));
  queue.push(...pickForDrafts(kind, list, { bases, signature: LOCAL_FACTS[destination.id].signatureCuisine, closed, done }));
}

const slim = (c: Candidate) => ({
  id: c.id,
  kind: c.kind,
  name: c.name,
  region: c.region ? (destination.regions as Record<string, { label: string }>)[c.region]?.label ?? c.region : null,
  neighborhood: c.neighborhood,
  geo: c.geo,
  tags: c.tags,
  wikidata: c.wikidata ? { description: c.wikidata.description, wikipedia_url: c.wikidata.wikipedia_url } : null,
  sources: c.sources,
});

const dir = join(".cache/enrich", destination.id);
mkdirSync(join(dir, "in"), { recursive: true });
mkdirSync(join(dir, "out"), { recursive: true });
const batches: string[] = [];
for (let i = 0; i < queue.length; i += size) {
  const name = `batch-${String(batches.length + 1).padStart(3, "0")}`;
  writeFileSync(join(dir, "in", `${name}.json`), `${JSON.stringify({ destination: destination.name, destinationKind: destination.kind, items: queue.slice(i, i + size).map(slim) }, null, 1)}\n`);
  batches.push(name);
}
writeFileSync(join(dir, "manifest.json"), `${JSON.stringify({ destination: destination.id, created: new Date().toISOString(), batches }, null, 1)}\n`);
console.log(`${destination.name}: ${queue.length} lugares em ${batches.length} lotes (${done.size} já com rascunho)`);
