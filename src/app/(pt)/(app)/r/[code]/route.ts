import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isCode, isPreviewBot, LINK_HIT, LINK_SELECT } from "@/app/api/link/link";

type D1Read = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } };

/**
 * `/r/<code>`: back to the shared itinerary. `via` says where the link was used (no param = the PDF QR code;
 * `?via=wa|link` = "Compartilhar"), so the funnel keeps counting. Unknown codes go home.
 */
const VIAS = new Set(["qr", "wa", "link"]);
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }): Promise<Response> {
  const { code } = await params;
  const asked = new URL(request.url).searchParams.get("via") ?? "qr";
  const via = VIAS.has(asked) ? asked : "qr";
  const home = new URL("/", request.url);
  // Vary: the target depends on the user agent (preview bots get /r, people /roteiro; seo-critic 06/12/2026).
  const headers = { "X-Robots-Tag": "noindex", "Cache-Control": "no-store", Vary: "User-Agent" };
  if (!isCode(code)) return Response.redirect(home, 302);
  try {
    const db = (getCloudflareContext().env as unknown as { DB?: D1Read }).DB;
    const row = db ? await db.prepare(LINK_SELECT).bind(code).first<{ path: string; query: string }>() : null;
    if (!row) return new Response(null, { status: 302, headers: { ...headers, Location: home.toString() } });
    await db!.prepare(LINK_HIT).bind(code, new Date().toISOString().slice(0, 10)).run();
    // People go straight to the itinerary (one hop less, ux-critic 06/12/2026); link-preview bots get /r,
    // the page with the title and description of this trip. A bot taken for a person only loses the preview.
    const path = isPreviewBot(request.headers.get("user-agent") ?? "") ? row.path : row.path.replace(/\/r$/, "/roteiro");
    return new Response(null, { status: 302, headers: { ...headers, Location: new URL(`${path}?${row.query}&via=${via}`, request.url).toString() } });
  } catch {
    return new Response(null, { status: 302, headers: { ...headers, Location: home.toString() } });
  }
}
