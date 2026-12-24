/**
 * E-mails to the person behind a "Cadastre seu negócio" submission (23/12/2026, docs/desenho-emails-negocios.md):
 * "recebido" when it arrives, "aprovado" from /admin/negocios with an itinerary that already uses the place.
 * Sent through Resend (free plan) only from the production host; anywhere else (next dev, preview) only to the
 * addresses in EMAIL_ALLOWLIST, so a test never reaches a real owner. The outcome kept in D1 is a short code, never
 * the address or the provider's message.
 */
import { SITE } from "@/app/site";

export type MailEnv = { RESEND_API_KEY?: string; EMAIL_ALLOWLIST?: string; EMAIL_FROM?: string };
export type MailKind = "recebido" | "aprovado";
export type MailStatus = "enviado" | "sem-email" | "bloqueado" | `falhou:${string}`;
export type Mail = { to: string; subject: string; text: string; html: string };
type Fetch = (url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status">>;

export const MAIL_FROM = "Roteiro SC <negocios@envio.roteirosc.com.br>";
const PRODUCTION_HOST = new URL(SITE.url).host;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,80}\.[a-z]{2,}$/i;
const LODGING = new Set(["hospedagem", "temporada"]);

export const isEmail = (contact: string | null | undefined): contact is string => Boolean(contact && EMAIL.test(contact.trim()));

/** Production sends to anyone; anywhere else, only to the allowlist (comma-separated, case ignored). */
export function mayMail(to: string, host: string, allowlist: string | undefined): boolean {
  if (host === PRODUCTION_HOST) return true;
  return (allowlist ?? "")
    .split(",")
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
    .includes(to.trim().toLowerCase());
}

/** The code kept in D1 for a refused send: what to do next, never the provider's text. */
export function failureCode(status: number): string {
  if (status === 429) return "limite";
  if (status === 401 || status === 403) return "chave";
  if (status === 422 || status === 400) return "endereco";
  return status >= 500 ? "servico" : `http-${status}`;
}

export async function sendMail(mail: Mail, env: MailEnv, host: string, fetchFn: Fetch = fetch): Promise<MailStatus> {
  if (!isEmail(mail.to)) return "sem-email";
  if (!mayMail(mail.to, host, env.EMAIL_ALLOWLIST)) return "bloqueado";
  if (!env.RESEND_API_KEY) return "falhou:sem-chave";
  try {
    const res = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM || MAIL_FROM, to: [mail.to.trim()], reply_to: SITE.email, subject: mail.subject, text: mail.text, html: mail.html }),
    });
    return res.ok ? "enviado" : `falhou:${failureCode(res.status)}`;
  } catch {
    return "falhou:rede";
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Paragraphs in, plain text and a bare HTML (no images, no tracking) out; a line that is only a URL becomes a link. */
function render(to: string, subject: string, paragraphs: string[]): Mail {
  const html = paragraphs
    .map((p) => (/^https:\/\/\S+$/.test(p) ? `<p><a href="${escape(p)}">${escape(p)}</a></p>` : `<p>${escape(p).replace(/\n/g, "<br>")}</p>`))
    .join("\n");
  return { to, subject, text: paragraphs.join("\n\n"), html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b2530">${html}</div>` };
}

type Who = { nome: string; tipo: string; contato_nome: string | null; contato: string };

const FOOTER = [
  "Dúvidas ou algum dado mudou? É só responder este e-mail.",
  `Roteiro SC\n${SITE.url.replace("https://", "")}`,
  "Você recebe este e-mail porque cadastrou o negócio no Roteiro SC e autorizou o contato sobre o cadastro.",
];

const hello = (w: Who) => (w.contato_nome?.trim() ? `Olá, ${w.contato_nome.trim().split(/\s+/)[0]}!` : "Olá!");

export function receivedMail(w: Who): Mail {
  return render(w.contato, `Recebemos o cadastro de ${w.nome}`, [
    hello(w),
    `Recebemos o cadastro de ${w.nome} no Roteiro SC. Agora uma pessoa da nossa equipe confere os dados antes de o negócio entrar no app. Quando estiver no ar, mandamos outro e-mail com um roteiro de exemplo que já inclui ${w.nome}.`,
    ...(LODGING.has(w.tipo) ? ["Hospedagem cadastrada aparece primeiro entre as sugestões de onde ficar do roteiro, no bairro e na região dela."] : []),
    "O cadastro é grátis, e ninguém paga para aparecer no Roteiro SC.",
    ...FOOTER,
  ]);
}

export function approvedMail(w: Who, link: string): Mail {
  return render(w.contato, `${w.nome} já está no Roteiro SC`, [
    hello(w),
    `${w.nome} já está no Roteiro SC, com o selo "Informações do estabelecimento".`,
    LODGING.has(w.tipo) ? "Veja um roteiro de exemplo que sai da sua hospedagem:" : `Veja um roteiro de exemplo com ${w.nome}:`,
    link,
    ...(LODGING.has(w.tipo) ? ["Quando um viajante monta uma viagem na sua região, a sua hospedagem aparece primeiro entre as sugestões de onde ficar, para quem ela atende."] : []),
    ...FOOTER,
  ]);
}

/** The itinerary link the curation routine stores: our own site, `/roteiro`, with via=negocio (never counted). */
export function itineraryLink(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.origin !== SITE.url || u.pathname !== "/roteiro") return null;
    u.searchParams.set("via", "negocio");
    return u.toString();
  } catch {
    return null;
  }
}

export const MAIL_COLUMNS: Record<MailKind, string> = {
  recebido: "UPDATE business_submissions SET email_recebido = ?2, email_recebido_at = ?3 WHERE id = ?1",
  aprovado: "UPDATE business_submissions SET email_aprovado = ?2, email_aprovado_at = ?3 WHERE id = ?1",
};
