/**
 * The 18 affinity dimensions, shared by the traveler profile and every place. Plain data without
 * zod, so the browser engine (affinity.ts) can import it; schemas.ts builds the Zod enum from it.
 */
export const AFFINITY_DIMENSIONS = [
  "beach_lively",
  "beach_quiet",
  "nature",
  "culture",
  "gastronomy",
  "refinement", // 0 = boteco raiz, 1 = alta gastronomia
  "nightlife",
  "live_music",
  "sunset",
  "romance",
  "kids",
  "crowd", // perfil: tolerância; Place: lotação típica
  "hidden_gem", // 0 = clássico de primeira viagem, 1 = só local conhece
  "effort", // perfil: disposição física; Place: esforço exigido
  "photogenic",
  "heritage", // herança cultural local: açoriana (Floripa), alemã e italiana (Vale Europeu, serra)
  "cold_climate", // serra e frio: geada, lareira, fondue
  "rural", // campo, sítio, turismo rural
] as const;
