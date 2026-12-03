import type { Metadata } from "next";
import { OG_IMAGE, toolRobots } from "@/app/site";
import { DESTINATIONS } from "@/data/destinations";
import type { Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { decodeTrip } from "@/prototype/trip";
import { OpenItinerary } from "./OpenItinerary";

/**
 * /r: the link people share (WhatsApp, copy, the PDF). /roteiro is a static shell, so a link preview only
 * saw the generic title; this route renders on the server just the preview (title with city and days, who
 * goes) and then sends the browser to /roteiro with the same query. Never indexed; tiny CPU per open.
 */
type Search = Promise<Record<string, string | string[] | undefined>>;

const flat = (q: Awaited<Search>) => Object.fromEntries(Object.entries(q).flatMap(([k, v]) => (v === undefined ? [] : [[k, Array.isArray(v) ? v[0]! : v]]))) as Record<string, string>;

export async function sharedMetadata(lang: Lang, searchParams: Search): Promise<Metadata> {
  const trip = decodeTrip(flat(await searchParams));
  const t = uiOf(lang);
  const place = trip.destino === "auto" ? "Santa Catarina" : DESTINATIONS[trip.destino].name;
  const title = t.meta.itineraryTitle(trip.dias, place, trip.criancas.length > 0);
  const description = t.meta.sharedDescription(trip.adultos, trip.criancas.length, trip.idosos);
  return {
    title: { absolute: `${title} | Roteiro SC` },
    description,
    robots: toolRobots,
    openGraph: { title, description, siteName: "Roteiro SC", locale: lang === "es" ? "es_AR" : "pt_BR", images: OG_IMAGE },
    twitter: { card: "summary_large_image", title, description },
  };
}

export async function SharedLinkPage({ lang, searchParams }: { lang: Lang; searchParams: Search }) {
  const query = new URLSearchParams(flat(await searchParams)).toString();
  const t = uiOf(lang);
  return <OpenItinerary href={`${lang === "es" ? "/es" : ""}/roteiro?${query}`} opening={t.meta.opening} openNow={t.meta.openNow} />;
}
