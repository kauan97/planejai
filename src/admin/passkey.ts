/**
 * Admin login with a passkey (Face ID, Touch ID or the phone's lock; WebAuthn level 2). 24/12/2026, tech lead.
 * WebCrypto and a tiny CBOR reader only, so it runs in the Worker with no library. What it accepts, on purpose:
 * - ES256 (P-256) keys only: what iCloud Keychain, Google Password Manager and Android create;
 * - attestation "none": we trust the device the logged-in tech lead registers, not its maker;
 * - user present AND verified (UV): the face or fingerprint, not just a tap;
 * - the challenge we issued (one time, 5 min, admin_challenges), our exact origin and our rpId's hash;
 * - a signature counter that only goes up when the device keeps one (Apple's stays 0).
 * Registration needs a password session; login answers with the same session cookie as the password.
 */
import { b64url, equalBytes, fromB64url } from "./auth";
import type { D1Db } from "./store";

export const CHALLENGE_MINUTES = 5;
/** Live login challenges at once: a ceiling so anonymous calls cannot fill the table (each is a D1 write). */
export const MAX_LIVE_CHALLENGES = 50;
export const USER_HANDLE = "kauan97";
export const PASSKEY_NAME_MAX = 60;

export type ChallengeKind = "cadastro" | "entrar";
export type StoredPasskey = { id: string; public_key: string; sign_count: number; name: string; created_at: string; last_used_at: string | null };
export type Expected = { origin: string; rpId: string };

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- CBOR (RFC 8949), just what WebAuthn sends: ints, byte/text strings, arrays, maps, true/false/null ----------

type Cbor = number | string | Uint8Array | boolean | null | Cbor[] | Map<Cbor, Cbor>;

export function decodeCbor(bytes: Uint8Array, start = 0): { value: Cbor; end: number } {
  let pos = start;
  const need = (n: number) => {
    if (pos + n > bytes.length) throw new Error("cbor: truncated");
  };
  const uint = (info: number): number => {
    if (info < 24) return info;
    const size = info === 24 ? 1 : info === 25 ? 2 : info === 26 ? 4 : info === 27 ? 8 : 0;
    if (!size) throw new Error("cbor: unsupported length");
    need(size);
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 256 + bytes[pos + i]!;
    pos += size;
    if (!Number.isSafeInteger(n)) throw new Error("cbor: number too big");
    return n;
  };
  const item = (depth: number): Cbor => {
    if (depth > 16) throw new Error("cbor: too deep");
    need(1);
    const head = bytes[pos++]!;
    const major = head >> 5;
    const info = head & 31;
    switch (major) {
      case 0:
        return uint(info);
      case 1:
        return -1 - uint(info);
      case 2:
      case 3: {
        const len = uint(info);
        need(len);
        const slice = bytes.slice(pos, pos + len);
        pos += len;
        return major === 2 ? slice : dec.decode(slice);
      }
      case 4: {
        const len = uint(info);
        if (len > 1000) throw new Error("cbor: array too long");
        return Array.from({ length: len }, () => item(depth + 1));
      }
      case 5: {
        const len = uint(info);
        if (len > 1000) throw new Error("cbor: map too long");
        const map = new Map<Cbor, Cbor>();
        for (let i = 0; i < len; i++) {
          const k = item(depth + 1);
          map.set(k, item(depth + 1));
        }
        return map;
      }
      case 7:
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        throw new Error("cbor: unsupported simple value");
      default:
        throw new Error("cbor: unsupported type");
    }
  };
  const value = item(0);
  return { value, end: pos };
}

// ---------- authenticator data ----------

export const FLAG_UP = 0x01;
export const FLAG_UV = 0x04;
const FLAG_AT = 0x40;

export type AuthData = { rpIdHash: Uint8Array; flags: number; signCount: number; credentialId?: Uint8Array; publicKey?: Uint8Array };

/** The fixed 37 bytes, then (registration) the credential id and its COSE key. */
export function parseAuthData(data: Uint8Array): AuthData {
  if (data.length < 37) throw new Error("authData: short");
  const rpIdHash = data.slice(0, 32);
  const flags = data[32]!;
  const signCount = new DataView(data.buffer, data.byteOffset + 33, 4).getUint32(0);
  if (!(flags & FLAG_AT)) return { rpIdHash, flags, signCount };
  if (data.length < 55) throw new Error("authData: short credential");
  const idLen = (data[53]! << 8) | data[54]!;
  if (idLen < 16 || idLen > 1023 || data.length < 55 + idLen) throw new Error("authData: bad credential id");
  const credentialId = data.slice(55, 55 + idLen);
  const { value } = decodeCbor(data, 55 + idLen);
  return { rpIdHash, flags, signCount, credentialId, publicKey: coseToRawP256(value) };
}

/** COSE_Key EC2 / P-256 / ES256 → 0x04 || x || y. Anything else is refused. */
export function coseToRawP256(cose: Cbor): Uint8Array {
  if (!(cose instanceof Map)) throw new Error("cose: not a map");
  const x = cose.get(-2);
  const y = cose.get(-3);
  if (cose.get(1) !== 2 || cose.get(3) !== -7 || cose.get(-1) !== 1 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) {
    throw new Error("cose: only ES256 on P-256");
  }
  const raw = new Uint8Array(65);
  raw[0] = 4;
  raw.set(x, 1);
  raw.set(y, 33);
  return raw;
}

/** WebAuthn ECDSA signatures are DER; WebCrypto wants r || s, 32 bytes each. */
export function derToRaw(der: Uint8Array): Uint8Array {
  const fail = () => {
    throw new Error("signature: bad DER");
  };
  if (der.length < 8 || der.length > 72 || der[0] !== 0x30 || der[1] !== der.length - 2) fail();
  let pos = 2;
  const int = (): Uint8Array => {
    if (der[pos] !== 0x02) fail();
    const len = der[pos + 1]!;
    if (len < 1 || len > 33 || pos + 2 + len > der.length) fail();
    let v = der.slice(pos + 2, pos + 2 + len);
    pos += 2 + len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    if (v.length > 32) fail();
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  };
  const r = int();
  const s = int();
  if (pos !== der.length) fail();
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

const sha256 = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));

/** clientDataJSON's type, challenge and origin, all exact. Returns the challenge to consume. */
export function readClientData(clientDataJSON: Uint8Array, type: "webauthn.create" | "webauthn.get", expected: Expected): string {
  let data: unknown;
  try {
    data = JSON.parse(dec.decode(clientDataJSON));
  } catch {
    throw new Error("clientData: not JSON");
  }
  const c = data as { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown };
  if (c.type !== type) throw new Error("clientData: wrong type");
  if (c.origin !== expected.origin) throw new Error("clientData: wrong origin");
  if (c.crossOrigin === true) throw new Error("clientData: cross-origin");
  if (typeof c.challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(c.challenge)) throw new Error("clientData: bad challenge");
  return c.challenge;
}

async function checkAuthData(auth: AuthData, expected: Expected): Promise<void> {
  if (!equalBytes(auth.rpIdHash, await sha256(enc.encode(expected.rpId)))) throw new Error("authData: wrong rpId");
  if (!(auth.flags & FLAG_UP)) throw new Error("authData: user not present");
  if (!(auth.flags & FLAG_UV)) throw new Error("authData: user not verified");
}

export type RegistrationInput = { id: string; attestationObject: string; clientDataJSON: string };

/** A new device: the checked key to store. The challenge is returned for the caller to consume. */
export async function verifyRegistration(input: RegistrationInput, expected: Expected): Promise<{ challenge: string; id: string; publicKey: string; signCount: number }> {
  const att = fromB64url(input.attestationObject);
  const client = fromB64url(input.clientDataJSON);
  if (!att || !client || att.length > 4096 || client.length > 2048) throw new Error("registration: bad encoding");
  const challenge = readClientData(client, "webauthn.create", expected);
  const { value } = decodeCbor(att);
  const authData = value instanceof Map ? value.get("authData") : null;
  if (!(authData instanceof Uint8Array)) throw new Error("registration: no authData");
  const auth = parseAuthData(authData);
  await checkAuthData(auth, expected);
  if (!auth.credentialId || !auth.publicKey) throw new Error("registration: no credential");
  const id = b64url(auth.credentialId);
  if (id !== input.id) throw new Error("registration: id mismatch");
  return { challenge, id, publicKey: b64url(auth.publicKey), signCount: auth.signCount };
}

export type AssertionInput = { id: string; authenticatorData: string; clientDataJSON: string; signature: string };

/** Reads the challenge before the key is looked up (the caller consumes it first). */
export function assertionChallenge(input: AssertionInput, expected: Expected): string {
  const client = fromB64url(input.clientDataJSON);
  if (!client || client.length > 2048) throw new Error("assertion: bad encoding");
  return readClientData(client, "webauthn.get", expected);
}

/** A login: the signature by the stored key over authData || SHA-256(clientDataJSON). Returns the new counter. */
export async function verifyAssertion(input: AssertionInput, stored: Pick<StoredPasskey, "id" | "public_key" | "sign_count">, expected: Expected): Promise<number> {
  const authData = fromB64url(input.authenticatorData);
  const client = fromB64url(input.clientDataJSON);
  const sig = fromB64url(input.signature);
  const pub = fromB64url(stored.public_key);
  if (!authData || !client || !sig || !pub || authData.length > 1024 || client.length > 2048) throw new Error("assertion: bad encoding");
  if (input.id !== stored.id) throw new Error("assertion: id mismatch");
  readClientData(client, "webauthn.get", expected);
  const auth = parseAuthData(authData);
  await checkAuthData(auth, expected);
  const key = await crypto.subtle.importKey("raw", pub as BufferSource, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const signed = new Uint8Array(authData.length + 32);
  signed.set(authData, 0);
  signed.set(await sha256(client), authData.length);
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(sig) as BufferSource, signed as BufferSource);
  if (!ok) throw new Error("assertion: bad signature");
  // A counter that does not go up means a cloned key, unless the device keeps none (both 0, as Apple's).
  if ((auth.signCount !== 0 || stored.sign_count !== 0) && auth.signCount <= stored.sign_count) throw new Error("assertion: counter went back");
  return auth.signCount;
}

/** Where the browser is: the origin it reports and the rpId (the host, no port). */
export function expectedFor(request: Request): Expected {
  const url = new URL(request.url);
  return { origin: url.origin, rpId: url.hostname };
}

// ---------- options the browser receives (binary fields in base64url; the page turns them into bytes) ----------

export function creationOptions(challenge: string, rpId: string, existing: string[]) {
  return {
    challenge,
    rp: { id: rpId, name: "Roteiro SC admin" },
    user: { id: b64url(enc.encode(USER_HANDLE)), name: USER_HANDLE, displayName: "Roteiro SC admin" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }],
    timeout: CHALLENGE_MINUTES * 60_000,
    attestation: "none",
    authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
    excludeCredentials: existing.map((id) => ({ type: "public-key", id })),
  };
}

export function requestOptions(challenge: string, rpId: string) {
  return { challenge, rpId, timeout: CHALLENGE_MINUTES * 60_000, userVerification: "required", allowCredentials: [] as string[] };
}

// ---------- D1 ----------

/** A fresh challenge, or null when too many login ones are live (anonymous calls cannot fill the table). */
export async function issueChallenge(db: D1Db, kind: ChallengeKind, now: number): Promise<string | null> {
  await db.prepare("DELETE FROM admin_challenges WHERE expires_at <= ?1").bind(now).run();
  if (kind === "entrar") {
    const live = await db.prepare("SELECT COUNT(*) AS n FROM admin_challenges WHERE kind = 'entrar'").first<{ n: number }>();
    if ((live?.n ?? 0) >= MAX_LIVE_CHALLENGES) return null;
  }
  const challenge = b64url(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare("INSERT INTO admin_challenges (challenge, kind, expires_at) VALUES (?1, ?2, ?3)").bind(challenge, kind, now + CHALLENGE_MINUTES * 60_000).run();
  return challenge;
}

/** True once: the row goes in the same statement that finds it. */
export async function consumeChallenge(db: D1Db, challenge: string, kind: ChallengeKind, now: number): Promise<boolean> {
  const row = await db
    .prepare("DELETE FROM admin_challenges WHERE challenge = ?1 AND kind = ?2 AND expires_at > ?3 RETURNING challenge")
    .bind(challenge, kind, now)
    .first<{ challenge: string }>();
  return row !== null;
}

export async function listPasskeys(db: D1Db): Promise<StoredPasskey[]> {
  return (await db.prepare("SELECT id, public_key, sign_count, name, created_at, last_used_at FROM admin_passkeys ORDER BY created_at").all<StoredPasskey>()).results;
}

export async function findPasskey(db: D1Db, id: string): Promise<StoredPasskey | null> {
  return db.prepare("SELECT id, public_key, sign_count, name, created_at, last_used_at FROM admin_passkeys WHERE id = ?1").bind(id).first<StoredPasskey>();
}

export async function savePasskey(db: D1Db, p: { id: string; publicKey: string; signCount: number; name: string }, now: Date): Promise<void> {
  await db
    .prepare("INSERT INTO admin_passkeys (id, public_key, sign_count, name, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(p.id, p.publicKey, p.signCount, p.name, now.toISOString())
    .run();
}

export async function touchPasskey(db: D1Db, id: string, signCount: number, now: Date): Promise<void> {
  await db.prepare("UPDATE admin_passkeys SET sign_count = ?2, last_used_at = ?3 WHERE id = ?1").bind(id, signCount, now.toISOString()).run();
}

export async function removePasskey(db: D1Db, id: string): Promise<void> {
  await db.prepare("DELETE FROM admin_passkeys WHERE id = ?1").bind(id).run();
}

/** The name typed in /admin/acesso ("iPhone do Kauan"), trimmed; a default when empty. */
export function passkeyName(v: unknown): string {
  const t = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, PASSKEY_NAME_MAX) : "";
  return t || "Aparelho";
}
