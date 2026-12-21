/**
 * /admin/negocios (21/12/2026): the "Cadastre seu negócio" submissions (migrations/0012_business_submissions.sql).
 * Approving publishes nothing: Claude moves the data into data/<destino>/ with the source "informado pelo
 * estabelecimento" and lists the place in business-info.json (the seal). Refusing erases the person's contact at once.
 */
import type { D1Db } from "./store";

export const BUSINESS_STATUSES = ["novo", "aprovado", "recusado"] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export type BusinessRow = {
  id: number;
  created_at: string;
  status: BusinessStatus;
  decided_at: string | null;
  destino: string;
  tipo: string;
  nome: string;
  endereco: string;
  cep: string;
  numero: string;
  complemento: string | null;
  booking_url: string | null;
  airbnb_url: string | null;
  site: string | null;
  whatsapp: string | null;
  horarios: string | null;
  faixa: string | null;
  oferece: string | null;
  /** Transfer only: the routes served (migration 0014). */
  rotas: string | null;
  /** Tours: ids of the city's tours.json the agency runs, and the ones we do not have yet (migration 0015). */
  passeios: string | null;
  passeios_outros: string | null;
  descricao: string | null;
  contato_nome: string | null;
  contato: string | null;
};

export const BUSINESS_PAGE = 30;

export async function listBusiness(db: D1Db, status: BusinessStatus): Promise<BusinessRow[]> {
  const order = status === "novo" ? "created_at ASC" : "decided_at DESC";
  const { results } = await db.prepare(`SELECT * FROM business_submissions WHERE status = ?1 ORDER BY ${order} LIMIT ${BUSINESS_PAGE}`).bind(status).all<BusinessRow>();
  return results;
}

export async function countBusiness(db: D1Db): Promise<Record<BusinessStatus, number>> {
  const { results } = await db.prepare("SELECT status, COUNT(*) AS n FROM business_submissions GROUP BY status").bind().all<{ status: BusinessStatus; n: number }>();
  const out = { novo: 0, aprovado: 0, recusado: 0 };
  for (const r of results) out[r.status] = r.n;
  return out;
}

export type BusinessAction = { id: number; acao: "aprovar" | "recusar" | "reabrir" };

export function readBusinessForm(form: FormData): BusinessAction | null {
  const id = Number(form.get("id"));
  const acao = String(form.get("acao") ?? "");
  if (!Number.isInteger(id) || id < 1) return null;
  return acao === "aprovar" || acao === "recusar" || acao === "reabrir" ? { id, acao } : null;
}

/** Refused: the contact goes at once (privacy page). Reopening an approved one puts it back to "novo". */
export const BUSINESS_DECIDE: Record<BusinessAction["acao"], string> = {
  aprovar: "UPDATE business_submissions SET status = 'aprovado', decided_at = ?2 WHERE id = ?1 AND status = 'novo'",
  recusar: "UPDATE business_submissions SET status = 'recusado', decided_at = ?2, contato_nome = NULL, contato = NULL WHERE id = ?1 AND status IN ('novo', 'aprovado')",
  reabrir: "UPDATE business_submissions SET status = 'novo', decided_at = NULL WHERE id = ?1 AND status = 'aprovado' AND ?2 IS NOT NULL",
};

export async function decideBusiness(db: D1Db, action: BusinessAction, now: Date): Promise<void> {
  await db.prepare(BUSINESS_DECIDE[action.acao]).bind(action.id, now.toISOString()).run();
}

/** A WhatsApp link (Brazilian numbers without country code get 55) or a mailto, for the contact column. */
export function contactHref(contact: string): string {
  if (contact.includes("@")) return `mailto:${contact}`;
  const d = contact.replace(/\D/g, "");
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}`;
}
