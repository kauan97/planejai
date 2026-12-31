import { getCloudflareContext } from "@opennextjs/cloudflare";
import { brDay } from "@/app/api/day";
import type { D1 } from "../evento/event";
import { overLimit, type WriteLimits } from "../rate-limit";
import { ERROR_PRUNE, ERROR_UPSERT, readError } from "./errors";

/** An error in the visitor's browser: adds 1 to today's count of that message. Stores nothing about the person. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const error = readError(body, request.headers, new URL(request.url).host);
  if (!error) return new Response(null, { status: 204 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
    if (await overLimit(env.BEACON_LIMIT, request.headers, 1, "erro")) return new Response(null, { status: 429 });
    if (env.DB) {
      await env.DB.prepare(ERROR_UPSERT).bind(brDay(), error.page, error.device, error.kind, error.message).run();
      await env.DB.prepare(ERROR_PRUNE).bind().run();
    }
  } catch {
    // Reporting an error never causes another one.
  }
  return new Response(null, { status: 204 });
}
