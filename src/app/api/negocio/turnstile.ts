/**
 * Turnstile on "Cadastre seu negócio" (26/12/2026): the form sends the widget's token in the `x-turnstile` header and
 * the route checks it with Cloudflare before writing anything or sending any e-mail, so a script cannot use the form to
 * mail strangers from our domain. Free; no score is kept. The site key is public (TURNSTILE_SITE_KEY, client side);
 * the secret lives only in the Worker (`wrangler secret put TURNSTILE_SECRET`).
 */
export const TURNSTILE_HEADER = "x-turnstile";
/** The widget's `action` (turnstile-client.ts), echoed back by siteverify. */
export const TURNSTILE_ACTION = "negocio";
export const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** The hosts our widget may come from (the widget's hostname list in the Cloudflare dashboard). */
const OUR_HOSTS = new Set(["roteirosc.com.br", "www.roteirosc.com.br"]);

export type TurnstileVerdict = "ok" | "refused" | "unavailable";

/**
 * Whether the request carries a good token. Without the secret: local runs pass (next dev, tests) and our production
 * host is refused, so losing the secret never turns the check off silently.
 */
export async function checkTurnstile(
  secret: string | undefined,
  headers: Headers,
  host: string,
  doFetch: typeof fetch = fetch,
): Promise<TurnstileVerdict> {
  const ours = OUR_HOSTS.has(host.split(":")[0]!);
  if (!secret) return ours ? "unavailable" : "ok";
  const token = headers.get(TURNSTILE_HEADER) ?? "";
  if (!token || token.length > 2048) return "refused";
  const body = new URLSearchParams({ secret, response: token });
  const ip = headers.get("cf-connecting-ip");
  if (ip) body.set("remoteip", ip);
  try {
    const res = await doFetch(SITEVERIFY, { method: "POST", body });
    if (!res.ok) return "unavailable";
    const out = (await res.json()) as { success?: boolean; hostname?: string; action?: string };
    // Hostname and action: a token solved on another site with our public key, or on another of our widgets, fails.
    return out.success === true && (!ours || (OUR_HOSTS.has(out.hostname ?? "") && out.action === TURNSTILE_ACTION)) ? "ok" : "refused";
  } catch {
    return "unavailable";
  }
}
