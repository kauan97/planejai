/**
 * Renames place slugs (the public URL of a place) everywhere they live, and logs each rename in
 * data/<dir>/slug-renames.json: that log reserves the old slug and feeds the 301 redirects.
 *   npm run data:rename -- --dest=florianopolis ponto-de-vista=mirante-da-barra-da-lagoa-sul
 * Rewrites ids.json, candidates/, drafts/, places/, photos.json, photo-overrides.json and the
 * enrichment/review batches in .cache/ (so re-applying them does not bring the old slug back).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId } from "./destinations";
import { IdMap, Slug, SlugRenames } from "./schemas";

/**
 * Renames, in any JSON value: object keys equal to an old slug (photos.json is keyed by place) and
 * the value of every `id` field. Other strings are left alone: "ecomuseu" in a description is text.
 */
export function renameInJson(value: unknown, renames: ReadonlyMap<string, string>): unknown {
  if (Array.isArray(value)) return value.map((v) => renameInJson(v, renames));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [
      renames.get(key) ?? key,
      key === "id" && typeof v === "string" ? (renames.get(v) ?? v) : renameInJson(v, renames),
    ]),
  );
}

/** Problems with a rename set against the current ids and the log (empty = ok). */
export function renameIssues(ids: IdMap, log: SlugRenames, renames: ReadonlyMap<string, string>): string[] {
  const current = new Set(Object.values(ids.places));
  const reserved = new Set(log.map((r) => r.from));
  const issues: string[] = [];
  for (const [from, to] of renames) {
    if (!current.has(from)) issues.push(`${from}: não existe em ids.json`);
    if (!Slug.safeParse(to).success) issues.push(`${to}: slug inválido (kebab-case sem acentos)`);
    if (current.has(to) || reserved.has(to)) issues.push(`${to}: já está em uso ou reservado`);
  }
  if (new Set(renames.values()).size !== renames.size) issues.push("dois lugares com o mesmo slug novo");
  return issues;
}

const sortById = (list: unknown[]) =>
  list.every((x) => typeof x === "object" && x !== null && typeof (x as { id?: unknown }).id === "string")
    ? [...(list as { id: string }[])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    : list;

const jsonFiles = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => join(dir, f)) : []);

function main() {
  const { values, positionals } = parseArgs({ options: { dest: { type: "string" } }, allowPositionals: true });
  if (!values.dest || !isDestinationId(values.dest)) throw new Error("uso: data:rename -- --dest=<id> antigo=novo [antigo=novo ...]");
  const destination = DESTINATIONS[values.dest];
  const renames = new Map(
    positionals.map((pair) => {
      const [from, to] = pair.split("=");
      if (!from || !to) throw new Error(`par inválido: ${pair}`);
      return [from, to] as const;
    }),
  );
  const dir = destination.dataDir;
  const idsPath = join(dir, "ids.json");
  const logPath = join(dir, "slug-renames.json");
  const ids = IdMap.parse(JSON.parse(readFileSync(idsPath, "utf8")));
  const log = existsSync(logPath) ? SlugRenames.parse(JSON.parse(readFileSync(logPath, "utf8"))) : [];
  const issues = renameIssues(ids, log, renames);
  if (issues.length) {
    for (const i of issues) console.error(`✗ ${i}`);
    process.exit(1);
  }

  const write = (path: string, data: unknown) => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
  write(idsPath, { ...ids, places: Object.fromEntries(Object.entries(ids.places).map(([ref, slug]) => [ref, renames.get(slug) ?? slug])) });
  const files = [
    ...["candidates", "drafts", "places"].flatMap((sub) => jsonFiles(join(dir, sub))),
    ...["photos.json", "photo-overrides.json"].map((f) => join(dir, f)).filter(existsSync),
    ...["in", "out"].flatMap((sub) => jsonFiles(join(".cache/enrich", destination.id, sub))),
    ...jsonFiles(join(".cache/review", destination.id)),
  ];
  let changed = 0;
  for (const path of files) {
    const before = readFileSync(path, "utf8");
    const renamed = renameInJson(JSON.parse(before), renames);
    // Data files are sorted by id (like the import writes them), so a re-import gives the same bytes.
    const sorted = path.startsWith(dir) && Array.isArray(renamed) ? sortById(renamed) : renamed;
    const after = JSON.stringify(sorted, null, 2) + "\n";
    // Keep the original formatting of files that do not mention the slugs (cache batches are compact).
    if (JSON.stringify(JSON.parse(before)) !== JSON.stringify(JSON.parse(after))) {
      writeFileSync(path, after);
      changed += 1;
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  write(logPath, [...log, ...[...renames].map(([from, to]) => ({ from, to, at: today }))]);
  console.log(`${destination.name}: ${renames.size} slug(s) renomeado(s) em ${changed} arquivo(s); registro em ${logPath}`);
  console.log("Confira referências no código: grep -rn '<slug antigo>' src/");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
