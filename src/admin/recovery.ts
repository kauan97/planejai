/**
 * Without the password (26/12/2026): once a Face ID is registered, production refuses the password, and the way back in
 * after losing the device is a one-time recovery link made on the tech lead's computer (recover-cli.ts). Its strength
 * is his wrangler login to the Cloudflare account, which already controls the Worker and its secrets anyway.
 * The token is 32 random bytes; the D1 keeps only its SHA-256 for 15 minutes (migration 0031).
 */
import { b64url } from "./auth";
import type { D1Db } from "./store";

export const RECOVERY_MINUTES = 15;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function newRecoveryToken(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashRecoveryToken(token: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}

/** The SQL the CLI runs through wrangler: the hash and the expiry only, plus the cleanup of old rows. */
export function recoveryInsertSql(hash: string, expiresAt: number): string {
  if (!TOKEN.test(hash) || !Number.isInteger(expiresAt)) throw new Error("hash ou validade inválidos");
  return `DELETE FROM admin_recovery WHERE expires_at < ${Date.now()}; INSERT INTO admin_recovery (token_hash, expires_at) VALUES ('${hash}', ${expiresAt});`;
}

/** Uses the token up: true once, while it lives. */
export async function consumeRecovery(db: D1Db, token: string, now: number): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const row = await db
    .prepare("DELETE FROM admin_recovery WHERE token_hash = ?1 AND expires_at > ?2 RETURNING token_hash")
    .bind(await hashRecoveryToken(token), now)
    .first<{ token_hash: string }>();
  return row !== null;
}

/**
 * Whether the password logs in. Local (`next dev` with ADMIN_PASSWORD): always. Production: only with the hash secret
 * and no Face ID registered yet, the first setup; with a Face ID, the recovery link is the only way in without it.
 */
export function passwordLoginOn(o: { dev: boolean; plain?: string; hash?: string; passkeys: number }): boolean {
  if (o.dev && o.plain) return true;
  return !!o.hash && o.passkeys === 0;
}
