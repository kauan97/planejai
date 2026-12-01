/**
 * Domain text by language. The engine and its helpers pick the language from the trip
 * (`trip.lang`, set from the route), never from a global: the same process renders both.
 */
import type { DestinationId } from "../../data/destinations";
import { DESTINATIONS } from "../../data/destinations";
import type { Lang } from "../../i18n/lang";
import { es } from "./es";
import { pt, type DomainText } from "./pt";

export type { DomainText };
export const TEXT: Record<Lang, DomainText> = { pt, es };
export const textOf = (lang: Lang | undefined): DomainText => TEXT[lang ?? "pt"];

/** A region's name in the language (Portuguese: destinations.ts as is). The engine passes its config id (a string). */
export function regionName(lang: Lang | undefined, destinoId: string, id: string): string {
  const destino = destinoId as DestinationId;
  const own = textOf(lang).regions[destino]?.[id];
  return own ?? (DESTINATIONS[destino]?.regions as Record<string, { label: string }> | undefined)?.[id]?.label ?? id;
}

/** "Passeio por Jurerê" / "Passeio pelo Centro de Urubici" (a neighborhood called just "Centro" needs the city). */
export function strollName(lang: Lang | undefined, neighborhood: string, city: string): string {
  const N = textOf(lang).notes;
  return neighborhood === "Centro" ? N.strollCenter(city) : N.stroll(neighborhood);
}

/** "aeroporto de Florianópolis (FLN)" / "aeropuerto de Florianópolis (FLN)". */
export function hubName(lang: Lang | undefined, destinoId: string, hub: "airport" | "bus"): string {
  const destino = destinoId as DestinationId;
  return textOf(lang).hubs[destino]?.[hub] ?? DESTINATIONS[destino].hubs[hub].short;
}
