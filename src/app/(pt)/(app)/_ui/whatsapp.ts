/**
 * The WhatsApp contact button (23/12/2026): a plain wa.me link with a ready message that says where the person
 * came from, so the tech lead knows the context without anything being stored. No script, no embed, no data
 * about the person. Pure functions here; WhatsAppButton.tsx renders them.
 */
import { stripLocale } from "@/i18n/lang";

/** Where the tap came from, the "whatsapp" event detail (counted in /api/evento, never about the person). */
export const CONTACT_PLACES = ["inicio", "guia", "negocio", "pagina", "rodape"] as const;
export type ContactPlace = (typeof CONTACT_PLACES)[number];

/** Texts the server passes to the client button ("{pagina}" is replaced by the page title). */
export type ContactText = {
  label: string;
  short: string;
  ask: string;
  hello: string;
  fromPage: string;
  business: string;
};

/** A valid number: digits only, country code included (10 to 15 digits, E.164 without the "+"). */
export const validNumber = (n: string | null): n is string => n !== null && /^[1-9]\d{9,14}$/.test(n);

export function whatsappLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/**
 * Tool screens get no floating button: on a phone it would cover the first day, the sticky actions and the
 * booking buttons (Simplicidade rule). There the contact is the footer link. Nor the business form: on a phone
 * it covered the fields (23/12/2026); that page has the link in its intro instead.
 */
const TOOL = /^\/(planejar|roteiro|r|viagens|avaliar|cadastre-seu-negocio)(\/|$)/;

export function showsFloating(path: string): boolean {
  return !TOOL.test(stripLocale(path));
}

export function contactPlace(path: string): Exclude<ContactPlace, "rodape"> {
  const p = stripLocale(path);
  if (p === "/") return "inicio";
  if (p.startsWith("/cadastre-seu-negocio")) return "negocio";
  if (p.startsWith("/destinos/")) return "guia";
  return "pagina";
}

/** The page title as the tab shows it, without the " | Roteiro SC" suffix. */
export function pageTitle(documentTitle: string): string {
  return documentTitle.replace(/\s*\|\s*Roteiro SC\s*$/, "").trim().slice(0, 120);
}

/** The ready message. A page title only on guides: elsewhere it would say nothing the greeting does not. */
export function contactMessage(t: ContactText, path: string, documentTitle: string | null): string {
  const place = contactPlace(path);
  if (place === "negocio") return t.business;
  const title = documentTitle ? pageTitle(documentTitle) : "";
  if (place === "guia" && title) return t.fromPage.replace("{pagina}", title);
  return t.hello;
}
