/**
 * Guides whose date has come and that are not live yet: `publicadoEm` up to today (UTC, like BUILD_DAY in
 * src/content/pages.ts) and no entry in src/app/seo-published.json, the record of what is live.
 * Comparing with the record, and not only with today's date, lets a late or failed run catch up (14/12/2026:
 * GitHub started the 6 a.m. job at 11 p.m., already the next day in UTC, and it skipped the guide).
 *
 *   node scripts/guides-due.mjs   → one path per line ("/destinos/garopaba/3-dias"), nothing when up to date
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function guidesDue(guides, live, today) {
  return guides.filter((g) => g.publicadoEm <= today && !(g.path in live)).sort((a, b) => (a.publicadoEm < b.publicadoEm ? -1 : 1)).map((g) => g.path);
}

export function readGuides(root = "content") {
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(join(root, d.name))
        .filter((f) => f.endsWith(".json"))
        .flatMap((f) => {
          const { publicadoEm } = JSON.parse(readFileSync(join(root, d.name, f), "utf8"));
          return publicadoEm ? [{ path: `/destinos/${d.name}/${f.replace(/\.json$/, "")}`, publicadoEm }] : [];
        }),
    );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const live = JSON.parse(readFileSync("src/app/seo-published.json", "utf8")).paginas;
  for (const path of guidesDue(readGuides(), live, new Date().toISOString().slice(0, 10))) console.log(path);
}
