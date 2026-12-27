import { getCloudflareContext } from "@opennextjs/cloudflare";
import { overLimit, type WriteLimits } from "../rate-limit";
import { codeFor, LINK_INSERT, LINK_PRUNE, LINK_SELECT, readLink } from "./link";

type D1Read = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } };

/** POST { path, query } → { code }: the short link of a shared itinerary (the PDF QR code). */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const link = readLink(body, request.headers, new URL(request.url).host);
  if (!link) return Response.json({ code: null }, { status: 400 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1Read } & WriteLimits;
    if (await overLimit(env.FORM_LIMIT, request.headers, 1, "link")) return Response.json({ code: null }, { status: 429 });
    const db = env.DB;
    if (!db) return Response.json({ code: null }, { status: 503 });
    const now = new Date().toISOString().slice(0, 10);
    if (Math.random() < 0.01) await db.prepare(LINK_PRUNE).bind().run();
    // Same itinerary → same code; a (very unlikely) clash with another one takes a longer code.
    for (const length of [7, 9]) {
      const code = await codeFor(link, length);
      await db.prepare(LINK_INSERT).bind(code, link.path, link.query, now).run();
      const row = await db.prepare(LINK_SELECT).bind(code).first<{ path: string; query: string }>();
      if (row && row.path === link.path && row.query === link.query) return Response.json({ code });
    }
  } catch {
    // The PDF falls back to the long link.
  }
  return Response.json({ code: null }, { status: 503 });
}
