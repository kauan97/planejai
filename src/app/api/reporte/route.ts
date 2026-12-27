import { getCloudflareContext } from "@opennextjs/cloudflare";
import { overLimit, type WriteLimits } from "../rate-limit";
import type { D1 } from "../evento/event";
import { addFeed, cityName, today } from "../feed";
import { readReport, REPORT_PRUNE, REPORT_UPSERT } from "./report";
import { brDay } from "@/app/api/day";

/** "Este lugar fechou ou está errado?": adds 1 to today's count for the place (place_reports). */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const report = readReport(body, request.headers, new URL(request.url).host);
  if (!report) return new Response(null, { status: 204 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
    if (await overLimit(env.BEACON_LIMIT, request.headers, 1, "reporte")) return new Response(null, { status: 429 });
    const db = env.DB;
    if (db) {
      await db.prepare(REPORT_UPSERT).bind(brDay(), report.destino, report.place, report.kind, new Date().toISOString()).run();
      if (Math.random() < 0.01) await db.prepare(REPORT_PRUNE).bind().run();
      const what = { closed: "fechou", hours: "horário errado", location: "lugar errado no mapa", wrong: "informação errada" }[report.kind];
      await addFeed(db, { kind: "reporte", dedupe: `reporte:${today()}:${report.destino}:${report.place}:${report.kind}`, title: `Reporte: ${what}`, detail: `${report.place.replace(/-/g, " ")} (${cityName(report.destino)})`, href: "/admin/interacoes#reportes" });
    }
  } catch {
    // A report never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
