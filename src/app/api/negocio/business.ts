/**
 * "Cadastre seu negócio" (21/12/2026, docs/desenho-cadastro-negocios.md): the public form's payload, checked by Zod on
 * the server (the page sends plain JSON; zod never ships to the browser). The person responsible is personal data:
 * stored only with the consent box ticked, erased on refusal and after 12 months (BUSINESS_PRUNE).
 */
import { z } from "zod";
import { DESTINATION_IDS } from "@/data/destinations";
import { fromThisSite } from "../evento/event";
import { BUSINESS_OFFERS, BUSINESS_TYPES, doesTours, doesTransfer, offersFor } from "./offers";
import { tourOptions } from "./tours";

export { BUSINESS_OFFERS, BUSINESS_TYPES, CROSS_OFFERS, doesTransfer, GENERAL_OFFERS, offersFor, TRANSFER_OFFERS } from "./offers";

export const BUSINESS_PRICE = ["economico", "conforto", "luxo"] as const;
/** Above this many submissions in a day the route answers 429: a flood never fills the free D1. */
export const BUSINESS_DAILY_MAX = 40;

/** Controls and invisible characters out, spaces collapsed (as in the ratings, without their 280 cut). */
function cleanText(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** One line of text, cleaned like the ratings (controls and invisible characters out), within `max`. */
const line = (min: number, max: number) =>
  z
    .string()
    .transform((s, ctx) => {
      const t = cleanText(s.slice(0, max * 2)).slice(0, max);
      if (t.length < min) ctx.addIssue({ code: "custom", message: `mínimo ${min} caracteres` });
      return t;
    });
const optionalLine = (max: number) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? cleanText(s.slice(0, max * 2)).slice(0, max) || null : null));

/**
 * A listing link of one site: https, the site's own host (booking.com; airbnb.com and its country domains, such as
 * airbnb.com.br) and a page, with the query string and hash dropped (dates, guests and other people's tracking).
 */
export function listingUrl(raw: string | undefined, site: "booking" | "airbnb"): string | null | false {
  const text = (raw ?? "").trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const ok = site === "booking" ? host === "booking.com" : /^airbnb\.(com|com\.[a-z]{2}|[a-z]{2})$/.test(host);
  if (!ok || url.pathname.length < 3) return false;
  return `https://${site === "booking" ? "www.booking.com" : url.hostname.toLowerCase()}${url.pathname}`.slice(0, 300);
}
const listing = (site: "booking" | "airbnb") =>
  z
    .string()
    .max(1000)
    .optional()
    .transform((s, ctx) => {
      const u = listingUrl(s, site);
      if (u === false) ctx.addIssue({ code: "custom", message: site === "booking" ? "link de um anúncio no Booking" : "link de um anúncio no Airbnb" });
      return u || null;
    });

const digits = (s: string) => s.replace(/[\s().-]/g, "");
const PHONE = /^\+?\d{10,13}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,80}\.[a-z]{2,}$/i;

export const BusinessForm = z
  .object({
    tipo: z.enum(BUSINESS_TYPES),
    nome: line(2, 120),
    destino: z.string().refine((d) => (DESTINATION_IDS as readonly string[]).includes(d), "cidade fora da lista"),
    /** Street and neighborhood (ViaCEP fills them when the CEP has a street; Bombinhas has one CEP for the whole town). */
    endereco: line(3, 200),
    cep: z
      .string()
      .transform(digits)
      .refine((s) => /^\d{8}$/.test(s), "CEP com 8 números"),
    /** "s/n" for places without a number (rural inns). */
    numero: z
      .string()
      .transform((s) => s.trim().toLowerCase().replace(/^sn$|^s\.n\.?$|^sem n[uú]mero$/, "s/n"))
      .refine((s) => /^(\d{1,6}[a-z]?|s\/n)$/.test(s), "número ou s/n"),
    complemento: optionalLine(120),
    booking: listing("booking"),
    airbnb: listing("airbnb"),
    site: optionalLine(200),
    whatsapp: z
      .string()
      .optional()
      .transform((s) => (s ? digits(s) : ""))
      .refine((s) => s === "" || PHONE.test(s), "WhatsApp com DDD, só números")
      .transform((s) => s || null),
    horarios: optionalLine(300),
    faixa: z.enum(BUSINESS_PRICE).optional().nullable().transform((v) => v ?? null),
    oferece: z.array(z.enum(BUSINESS_OFFERS)).max(BUSINESS_OFFERS.length).optional().transform((v) => [...new Set(v ?? [])]),
    rotas: optionalLine(300),
    /** Tours of ours the agency runs (ids of the city's tours.json); checked against the city below. */
    passeios: z.array(z.string().regex(/^[a-z0-9-]{2,80}$/)).max(60).optional().transform((v) => [...new Set(v ?? [])]),
    /** Tours we do not have yet: the curation queue. */
    passeios_outros: optionalLine(300),
    descricao: optionalLine(600),
    contato_nome: line(2, 80),
    contato: line(5, 120).refine((s) => EMAIL.test(s) || PHONE.test(digits(s)), "e-mail ou WhatsApp com DDD"),
    consentimento: z.literal(true),
    /** Invisible field: people never fill it, form-filling robots do. */
    site_url: z.string().max(0).optional(),
  })
  .strict()
  // A transfer company must say where it goes, and a tour company which tours it runs (21/12/2026, tech lead).
  .superRefine((f, ctx) => {
    if (doesTransfer(f.tipo, f.oferece) && !f.rotas) ctx.addIssue({ code: "custom", path: ["rotas"], message: "rotas e áreas atendidas" });
    if (doesTours(f.tipo, f.oferece) && !f.passeios.length && !f.passeios_outros) ctx.addIssue({ code: "custom", path: ["passeios"], message: "ao menos um passeio" });
  })
  // Listing links are for lodging only, routes for transfers only, and offers that do not fit the type are dropped.
  .transform((f) => {
    const allowed = offersFor(f.tipo, f.oferece);
    return {
      ...f,
      booking: f.tipo === "hospedagem" ? f.booking : null,
      airbnb: f.tipo === "hospedagem" ? f.airbnb : null,
      rotas: doesTransfer(f.tipo, f.oferece) ? f.rotas : null,
      passeios: doesTours(f.tipo, f.oferece) ? f.passeios.filter((id) => tourOptions(f.destino).some((t) => t.id === id)) : [],
      passeios_outros: doesTours(f.tipo, f.oferece) ? f.passeios_outros : null,
      oferece: f.oferece.filter((o) => allowed.includes(o)),
    };
  });
export type BusinessForm = z.infer<typeof BusinessForm>;

export function readBusiness(body: unknown, headers: Headers, siteHost: string): BusinessForm | null {
  if (!fromThisSite(headers, siteHost)) return null;
  const parsed = BusinessForm.safeParse(body);
  return parsed.success ? parsed.data : null;
}

export const BUSINESS_INSERT =
  "INSERT INTO business_submissions (created_at, destino, tipo, nome, endereco, site, whatsapp, horarios, faixa, oferece, descricao, contato_nome, contato, cep, numero, complemento, booking_url, airbnb_url, rotas, passeios, passeios_outros, consent_at) " +
  "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?1)";
export const BUSINESS_TODAY = "SELECT COUNT(*) AS n FROM business_submissions WHERE created_at >= ?1";
/** Contact erased after 12 months; refused rows go after 90 days (run on ~5% of writes instead of a cron job). */
export const BUSINESS_PRUNE = [
  "UPDATE business_submissions SET contato_nome = NULL, contato = NULL WHERE created_at < datetime('now', '-12 months') AND contato IS NOT NULL",
  "DELETE FROM business_submissions WHERE status = 'recusado' AND decided_at < datetime('now', '-90 days')",
];

export function insertValues(f: BusinessForm, now: Date): unknown[] {
  return [now.toISOString(), f.destino, f.tipo, f.nome, f.endereco, f.site, f.whatsapp, f.horarios, f.faixa, f.oferece.join(",") || null, f.descricao, f.contato_nome, f.contato, f.cep, f.numero, f.complemento, f.booking, f.airbnb, f.rotas, f.passeios.join(",") || null, f.passeios_outros];
}
