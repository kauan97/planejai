import { describe, expect, it } from "vitest";
import { sessionRemembered, signSession, verifySession } from "./auth";
import { bumpSessionGen, sessionKeyFor, type GenDb } from "./session-gen";
import { serveReleaseAsset } from "./release-proxy";

const KEY = "k".repeat(48);
const NOW = Date.UTC(2026, 11, 26, 12);

/** admin_meta in memory, with the same upsert. */
function fakeDb(opts: { broken?: boolean } = {}): GenDb & { rows: Map<string, string> } {
  const rows = new Map<string, string>();
  const stmt = (sql: string, args: unknown[]) => ({
    async first<T>(): Promise<T | null> {
      if (opts.broken) throw new Error("no such table: admin_meta");
      const v = rows.get(String(args[0]));
      return (v === undefined ? null : { value: v }) as T | null;
    },
    async run(): Promise<unknown> {
      if (!sql.startsWith("INSERT INTO admin_meta")) throw new Error(sql);
      const k = String(args[0]);
      rows.set(k, String(Number(rows.get(k) ?? 0) + 1));
      return {};
    },
  });
  return { rows, prepare: (sql: string) => ({ bind: (...args: unknown[]) => stmt(sql, args), first: () => stmt(sql, []).first() }) };
}

describe("session generation (Sair dos outros aparelhos)", () => {
  it("keeps the sessions of before the migration: no row is the key alone", async () => {
    expect(await sessionKeyFor(KEY, fakeDb())).toBe(KEY);
    expect(await sessionKeyFor(KEY, undefined)).toBe(KEY);
    expect(await sessionKeyFor(undefined, fakeDb())).toBeUndefined();
  });

  it("a bump ends every older session and a session signed after it works", async () => {
    const db = fakeDb();
    const old = await signSession((await sessionKeyFor(KEY, db))!, NOW, true);
    await bumpSessionGen(db);
    const key = (await sessionKeyFor(KEY, db))!;
    expect(key).not.toBe(KEY);
    expect(await verifySession(key, old.value, NOW + 1000)).toBe(false);
    const fresh = await signSession(key, NOW, true);
    expect(await verifySession(key, fresh.value, NOW + 1000)).toBe(true);
    await bumpSessionGen(db);
    expect(await verifySession((await sessionKeyFor(KEY, db))!, fresh.value, NOW + 1000)).toBe(false);
  });

  it("fails closed when the database errs or holds a bad value", async () => {
    expect(await sessionKeyFor(KEY, fakeDb({ broken: true }))).toBeUndefined();
    const db = fakeDb();
    db.rows.set("session_gen", "-3");
    expect(await sessionKeyFor(KEY, db)).toBeUndefined();
    expect(await verifySession(undefined, (await signSession(KEY, NOW)).value, NOW)).toBe(false);
  });

  it("keeps the kind of session when signing again", async () => {
    expect(sessionRemembered((await signSession(KEY, NOW, true)).value, NOW + 3600_000)).toBe(true);
    expect(sessionRemembered((await signSession(KEY, NOW, false)).value, NOW)).toBe(false);
    expect(sessionRemembered(undefined, NOW)).toBe(false);
  });

  it("the video proxy refuses a session ended by a bump", async () => {
    const db = fakeDb();
    const old = await signSession(KEY, NOW);
    await bumpSessionGen(db);
    const request = new Request("https://roteirosc.com.br/admin/release/a.mp4", { headers: { cookie: `__Host-admin=${old.value}` } });
    const res = await serveReleaseAsset(request, { sessionKey: KEY, db, fetch: async () => new Response("x"), now: NOW + 1000 });
    expect(res.status).toBe(403);
  });
});
