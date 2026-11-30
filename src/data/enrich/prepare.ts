/**
 * Splits a destination's candidates into batches for the offline AI enrichment (stage D).
 *
 *   npm run data:enrich:prepare -- --dest=florianopolis [--size=25]
 *
 * Writes .cache/enrich/<dest>/in/batch-NNN.json (slim candidates) and a manifest. Order: beaches,
 * trails and attractions first (they shape the itinerary), then the most complete restaurants and
 * bars, capped for the big city. Lodging is left out: it comes from booking partners.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId } from "../destinations";
import { Candidate, CANDIDATES_DIR, DRAFTS_DIR, PlaceDraft, type CandidateKind } from "../schemas";
import { isPresentable } from "../../prototype/quality";

const { values } = parseArgs({ options: { dest: { type: "string", default: "florianopolis" }, size: { type: "string", default: "25" } } });

const CAPS: Partial<Record<CandidateKind, number>> = { restaurant: 220, bar: 70 };
const KINDS: CandidateKind[] = ["beach", "trail", "attraction", "restaurant", "bar"];
const completeness = (c: Candidate) =>
  ["cuisine", "opening_hours", "website", "contact:website", "phone", "wikidata", "description"].filter((k) => c.tags[k]).length + (c.wikidata ? 2 : 0);

if (!isDestinationId(values.dest)) throw new Error(`destino desconhecido: ${values.dest}`);
const destination = DESTINATIONS[values.dest];
const size = Number(values.size);
const done = new Set<string>();
const draftsDir = join(destination.dataDir, DRAFTS_DIR);
for (const kind of KINDS) {
  const path = join(draftsDir, `${kind}.json`);
  if (existsSync(path)) for (const d of PlaceDraft.array().parse(JSON.parse(readFileSync(path, "utf8")))) done.add(d.id);
}

const queue: Candidate[] = [];
for (const kind of KINDS) {
  const list = Candidate.array()
    .parse(JSON.parse(readFileSync(join(destination.dataDir, CANDIDATES_DIR, `${kind}.json`), "utf8")))
    .filter((c) => isPresentable(c) && !done.has(c.id));
  list.sort((a, b) => completeness(b) - completeness(a) || (a.id < b.id ? -1 : 1));
  queue.push(...list.slice(0, CAPS[kind] ?? list.length));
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
