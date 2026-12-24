/**
 * "Cadastre seu negócio" (21/12/2026, docs/desenho-cadastro-negocios.md): the public form's payload, checked by Zod on
 * the server (the page sends plain JSON; zod never ships to the browser). The person responsible is personal data:
 * stored only with the consent box ticked, erased on refusal and after 12 months (BUSINESS_PRUNE).
 */
import { z } from "zod";
import { hoursProblem, siteLink } from "./fields";
import { DESTINATION_IDS } from "@/data/destinations";
import { fromThisSite } from "../evento/event";
import { ACCESS, asksCadastur, BEACH_DISTANCE, BUSINESS_OFFERS, BUSINESS_TYPES, doesTours, doesTransfer, hasPhotos, isRental, offersFor } from "./offers";
import { tourOptions } from "./tours";

export { BUSINESS_OFFERS, BUSINESS_TYPES, CROSS_OFFERS, doesTransfer, GENERAL_OFFERS, offersFor, RENTAL_OFFERS, TRANSFER_OFFERS } from "./offers";

export const BUSINESS_PRICE = ["economico", "conforto", "luxo"] as const;
const CADASTUR = /^[0-9./-]{6,30}$/;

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

/** A whole number in a range, sent as a number or as the text of a number field; empty is null. */
const count = (min: number, max: number) =>
  z
    .union([z.number(), z.string().max(4)])
    .optional()
    .nullable()
    .transform((v, ctx) => {
      if (v === undefined || v === null || v === "") return null;
      const n = typeof v === "number" ? v : Number(v.trim());
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `de ${min} a ${max}` });
        return null;
      }
      return n;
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
    site: z
      .string()
      .max(400)
      .optional()
      .transform((v, ctx) => {
        const u = siteLink(v);
        if (u === false) ctx.addIssue({ code: "custom", message: "site ou @ do Instagram" });
        return u || null;
      }),
    /** Required since 22/12/2026 (tech lead): the traveller's way to reach the business, and ours. */
    whatsapp: z
      .string()
      .transform(digits)
      .refine((s) => PHONE.test(s), "WhatsApp com DDD, só números"),
    /** "Pode mostrar este WhatsApp no roteiro" (24/12/2026): only an inn's number is ever shown, and only with this. */
    whatsapp_publico: z.boolean().optional().transform((v) => v === true),
    /** Optional; a seal once we find it in the open register, never a condition to appear. */
    cadastur: z
      .string()
      .max(40)
      .optional()
      .nullable()
      .transform((v) => (v ?? "").replace(/\s+/g, "") || null)
      .refine((v) => v === null || CADASTUR.test(v), "número do Cadastur, só números, pontos, barras e traços"),
    horarios: optionalLine(300).refine((v) => !hoursProblem(v ?? undefined), "horário, sem e-mail nem link"),
    faixa: z.enum(BUSINESS_PRICE).optional().nullable().transform((v) => v ?? null),
    oferece: z.array(z.enum(BUSINESS_OFFERS)).max(BUSINESS_OFFERS.length).optional().transform((v) => [...new Set(v ?? [])]),
    rotas: optionalLine(300),
    /** Tours of ours the agency runs (ids of the city's tours.json); checked against the city below. */
    passeios: z.array(z.string().regex(/^[a-z0-9-]{2,80}$/)).max(60).optional().transform((v) => [...new Set(v ?? [])]),
    /** Tours we do not have yet: the curation queue. */
    passeios_outros: optionalLine(300),
    /** Holiday house only (22/12/2026): guests, bedrooms and bathrooms are required, the rest optional. */
    capacidade: count(1, 40),
    quartos: count(0, 20),
    banheiros: count(1, 20),
    vagas: count(0, 10),
    estadia_min: count(1, 60),
    praia: z.enum(BEACH_DISTANCE).optional().nullable().transform((v) => v ?? null),
    acesso: z.enum(ACCESS).optional().nullable().transform((v) => v ?? null),
    /** Lodging that sends photos must tick that the photos are its own (checked against the files in the route). */
    fotos_direitos: z.boolean().optional().transform((v) => v === true),
    descricao: optionalLine(600),
    contato_nome: line(2, 80),
    /** Only an e-mail since 24/12/2026: the "recebido" and "aprovado" notices go to it (desenho-emails-negocios.md). */
    contato: line(5, 120).transform((s) => s.replace(/\s+/g, "").toLowerCase()).refine((s) => EMAIL.test(s), "e-mail"),
    consentimento: z.literal(true),
    /** Invisible field: people never fill it, form-filling robots do. */
    site_url: z.string().max(0).optional(),
  })
  .strict()
  // A transfer company must say where it goes, and a tour company which tours it runs (21/12/2026, tech lead).
  .superRefine((f, ctx) => {
    if (doesTransfer(f.tipo, f.oferece) && !f.rotas) ctx.addIssue({ code: "custom", path: ["rotas"], message: "rotas e áreas atendidas" });
    if (doesTours(f.tipo, f.oferece) && !f.passeios.length && !f.passeios_outros) ctx.addIssue({ code: "custom", path: ["passeios"], message: "ao menos um passeio" });
    if (isRental(f.tipo))
      for (const k of ["capacidade", "quartos", "banheiros"] as const) if (f[k] === null) ctx.addIssue({ code: "custom", path: [k], message: "obrigatório na casa de temporada" });
  })
  // Listing links are for lodging only, routes for transfers only, and offers that do not fit the type are dropped.
  .transform((f) => {
    const allowed = offersFor(f.tipo, f.oferece);
    return {
      ...f,
      booking: hasPhotos(f.tipo) ? f.booking : null,
      airbnb: hasPhotos(f.tipo) ? f.airbnb : null,
      capacidade: isRental(f.tipo) ? f.capacidade : null,
      quartos: isRental(f.tipo) ? f.quartos : null,
      banheiros: isRental(f.tipo) ? f.banheiros : null,
      vagas: isRental(f.tipo) ? f.vagas : null,
      estadia_min: isRental(f.tipo) ? f.estadia_min : null,
      praia: isRental(f.tipo) ? f.praia : null,
      acesso: isRental(f.tipo) ? f.acesso : null,
      fotos_direitos: hasPhotos(f.tipo) && f.fotos_direitos,
      whatsapp_publico: f.tipo === "hospedagem" && f.whatsapp_publico,
      cadastur: asksCadastur(f.tipo) ? f.cadastur : null,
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
  "INSERT INTO business_submissions (created_at, destino, tipo, nome, endereco, site, whatsapp, horarios, faixa, oferece, descricao, contato_nome, contato, cep, numero, complemento, booking_url, airbnb_url, rotas, passeios, passeios_outros, capacidade, quartos, banheiros, vagas, estadia_min, praia, fotos, fotos_direitos_at, acesso, consent_at, whatsapp_publico, cadastur) " +
  "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25, ?26, ?27, ?28, CASE WHEN ?28 IS NULL THEN NULL ELSE ?1 END, ?29, ?1, ?30, ?31)";
export const BUSINESS_TODAY = "SELECT COUNT(*) AS n FROM business_submissions WHERE created_at >= ?1";
/** Photos stored today: past BUSINESS_PHOTOS_DAILY_MAX a flood never fills the free R2 (10 GB). */
export const BUSINESS_PHOTOS_TODAY = "SELECT COALESCE(SUM(json_array_length(fotos)), 0) AS n FROM business_submissions WHERE created_at >= ?1 AND fotos IS NOT NULL";
export const BUSINESS_PHOTOS_DAILY_MAX = 160;
/** Contact erased after 12 months; refused rows go after 90 days (run on ~5% of writes instead of a cron job). */
export const BUSINESS_PRUNE = [
  "UPDATE business_submissions SET contato_nome = NULL, contato = NULL WHERE created_at < datetime('now', '-12 months') AND contato IS NOT NULL",
  "DELETE FROM business_submissions WHERE status = 'recusado' AND decided_at < datetime('now', '-90 days')",
];

/** `photos`: the R2 keys already stored for this submission (none: null in the column). */
export function insertValues(f: BusinessForm, now: Date, photos: readonly string[] = []): unknown[] {
  return [now.toISOString(), f.destino, f.tipo, f.nome, f.endereco, f.site, f.whatsapp, f.horarios, f.faixa, f.oferece.join(",") || null, f.descricao, f.contato_nome, f.contato, f.cep, f.numero, f.complemento, f.booking, f.airbnb, f.rotas, f.passeios.join(",") || null, f.passeios_outros,
    f.capacidade, f.quartos, f.banheiros, f.vagas, f.estadia_min, f.praia, photos.length ? JSON.stringify(photos) : null, f.acesso, f.tipo === "hospedagem" ? (f.whatsapp_publico ? 1 : 0) : null, f.cadastur];
}
