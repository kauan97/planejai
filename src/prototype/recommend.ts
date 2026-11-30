/**
 * "Me recomende" for the destination (spec: "não sei" = the system decides and explains).
 * Few, explainable rules on season and who is going; the full ranking of SC destinations
 * (origin distance, budget) comes in stage C.
 */
import type { DestinationId } from "../data/destinations";
import type { TripParams } from "./params";
import { hasSmallKids } from "./trip";

export type DestinationPick = { id: DestinationId; reason: string };

export function recommendDestination(t: TripParams): DestinationPick {
  const month = t.inicio ? Number(t.inicio.slice(5, 7)) : t.mes;
  const wantsBeach = t.lugares.includes("beach_lively") || t.lugares.includes("beach_quiet");
  const winter = month >= 6 && month <= 8;
  if (winter && !wantsBeach) {
    return { id: "urubici", reason: "No inverno a serra está no auge: frio, geada, lareira e céu limpo para os mirantes" };
  }
  if (hasSmallKids(t) || t.evitar.includes("rough_sea") || t.lugares.includes("beach_quiet")) {
    return { id: "bombinhas", reason: "Mar calmo, água clara e praias perto umas das outras, sem deslocamentos longos" };
  }
  return { id: "florianopolis", reason: "A maior variedade: mais de 40 praias, trilhas, gastronomia e vida noturna" };
}

/** The concrete destination of a trip ("auto" resolved by the recommendation). */
export const destinoOf = (t: TripParams): DestinationId => (t.destino === "auto" ? recommendDestination(t).id : t.destino);
