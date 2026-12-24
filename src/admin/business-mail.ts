/**
 * "Enviar e-mail de aprovação" and "Reenviar" in /admin/negocios (23/12/2026, docs/desenho-emails-negocios.md).
 * The approval e-mail goes only for an approved place whose itinerary link is stored (it is live), never twice.
 */
import type { PhotoBucket } from "@/app/api/negocio/photos";
import { approvedMail, isEmail, itineraryLink, MAIL_COLUMNS, printKey, receivedMail, sendMail, type Mail, type MailEnv, type MailKind, type MailStatus } from "@/app/api/negocio/email";
import type { BusinessRow } from "./business";
import type { D1Db } from "./store";

export type MailAction = { id: number; kind: MailKind };

export function readMailForm(form: FormData): MailAction | null {
  const id = Number(form.get("id"));
  const kind = String(form.get("email") ?? "");
  if (!Number.isInteger(id) || id < 1) return null;
  return kind === "recebido" || kind === "aprovado" ? { id, kind } : null;
}

/** Why a row cannot get this e-mail now (the button is hidden then); null when it can. */
export function mailBlocker(r: Pick<BusinessRow, "status" | "contato" | "roteiro_link" | "email_recebido" | "email_aprovado">, kind: MailKind): string | null {
  if (!isEmail(r.contato)) return "sem-email";
  if (kind === "recebido") return r.email_recebido === "enviado" ? "ja-enviado" : null;
  if (r.status !== "aprovado") return "nao-aprovado";
  if (!r.roteiro_link || !itineraryLink(r.roteiro_link)) return "sem-link";
  return r.email_aprovado === "enviado" ? "ja-enviado" : null;
}

export function mailFor(r: BusinessRow, kind: MailKind, image?: Mail["image"]): Mail | null {
  if (mailBlocker(r, kind)) return null;
  const who = { nome: r.nome, tipo: r.tipo, destino: r.destino, contato_nome: r.contato_nome, contato: r.contato! };
  return kind === "recebido" ? receivedMail(who) : approvedMail(who, itineraryLink(r.roteiro_link!)!, image);
}

/** The app's print the curation routine left in R2 (docs/desenho-hospedagem-cadastrada.md), base64 for the e-mail. */
export async function printOf(bucket: PhotoBucket | undefined, id: number): Promise<Mail["image"] | undefined> {
  const object = await bucket?.get(printKey(id)).catch(() => null);
  if (!object) return undefined;
  const bytes = new Uint8Array(await new Response(object.body).arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { base64: btoa(binary), filename: "roteiro-sc.jpg" };
}

export async function mailBusiness(db: D1Db, env: MailEnv & { FOTOS?: PhotoBucket }, host: string, action: MailAction, now: Date, fetchFn?: Parameters<typeof sendMail>[3]): Promise<MailStatus | null> {
  const r = await db.prepare("SELECT * FROM business_submissions WHERE id = ?1").bind(action.id).first<BusinessRow>();
  const image = r && action.kind === "aprovado" ? await printOf(env.FOTOS, r.id) : undefined;
  const mail = r ? mailFor(r, action.kind, image) : null;
  if (!mail) return null;
  const status = await sendMail(mail, env, host, fetchFn);
  await db.prepare(MAIL_COLUMNS[action.kind]).bind(action.id, status, now.toISOString()).run();
  return status;
}

/** One line for the card: plain words, the failure as a short reason. */
export function mailLabel(status: string | null, kind: MailKind, r: Pick<BusinessRow, "status" | "roteiro_link">): string {
  if (status === "enviado") return "✓ enviado";
  if (status === "sem-email") return "sem e-mail (o contato é WhatsApp)";
  if (status === "bloqueado") return "não enviado (teste fora do site no ar)";
  if (status?.startsWith("falhou:")) return `✗ falhou (${FAILURE[status.slice(7)] ?? status.slice(7)})`;
  if (kind === "aprovado") return r.status !== "aprovado" ? "depois de aprovar" : r.roteiro_link ? "pronto para enviar" : "falta o negócio entrar no app";
  return "não tentado";
}

const FAILURE: Record<string, string> = {
  limite: "limite diário do serviço, tente amanhã",
  chave: "chave do Resend inválida",
  endereco: "endereço recusado",
  servico: "serviço fora do ar, tente de novo",
  rede: "sem conexão com o serviço",
  "sem-chave": "falta configurar a chave do Resend",
};
