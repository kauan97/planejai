/**
 * Local knowledge that OSM does not record. Source: manual (written in the prototype, TO BE REVIEWED
 * by a resident). In the enrichment step this moves to data/floripa/overrides/ with source "manual".
 */

export type BeachAccess = { access: "trail" | "boat_or_trail"; note: string; review?: true };

export const BEACH_ACCESS: Record<string, BeachAccess> = {
  "praia-da-lagoinha-do-leste": { access: "trail", note: "Acesso só por trilha (cerca de 1h30 desde o Pântano do Sul)" },
  "praia-da-galheta": { access: "trail", note: "Acesso por trilha curta desde a Praia Mole" },
  "praia-do-gravata": { access: "trail", note: "Acesso só por trilha" },
  "praia-dos-naufragados": { access: "boat_or_trail", note: "Acesso por trilha ou de barco" },
  "praia-saquinho": { access: "trail", note: "Acesso por trilha desde a Solidão" },
  "praia-do-saquinho": { access: "boat_or_trail", note: "Na Costa da Lagoa: de barco ou por trilha", review: true },
  "praia-do-rio-das-pacas": { access: "trail", note: "Acesso só por trilha", review: true },
};

/** Official naturism beaches: never for groups with children; flagged for everyone else. */
export const NATURISM_BEACHES = new Set(["praia-da-galheta"]);

/**
 * Beaches that are packed in high season even without a Wikipedia page: never call them
 * "menos conhecida". Review: local knowledge, not a data source.
 */
export const CROWDED_BEACHES = new Set([
  "praia-brava", "praia-mole", "praia-da-barra-da-lagoa", "jurere", "praia-de-canasvieiras", "praia-dos-ingleses",
  "praia-da-joaquina", "praia-do-campeche", "praia-do-santinho", "praia-da-lagoinha",
]);
