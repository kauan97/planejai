/**
 * Local knowledge that OSM does not record. Source: manual (written in the prototype, TO BE REVIEWED
 * by a resident). In the enrichment step this moves to data/floripa/overrides/ with source "manual".
 */

import type { DestinationId } from "../data/destinations";

export type BeachAccess = { access: "trail" | "boat_or_trail"; note: string; review?: true };

const FLORIPA_BEACH_ACCESS: Record<string, BeachAccess> = {
  "praia-da-lagoinha-do-leste": { access: "trail", note: "Acesso só por trilha (cerca de 1h30 desde o Pântano do Sul)" },
  "praia-da-galheta": { access: "trail", note: "Acesso por trilha curta desde a Praia Mole" },
  "praia-do-gravata": { access: "boat_or_trail", note: "Só por trilha, com subida íngreme no começo (conte até 1h de ida), ou de barco" },
  "praia-dos-naufragados": { access: "boat_or_trail", note: "Acesso por trilha ou de barco" },
  "praia-saquinho": { access: "trail", note: "Acesso por trilha desde a Solidão" },
  "praia-do-saquinho": { access: "boat_or_trail", note: "Na Costa da Lagoa: de barco ou por trilha", review: true },
  "praia-do-rio-das-pacas": { access: "trail", note: "Acesso só por trilha", review: true },
};

/** Costa da Lagoa: only by boat or by the trail (viciadaemviajar.com and civitatis.com, read on 14/12/2026). */
const FLORIPA_BOAT_ONLY = [{ lat: -27.5452, lng: -48.461, km: 1.1 }];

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
  // The most famous restaurant of the island: a queue in summer, not for who avoids crowds (simulated users, 27/12/2026).
  "bar-do-arante",
]);
/** Open sea with strong surf or currents (travel-critic, 50-profile eval 04/12/2026; review): never with children under 12 or older travelers. */
/** Viewpoints over the open sea to the east: the sun rises there and sets behind the hills (simulated travelers, 27/12/2026). */
const FLORIPA_NO_SUNSET = new Set(["mirante-do-morro-das-pedras", "mirante-da-barra-da-lagoa-norte", "mirante-da-barra-da-lagoa-sul"]);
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
/**
 * `signatureCuisine`: the food the place is known for (OSM `cuisine` values). Meals with it get a bonus even when the
 * traveler did not ask for "comida da região": three pizzerias in a row in Blumenau read as a generic trip (05/12/2026).
 */
export type LocalFacts = {
  beachAccess: Record<string, BeachAccess>;
  naturism: Set<string>;
  crowded: Set<string>;
  rough: Set<string>;
  noSunset: Set<string>;
  /** Sea pools reached over the rocks: from May to October never for small children or a pregnant traveler. */
  wetRocks?: Set<string>;
  /** Restaurants that are fine but say nothing about the place: only when nothing better is near. */
  plainMeal?: Set<string>;
  signatureCuisine?: RegExp;
  /** Bonus of the signature cuisine (default 5). Higher where the typical food is the point of the trip (Blumenau). */
  signatureWeight?: number;
  /** Places that are the point of the season ("MM-DD" window): a lighter day in it anchors there (whales in Garopaba). */
  /**
   * Places with no road (14/12/2026): a circle around each. What is inside is never our pick for a meal, a bar or a
   * bed; chosen by hand, it carries the crossing warning. The distance by road there is fiction.
   */
  boatOnly?: { lat: number; lng: number; km: number }[];
  seasonSpots?: { ids: Set<string>; from: string; to: string };
  /**
   * Seafood houses whose tag and name do not say so (29/12/2026, found by a page that names the kitchen). Read only when
   * the traveler skips seafood; never shown as a fact about the house.
   */
  seafoodHouses?: Set<string>;
  /** Coast houses with no tag and no telling name, whose menu we looked for and did not find. Same use, same silence. */
  uncheckedMenu?: Set<string>;
};
const NONE: LocalFacts = { beachAccess: {}, naturism: new Set(), crowded: new Set(), rough: new Set(), noSunset: new Set() };
const SEAFOOD = /seafood|fish|oyster/;
/** guiafloripa.com.br ("specializing in seafood since 1961"); wanderlog.com 1240632 (fish and seafood); wanderlog.com 2137802 (Ilha Formosa, Av. das Rendeiras: fish and shrimp). Read 29/12/2026. */
const FLORIPA_SEAFOOD_HOUSES = new Set(["oliveira", "restaurante-lula", "ilha-formosa"]);
/** cardapio.menu/restaurants/bombinhas/franciele-2 (seafood); instahop.com, Restaurante Âncora (fresh seafood). Read 29/12/2026. */
const BOMBINHAS_SEAFOOD_HOUSES = new Set(["restaurante-francielle", "restaurante-ancora"]);
/** cardapio.menu/restaurants/imbituba/zequinha-2 (seafood, Barra de Ibiraquera). Read 29/12/2026. */
const GAROPABA_SEAFOOD_HOUSES = new Set(["restaurante-zequinha"]);
/** cardapio.menu/restaurants/penha/petisqueira-alirio and wanderlog.com 1181149; Wanderlog, Das Antigas (fresh fish). Read 29/12/2026. */
const BC_SEAFOOD_HOUSES = new Set(["petisqueira-alirio", "das-antiga-taquaras"]);

/**
 * Morro da Igreja: access controlled by the ICMBio (Parque Nacional de São Joaquim), with booking and visiting
 * hours (a guide says 8h–17h, to be confirmed) and ~35 min of mountain road back (travel-critic, 03/12/2026).
 * São Joaquim's two viewpoints: no source says they face west, so never promised as a sunset (12/12/2026).
 */
const URUBICI_NO_SUNSET = new Set(["morro-da-igreja", "belvedere", "mirante-das-araucarias"]);
/**
 * Spitzkopf: 4–5 h trail with weekend morning hours (summit 8h–12h30, NSC Total 30/03/2023, to be confirmed),
 * never a sunset stop (travel-critic, 05/12/2026).
 */
const BLUMENAU_NO_SUNSET = new Set(["spitzkopf"]);

/**
 * Garopaba + Imbituba (travel-critic, 05/12/2026). Rough: Silveira and Ferrugem (surf, "mar agitado", confirmed
 * by the tech lead on 05/12/2026), plus the beaches our own draft review already closed to children under 12 (Ribanceira,
 * Ouvidor, Vermelha, Siriú). Praia Vermelha: ~1,3 km trail, no road (blogs; review).
 * Barra da Ferrugem viewpoint (noSunset) faces the sea to the east: the sun sets behind the hills (review).
 */
const GAROPABA_ROUGH = new Set(["praia-do-silveira", "praia-da-ferrugem", "praia-da-ribanceira", "praia-do-ouvidor", "praia-vermelha", "praia-do-siriu"]);
const GAROPABA_BEACH_ACCESS: Record<string, BeachAccess> = {
  "praia-vermelha": { access: "trail", note: "Acesso por trilha (cerca de 1,3 km)", review: true },
};

export const LOCAL_FACTS: Record<DestinationId, LocalFacts> = {
  florianopolis: { beachAccess: FLORIPA_BEACH_ACCESS, naturism: FLORIPA_NATURISM, crowded: FLORIPA_CROWDED, rough: FLORIPA_ROUGH, noSunset: FLORIPA_NO_SUNSET, signatureCuisine: SEAFOOD, boatOnly: FLORIPA_BOAT_ONLY, seafoodHouses: FLORIPA_SEAFOOD_HOUSES },
  urubici: { ...NONE, noSunset: URUBICI_NO_SUNSET, signatureCuisine: /trout|fondue|regional/ },
  bombinhas: { ...NONE, crowded: BOMBINHAS_CROWDED, rough: BOMBINHAS_ROUGH, wetRocks: new Set(["piscina-natural-da-sepultura"]), signatureCuisine: SEAFOOD, seafoodHouses: BOMBINHAS_SEAFOOD_HOUSES, uncheckedMenu: new Set(["araca-silvestre"]) },
  "balneario-camboriu": { beachAccess: BC_BEACH_ACCESS, naturism: BC_NATURISM, crowded: BC_CROWDED, rough: BC_ROUGH, noSunset: new Set(), signatureCuisine: SEAFOOD, seafoodHouses: BC_SEAFOOD_HOUSES },
  // 05/12/2026: no curated access, naturism or rough-sea list yet (to fill during curation).
  // German food is the point of a Blumenau trip; with +5 the itineraries fell to pizza, poke and Chinese (11/12/2026).
  blumenau: { ...NONE, noSunset: BLUMENAU_NO_SUNSET, plainMeal: new Set(["restaurante-chines"]), signatureCuisine: /german/, signatureWeight: 10 },
  garopaba: {
    ...NONE,
    beachAccess: GAROPABA_BEACH_ACCESS,
    rough: GAROPABA_ROUGH,
    noSunset: new Set(["barra-da-ferrugem"]),
    signatureCuisine: SEAFOOD,
    seafoodHouses: GAROPABA_SEAFOOD_HOUSES,
    // Right whale season, seen from land, July to November, best in August and September (NSC Total ?p=7180209 and
    // ?p=7946321 of 16/06/2026, read 09/12/2026; it names Praia do Rosa and the deck of the Centro Nacional de Conservação da Baleia Franca).
    seasonSpots: {
      ids: new Set(["praia-da-vigia", "praia-do-rosa", "armacao-baleeira", "mirante-garopaba", "mirante-das-baleias-francas", "projeto-baleia-franca"]),
      from: "07-01",
      to: "11-30",
    },
  },
};

export const localFactsOf = (id: DestinationId): LocalFacts => LOCAL_FACTS[id] ?? NONE;
