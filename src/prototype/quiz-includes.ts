/**
 * What the quiz's "Também gostaria de visitar" may offer in each destination (02/01/2027). By hand because the quiz
 * runs before any place data loads: the engine's `includeOptions` is the truth, and quiz-includes.test.ts fails when
 * this table offers something the engine would not have for a group. The rules here are stricter on purpose:
 * a question never offers what the itinerary cannot deliver.
 */
import type { DestinationId } from "../data/destinations";
import type { TripParams } from "./params";
import type { Include } from "./trip";

const QUIZ_INCLUDES: Record<DestinationId, readonly Include[]> = {
  florianopolis: ["boat", "adventure", "colonial_cafe", "brewery", "guided_tour"],
  "balneario-camboriu": ["boat", "colonial_cafe"],
  blumenau: ["brewery", "colonial_cafe", "winery", "adventure"],
  urubici: ["winery", "adventure", "guided_tour"],
  bombinhas: ["boat"],
  garopaba: ["brewery"],
};

/** Youngest age for each kind, as the curated places ask. */
const BOAT_MIN_AGE = 2;
const ADVENTURE_MIN_AGE = 10;
/** Guided tours run in small groups. */
const TOUR_MAX_PEOPLE = 6;
/** With fewer, the question is not worth a screen: "Nada disso, por favor" is asked instead. */
export const MIN_INCLUDES = 2;

type Group = { adultos: number; criancas: readonly number[] } & Partial<Pick<TripParams, "gest" | "pet" | "mobilidade" | "evitar">>;

export function quizIncludes(destino: TripParams["destino"], group: Group): Include[] {
  if (destino === "auto") return [];
  const youngest = Math.min(...group.criancas, 99);
  const limited = Boolean(group.pet || group.mobilidade);
  const fits: Record<Include, boolean> = {
    brewery: !group.criancas.length && !group.gest && !group.evitar?.includes("alcohol"),
    winery: !group.criancas.length && !group.gest && !group.evitar?.includes("alcohol"),
    colonial_cafe: true,
    boat: !group.gest && !limited && youngest >= BOAT_MIN_AGE,
    adventure: !group.gest && !limited && youngest >= ADVENTURE_MIN_AGE,
    guided_tour: !limited && group.adultos + group.criancas.length <= TOUR_MAX_PEOPLE,
  };
  return QUIZ_INCLUDES[destino].filter((kind) => fits[kind]);
}
