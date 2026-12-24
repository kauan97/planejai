/**
 * Approved businesses that still need to enter the app (tech lead, 24/12/2026, option A of
 * docs/desenho-cadastro-negocios.md "Cadastro automático"): the automation session's watcher reads this queue, wakes the
 * Claude, who runs the routine, publishes that business only, saves the itinerary link and rings the bell. The approval
 * e-mail stays with the tech lead.
 */

/** A name starting with "Teste" is the tech lead's own test: it never enters the app, it only rings the bell once. */
export const isTestName = (name: string) => /^\s*teste\b/i.test(name);

export const BUSINESS_QUEUE_SQL =
  "SELECT id, nome, tipo, destino, decided_at FROM business_submissions WHERE status = 'aprovado' AND roteiro_link IS NULL ORDER BY decided_at, id";

export type QueueRow = { id: number; nome: string; tipo: string; destino: string; decided_at: string | null };
export type QueueItem = QueueRow & { key: string; test: boolean };

/** One wake key per approval: "Voltar para novos" and a new approval wake again. */
export const queueItems = (rows: QueueRow[]): QueueItem[] => rows.map((r) => ({ ...r, key: `negocio:${r.id}:${r.decided_at ?? ""}`, test: isTestName(r.nome) }));

const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** The itinerary link must be ours (the e-mail's button opens it). */
export function siteLink(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "roteirosc.com.br" && u.pathname === "/roteiro" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** The admin's own look at the itinerary: the test device flag on, so the visit is never counted. */
export function internalLink(url: string): string {
  const u = new URL(url, "https://roteirosc.com.br");
  u.searchParams.set("interno", "1");
  return u.toString();
}

const href = (id: number) => `/admin/negocios?ver=aprovado#n${id}`;

function feed(dedupe: string, title: string, detail: string, id: number, now: Date): string {
  const at = quote(now.toISOString());
  return (
    "INSERT INTO admin_feed (kind, dedupe, n, title, detail, href, created_at, updated_at) VALUES " +
    `('negocio', ${quote(dedupe)}, 1, ${quote(title.slice(0, 120))}, ${quote(detail.slice(0, 300))}, ${quote(href(id))}, ${at}, ${at}) ` +
    "ON CONFLICT (dedupe) DO UPDATE SET n = n + 1, title = excluded.title, detail = excluded.detail, updated_at = excluded.updated_at, seen_at = NULL;"
  );
}

/** Done: the business is live, the link saved (only while still approved and without one) and the bell rung. */
export function readySql(id: number, name: string, link: string, now: Date): string {
  return (
    `UPDATE business_submissions SET roteiro_link = ${quote(link)} WHERE id = ${id} AND status = 'aprovado' AND roteiro_link IS NULL; ` +
    feed(`negocio:pronto:${id}`, `${name} já está no app`, "E-mail de aprovação pronto para enviar.", id, now)
  );
}

/** Stopped: the bell says why; the business stays in the queue for the tech lead's answer. */
export function needSql(id: number, name: string, reason: string, now: Date): string {
  return feed(`negocio:preciso:${id}`, `${name}: preciso de você para cadastrar`, reason, id, now);
}

/** A test approval: one ring, it never enters the app. */
export function testSql(id: number, name: string, now: Date): string {
  return feed(`negocio:teste:${id}`, `${name}: cadastro de teste`, "Não entra no app. Apague quando terminar de testar.", id, now);
}
