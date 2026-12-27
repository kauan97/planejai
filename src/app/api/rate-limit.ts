/** Cloudflare's rate limiting binding (`ratelimits` in wrangler.jsonc): approximate, counted per location. */
export type RateLimit = { limit: (o: { key: string; delta?: number }) => Promise<{ success: boolean }> };

/** The limits of the write routes. Beacons: sent alone by the page. Forms: a tap by the person. */
export type WriteLimits = { JOURNEY_LIMIT?: RateLimit; BEACON_LIMIT?: RateLimit; FORM_LIMIT?: RateLimit };

/**
 * The key that counts one connection: the IPv4, or the /64 of an IPv6 (one home gets the whole /64, so the full
 * address would let a single device change keys at will). It lives only in the counter: never store or log it.
 */
export function ipKey(ip: string | null): string | null {
  const v = ip?.trim().toLowerCase();
  if (!v) return null;
  if (!v.includes(":")) return v;
  const [head = "", tail] = v.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/**
 * Whether this connection is over the limit. Without the binding, without the IP or on an error, it is not.
 * `scope` gives a route its own count inside a shared limit: many page counts never block a report.
 */
export async function overLimit(limiter: RateLimit | undefined, headers: Headers, weight = 1, scope = ""): Promise<boolean> {
  const ip = ipKey(headers.get("cf-connecting-ip"));
  if (!limiter || !ip) return false;
  try {
    return !(await limiter.limit({ key: scope ? `${scope}:${ip}` : ip, delta: weight })).success;
  } catch {
    return false;
  }
}
