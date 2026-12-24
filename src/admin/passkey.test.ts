import { describe, expect, it } from "vitest";
import { b64url } from "./auth";
import { testD1 } from "./test-d1";
import {
  assertionChallenge,
  consumeChallenge,
  coseToRawP256,
  decodeCbor,
  derToRaw,
  findPasskey,
  issueChallenge,
  MAX_LIVE_CHALLENGES,
  passkeyName,
  savePasskey,
  verifyAssertion,
  verifyRegistration,
  type Expected,
} from "./passkey";

const enc = new TextEncoder();
const EXPECTED: Expected = { origin: "https://roteirosc.com.br", rpId: "roteirosc.com.br" };
const CHALLENGE = b64url(new Uint8Array(32).fill(7));

// ---------- a fake authenticator: real P-256 keys, CBOR and DER built here ----------

function cbor(v: unknown): Uint8Array {
  const head = (major: number, n: number): number[] => {
    if (n < 24) return [(major << 5) | n];
    if (n < 256) return [(major << 5) | 24, n];
    return [(major << 5) | 25, n >> 8, n & 255];
  };
  if (typeof v === "number") return Uint8Array.from(v >= 0 ? head(0, v) : head(1, -1 - v));
  if (typeof v === "string") {
    const b = enc.encode(v);
    return Uint8Array.from([...head(3, b.length), ...b]);
  }
  if (v instanceof Uint8Array) return Uint8Array.from([...head(2, v.length), ...v]);
  if (v instanceof Map) return Uint8Array.from([...head(5, v.size), ...[...v].flatMap(([k, x]) => [...cbor(k), ...cbor(x)])]);
  throw new Error("test cbor");
}

function rawToDer(raw: Uint8Array): Uint8Array {
  const int = (b: Uint8Array) => {
    let v = [...b];
    while (v.length > 1 && v[0] === 0 && v[1]! < 0x80) v = v.slice(1);
    if (v[0]! >= 0x80) v = [0, ...v];
    return [0x02, v.length, ...v];
  };
  const body = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
  return Uint8Array.from([0x30, body.length, ...body]);
}

const sha256 = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource));

async function device() {
  const keys = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey));
  const credId = crypto.getRandomValues(new Uint8Array(32));
  const cose = new Map<number, unknown>([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, raw.slice(1, 33)],
    [-3, raw.slice(33)],
  ]);
  const authData = async (flags: number, count: number, withCred: boolean, rpId = EXPECTED.rpId) => {
    const head = [...(await sha256(enc.encode(rpId))), flags | (withCred ? 0x40 : 0), (count >>> 24) & 255, (count >>> 16) & 255, (count >>> 8) & 255, count & 255];
    if (!withCred) return Uint8Array.from(head);
    return Uint8Array.from([...head, ...new Uint8Array(16), 0, credId.length, ...credId, ...cbor(cose)]);
  };
  const clientData = (type: string, challenge = CHALLENGE, origin = EXPECTED.origin) => enc.encode(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  return {
    id: b64url(credId),
    async register(o: { flags?: number; origin?: string; rpId?: string } = {}) {
      const att = cbor(new Map<string, unknown>([["fmt", "none"], ["attStmt", new Map()], ["authData", await authData(o.flags ?? 0x05, 0, true, o.rpId)]]));
      return { id: b64url(credId), attestationObject: b64url(att), clientDataJSON: b64url(clientData("webauthn.create", CHALLENGE, o.origin)) };
    },
    async sign(o: { flags?: number; count?: number; challenge?: string; origin?: string; type?: string } = {}) {
      const ad = await authData(o.flags ?? 0x05, o.count ?? 0, false);
      const cd = clientData(o.type ?? "webauthn.get", o.challenge, o.origin);
      const msg = Uint8Array.from([...ad, ...(await sha256(cd))]);
      const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, msg));
      return { id: b64url(credId), authenticatorData: b64url(ad), clientDataJSON: b64url(cd), signature: b64url(rawToDer(sig)) };
    },
  };
}

async function registered() {
  const d = await device();
  const reg = await verifyRegistration(await d.register(), EXPECTED);
  return { d, stored: { id: reg.id, public_key: reg.publicKey, sign_count: 0 } };
}

describe("passkey registration", () => {
  it("takes an ES256 key with the face verified, from our origin and rpId", async () => {
    const d = await device();
    const reg = await verifyRegistration(await d.register(), EXPECTED);
    expect(reg.challenge).toBe(CHALLENGE);
    expect(reg.id).toBe(d.id);
    expect(reg.publicKey).toHaveLength(87);
  });

  it("refuses another origin, another rpId and a tap without Face ID", async () => {
    const d = await device();
    await expect(verifyRegistration(await d.register({ origin: "https://roteirosc.com.br.evil.com" }), EXPECTED)).rejects.toThrow(/origin/);
    await expect(verifyRegistration(await d.register({ rpId: "evil.com" }), EXPECTED)).rejects.toThrow(/rpId/);
    await expect(verifyRegistration(await d.register({ flags: 0x01 }), EXPECTED)).rejects.toThrow(/verified/);
  });

  it("refuses keys other than ES256 on P-256", () => {
    expect(() => coseToRawP256(new Map<unknown, unknown>([[1, 3], [3, -257]]) as never)).toThrow(/ES256/);
  });
});

describe("passkey login", () => {
  it("accepts the stored key's signature", async () => {
    const { d, stored } = await registered();
    const a = await d.sign();
    expect(assertionChallenge(a, EXPECTED)).toBe(CHALLENGE);
    expect(await verifyAssertion(a, stored, EXPECTED)).toBe(0);
  });

  it("refuses another key, a changed authData, another origin, a create answer and no Face ID", async () => {
    const { d, stored } = await registered();
    const other = await device();
    await expect(verifyAssertion({ ...(await other.sign()), id: stored.id }, stored, EXPECTED)).rejects.toThrow(/signature/);
    const a = await d.sign();
    const tampered = b64url(Uint8Array.from([...Buffer.from(a.authenticatorData, "base64url")].map((b, i) => (i === 33 ? b ^ 1 : b))));
    await expect(verifyAssertion({ ...a, authenticatorData: tampered }, stored, EXPECTED)).rejects.toThrow(/signature|counter/);
    await expect(verifyAssertion(await d.sign({ origin: "https://evil.com" }), stored, EXPECTED)).rejects.toThrow(/origin/);
    await expect(verifyAssertion(await d.sign({ type: "webauthn.create" }), stored, EXPECTED)).rejects.toThrow(/type/);
    await expect(verifyAssertion(await d.sign({ flags: 0x01 }), stored, EXPECTED)).rejects.toThrow(/verified/);
  });

  it("refuses a counter that goes back (a cloned key)", async () => {
    const { d, stored } = await registered();
    expect(await verifyAssertion(await d.sign({ count: 5 }), stored, EXPECTED)).toBe(5);
    await expect(verifyAssertion(await d.sign({ count: 5 }), { ...stored, sign_count: 5 }, EXPECTED)).rejects.toThrow(/counter/);
  });
});

describe("passkey pieces", () => {
  it("reads DER signatures with and without the leading zero", () => {
    const raw = new Uint8Array(64).fill(0x90);
    expect(derToRaw(rawToDer(raw))).toEqual(raw);
    const small = new Uint8Array(64);
    small[31] = 1;
    small[63] = 2;
    expect(derToRaw(rawToDer(small))).toEqual(small);
    expect(() => derToRaw(new Uint8Array([0x30, 0, 0, 0, 0, 0, 0, 0]))).toThrow(/DER/);
  });

  it("decodes CBOR and refuses truncated input", () => {
    expect(decodeCbor(cbor(new Map([["a", -7]]))).value).toEqual(new Map([["a", -7]]));
    expect(() => decodeCbor(Uint8Array.from([0x5a, 0, 0, 0, 9]))).toThrow(/truncated/);
  });

  it("names a device, and gives a default", () => {
    expect(passkeyName("  iPhone  do Kauan\n")).toBe("iPhone do Kauan");
    expect(passkeyName("")).toBe("Aparelho");
  });
});

describe("challenges in D1", () => {
  it("are used once and expire", async () => {
    const db = testD1();
    const now = 1_000_000;
    const c = (await issueChallenge(db, "entrar", now))!;
    expect(await consumeChallenge(db, c, "cadastro", now)).toBe(false);
    expect(await consumeChallenge(db, c, "entrar", now)).toBe(true);
    expect(await consumeChallenge(db, c, "entrar", now)).toBe(false);
    const late = (await issueChallenge(db, "entrar", now))!;
    expect(await consumeChallenge(db, late, "entrar", now + 5 * 60_000 + 1)).toBe(false);
  });

  it("cap the live login challenges", async () => {
    const db = testD1();
    for (let i = 0; i < MAX_LIVE_CHALLENGES; i++) expect(await issueChallenge(db, "entrar", 0)).not.toBeNull();
    expect(await issueChallenge(db, "entrar", 0)).toBeNull();
    expect(await issueChallenge(db, "cadastro", 0)).not.toBeNull();
  });

  it("store a device's key", async () => {
    const db = testD1();
    const { stored } = await registered();
    await savePasskey(db, { id: stored.id, publicKey: stored.public_key, signCount: 0, name: "iPhone" }, new Date("2026-12-24T12:00:00Z"));
    expect((await findPasskey(db, stored.id))?.name).toBe("iPhone");
  });
});
