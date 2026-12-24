/** D1 access of the admin panel (migrations/0008_admin.sql). The binding type is the subset we use, so tests can fake it. */
export type D1Stmt = {
  bind(...values: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
};
export type D1Db = { prepare(sql: string): D1Stmt };

export const LOGIN_WINDOW_MINUTES = 15;
/** Per device (IP): 10 wrong tries per window. */
export const LOGIN_MAX_FAILURES = 10;
/**
 * All devices together. Was the only lock, so 10 forged posts every 15 min kept the tech lead out (audit, 24/12/2026);
 * now one address locks only itself and the global ceiling needs many addresses.
 */
export const LOGIN_MAX_FAILURES_ALL = 100;

/** Target of an "aprovacao" row that only changed the time of an approved post ("Mudar horário"). */
export const RESCHEDULE_TARGET = "Horário";
/** target of the "aprovacao" activity of the first review of an automatic reel (script and images). */
export const SCRIPT_TARGET = "Roteiro";

export const ACTIVITY_KINDS = ["alteracao", "aprovacao", "desaprovacao", "criado", "revisao"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export type Actor = "tech_lead" | "claude";

/** A row of social_activity (migrations/0008_admin.sql). */
export type Activity = {
  id: number;
  post_id: string;
  revision: number;
  actor: Actor;
  kind: ActivityKind;
  target: string | null;
  body: string | null;
  created_at: string;
  resolved_at: string | null;
  resolved_revision: number | null;
  seen_at: string | null;
  /** Deliveries: JSON of src/social/revision.ts Change[]. */
  changes?: string | null;
};

/** "2026-12-17T14:15" for 14:15–14:29 (UTC). */
export function loginBucket(now: Date): string {
  const d = new Date(now);
  d.setUTCMinutes(Math.floor(d.getUTCMinutes() / LOGIN_WINDOW_MINUTES) * LOGIN_WINDOW_MINUTES, 0, 0);
  return d.toISOString().slice(0, 16);
}

/** Rows: "<window>" for all devices and "<window>|<device tag>" per device (an HMAC of the IP, see entrar/route.ts). */
export async function loginLocked(db: D1Db, now: Date, device: string): Promise<boolean> {
  const b = loginBucket(now);
  const read = (key: string) => db.prepare("SELECT n FROM admin_login_fail WHERE bucket = ?1").bind(key).first<{ n: number }>();
  const [all, mine] = await Promise.all([read(b), read(`${b}|${device}`)]);
  return (all?.n ?? 0) >= LOGIN_MAX_FAILURES_ALL || (mine?.n ?? 0) >= LOGIN_MAX_FAILURES;
}

export async function recordLoginFailure(db: D1Db, now: Date, device: string): Promise<void> {
  const b = loginBucket(now);
  const add = "INSERT INTO admin_login_fail (bucket, n) VALUES (?1, 1) ON CONFLICT (bucket) DO UPDATE SET n = n + 1";
  await db.prepare(add).bind(b).run();
  await db.prepare(add).bind(`${b}|${device}`).run();
  // Old windows are useless: keep the table to a few rows (both kinds start with the window, so one comparison).
  await db.prepare("DELETE FROM admin_login_fail WHERE bucket < ?1").bind(loginBucket(new Date(now.getTime() - 24 * 3600_000))).run();
}

/** The tech lead's own entries (the panel writes them); the Claude's come from the CLI. */
export async function addActivity(
  db: D1Db,
  r: { postId: string; revision: number; kind: "alteracao" | "aprovacao" | "desaprovacao"; target?: string | null; body?: string | null },
  now: Date,
): Promise<void> {
  await db
    .prepare("INSERT INTO social_activity (post_id, revision, actor, kind, target, body, created_at) VALUES (?1, ?2, 'tech_lead', ?3, ?4, ?5, ?6)")
    .bind(r.postId, r.revision, r.kind, r.target ?? null, r.body ?? null, now.toISOString())
    .run();
}

export async function activityFor(db: D1Db, postId: string): Promise<Activity[]> {
  return (await db.prepare("SELECT * FROM social_activity WHERE post_id = ?1 ORDER BY id").bind(postId).all<Activity>()).results;
}

/** Open change requests per post (how many, and since when), for the list screen. */
export async function openRequests(db: D1Db): Promise<Map<string, { n: number; oldest: string }>> {
  const rows = (
    await db
      .prepare("SELECT post_id, COUNT(*) AS n, MIN(created_at) AS oldest FROM social_activity WHERE kind = 'alteracao' AND resolved_at IS NULL GROUP BY post_id")
      .bind()
      .all<{ post_id: string; n: number; oldest: string }>()
  ).results;
  return new Map(rows.map((r) => [r.post_id, { n: r.n, oldest: r.oldest }]));
}

/** The Action commits in ~1 min: a tap of the same kind within this window is a double tap, after it a retry. */
export const ACTION_WINDOW_MINUTES = 10;

/** The tech lead's last approve / back-to-review tap on this post within the window, if any. */
export async function recentDecision(db: D1Db, postId: string, now: Date): Promise<Activity | null> {
  const since = new Date(now.getTime() - ACTION_WINDOW_MINUTES * 60_000).toISOString();
  return db
    .prepare("SELECT * FROM social_activity WHERE post_id = ?1 AND kind IN ('aprovacao', 'desaprovacao') AND created_at >= ?2 ORDER BY id DESC LIMIT 1")
    .bind(postId, since)
    .first<Activity>();
}

/** Opening a post (or a notification) marks its deliveries as seen. */
export async function markPostSeen(db: D1Db, postId: string, now: Date): Promise<void> {
  await db.prepare("UPDATE social_activity SET seen_at = ?1 WHERE post_id = ?2 AND actor = 'claude' AND seen_at IS NULL").bind(now.toISOString(), postId).run();
}

/** recentDecision for every post at once, for the list screen. */
export async function recentDecisions(db: D1Db, now: Date): Promise<Map<string, Activity>> {
  const since = new Date(now.getTime() - ACTION_WINDOW_MINUTES * 60_000).toISOString();
  const rows = (
    await db.prepare("SELECT * FROM social_activity WHERE kind IN ('aprovacao', 'desaprovacao') AND created_at >= ?1 ORDER BY id").bind(since).all<Activity>()
  ).results;
  return new Map(rows.map((r) => [r.post_id, r]));
}

/** Posts with a Claude delivery not opened yet, for the "novo" marker in the list. */
export async function unseenPosts(db: D1Db): Promise<Set<string>> {
  const rows = (await db.prepare("SELECT DISTINCT post_id FROM social_activity WHERE actor = 'claude' AND seen_at IS NULL").bind().all<{ post_id: string }>()).results;
  return new Set(rows.map((r) => r.post_id));
}
