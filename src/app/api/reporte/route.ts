import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1 } from "../evento/event";
import { readReport, REPORT_PRUNE, REPORT_UPSERT } from "./report";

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
    const db = (getCloudflareContext().env as unknown as { DB?: D1 }).DB;
    if (db) {
      await db.prepare(REPORT_UPSERT).bind(new Date().toISOString().slice(0, 10), report.destino, report.place, report.kind).run();
      if (Math.random() < 0.01) await db.prepare(REPORT_PRUNE).bind().run();
    }
  } catch {
    // A report never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
