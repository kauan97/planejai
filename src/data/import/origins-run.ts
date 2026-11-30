/**
 * Imports every origin (IBGE municipalities + foreign cities) and their airports into data/br/.
 *
 *   npm run data:origins              # uses the HTTP cache in .cache/http
 *   npm run data:origins -- --refresh # fetches everything again
 *
 * Idempotent: with the same cached responses the output is byte-for-byte identical.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { OriginOverrides } from "../schemas";
import { validate } from "../validate";
import { createFetcher } from "./http";
import { importOrigins } from "./origins";

export const ORIGINS_DIR = "data/br";

const { values } = parseArgs({ options: { refresh: { type: "boolean", default: false } } });
const writeJson = (path: string, data: unknown) => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

const overrides = OriginOverrides.parse(JSON.parse(readFileSync(join(ORIGINS_DIR, "origin-overrides.json"), "utf8")));
const { origins, airports } = await importOrigins(createFetcher({ cacheDir: ".cache/http", refresh: values.refresh, log: (m) => console.log(m) }), overrides);
writeJson(join(ORIGINS_DIR, "origins.json"), origins);
writeJson(join(ORIGINS_DIR, "airports.json"), airports);
const br = origins.origins.filter((o) => o.country === "BR");
console.log(`${br.length} municípios, ${origins.origins.length - br.length} cidades do exterior, ${airports.airports.length} aeroportos.`);
const issues = validate(ORIGINS_DIR);
for (const i of issues) console.error(`✗ ${ORIGINS_DIR}/${i.file} — ${i.message}`);
if (issues.length) process.exit(1);
