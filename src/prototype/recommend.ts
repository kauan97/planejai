/**
 * The first "Me recomende" rules, FROZEN on 13/12/2026: links saved or shared with `destino=auto` must keep
 * opening the same city. New trips go through choose-destination.ts, which picks once (at "Montando") and
 * writes the city in the URL. Do not improve the rules here.
 */
import type { DestinationId } from "../data/destinations";
import { noCarChosen } from "./combo-pairs";
import type { TripParams } from "./params";
import { hasSmallKids } from "./trip";
import { textOf } from "./text";

export type DestinationPick = { id: DestinationId; reason: string };

export function recommendDestination(t: TripParams): DestinationPick {
  const month = t.inicio ? Number(t.inicio.slice(5, 7)) : t.mes;
  const wantsBeach = t.lugares.includes("beach_lively") || t.lugares.includes("beach_quiet");
  const winter = month >= 6 && month <= 8;
  const R = textOf(t.lang).recommend;
  // Urubici only works by car (no Uber, no bus between the sights): without one, the Vale has direct buses,
  // Uber and a center on foot (12/12/2026).
  if (winter && !wantsBeach && noCarChosen(t.locomocao)) {
    return { id: "blumenau", reason: R.winterNoCar };
  }
  if (winter && !wantsBeach) {
    return { id: "urubici", reason: R.winter };
  }
  // A pregnant traveler (07/12/2026): sheltered coves, calm water, short distances.
  if (hasSmallKids(t) || t.gest || t.evitar.includes("rough_sea") || t.lugares.includes("beach_quiet")) {
    return { id: "bombinhas", reason: R.calm };
  }
  return { id: "florianopolis", reason: R.variety };
}

/** The concrete destination of a trip ("auto" resolved by the recommendation). */
export const destinoOf = (t: TripParams): DestinationId => (t.destino === "auto" ? recommendDestination(t).id : t.destino);
