/**
 * "Pedidos ao Claude" (docs/desenho-pedidos-claude.md): the tech lead writes a request in /admin/pedidos, from the
 * phone, with or without leave to deploy. The automation session (scripts/automation-watch.mjs) reads the queue every
 * 10 minutes through `npm run pedidos -- fila`, which also leaves a heartbeat, and answers with `pedidos -- status`.
 * The panel writes through D1Db; the CLI through SQL strings (wrangler takes no bound parameters).
 */
import type { D1Db } from "./store";

/** A SQLite string literal: one escape (a doubled quote), no backslash escapes. Same rule as radar.ts `sql()`. */
const sql = (v: string) => `'${v.replace(/\0/g, "").replace(/'/g, "''")}'`;

export const REQUEST_STATUSES = ["fila", "lido", "andamento", "preciso", "feito", "publicado", "recusado", "cancelado"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STATUS_LABEL: Record<RequestStatus, string> = {
  fila: "Na fila",
  lido: "Lido",
  andamento: "Em andamento",
  preciso: "Precisa de você",
  feito: "Pronto (local)",
  publicado: "Publicado",
  recusado: "Não feito",
  cancelado: "Cancelado",
};
/** Tones of `.adm-status` in admin.css. */
export const STATUS_TONE: Record<RequestStatus, string> = {
  fila: "fila",
  lido: "claude",
  andamento: "andamento",
  preciso: "revisar",
  feito: "ok",
  publicado: "ok",
  recusado: "erro",
  cancelado: "",
};
/** Still on the Claude's or the tech lead's plate; the rest is history. */
export const OPEN_STATUSES: readonly RequestStatus[] = ["fila", "lido", "andamento", "preciso"];
/** The statuses that ring the bell: he needs to act, or it is over. */
const RINGS: readonly RequestStatus[] = ["preciso", "feito", "publicado", "recusado"];

export const BODY_MIN = 3;
export const BODY_MAX = 2000;
export const REPLY_MAX = 4000;
export const PRUNE_DAYS = 90;
/** The watcher polls every 10 min; past this the panel says the Claude is offline. */
export const OFFLINE_MINUTES = 25;
/** A request "em andamento" for longer than this no longer counts as the Claude being busy. */
const BUSY_HOURS = 3;

export type ClaudeRequest = {
  id: number;
  body: string;
  deploy: number;
  status: RequestStatus;
  commit_sha: string | null;
  created_at: string;
  updated_at: string;
  read_at: string | null;
  done_at: string | null;
};
export type ClaudeMessage = { id: number; request_id: number; author: "voce" | "claude"; body: string; created_at: string };
export type RequestWithThread = ClaudeRequest & { messages: ClaudeMessage[] };

// ── Form of /admin/acoes/pedido-claude ──

export type RequestForm =
  | { acao: "novo"; body: string; deploy: boolean }
  | { acao: "responder"; id: number; body: string; deploy: boolean }
  | { acao: "cancelar"; id: number };

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

export function readRequestForm(form: FormData): RequestForm | null {
  const acao = form.get("acao");
  const deploy = form.get("deploy") === "1";
  const id = Number(form.get("id"));
  const body = text(form.get("texto"));
  if (acao === "novo") return body.length >= BODY_MIN && body.length <= BODY_MAX ? { acao, body, deploy } : null;
  if (!Number.isInteger(id) || id < 1) return null;
  if (acao === "responder") return body.length >= 1 && body.length <= REPLY_MAX ? { acao, id, body, deploy } : null;
  if (acao === "cancelar") return { acao, id };
  return null;
}

// ── Panel side (D1Db) ──

export async function createRequest(db: D1Db, body: string, deploy: boolean, now: Date): Promise<number> {
  const at = now.toISOString();
  const row = await db
    .prepare("INSERT INTO claude_requests (body, deploy, status, created_at, updated_at) VALUES (?1, ?2, 'fila', ?3, ?3) RETURNING id")
    .bind(body, deploy ? 1 : 0, at)
    .first<{ id: number }>();
  return row!.id;
}

/** A follow-up from him puts the request back in the queue (an answer, "pode publicar", "faltou isto"). */
export async function replyToRequest(db: D1Db, id: number, body: string, deploy: boolean, now: Date): Promise<boolean> {
  const at = now.toISOString();
  const r = await db
    .prepare("UPDATE claude_requests SET status = 'fila', deploy = ?2, updated_at = ?3, done_at = NULL WHERE id = ?1 AND status != 'cancelado' RETURNING id")
    .bind(id, deploy ? 1 : 0, at)
    .first<{ id: number }>();
  if (!r) return false;
  await db.prepare("INSERT INTO claude_messages (request_id, author, body, created_at) VALUES (?1, 'voce', ?2, ?3)").bind(id, body, at).run();
  return true;
}

/** Only what the Claude has not picked up yet can be called off. */
export async function cancelRequest(db: D1Db, id: number, now: Date): Promise<boolean> {
  const r = await db
    .prepare("UPDATE claude_requests SET status = 'cancelado', updated_at = ?2, done_at = ?2 WHERE id = ?1 AND status = 'fila' RETURNING id")
    .bind(id, now.toISOString())
    .first<{ id: number }>();
  return r !== null;
}

/** Open requests first (the ones waiting for him on top), then the history, newest first. */
export async function listRequests(db: D1Db): Promise<RequestWithThread[]> {
  const rows = (
    await db
      .prepare(
        `SELECT id, body, deploy, status, commit_sha, created_at, updated_at, read_at, done_at FROM claude_requests
         ORDER BY status = 'preciso' DESC, status IN ('fila', 'lido', 'andamento') DESC, updated_at DESC LIMIT 60`,
      )
      .bind()
      .all<ClaudeRequest>()
  ).results;
  if (!rows.length) return [];
  const messages = (
    await db
      .prepare(`SELECT id, request_id, author, body, created_at FROM claude_messages WHERE request_id IN (${rows.map((r) => Number(r.id)).join(",")}) ORDER BY id`)
      .bind()
      .all<ClaudeMessage>()
  ).results;
  return rows.map((r) => ({ ...r, messages: messages.filter((m) => m.request_id === r.id) }));
}

export type Vigia = { at: string; paused: boolean };

export async function loadVigia(db: D1Db): Promise<Vigia | null> {
  const row = await db.prepare("SELECT value FROM admin_state WHERE key = 'claude_vigia'").bind().first<{ value: string }>().catch(() => null);
  return parseVigia(row?.value ?? null);
}

export function parseVigia(value: string | null): Vigia | null {
  if (!value) return null;
  try {
    const v = JSON.parse(value) as Partial<Vigia>;
    return typeof v.at === "string" && !Number.isNaN(Date.parse(v.at)) ? { at: v.at, paused: v.paused === true } : null;
  } catch {
    return null;
  }
}

const BRT_MS = 3 * 3_600_000;
const brt = (d: Date) => new Date(d.getTime() - BRT_MS);
const hhmm = (iso: string) => brt(new Date(iso)).toISOString().slice(11, 16).replace(":", "h");

export type QueueHint = { tone: "online" | "espera" | "offline"; title: string; detail: string };

/** When the next request will be read, from the clock (9h–22h, Brasília) and the watcher's last heartbeat. */
export function queueHint(now: Date, vigia: Vigia | null, requests: Pick<ClaudeRequest, "status" | "updated_at">[]): QueueHint {
  const hour = brt(now).getUTCHours();
  if (hour < 9 || hour >= 22)
    return { tone: "espera", title: hour < 9 ? "Fora do horário · lê a partir das 9h" : "Fora do horário · lê amanhã a partir das 9h", detail: "As automações rodam das 9h às 22h." };
  const busy = requests.some((r) => r.status === "andamento" && now.getTime() - Date.parse(r.updated_at) < BUSY_HOURS * 3_600_000);
  const age = vigia ? (now.getTime() - Date.parse(vigia.at)) / 60_000 : Infinity;
  if (vigia?.paused && age < OFFLINE_MINUTES) return { tone: "espera", title: "Pausado · lê quando o uso semanal renovar", detail: "O uso da semana passou de 95%." };
  if (busy) return { tone: "online", title: "Online · atendendo outro pedido", detail: "O próximo da fila é lido logo depois dele." };
  if (age > OFFLINE_MINUTES)
    return {
      tone: "offline",
      title: vigia ? `Offline desde ${hhmm(vigia.at)} · lê quando voltar` : "Offline · lê quando voltar",
      detail: "PC desligado ou sessão parada. O pedido espera na fila.",
    };
  const min = Math.max(0, Math.round(age));
  return { tone: "online", title: "Online · lê em até 10 min", detail: `Visto há ${min} min.` };
}

// ── The bell (notifications.ts) ──

export type RingItem = { id: number; status: RequestStatus; body: string; ring_at: string };

export async function ringing(db: D1Db): Promise<RingItem[]> {
  return (
    await db
      .prepare("SELECT id, status, body, ring_at FROM claude_requests WHERE ring_at IS NOT NULL AND (seen_at IS NULL OR seen_at < ring_at) ORDER BY ring_at DESC LIMIT 10")
      .bind()
      .all<RingItem>()
  ).results;
}

export const ringTitle = (r: Pick<RingItem, "id" | "status">) =>
  r.status === "preciso" ? `Pedido #${r.id}: o Claude precisa de você` : r.status === "publicado" ? `Pedido #${r.id} publicado` : r.status === "feito" ? `Pedido #${r.id} pronto (local)` : `Pedido #${r.id}: ${STATUS_LABEL[r.status].toLowerCase()}`;

export async function markRequestSeen(db: D1Db, id: number | null, now: Date): Promise<void> {
  const at = now.toISOString();
  if (id === null) await db.prepare("UPDATE claude_requests SET seen_at = ?1 WHERE ring_at IS NOT NULL AND (seen_at IS NULL OR seen_at < ring_at)").bind(at).run();
  else await db.prepare("UPDATE claude_requests SET seen_at = ?1 WHERE id = ?2").bind(at, id).run();
}

// ── CLI side: SQL for `wrangler d1 execute --command` ──

export function heartbeatSql(now: Date, paused: boolean): string {
  const value = JSON.stringify({ at: now.toISOString(), paused });
  return `INSERT INTO admin_state (key, value) VALUES ('claude_vigia', ${sql(value)}) ON CONFLICT (key) DO UPDATE SET value = excluded.value;`;
}

export function pruneSql(now: Date): string {
  const before = sql(new Date(now.getTime() - PRUNE_DAYS * 86_400_000).toISOString());
  const closed = `SELECT id FROM claude_requests WHERE status IN ('feito', 'publicado', 'recusado', 'cancelado') AND updated_at < ${before}`;
  return `DELETE FROM claude_messages WHERE request_id IN (${closed}); DELETE FROM claude_requests WHERE id IN (${closed});`;
}

export const QUEUE_SQL =
  "SELECT r.id, r.body, r.deploy, r.status, r.created_at, r.updated_at, (SELECT json_group_array(json_object('author', m.author, 'body', m.body, 'at', m.created_at)) FROM (SELECT * FROM claude_messages WHERE request_id = r.id ORDER BY id) m) AS messages FROM claude_requests r WHERE r.status = 'fila' ORDER BY r.id";

export type StatusUpdate = { id: number; status: Exclude<RequestStatus, "cancelado">; message?: string; commit?: string };

/** The Claude moves a request on: lido when he picks it up, then andamento, preciso, feito, publicado or recusado. */
export function statusSql(u: StatusUpdate, now: Date): string {
  if (!Number.isInteger(u.id) || u.id < 1) throw new Error("id inválido");
  if (!REQUEST_STATUSES.includes(u.status) || u.status === ("cancelado" as RequestStatus)) throw new Error(`status inválido: ${u.status}`);
  if (u.commit !== undefined && !/^[0-9a-f]{7,40}$/.test(u.commit)) throw new Error("commit precisa ser o hash do git");
  if (u.message !== undefined && (u.message.trim().length < 1 || u.message.length > REPLY_MAX)) throw new Error(`mensagem precisa ter de 1 a ${REPLY_MAX} caracteres`);
  if (u.status === "publicado" && !u.commit) throw new Error("publicado precisa do --commit");
  const at = sql(now.toISOString());
  const set = [
    `status = ${sql(u.status)}`,
    `updated_at = ${at}`,
    ...(u.status === "lido" ? [`read_at = COALESCE(read_at, ${at})`] : []),
    ...(["feito", "publicado", "recusado"].includes(u.status) ? [`done_at = ${at}`] : []),
    ...(RINGS.includes(u.status) ? [`ring_at = ${at}`] : []),
    ...(u.commit ? [`commit_sha = ${sql(u.commit)}`] : []),
  ];
  return [
    `UPDATE claude_requests SET ${set.join(", ")} WHERE id = ${u.id} AND status != 'cancelado';`,
    ...(u.message ? [`INSERT INTO claude_messages (request_id, author, body, created_at) SELECT ${u.id}, 'claude', ${sql(u.message.trim())}, ${at} WHERE EXISTS (SELECT 1 FROM claude_requests WHERE id = ${u.id} AND status != 'cancelado');`] : []),
  ].join(" ");
}
