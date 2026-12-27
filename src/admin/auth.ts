/**
 * Admin login (docs/desenho-painel-admin.md). WebCrypto only, so the same code runs in the Worker, in Node
 * (scripts/admin-secrets.mjs builds the hash the same way) and in the tests.
 *
 * Password hash: `pbkdf2-sha256$<iterations>$<salt b64url>$<hash b64url>`. 10k iterations (~5 ms): 100k cost ~47 ms,
 * over the free plan's 10 ms CPU. The online defence is the failure lock (store.ts); the hash only lives in a Worker secret.
 * Session: `<exp ms>.<HMAC-SHA256(key, "admin:<user>:<exp>") b64url>`, in an HttpOnly __Host- cookie.
 * "Mantenha-me conectado" (24/12/2026): ticked, 24 h with a persistent cookie; unticked, a browser-session cookie whose
 * signed expiry is 2 h, because iOS (Safari and Home Screen apps) keeps session cookies for days.
 */
export const ADMIN_USER = "kauan97";
export const SESSION_COOKIE = "__Host-admin";
/** Plain http in `next dev` (a phone on the LAN): browsers drop Secure cookies there, so dev uses this one. */
export const DEV_SESSION_COOKIE = "admin_dev";
export const SESSION_HOURS_REMEMBER = 24;
export const SESSION_HOURS_DEFAULT = 2;
export const PBKDF2_ITERATIONS = 10_000;
export const PASSWORD_MIN_LENGTH = 12;

const enc = new TextEncoder();

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Compares without leaving early on the first different byte. */
export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256));
}

export async function hashPassword(password: string, iterations = PBKDF2_ITERATIONS, salt = crypto.getRandomValues(new Uint8Array(16))): Promise<string> {
  if (password.length < PASSWORD_MIN_LENGTH) throw new Error(`a senha precisa de pelo menos ${PASSWORD_MIN_LENGTH} caracteres`);
  return `pbkdf2-sha256$${iterations}$${b64url(salt)}$${b64url(await pbkdf2(password, salt, iterations))}`;
}

/** False for a malformed stored hash too: a broken secret never lets anyone in. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, it, saltText, hashText] = stored.split("$");
  const iterations = Number(it);
  const salt = fromB64url(saltText ?? "");
  const expected = fromB64url(hashText ?? "");
  if (scheme !== "pbkdf2-sha256" || !Number.isInteger(iterations) || iterations < 1_000 || iterations > 100_000 || !salt?.length || expected?.length !== 32) return false;
  return equalBytes(await pbkdf2(password, salt, iterations), expected);
}

async function hmac(key: string, message: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(message)));
}

/** `maxAge` is for the cookie: undefined (unticked) makes it a browser-session cookie; the signed expiry still applies. */
export async function signSession(key: string, now: number, remember = false): Promise<{ value: string; maxAge: number | undefined }> {
  const seconds = (remember ? SESSION_HOURS_REMEMBER : SESSION_HOURS_DEFAULT) * 3600;
  const exp = now + seconds * 1000;
  return { value: `${exp}.${b64url(await hmac(key, `admin:${ADMIN_USER}:${exp}`))}`, maxAge: remember ? seconds : undefined };
}

export async function verifySession(key: string | undefined, value: string | undefined, now: number): Promise<boolean> {
  if (!key || key.length < 32 || !value) return false;
  const m = /^(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if (!m) return false;
  const exp = Number(m[1]);
  if (exp <= now) return false;
  const given = fromB64url(m[2]!);
  return given !== null && equalBytes(await hmac(key, `admin:${ADMIN_USER}:${exp}`), given);
}

/** Whether a session was signed with "Mantenha-me conectado": more than the plain 2 h left on it. */
export function sessionRemembered(value: string | undefined, now: number): boolean {
  const exp = Number(/^(\d{13})\./.exec(value ?? "")?.[1] ?? 0);
  return exp - now > SESSION_HOURS_DEFAULT * 3600_000;
}

/**
 * The device behind a login try, for the per-device lock: an HMAC of the IP with the session key, 16 characters.
 * The IP itself is never stored, and the row is gone within a day (store.ts).
 */
export async function deviceTag(key: string, ip: string | null): Promise<string> {
  return b64url(await hmac(key, `login-ip:${ip ?? "?"}`)).slice(0, 16);
}

/** Constant-time equality of two strings, through their HMAC (equal length, whatever the input). */
async function sameText(a: string, b: string): Promise<boolean> {
  const key = "admin-compare";
  return equalBytes(await hmac(key, a), await hmac(key, b));
}

/**
 * Where the password comes from: the hash in the Worker (production, `npm run admin:secrets`) or the fixed password
 * in .dev.vars (local only: `ADMIN_PASSWORD`). The hash wins when both exist.
 */
export type PasswordSource = { hash?: string; plain?: string };

/** Both checks always run, so a wrong user name takes as long as a wrong password. */
export async function checkLogin(user: string, password: string, source: PasswordSource): Promise<boolean> {
  const passOk = source.hash
    ? await verifyPassword(password, source.hash)
    : source.plain && source.plain.length >= PASSWORD_MIN_LENGTH
      ? await sameText(password, source.plain)
      : false;
  return (await sameText(user.trim(), ADMIN_USER)) && passOk;
}

/**
 * The login page jumps to the panel only for a live session with no error to show. After a failed attempt it always
 * shows the error: jumping there made a wrong password look accepted (24/12/2026).
 */
export function loginPageSkips(loggedIn: boolean, error: string | undefined): boolean {
  return loggedIn && !error;
}

/** Same-site form post: the Origin header (sent by every browser on POST) must be ours. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
