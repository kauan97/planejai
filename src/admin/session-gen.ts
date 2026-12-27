/**
 * Ending every admin session at once ("Sair dos outros aparelhos", 26/12/2026; migration 0030). The session cookie is a
 * stateless HMAC (auth.ts), so it cannot be deleted on the server: the HMAC key is ADMIN_SESSION_KEY plus a generation
 * kept in D1, and bumping the generation makes every older cookie fail. Generation 0 (no row) is the key alone.
 * One D1 read per admin check. No Next or zod imports: worker.ts bundles this file for the video proxy.
 */
export type GenDb = {
  prepare(sql: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null>; run(): Promise<unknown> }; first<T>(): Promise<T | null> };
};

export const SESSION_GEN_KEY = "session_gen";

/** The key sessions are signed and checked with. Undefined when it cannot be known: no session is valid then. */
export async function sessionKeyFor(base: string | undefined, db: GenDb | undefined): Promise<string | undefined> {
  if (!base) return undefined;
  if (!db) return base;
  try {
    const row = await db.prepare("SELECT value FROM admin_meta WHERE key = ?1").bind(SESSION_GEN_KEY).first<{ value: string }>();
    const gen = Number(row?.value ?? 0);
    if (!Number.isInteger(gen) || gen < 0) return undefined;
    return gen === 0 ? base : `${base}#${gen}`;
  } catch {
    // A database error fails closed: the panel needs D1 anyway, and a lost revocation must never let an old cookie in.
    return undefined;
  }
}

/** Ends every session: the next generation. */
export async function bumpSessionGen(db: GenDb): Promise<void> {
  await db
    .prepare("INSERT INTO admin_meta (key, value) VALUES (?1, '1') ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT)")
    .bind(SESSION_GEN_KEY)
    .run();
}
