import { PHOTO_KEY, typeOfKey } from "@/app/api/negocio/photos";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** A photo of a submission, only for the logged-in admin and only for a key of the shape we store (R2). */
export async function GET(request: Request): Promise<Response> {
  if (!(await isLoggedIn())) return new Response(null, { status: 403 });
  const key = new URL(request.url).searchParams.get("k") ?? "";
  if (!PHOTO_KEY.test(key)) return new Response(null, { status: 400 });
  const object = await adminEnv().FOTOS?.get(key);
  if (!object) return new Response(null, { status: 404 });
  return new Response(object.body, {
    headers: { "content-type": typeOfKey(key), "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
