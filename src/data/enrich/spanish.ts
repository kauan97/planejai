/**
 * Spanish of our Portuguese texts (stage E2, 16/12/2026), written offline by Claude Code and checked by Zod.
 *
 *   npm run data:es -- plan    → .cache/es/<destino>.todo.json: what the screen shows with no fresh Spanish
 *   npm run data:es -- apply   → merges .cache/es/<destino>.done.json (same shape, texts in Spanish) into data/<destino>/es.json
 *
 * Translate the todo file into the done file keeping ids and `of`; then `npm run data:runtime`. Rules for the text:
 * rioplatense (vos), the same facts and nothing more (never a price, hour, phone or address that the Portuguese does not
 * have), names of places as they are. A Portuguese text that changed since (`of` differs) is refused: plan again.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DESTINATION_IDS, DESTINATIONS, type DestinationId } from "../destinations";
import { SPANISH_FILE, SpanishFile } from "../schemas";
import { programIdsOf, RuntimeData, runtimePath, spanishSources } from "../../prototype/runtime";

const CACHE = join(".cache", "es");
type Sources = ReturnType<typeof spanishSources>;
const SECTIONS = ["drafts", "cuisine", "names"] as const;

const sourcesOf = (id: DestinationId): Sources =>
  spanishSources(RuntimeData.parse(JSON.parse(readFileSync(runtimePath(id), "utf8"))), programIdsOf(DESTINATIONS[id].dataDir));

const currentOf = (id: DestinationId): SpanishFile => {
  const path = join(DESTINATIONS[id].dataDir, SPANISH_FILE);
  return existsSync(path) ? SpanishFile.parse(JSON.parse(readFileSync(path, "utf8"))) : { drafts: {}, cuisine: {}, names: {} };
};

/** Entries shown today with no Spanish, or with Spanish of an older Portuguese. */
export function todo(src: Sources, current: SpanishFile): Sources {
  const missing = <T extends { of: string }>(from: Record<string, T>, have: Record<string, { of: string }>) =>
    Object.fromEntries(Object.entries(from).filter(([id, e]) => have[id]?.of !== e.of));
  return { drafts: missing(src.drafts, current.drafts), cuisine: missing(src.cuisine, current.cuisine), names: missing(src.names, current.names) };
}

/** The current file plus the new translations, keeping only those whose `of` matches today's Portuguese (stale and unshown ids go). */
export function merge(src: Sources, current: SpanishFile, done: SpanishFile): { file: SpanishFile; refused: string[] } {
  const refused: string[] = [];
  const out: SpanishFile = { drafts: {}, cuisine: {}, names: {} };
  for (const section of SECTIONS) {
    const from = src[section] as Record<string, { of: string }>;
    const merged = { ...current[section], ...done[section] } as Record<string, { of: string }>;
    for (const [id, e] of Object.entries(done[section]) as [string, { of: string }][]) if (from[id]?.of !== e.of) refused.push(`${section}/${id}`);
    const kept = Object.entries(merged).filter(([id, e]) => from[id]?.of === e.of);
    (out as Record<string, unknown>)[section] = Object.fromEntries(kept.sort(([a], [b]) => (a < b ? -1 : 1)));
  }
  return { file: out, refused };
}

function main(): void {
  const mode = process.argv[2];
  const only = process.argv.find((a) => a.startsWith("--dest="))?.slice("--dest=".length);
  const ids = DESTINATION_IDS.filter((id) => !only || id === only);
  mkdirSync(CACHE, { recursive: true });
  for (const id of ids) {
    const src = sourcesOf(id);
    const current = currentOf(id);
    if (mode === "plan") {
      const t = todo(src, current);
      const n = SECTIONS.reduce((a, s) => a + Object.keys(t[s]).length, 0);
      writeFileSync(join(CACHE, `${id}.todo.json`), `${JSON.stringify(t, null, 1)}\n`);
      console.log(`${id}: ${n} textos sem espanhol (${Object.keys(t.drafts).length} rascunhos, ${Object.keys(t.cuisine).length} cozinhas, ${Object.keys(t.names).length} nomes) → ${CACHE}/${id}.todo.json`);
    } else if (mode === "apply") {
      const donePath = join(CACHE, `${id}.done.json`);
      if (!existsSync(donePath)) continue;
      const raw = JSON.parse(readFileSync(donePath, "utf8")) as Partial<SpanishFile>;
      const done = SpanishFile.parse({ drafts: raw.drafts ?? {}, cuisine: raw.cuisine ?? {}, names: raw.names ?? {} });
      const { file, refused } = merge(src, current, done);
      writeFileSync(join(DESTINATIONS[id].dataDir, SPANISH_FILE), `${JSON.stringify(file, null, 1)}\n`);
      const left = todo(src, file);
      console.log(`${id}: aplicado; faltam ${SECTIONS.reduce((a, s) => a + Object.keys(left[s]).length, 0)}${refused.length ? `; recusados (português mudou): ${refused.join(", ")}` : ""}`);
    } else {
      throw new Error("Uso: npm run data:es -- plan|apply [--dest=<id>]");
    }
  }
  if (mode === "apply") console.log("Agora: npm run data:runtime");
}

if (process.argv[1]?.endsWith("spanish.ts")) main();
