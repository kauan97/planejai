/**
 * Photos of "Cadastre seu negócio" (22/12/2026, docs/desenho-cadastro-negocios.md): lodging only (an inn or a holiday
 * house), up to PHOTO_MAX, shrunk in the browser to a WebP (JPEG where the browser cannot encode WebP, as Safari) of at
 * most PHOTO_SIDE px, ~100–200 KB (tech lead: light photos); the redraw also drops EXIF and GPS. They are
 * stored in R2 (free plan) under one random folder per submission. Refusing a submission deletes its photos.
 */

/** The few R2 methods used here (no @cloudflare/workers-types in the project). */
export type PhotoBucket = {
  put(key: string, value: ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; size: number } | null>;
  delete(keys: string | string[]): Promise<void>;
};

/** Per house (one submission = one property), checked on the server too (tech lead, 22/12/2026: keep it limited). */
export const PHOTO_MAX = 8;
/** Longest side after the browser shrinks the photo: enough for a phone screen and a detail page. */
export const PHOTO_SIDE = 1280;
/** Quality of the redraw (WebP, or JPEG as the fallback). */
export const PHOTO_QUALITY = 0.72;
/** A shrunk 1280 px photo is ~100–200 KB; anything far above was not shrunk by our form. */
export const PHOTO_BYTES_MAX = 700_000;
/** The whole multipart request: 8 photos plus the fields, with room to spare. */
export const UPLOAD_BYTES_MAX = PHOTO_MAX * PHOTO_BYTES_MAX + 64_000;

/** Keys look like `negocios/<uuid>/<n>.webp` (or .jpg): the only shape the admin photo route serves. */
export const PHOTO_KEY = /^negocios\/[0-9a-f-]{36}\/[1-8]\.(jpg|webp)$/;
export const PHOTO_TYPE = { jpg: "image/jpeg", webp: "image/webp" } as const;
export type PhotoFormat = keyof typeof PHOTO_TYPE;

export type PhotoFile = { size: number; bytes: Uint8Array };

/** The format by the file's first bytes (JPEG: FF D8 FF; WebP: "RIFF" ... "WEBP"); the type the browser says is not trusted. */
export function photoFormat(b: Uint8Array): PhotoFormat | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** null when the files are fine; otherwise why they are refused (the route answers 400). */
export function photoProblem(files: readonly PhotoFile[]): "demais" | "grande" | "formato" | null {
  if (files.length > PHOTO_MAX) return "demais";
  if (files.some((f) => f.size > PHOTO_BYTES_MAX || f.size === 0)) return "grande";
  if (files.some((f) => !photoFormat(f.bytes))) return "formato";
  return null;
}

export const photoKeys = (folder: string, formats: readonly PhotoFormat[]) => formats.map((f, i) => `negocios/${folder}/${i + 1}.${f}`);
export const typeOfKey = (key: string) => PHOTO_TYPE[key.endsWith(".webp") ? "webp" : "jpg"];

/** The keys kept in the `fotos` column (a JSON array), defensively: anything else is ignored. */
export function readPhotoKeys(column: string | null): string[] {
  if (!column) return [];
  try {
    const v: unknown = JSON.parse(column);
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === "string" && PHOTO_KEY.test(k)) : [];
  } catch {
    return [];
  }
}
