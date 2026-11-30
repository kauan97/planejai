/**
 * Merges validated enrichment outputs into data/<dest>/drafts/<kind>.json.
 *   npm run data:enrich:apply -- --dest=florianopolis
 * Files that fail the check are reported and skipped; nothing partial is written.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId } from "../destinations";
import { DRAFTS_DIR, PlaceDraft, type PlaceDraft as Draft } from "../schemas";
import { checkBatch } from "./check";

const { values } = parseArgs({ options: { dest: { type: "string", default: "florianopolis" } } });
if (!isDestinationId(values.dest)) throw new Error(`destino desconhecido: ${values.dest}`);
const destination = DESTINATIONS[values.dest];
const outDir = join(".cache/enrich", destination.id, "out");
const draftsDir = join(destination.dataDir, DRAFTS_DIR);
mkdirSync(draftsDir, { recursive: true });

const byKind = new Map<string, Map<string, Draft>>();
for (const file of readdirSync(draftsDir).filter((f) => f.endsWith(".json"))) {
  const list = PlaceDraft.array().parse(JSON.parse(readFileSync(join(draftsDir, file), "utf8")));
  byKind.set(file.replace(/\.json$/, ""), new Map(list.map((d) => [d.id, d])));
}
let applied = 0;
let failed = 0;
for (const file of existsSync(outDir) ? readdirSync(outDir).filter((f) => f.endsWith(".json")).sort() : []) {
  const path = join(outDir, file);
  const issues = checkBatch(path);
  if (issues.length) {
    failed += 1;
    console.error(`✗ ${file}: ${issues.slice(0, 3).join("; ")}`);
    continue;
  }
  for (const d of PlaceDraft.array().parse(JSON.parse(readFileSync(path, "utf8")))) {
    if (!byKind.has(d.kind)) byKind.set(d.kind, new Map());
    byKind.get(d.kind)!.set(d.id, d);
  }
  applied += 1;
}
for (const [kind, map] of byKind) {
  const list = [...map.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  writeFileSync(join(draftsDir, `${kind}.json`), `${JSON.stringify(list, null, 2)}\n`);
}
const total = [...byKind.values()].reduce((n, m) => n + m.size, 0);
console.log(`${destination.name}: ${applied} lote(s) aplicados, ${failed} com erro; ${total} rascunhos no total`);
