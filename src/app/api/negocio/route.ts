import { getCloudflareContext } from "@opennextjs/cloudflare";
import { addFeed, cityName } from "../feed";
import { BUSINESS_DAILY_MAX, BUSINESS_INSERT, BUSINESS_PHOTOS_DAILY_MAX, BUSINESS_PHOTOS_TODAY, BUSINESS_PRUNE, BUSINESS_TODAY, insertValues, readBusiness } from "./business";
import { hasPhotos } from "./offers";
import { photoFormat, photoKeys, photoProblem, typeOfKey, UPLOAD_BYTES_MAX, type PhotoBucket, type PhotoFile } from "./photos";

type D1 = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } };

/**
 * POST "Cadastre seu negócio": 204 stored, 400 refused, 413 too big, 429 over the daily cap, 503 without the database.
 * Plain JSON (text/plain) as before, or multipart with the same JSON in `dados` and up to 8 photos in `foto` (lodging).
 */
export const dynamic = "force-dynamic";

async function readBody(request: Request): Promise<{ body: unknown; photos: PhotoFile[] } | null> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data")) {
    try {
      return { body: JSON.parse((await request.text()).slice(0, 8_000)), photos: [] };
    } catch {
      return { body: null, photos: [] };
    }
  }
  if (Number(request.headers.get("content-length") ?? 0) > UPLOAD_BYTES_MAX) return null;
  try {
    const form = await request.formData();
    const photos: PhotoFile[] = [];
    for (const f of form.getAll("foto")) {
      if (typeof f === "string") continue;
      photos.push({ size: f.size, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    return { body: JSON.parse(String(form.get("dados") ?? "").slice(0, 8_000)), photos };
  } catch {
    return { body: null, photos: [] };
  }
}

export async function POST(request: Request): Promise<Response> {
  const read = await readBody(request);
  if (!read) return new Response(null, { status: 413 });
  const form = readBusiness(read.body, request.headers, new URL(request.url).host);
  if (!form) return new Response(null, { status: 400 });
  const { photos } = read;
  // Photos only from lodging, only with the rights box ticked, and only shrunk JPEGs.
  if (photos.length && (!hasPhotos(form.tipo) || !form.fotos_direitos || photoProblem(photos))) return new Response(null, { status: 400 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1; FOTOS?: PhotoBucket };
    const db = env.DB;
    if (!db || (photos.length && !env.FOTOS)) return new Response(null, { status: 503 });
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const today = await db.prepare(BUSINESS_TODAY).bind(day).first<{ n: number }>();
    if ((today?.n ?? 0) >= BUSINESS_DAILY_MAX) return new Response(null, { status: 429 });
    if (photos.length) {
      const stored = await db.prepare(BUSINESS_PHOTOS_TODAY).bind(day).first<{ n: number }>();
      if ((stored?.n ?? 0) + photos.length > BUSINESS_PHOTOS_DAILY_MAX) return new Response(null, { status: 429 });
    }
    // Photos first, then the row that points at them; if the row fails, the photos go too.
    const keys = photos.length ? photoKeys(crypto.randomUUID(), photos.map((p) => photoFormat(p.bytes)!)) : [];
    try {
      await Promise.all(keys.map((k, i) => env.FOTOS!.put(k, photos[i]!.bytes, { httpMetadata: { contentType: typeOfKey(k) } })));
      await db.prepare(BUSINESS_INSERT).bind(...insertValues(form, now, keys)).run();
    } catch (e) {
      if (keys.length) await env.FOTOS!.delete(keys).catch(() => undefined);
      throw e;
    }
    if (Math.random() < 0.05) for (const sql of BUSINESS_PRUNE) await db.prepare(sql).bind().run();
    // Only the business on the bell: the person's name and contact stay on /admin/negocios.
    await addFeed(db, {
      kind: "negocio",
      dedupe: `negocio:${crypto.randomUUID()}`,
      title: `Negócio cadastrado · ${form.nome.slice(0, 60)} (${cityName(form.destino)})`,
      detail: keys.length ? `${form.tipo} · ${keys.length} foto${keys.length > 1 ? "s" : ""}` : form.tipo,
      href: "/admin/negocios",
    });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
