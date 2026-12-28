/**
 * The "3 versions" of each destination: a base (neighborhood, or a rural region when there is no
 * neighborhood in OSM), a pitch and a score for how well it fits the traveler.
 * Floripa's come from the first real tests; Urubici's and Bombinhas' are local knowledge to be
 * reviewed by people who live there (see `review` in destinations.ts).
 */
import type { DestinationId } from "../data/destinations";
import type { TripParams } from "./params";
import { hasKids, hasSmallKids } from "./trip";

export type Archetype = {
  id: string;
  title: string;
  /** Neighborhood slug, or `region:<id>` for a rural base. */
  base: string;
  /** Region of the base neighborhood when its id is not the region's: the cost of a city whose data is not loaded needs it (mainVersionCost). */
  baseRegion?: string;
  pitch: string;
  /** Places the title and pitch promise: they go up in the draw of the days, never past a filter (27/12/2026). */
  signature?: readonly string[];
  score: (t: TripParams) => number;
  /** Example nightly price relative to the category average (Jurerê costs more than Campeche). */
  lodgingFactor?: number;
  /** When the version may be offered at all (the score only ranks); absent: always. `wantedHere`: the must-sees are around this base. */
  offered?: (t: TripParams, v: { category: string; local: string; arrival: { mode: string } }, wantedHere?: boolean) => boolean;
  /** Keep every stop within this distance of the base (family versions). */
  maxKmFromBase?: number;
};

const has = <T>(list: readonly T[], value: T) => list.includes(value);
const pts = (condition: boolean, value: number) => (condition ? value : 0);

export const ARCHETYPES: Record<DestinationId, Archetype[]> = {
  florianopolis: [
    {
      id: "sossego",
      title: "Sossego no Sul",
      base: "campeche",
      lodgingFactor: 0.95,
      pitch: "Praias mais calmas, trilhas e a vila de pescadores do Pântano do Sul",
      signature: ["praia-do-pantano-do-sul", "praia-do-matadeiro"],
      score: (t) =>
        pts(has(t.lugares, "beach_quiet"), 3) + pts(has(t.lugares, "nature"), 2) + pts(t.badalado === "hidden", 2) + pts(t.ritmo === "relaxed", 1) + pts(t.evitar.includes("crowds"), 1),
    },
    {
      id: "agito",
      title: "Agito na Lagoa",
      base: "lagoa-da-conceicao",
      pitch: "Base no meio da ilha, perto de Joaquina e Mole, com bares e vida noturna",
      signature: ["praia-da-joaquina", "praia-mole"],
      score: (t) =>
        pts(has(t.lugares, "beach_lively"), 3) + pts(t.noite.includes("party") || t.noite.includes("live_music"), 3) + pts(t.ocasiao === "friends", 2) + pts(t.horario === "late", 1) - pts(hasSmallKids(t), 2),
    },
    {
      id: "familia",
      title: "Família no Norte",
      base: "jurere",
      lodgingFactor: 1.25,
      pitch: "Mar mais calmo, estrutura de praia e tudo perto",
      score: (t) =>
        pts(hasKids(t), 4) + pts(t.ocasiao === "first_trip_with_baby", 3) + pts(t.evitar.includes("rough_sea"), 2) + pts(t.idosos > 0 || t.mobilidade, 2) + pts(t.badalado === "popular", 1),
    },
    {
      id: "gastronomia",
      title: "Sabores de Santo Antônio",
      base: "santo-antonio-de-lisboa",
      lodgingFactor: 1.05,
      pitch: "Ostras, casario açoriano e o pôr do sol na baía",
      score: (t) =>
        pts(has(t.lugares, "gastronomy"), 3) + pts(has(t.lugares, "culture"), 2) + pts(t.comida.includes("local"), 2) + pts(t.comida.includes("fine_dining"), 1) + pts(t.noite.includes("sunset_drinks"), 2) + pts(t.ocasiao === "honeymoon" || t.ocasiao === "proposal", 2),
    },
  ],
  urubici: [
    {
      id: "mirantes",
      title: "Mirantes e cachoeiras",
      base: "centro",
      pitch: "Base no centro, perto das cachoeiras e da estrada para os mirantes da serra",
      signature: ["cascata-do-avencal", "morro-da-igreja", "cascata-veu-de-noiva"],
      score: (t) => pts(has(t.lugares, "nature"), 3) + pts(t.conhece === "first_time", 2) + pts(t.ritmo === "intense", 1) + pts(t.badalado === "popular", 1),
    },
    {
      id: "refugio",
      title: "Refúgio no campo",
      base: "region:sudoeste",
      lodgingFactor: 1.2,
      pitch: "Pousadas rurais, lareira, silêncio e céu estrelado longe do centro",
      score: (t) => pts(t.ocasiao === "honeymoon" || t.ocasiao === "proposal", 3) + pts(t.ritmo === "relaxed", 2) + pts(t.badalado === "hidden", 2) + pts(t.evitar.includes("crowds"), 1),
    },
    {
      id: "familia",
      title: "Família na serra",
      base: "centro",
      maxKmFromBase: 12,
      pitch: "Passeios curtos a até 12 km do centro, sem estrada de serra à noite",
      signature: ["cascata-do-avencal"],
      score: (t) => pts(hasKids(t), 4) + pts(t.idosos > 0 || t.mobilidade, 3) + pts(t.ritmo === "relaxed", 1),
    },
    {
      // São Joaquim, 1 h from Urubici (docs/desenho-serra.md, 12/12/2026): the base of the wineries. Adults' trip.
      id: "vinhos",
      title: "Vinhos e frio",
      base: "region:sao-joaquim",
      pitch: "Base em São Joaquim, perto das vinícolas de altitude e do frio mais famoso da serra",
      // Few sights besides the wineries and no reviewed Luxo dinner: 3 to 5 days, by car, for who gave a sign of wanting it.
      offered: (t, v, wantedHere) =>
        !hasKids(t) && !t.gest && !t.evitar.includes("alcohol") && t.dias >= 3 && t.dias <= 5 && v.category !== "luxo" && (v.local === "rental_car" || v.local === "own_car") && v.arrival.mode !== "bus" && // the bus and the rental stop in Urubici
        (wantedHere || t.inclui.includes("winery") || has(t.lugares, "gastronomy") || t.ocasiao === "honeymoon" || t.ocasiao === "proposal"),
      score: (t) => pts(t.inclui.includes("winery"), 5) + pts(has(t.lugares, "gastronomy") && !has(t.lugares, "nature"), 3) + pts(t.conhece !== "first_time" && t.conhece !== "unknown", 1) + pts(t.ocasiao === "honeymoon", 2) + pts(t.mes >= 5 && t.mes <= 8, 1),
    },
  ],
  bombinhas: [
    {
      id: "mar-azul",
      title: "Mar azul no Centro",
      base: "centro",
      lodgingFactor: 1.1,
      pitch: "Praia de Bombinhas e Quatro Ilhas, água clara para snorkel e tudo a pé",
      signature: ["praia-de-bombinhas", "praia-de-quatro-ilhas"],
      score: (t) => pts(has(t.lugares, "beach_lively"), 3) + pts(has(t.lugares, "nature"), 2) + pts(t.conhece === "first_time", 2) + pts(t.badalado === "popular", 1),
    },
    {
      id: "familia",
      title: "Família em Bombas",
      base: "bombas",
      pitch: "Mar calmo, faixa de areia larga e estrutura para crianças",
      signature: ["praia-de-bombas"],
      score: (t) => pts(hasKids(t), 4) + pts(t.evitar.includes("rough_sea"), 2) + pts(t.idosos > 0 || t.mobilidade, 2) + pts(t.ocasiao === "first_trip_with_baby", 3),
    },
    {
      id: "sossego",
      title: "Sossego em Zimbros",
      base: "zimbros",
      pitch: "Vila de pescadores, frutos do mar e praias mais tranquilas (fora do verão, quase vazias)",
      signature: ["praia-de-zimbros"],
      lodgingFactor: 0.9,
      score: (t) => pts(has(t.lugares, "beach_quiet"), 3) + pts(t.badalado === "hidden", 2) + pts(has(t.lugares, "gastronomy"), 2) + pts(t.comida.includes("local"), 1) + pts(t.evitar.includes("crowds"), 1),
    },
  ],
  // Local knowledge of the tech lead, to be checked (review in destinations.ts). The park day (Beto Carrero) is a separate engine rule.
  "balneario-camboriu": [
    {
      id: "agito",
      title: "Agito na Avenida Atlântica",
      base: "centro",
      lodgingFactor: 1.15,
      pitch: "Barra Sul, roda-gigante, bondinho do Unipraias e noite animada, quase tudo a pé",
      signature: ["praia-central-centro", "fg-big-wheel", "parque-unipraias"],
      score: (t) => pts(has(t.lugares, "beach_lively"), 3) + pts(t.noite.includes("party") || t.noite.includes("live_music"), 3) + pts(t.ocasiao === "friends", 2) + pts(t.conhece === "first_time", 1) - pts(hasSmallKids(t), 2),
    },
    {
      id: "familia",
      title: "Família em Pioneiros",
      base: "pioneiros",
      pitch: "Ponta norte da orla, mais calma, perto da Praia dos Amores e com saída fácil para Penha",
      score: (t) => pts(hasKids(t), 4) + pts(t.ocasiao === "first_trip_with_baby", 2) + pts(t.idosos > 0 || t.mobilidade, 1) + pts(t.evitar.includes("crowds"), 1),
    },
    {
      id: "sossego",
      // 50-profile eval (04/12/2026): Meia Praia is packed in summer (local-facts crowded); the quiet take is the
      // Interpraias, between BC and Itapema (Taquaras, Estaleiro), 15 min from the Centro.
      title: "Sossego na Interpraias",
      base: "taquaras",
      pitch: "Praias agrestes de Taquaras e Estaleiro, mar azul e pousadas tranquilas, a 15 minutos do Centro de BC",
      signature: ["praia-de-taquaras", "praia-do-estaleiro"],
      score: (t) => pts(has(t.lugares, "beach_quiet"), 3) + pts(t.badalado === "hidden", 2) + pts(t.evitar.includes("crowds"), 1) + pts(t.ritmo === "relaxed", 1) + pts(has(t.lugares, "gastronomy"), 1),
    },
  ],
  // 05/12/2026, plano pré-aprovado: bases e pesos a revisar pelo tech lead e pelo travel-critic.
  blumenau: [
    {
      id: "germanica",
      title: "Centro e Vila Germânica",
      base: "centro",
      pitch: "Rua XV, casas enxaimel, cervejarias e a Vila Germânica, quase tudo perto",
      signature: ["parque-vila-germanica"],
      score: (t) => pts(has(t.lugares, "culture"), 3) + pts(has(t.lugares, "gastronomy"), 2) + pts(t.noite.includes("party") || t.noite.includes("live_music"), 2) + pts(t.conhece === "first_time", 1) + pts(t.ocasiao === "friends", 1),
    },
    {
      id: "pomerode",
      title: "Pomerode, a cidade mais alemã",
      base: "centro-pomerode",
      lodgingFactor: 0.9,
      pitch: "Ritmo de interior, rota do enxaimel, café colonial e o zoológico, a 30 minutos de Blumenau",
      score: (t) => pts(t.ritmo === "relaxed", 2) + pts(t.badalado === "hidden", 2) + pts(hasKids(t), 2) + pts(t.evitar.includes("crowds"), 1) + pts(t.idosos > 0, 1) + pts(has(t.lugares, "culture"), 1),
    },
    {
      id: "natureza",
      title: "Natureza no Garcia",
      base: "garcia",
      pitch: "Base perto do Parque das Nascentes e do Spitzkopf, com cachoeiras e trilhas de Mata Atlântica",
      signature: ["trilha-da-travessia-das-nascentes", "spitzkopf"],
      score: (t) => pts(has(t.lugares, "nature"), 3) + pts(t.ritmo === "intense", 1) + pts(t.evitar.includes("crowds"), 1) - pts(t.evitar.includes("hard_trails"), 2) - pts(hasSmallKids(t), 1),
    },
  ],
  garopaba: [
    {
      id: "rosa",
      title: "Praia do Rosa",
      base: "region:rosa",
      lodgingFactor: 1.15,
      pitch: "Pousadas no morro, trilhas até a praia, restaurantes caprichados e a Lagoa de Ibiraquera",
      signature: ["praia-do-rosa", "praia-barra-do-ibiraquera"],
      score: (t) => pts(t.ocasiao === "honeymoon" || t.ocasiao === "proposal", 3) + pts(has(t.lugares, "gastronomy"), 2) + pts(has(t.lugares, "beach_quiet"), 1) + pts(t.noite.includes("sunset_drinks"), 1) + pts(has(t.lugares, "nature"), 1),
    },
    {
      id: "familia",
      title: "Família no Centro de Garopaba",
      base: "centro",
      pitch: "Enseada de mar mais calmo, centrinho com tudo a pé e saída para as outras praias",
      signature: ["praia-de-garopaba"],
      score: (t) => pts(hasKids(t), 4) + pts(t.idosos > 0 || t.mobilidade, 2) + pts(t.ocasiao === "first_trip_with_baby", 2) + pts(t.evitar.includes("rough_sea"), 1),
    },
    {
      id: "silveira",
      title: "Surfe e trilhas no Silveira",
      base: "prainha-do-silveira",
      baseRegion: "centro",
      pitch: "Ondas do Silveira, trilha da Praia da Gamboa e a Ferrugem perto para a noite",
      signature: ["praia-do-silveira", "praia-da-gamboa", "praia-da-ferrugem"],
      score: (t) => pts(has(t.lugares, "beach_lively"), 2) + pts(has(t.lugares, "nature"), 2) + pts(t.ocasiao === "friends", 2) + pts(t.ritmo === "intense", 1) + pts(t.noite.includes("party"), 1) - pts(hasSmallKids(t), 3),
    },
  ],
};
