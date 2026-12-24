/**
 * E-mails to the person behind a "Cadastre seu negócio" submission (23/12/2026, docs/desenho-emails-negocios.md):
 * "recebido" when it arrives, "aprovado" from /admin/negocios with an itinerary that already uses the place.
 * Sent through Resend (free plan) only from the production host; anywhere else (next dev, preview) only to the
 * addresses in EMAIL_ALLOWLIST, so a test never reaches a real owner. The outcome kept in D1 is a short code, never
 * the address or the provider's message.
 */
import { SITE } from "@/app/site";
import { DESTINATIONS } from "@/data/destinations";

export type MailEnv = { RESEND_API_KEY?: string; EMAIL_ALLOWLIST?: string; EMAIL_FROM?: string };
export type MailKind = "recebido" | "aprovado";
export type MailStatus = "enviado" | "sem-email" | "bloqueado" | `falhou:${string}`;
export type Mail = { to: string; subject: string; text: string; html: string; image?: { base64: string; filename: string } };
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
      body: JSON.stringify({
        from: env.EMAIL_FROM || MAIL_FROM,
        to: [mail.to.trim()],
        reply_to: SITE.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        // The app's print, inline (cid): no image hosted per business, nothing loaded from our site when it opens.
        ...(mail.image ? { attachments: [{ filename: mail.image.filename, content: mail.image.base64, content_id: PRINT_CID }] } : {}),
      }),
    });
    return res.ok ? "enviado" : `falhou:${failureCode(res.status)}`;
  } catch {
    return "falhou:rede";
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The inline print's content id (`<img src="cid:…">`). */
export const PRINT_CID = "roteiro-print";
/** Where the curation routine leaves the app's print of an approved business (R2 FOTOS, private). */
export const printKey = (id: number) => `negocios/print/${id}.jpg`;

type Block = string | { button: string; href: string } | { print: string };

/**
 * Blocks in, plain text and a light HTML out (no tracking, no remote image): the preheader hidden on top, a paragraph
 * per string, a blue button for the itinerary and, when there is one, the app's print inline.
 */
function render(to: string, subject: string, preheader: string, blocks: Block[], image?: Mail["image"]): Mail {
  const html = blocks
    .flatMap((b) => {
      if (typeof b === "string") return [`<p style="margin:0 0 14px">${escape(b).replace(/\n/g, "<br>")}</p>`];
      if ("button" in b)
        return [`<p style="margin:18px 0 22px"><a href="${escape(b.href)}" style="display:inline-block;background:#0b6fa4;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${escape(b.button)}</a></p>`];
      return image ? [`<p style="margin:8px 0 4px"><img src="cid:${PRINT_CID}" alt="${escape(b.print)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:1px solid #dfe6ea;border-radius:14px"></p>`] : [];
    })
    .join("\n");
  const text = blocks
    .flatMap((b) => (typeof b === "string" ? [b] : "button" in b ? [`${b.button}: ${b.href}`] : []))
    .join("\n\n");
  const hidden = `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(preheader)}</div>`;
  return { to, subject, text, html: `${hidden}<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b2530;max-width:560px">${html}</div>`, ...(image ? { image } : {}) };
}

type Who = { nome: string; tipo: string; destino: string; contato_nome: string | null; contato: string };

const cityOf = (destino: string) => (DESTINATIONS as Record<string, { name: string } | undefined>)[destino]?.name ?? "Santa Catarina";

const FOOTER = ["Equipe Roteiro SC", "Você recebe este e-mail porque cadastrou o negócio no Roteiro SC e autorizou o contato sobre o cadastro."];

const hello = (w: Who) => (w.contato_nome?.trim() ? `Olá, ${w.contato_nome.trim().split(/\s+/)[0]}!` : "Olá!");

/** Texts by the copywriter agent (24/12/2026), approved by the tech lead with the app's print. */
export function receivedMail(w: Who): Mail {
  return render(w.contato, `Recebemos o cadastro de ${w.nome}`, "Uma pessoa vai conferir os dados. Depois mandamos um roteiro com o seu negócio.", [
    hello(w),
    `Obrigado por cadastrar ${w.nome} no Roteiro SC. Os seus dados chegaram.`,
    "Agora uma pessoa da equipe confere cada informação antes de o negócio entrar no app.",
    `Quando ele entrar, você recebe outro e-mail com um roteiro de exemplo em ${cityOf(w.destino)} que já inclui ${w.nome}.`,
    LODGING.has(w.tipo)
      ? "Quando o viajante monta o roteiro na sua região e o grupo cabe aí, a sua hospedagem aparece primeiro entre as sugestões de onde ficar."
      : 'Quando o seu negócio entra numa parada do roteiro, ele leva o selo "Informações do estabelecimento".',
    "O cadastro é grátis. No Roteiro SC, nenhum negócio paga para aparecer.",
    "Precisa corrigir algo? Responda este e-mail.",
    ...FOOTER,
  ]);
}

export function approvedMail(w: Who, link: string, image?: Mail["image"]): Mail {
  const city = cityOf(w.destino);
  const lodging = LODGING.has(w.tipo);
  return render(
    w.contato,
    `${w.nome} já está no Roteiro SC 🎉`,
    `Veja como o seu negócio aparece para quem monta roteiro em ${city}.`,
    [
      hello(w),
      `Boa notícia: conferimos o cadastro e ${w.nome} já está no Roteiro SC.`,
      image ? `A partir de hoje, quem monta um roteiro em ${city} pode encontrar o seu negócio. Veja como ele aparece no celular:` : `A partir de hoje, quem monta um roteiro em ${city} pode encontrar o seu negócio. Veja como ele aparece:`,
      { print: `${w.nome} num roteiro do Roteiro SC, na tela do celular` },
      { button: "Ver o roteiro", href: link },
      lodging
        ? 'O cartão aparece primeiro em onde ficar quando a viagem passa pela sua região e o grupo cabe aí: número de pessoas, categoria, pet e acessibilidade. Quem gostar toca em "Vou ficar aqui", e o roteiro passa a sair da sua porta.'
        : 'Quando o seu negócio entra numa parada do roteiro, ele aparece com o selo "Informações do estabelecimento". Assim o viajante sabe que os dados vieram de você.',
      "Mudou algum dado, como foto, contato ou capacidade? Responda este e-mail e a gente atualiza.",
      `Se quiser, mande o link do roteiro para os seus ${lodging ? "hóspedes" : "clientes"}. Ele ajuda a planejar a viagem por ${city}.`,
      ...FOOTER,
    ],
    image,
  );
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
