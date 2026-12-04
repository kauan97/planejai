/**
 * Local knowledge that OSM does not record. Source: manual (written in the prototype, TO BE REVIEWED
 * by a resident). In the enrichment step this moves to data/floripa/overrides/ with source "manual".
 */

import type { DestinationId } from "../data/destinations";

export type BeachAccess = { access: "trail" | "boat_or_trail"; note: string; review?: true };

const FLORIPA_BEACH_ACCESS: Record<string, BeachAccess> = {
  "praia-da-lagoinha-do-leste": { access: "trail", note: "Acesso só por trilha (cerca de 1h30 desde o Pântano do Sul)" },
  "praia-da-galheta": { access: "trail", note: "Acesso por trilha curta desde a Praia Mole" },
  "praia-do-gravata": { access: "trail", note: "Acesso só por trilha" },
  "praia-dos-naufragados": { access: "boat_or_trail", note: "Acesso por trilha ou de barco" },
  "praia-saquinho": { access: "trail", note: "Acesso por trilha desde a Solidão" },
  "praia-do-saquinho": { access: "boat_or_trail", note: "Na Costa da Lagoa: de barco ou por trilha", review: true },
  "praia-do-rio-das-pacas": { access: "trail", note: "Acesso só por trilha", review: true },
};

/** Official naturism beaches: never for groups with children; flagged for everyone else. */
const FLORIPA_NATURISM = new Set(["praia-da-galheta"]);

/**
 * Beaches that are packed in high season even without a Wikipedia page: never call them
 * "menos conhecida". Review: local knowledge, not a data source.
 */
const FLORIPA_CROWDED = new Set([
  "praia-brava", "praia-mole", "praia-da-barra-da-lagoa", "jurere", "praia-de-canasvieiras", "praia-dos-ingleses",
  "praia-da-joaquina", "praia-do-campeche", "praia-do-santinho", "praia-da-lagoinha",
  // travel-critic, 50-profile eval (04/12/2026): the north bay beaches are packed in summer too.
  "praia-da-daniela", "praia-do-forte", "praia-da-cachoeira-do-bom-jesus", "praia-de-ponta-das-canas",
]);
/** Open sea with strong surf or currents (travel-critic, 50-profile eval 04/12/2026; review): never with children under 12 or older travelers. */
const FLORIPA_ROUGH = new Set(["praia-do-mocambique", "prainha-do-leste", "praia-mole", "praia-da-joaquina"]);
/** Bombinhas (travel-critic, 04/12/2026; review): open-sea beaches, and the packed ones in summer. */
const BOMBINHAS_ROUGH = new Set(["praia-de-quatro-ilhas", "praia-do-mariscal", "praia-de-morrinhos", "praia-da-tainha", "praia-do-cacao", "praia-de-canto-grande-mar-de-fora"]);
const BOMBINHAS_CROWDED = new Set(["praia-de-bombas", "praia-de-bombinhas"]);

/**
 * Balneário Camboriú + Itapema + Penha (travel-critic review of 01/12/2026, to be checked by the tech lead).
 * Praia Grossa: Itapema's city hall publishes the ~4 km trail from the BR-101. Penha's small beaches along
 * the "trilha ecológica" come from local guides and Wikivoyage (review).
 */
const BC_BEACH_ACCESS: Record<string, BeachAccess> = {
  "praia-grossa": { access: "trail", note: "Acesso por trilha (cerca de 4 km desde a BR-101)", review: true },
  "praia-do-monge": { access: "trail", note: "Acesso por trilha (trilha ecológica de Penha)", review: true },
  "praia-sao-roque": { access: "trail", note: "Acesso por trilha (trilha ecológica de Penha)", review: true },
  "praia-da-estrela": { access: "trail", note: "Acesso por trilha (trilha ecológica de Penha)", review: true },
  "praia-da-paciencia": { access: "trail", note: "Acesso por trilha (trilha ecológica de Penha)", review: true },
};
/** Praia do Pinho: known naturism beach (OSM links the 2026 TJSC news; one source says it is not official). */
const BC_NATURISM = new Set(["praia-do-pinho"]);
/** Packed in summer: the city beaches of BC and Itapema, Laranjeiras (cable car) and Penha's Armação. */
const BC_CROWDED = new Set(["praia-central-centro", "praia-central", "meia-praia", "praia-de-laranjeiras", "praia-da-armacao-do-itapocoroi", "canto-da-praia"]);
/**
 * Strong surf or risky for swimming, with a source (02/12/2026): Buraco isolated, no lifeguard post, rough sea
 * (essemundoenosso.com.br, melhoresdestinos.com.br); Taquarinhas "mar agitado" and Estaleiro "ondas fortes"
 * (viagensecaminhos.com, Interpraias, 18/03/2026);
 * Praia Grossa, surf beach of Itapema (viagensecaminhos.com, Itapema, 26/10/2026). OSM rarely tags these.
 */
const BC_ROUGH = new Set(["praia-do-buraco", "praia-de-taquarinhas", "praia-do-estaleiro", "praia-grossa"]);

/**
 * Local facts by destination: place ids repeat across destinations ("praia-da-galheta" is in
 * Florianópolis and in Bombinhas, and only the island one is a naturism beach). A test checks that
 * every id exists in its own destination.
 */
/** `rough`: strong surf or dangerous for swimming (kept from children and from "mar agitado, não"). */
/** `noSunset`: never a sunset stop (controlled access with visiting hours; the way back is a mountain road in the dark). */
export type LocalFacts = { beachAccess: Record<string, BeachAccess>; naturism: Set<string>; crowded: Set<string>; rough: Set<string>; noSunset: Set<string> };
const NONE: LocalFacts = { beachAccess: {}, naturism: new Set(), crowded: new Set(), rough: new Set(), noSunset: new Set() };

/**
 * Morro da Igreja: access controlled by the ICMBio (Parque Nacional de São Joaquim), with booking and visiting
 * hours (a guide says 8h–17h, to be confirmed) and ~35 min of mountain road back (travel-critic, 03/12/2026).
 */
const URUBICI_NO_SUNSET = new Set(["morro-da-igreja"]);

export const LOCAL_FACTS: Record<DestinationId, LocalFacts> = {
  florianopolis: { beachAccess: FLORIPA_BEACH_ACCESS, naturism: FLORIPA_NATURISM, crowded: FLORIPA_CROWDED, rough: FLORIPA_ROUGH, noSunset: new Set() },
  urubici: { ...NONE, noSunset: URUBICI_NO_SUNSET },
  bombinhas: { ...NONE, crowded: BOMBINHAS_CROWDED, rough: BOMBINHAS_ROUGH },
  "balneario-camboriu": { beachAccess: BC_BEACH_ACCESS, naturism: BC_NATURISM, crowded: BC_CROWDED, rough: BC_ROUGH, noSunset: new Set() },
};

export const localFactsOf = (id: DestinationId): LocalFacts => LOCAL_FACTS[id] ?? NONE;
