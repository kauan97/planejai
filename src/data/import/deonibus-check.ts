/**
 * Do the bus tickets we link still exist? `npm run data:deonibus:check`, weekly in conferir-onibus.yml.
 * Compares every route of data/br/deonibus.json with DeÔnibus' public sitemap, which is what decides between the
 * page and a 404 (the broken Caraguatatuba button, 28/12/2026). Fails when one is gone: rerun `npm run data:deonibus`.
 */
import { readFileSync } from "node:fs";
import { DEONIBUS_FILE, DeonibusFile } from "../schemas";
import { missingRoutes } from "./deonibus-plan";
import { publishedRoutes } from "./deonibus-site";

const { plans } = DeonibusFile.parse(JSON.parse(readFileSync(DEONIBUS_FILE, "utf8")));
const { total, missing } = missingRoutes(plans, await publishedRoutes());
if (missing.length) {
  console.error(`${missing.length} de ${total} trechos saíram do ar na DeÔnibus:\n${missing.slice(0, 40).join("\n")}\nRode: rm .cache/deonibus-sold.json; npm run data:deonibus; npm run data:runtime`);
  process.exit(1);
}
console.log(`OK: os ${total} trechos que linkamos existem na DeÔnibus.`);
