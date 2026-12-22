/**
 * Server side of the admin login: the Worker env and the session cookie. Server components and route handlers only.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEV_SESSION_COOKIE, SESSION_COOKIE, verifySession } from "./auth";
import type { PhotoBucket } from "@/app/api/negocio/photos";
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

export async function isLoggedIn(): Promise<boolean> {
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value ?? (process.env.NODE_ENV === "development" ? jar.get(DEV_SESSION_COOKIE)?.value : undefined);
  return verifySession(adminEnv().ADMIN_SESSION_KEY, value, Date.now());
}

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
