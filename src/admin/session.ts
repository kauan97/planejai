/**
 * Server side of the admin login: the Worker env and the session cookie. Server components and route handlers only.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { DEV_SESSION_COOKIE, SESSION_COOKIE, verifySession } from "./auth";
import type { PhotoBucket } from "@/app/api/negocio/photos";
import { passwordLoginOn } from "./recovery";
import { sessionKeyFor } from "./session-gen";
import type { D1Db } from "./store";

export type AdminEnv = {
  DB?: D1Db;
  /** Lodging photos of "Cadastre seu negócio" (R2, migration 0016). */
  FOTOS?: PhotoBucket;
  ADMIN_PASSWORD_HASH?: string;
  /** Local only (.dev.vars): the fixed password in plain text. Production keeps only the hash. */
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_KEY?: string;
  ADMIN_GITHUB_TOKEN?: string;
  /** Local only: read the queue from this folder instead of GitHub (queue-source.ts). */
  ADMIN_QUEUE_LOCAL?: string;
};

export function adminEnv(): AdminEnv {
  return getCloudflareContext().env as unknown as AdminEnv;
}

/** The key sessions are signed with now: ADMIN_SESSION_KEY plus the generation in D1 (session-gen.ts). */
export async function currentSessionKey(env: AdminEnv = adminEnv()): Promise<string | undefined> {
  return sessionKeyFor(env.ADMIN_SESSION_KEY, env.DB);
}

/** The session cookie's value in this request. */
export async function sessionValue(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? (process.env.NODE_ENV === "development" ? jar.get(DEV_SESSION_COOKIE)?.value : undefined);
}

/** Once per request (layout, header and page all ask): one D1 read for the generation. */
export const isLoggedIn = cache(async (): Promise<boolean> => verifySession(await currentSessionKey(), await sessionValue(), Date.now()));

/** Pages call this first: no session, back to the login. */
/** The session cookie for this request: __Host-admin on https; on plain http only in `next dev`. */
export function sessionCookieFor(request: Request): { name: string; secure: boolean } | null {
  if (new URL(request.url).protocol === "https:") return { name: SESSION_COOKIE, secure: true };
  return process.env.NODE_ENV === "development" ? { name: DEV_SESSION_COOKIE, secure: false } : null;
}

export async function requireAdmin(): Promise<AdminEnv> {
  if (!(await isLoggedIn())) redirect("/admin/entrar");
  return adminEnv();
}

/** Whether the password logs in here (recovery.ts passwordLoginOn): the count of Face IDs decides in production. */
export async function passwordLoginEnabled(env: AdminEnv = adminEnv()): Promise<boolean> {
  const dev = process.env.NODE_ENV === "development";
  if (dev && env.ADMIN_PASSWORD) return true;
  if (!env.ADMIN_PASSWORD_HASH || !env.DB) return false;
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_passkeys").first<{ n: number }>();
  return passwordLoginOn({ dev, plain: env.ADMIN_PASSWORD, hash: env.ADMIN_PASSWORD_HASH, passkeys: row?.n ?? 1 });
}
