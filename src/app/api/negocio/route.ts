import { getCloudflareContext } from "@opennextjs/cloudflare";
import { addFeed, cityName } from "../feed";
import { BUSINESS_DAILY_MAX, BUSINESS_INSERT, BUSINESS_PRUNE, BUSINESS_TODAY, insertValues, readBusiness } from "./business";

type D1 = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } };

/** POST "Cadastre seu negócio": 204 stored, 400 refused, 429 over the daily cap, 503 without the database. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse((await request.text()).slice(0, 8_000));
  } catch {}
  const form = readBusiness(body, request.headers, new URL(request.url).host);
  if (!form) return new Response(null, { status: 400 });
  try {
    const db = (getCloudflareContext().env as unknown as { DB?: D1 }).DB;
    if (!db) return new Response(null, { status: 503 });
    const now = new Date();
    const today = await db.prepare(BUSINESS_TODAY).bind(now.toISOString().slice(0, 10)).first<{ n: number }>();
    if ((today?.n ?? 0) >= BUSINESS_DAILY_MAX) return new Response(null, { status: 429 });
    await db.prepare(BUSINESS_INSERT).bind(...insertValues(form, now)).run();
    if (Math.random() < 0.05) for (const sql of BUSINESS_PRUNE) await db.prepare(sql).bind().run();
    // Only the business on the bell: the person's name and contact stay on /admin/negocios.
    await addFeed(db, {
      kind: "negocio",
      dedupe: `negocio:${crypto.randomUUID()}`,
      title: `Negócio cadastrado · ${form.nome.slice(0, 60)} (${cityName(form.destino)})`,
      detail: form.tipo,
      href: "/admin/negocios",
    });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
