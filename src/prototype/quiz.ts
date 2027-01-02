/**
 * The 10 preference questions (the spec's screen 1, "Quem vai?", lives in the form). Since 09/11/2026
 * the quiz asked only the 4 that shape the versions most (CORE_KEYS); since 02/01/2027 it also asks food, getting
 * around and one of "Incluir"/"Nada disso" (QUIZ_KEYS, up to 7 screens), because few people opened the panel. All but
 * the 4 stay in the itinerary's fine-tuning panel, where each answer recomputes the trip on the spot.
 * Every single-choice screen offers "Tanto faz"; some also "Não sei" (= recommend for me).
 */
import { comboPair, noCarChosen } from "./combo-pairs";
import { CORE_KEYS, QUIZ_KEYS } from "./core-keys";
import { MIN_INCLUDES, quizIncludes } from "./quiz-includes";
import { DESTINATIONS } from "../data/destinations";
import type { TripParams } from "./params";
import type { Cuisine, Include } from "./trip";
import type { Lang } from "../i18n/lang";

export type QuizOption = {
  value: string;
  label: string;
  emoji: string;
  hint?: string;
  /** Multi-choice screens: picking it clears the others, and picking another clears it ("Jantar e cama" vs "Balada"). */
  exclusive?: boolean;
};

/** Who goes: some answers only make sense for some groups ("Primeira viagem com bebê" needs a baby). */
export type Party = { adultos: number; criancas: readonly number[] } & Partial<Pick<TripParams, "gest" | "pet" | "mobilidade" | "evitar" | "chegada" | "com">>;

/** The group as the quiz sees it: every screen that counts questions must use this, or the counts differ. */
export const partyOf = (trip: Pick<TripParams, "adultos" | "idosos" | "criancas"> & Partial<Party>): Party => ({
  adultos: trip.adultos + trip.idosos,
  criancas: trip.criancas,
  gest: trip.gest,
  pet: trip.pet,
  mobilidade: trip.mobilidade,
  evitar: trip.evitar,
  chegada: trip.chegada,
  com: trip.com,
});

/** Next selection after a tap on a multi-choice screen (quiz and "Personalizar" share it). */
export function toggleOption(screen: QuizScreen, selected: readonly string[], value: string): string[] {
  if (selected.includes(value)) return selected.filter((x) => x !== value);
  const option = screen.options.find((o) => o.value === value);
  if (option?.exclusive) return [value];
  const kept = selected.filter((x) => !screen.options.find((o) => o.value === x)?.exclusive);
  return [...kept, value].slice(-(screen.multi?.max ?? 1));
}

/** Babies: up to 3 years old. */
const BABY_MAX_AGE = 3;
/** Small kids keep a couple at home at night ("Balada" disappears when nobody else can stay with them). */
const PARTY_MIN_AGE = 12;

/** Options that do not fit the group, per screen. Without a party (old callers) nothing is dropped. */
function unfitFor(party: Party | undefined, key: keyof TripParams): string[] {
  if (!party) return [];
  const couple = party.adultos >= 2;
  const baby = party.criancas.some((a) => a <= BABY_MAX_AGE);
  const smallKids = party.criancas.some((a) => a < PARTY_MIN_AGE);
  if (key === "ocasiao") return [...(baby ? [] : ["first_trip_with_baby"]), ...(couple ? [] : ["honeymoon", "proposal", "friends"])];
  if (key === "noite") return smallKids && party.adultos <= 2 ? ["party"] : [];
  return [];
}

export type QuizScreen = {
  key: keyof TripParams;
  title: string;
  subtitle?: string;
  multi?: { max: number };
  options: QuizOption[];
  allowUnknown?: boolean;
};

/** "Pular e ver meu roteiro" shows up from this screen on (1-based). */
export const SKIP_FROM = 2;

/** Asked in the quiz, in this order: what the 3 versions depend on most (archetypes.ts). */
export { CORE_KEYS };

export const QUIZ: QuizScreen[] = [
  {
    key: "lugares",
    title: "Que tipo de lugar te chama?",
    subtitle: "Escolha até 3",
    multi: { max: 3 },
    options: [
      { value: "beach_lively", label: "Praia agitada", emoji: "🏖️" },
      { value: "beach_quiet", label: "Praia deserta", emoji: "🏝️" },
      { value: "nature", label: "Trilha e natureza", emoji: "🥾" },
      { value: "culture", label: "História e cultura", emoji: "⛪" },
      { value: "gastronomy", label: "Gastronomia", emoji: "🦐" },
    ],
  },
  {
    key: "ritmo",
    title: "Qual o ritmo?",
    options: [
      { value: "intense", label: "Ver tudo", emoji: "⚡", hint: "3 programas por dia, e bar depois do jantar se vocês gostam de sair à noite" },
      { value: "balanced", label: "Equilibrado", emoji: "⚖️", hint: "2 por dia" },
      { value: "relaxed", label: "Sem pressa", emoji: "🐢", hint: "1 por dia" },
    ],
  },
  {
    key: "horario",
    title: "Seu horário?",
    options: [
      { value: "early", label: "Acordo cedo", emoji: "🌅" },
      { value: "late", label: "Durmo tarde", emoji: "🌙" },
      { value: "depends", label: "Depende do dia", emoji: "🔄" },
    ],
  },
  {
    key: "comida",
    title: "Como gosta de comer?",
    subtitle: "Pode escolher mais de um",
    multi: { max: 4 },
    options: [
      { value: "raiz", label: "Boteco e frutos do mar", emoji: "🍤" },
      { value: "quiet", label: "Restaurante tranquilo", emoji: "🍝" },
      { value: "fine_dining", label: "Alta gastronomia", emoji: "🍷" },
      { value: "local", label: "Comida típica da região", emoji: "🦪" },
    ],
  },
  {
    key: "noite",
    title: "E a noite?",
    subtitle: "Pode escolher mais de um",
    multi: { max: 3 },
    options: [
      { value: "live_music", label: "Barzinho com música ao vivo", emoji: "🎸" },
      { value: "party", label: "Balada", emoji: "🪩" },
      { value: "sunset_drinks", label: "Pôr do sol com drink", emoji: "🍹" },
      { value: "early_night", label: "Jantar e cama", hint: "só isso, sem programa à noite", emoji: "😴", exclusive: true },
    ],
  },
  {
    key: "locomocao",
    title: "Como vai se locomover na ilha?",
    allowUnknown: true,
    options: [
      { value: "own_car", label: "Carro próprio", emoji: "🚗" },
      { value: "rental_car", label: "Carro alugado", emoji: "🔑" },
      { value: "ride_hailing", label: "Uber / 99", emoji: "📱" },
      { value: "public_transit", label: "Ônibus", emoji: "🚌" },
      { value: "walk_bike", label: "Bike e a pé", emoji: "🚲" },
    ],
  },
  {
    key: "badalado",
    title: "Lugar badalado ou escondido?",
    options: [
      { value: "popular", label: "Onde todo mundo vai", emoji: "📸" },
      { value: "hidden", label: "O que só local conhece", emoji: "🗺️" },
      { value: "mix", label: "Um pouco de cada", emoji: "🎲" },
    ],
  },
  {
    key: "conhece",
    title: "Já conhece Florianópolis?",
    options: [
      { value: "first_time", label: "Primeira vez", emoji: "🧳", hint: "Os clássicos do destino" },
      { value: "been_once", label: "Já vim uma vez", emoji: "👋" },
      { value: "knows_well", label: "Conheço bem", emoji: "🧭", hint: "Lagoinha do Leste, Naufragados" },
    ],
  },
  {
    key: "ocasiao",
    title: "É uma ocasião especial?",
    options: [
      { value: "honeymoon", label: "Lua de mel ou bodas", emoji: "🥂" },
      { value: "proposal", label: "Pedido de casamento", emoji: "💍" },
      { value: "birthday", label: "Aniversário", emoji: "🎂" },
      { value: "friends", label: "Viagem de amigos", emoji: "🍻" },
      { value: "first_trip_with_baby", label: "Primeira viagem com bebê", emoji: "👶" },
      { value: "none", label: "Nenhuma", emoji: "🙂" },
    ],
  },
  {
    key: "evitar",
    title: "Nada disso, por favor",
    subtitle: "Marque o que quer evitar de jeito nenhum",
    multi: { max: 7 },
    options: [
      { value: "queues", label: "Fila", emoji: "🚶" },
      { value: "crowds", label: "Lugar lotado", emoji: "👥" },
      { value: "hard_trails", label: "Trilha puxada", emoji: "⛰️" },
      { value: "rough_sea", label: "Mar agitado", emoji: "🌊" },
      { value: "dirt_roads", label: "Estrada de terra", emoji: "🟫" },
      { value: "early_wake_up", label: "Acordar cedo", emoji: "⏰" },
      { value: "alcohol", label: "Cervejaria e vinícola", emoji: "🍺" },
    ],
  },
];

/** Words of the quiz that change by language; the structure (keys, values, emoji) is QUIZ's. */
type QuizWords = {
  screens: Partial<Record<keyof TripParams, { title: string; subtitle?: string; options: Record<string, string | { label: string; hint?: string }> }>>;
  moveOnIsland: string;
  moveIn: (place: string) => string;
  moveThere: string;
  knows: (place: string) => string;
  knowsAuto: string;
  mountainNature: string;
  mountainRaiz: string;
};

/** Portuguese is QUIZ itself; Spanish (rioplatense) overrides every visible word. */
const WORDS: Record<Lang, QuizWords> = {
  pt: {
    screens: {},
    moveOnIsland: "Como vai se locomover na ilha?",
    moveIn: (place) => `Como vai se locomover em ${place}?`,
    moveThere: "Como vai se locomover lá?",
    knows: (place) => `Já conhece ${place}?`,
    knowsAuto: "Já conhece o destino?",
    mountainNature: "Cachoeiras, trilhas e mirantes",
    mountainRaiz: "Comida caseira e boteco",
  },
  es: {
    screens: {
      lugares: {
        title: "¿Qué tipo de lugar te atrae?",
        subtitle: "Elegí hasta 3",
        options: { beach_lively: "Playa con movimiento", beach_quiet: "Playa desierta", nature: "Senderos y naturaleza", culture: "Historia y cultura", gastronomy: "Gastronomía" },
      },
      ritmo: {
        title: "¿Qué ritmo?",
        options: { intense: { label: "Ver todo", hint: "3 actividades por día, y bar después de cenar si les gusta salir de noche" }, balanced: { label: "Equilibrado", hint: "2 por día" }, relaxed: { label: "Sin apuro", hint: "1 por día" } },
      },
      horario: { title: "¿Tu horario?", options: { early: "Me levanto temprano", late: "Me acuesto tarde", depends: "Depende del día" } },
      comida: {
        title: "¿Cómo te gusta comer?",
        subtitle: "Podés elegir más de uno",
        options: { raiz: "Comida casera y mariscos", quiet: "Restaurante tranquilo", fine_dining: "Alta cocina", local: "Comida típica de la zona" },
      },
      noite: { title: "¿Y la noche?", subtitle: "Podés elegir más de uno", options: { live_music: "Bar con música en vivo", party: "Boliche", sunset_drinks: "Atardecer con un trago", early_night: { label: "Cena y a dormir", hint: "solo eso, sin salida a la noche" } } },
      locomocao: { title: "", options: { own_car: "Auto propio", rental_car: "Auto alquilado", ride_hailing: "Uber o 99", public_transit: "Colectivo", walk_bike: "Bici y a pie" } },
      badalado: { title: "¿Lugar de moda o escondido?", options: { popular: "Donde va todo el mundo", hidden: "Lo que solo conocen los locales", mix: "Un poco de cada uno" } },
      conhece: {
        title: "",
        options: { first_time: { label: "Primera vez", hint: "Los clásicos del destino" }, been_once: "Ya vine una vez", knows_well: { label: "Lo conozco bien", hint: "Lagoinha do Leste, Naufragados" } },
      },
      ocasiao: {
        title: "¿Es una ocasión especial?",
        options: { honeymoon: "Luna de miel o aniversario de casados", proposal: "Propuesta de casamiento", birthday: "Cumpleaños", friends: "Viaje con amigos", first_trip_with_baby: "Primer viaje con el bebé", none: "Ninguna" },
      },
      evitar: {
        title: "Nada de esto, por favor",
        subtitle: "Marcá lo que querés evitar sí o sí",
        options: { queues: "Filas", crowds: "Lugares llenos", hard_trails: "Senderos exigentes", rough_sea: "Mar picado", dirt_roads: "Caminos de tierra", early_wake_up: "Madrugar", alcohol: "Cervecerías y bodegas" },
      },
    },
    moveOnIsland: "¿Cómo te vas a mover en la isla?",
    moveIn: (place) => `¿Cómo te vas a mover en ${place}?`,
    moveThere: "¿Cómo te vas a mover allá?",
    knows: (place) => `¿Ya conocés ${place}?`,
    knowsAuto: "¿Ya conocés el destino?",
    mountainNature: "Cascadas, senderos y miradores",
    mountainRaiz: "Comida casera de la sierra",
  },
};

/** QUIZ with the language's words (titles, subtitles, labels, hints). */
function quizIn(lang: Lang): QuizScreen[] {
  const words = WORDS[lang].screens;
  return QUIZ.map((q) => {
    const w = words[q.key];
    if (!w) return q;
    return {
      ...q,
      title: w.title || q.title,
      ...(q.subtitle ? { subtitle: w.subtitle ?? q.subtitle } : {}),
      options: q.options.map((o) => {
        const x = w.options[o.value];
        if (x === undefined) return o;
        return typeof x === "string" ? { ...o, label: x } : { ...o, label: x.label, ...(o.hint ? { hint: x.hint ?? o.hint } : {}) };
      }),
    };
  });
}

/**
 * The quiz for a destination: same 10 screens (the progress bar and the URL steps stay stable),
 * with options and copy that make sense there. No beach answers in the mountains, no Uber or bus
 * where there is none (destinations.ts), and the destination's own name. "Me recomende" (auto)
 * keeps every option, since the answers help choose the destination.
 */
export function quizFor(destino: TripParams["destino"], lang: Lang = "pt", party?: Party): QuizScreen[] {
  const W = WORDS[lang];
  const base = quizIn(lang).map((q) => {
    const unfit = unfitFor(party, q.key);
    return unfit.length ? { ...q, options: q.options.filter((o) => !unfit.includes(o.value)) } : q;
  });
  if (destino === "auto") {
    return base.map((q) =>
      q.key === "locomocao" ? { ...q, title: W.moveThere } : q.key === "conhece" ? { ...q, title: W.knowsAuto, options: q.options.map(({ hint: _, ...o }) => o) } : q,
    );
  }
  const d = DESTINATIONS[destino];
  const beach = d.kind === "beach";
  const island = d.windSides !== null;
  const drop = (q: QuizScreen, values: string[]) => ({ ...q, options: q.options.filter((o) => !values.includes(o.value)) });
  const label = (q: QuizScreen, value: string, patch: Partial<QuizOption>) => ({ ...q, options: q.options.map((o) => (o.value === value ? { ...o, ...patch } : o)) });

  return base.map((q) => {
    switch (q.key) {
      case "lugares":
        return beach ? q : label(drop(q, ["beach_lively", "beach_quiet"]), "nature", { label: W.mountainNature, emoji: "🏞️" });
      case "comida":
        return beach ? q : label(label(q, "raiz", { label: W.mountainRaiz, emoji: "🍲" }), "local", { emoji: "🧀" });
      case "locomocao": {
        const missing = [...(d.transport.rideHailing === "none" ? ["ride_hailing"] : []), ...(d.transport.transit === "none" ? ["public_transit"] : []), ...(d.transport.walkableRegions.length ? [] : ["walk_bike"])];
        return { ...drop(q, missing), title: island ? W.moveOnIsland : W.moveIn(d.shortName) };
      }
      case "conhece":
        // The "knows well" hint names places only for Floripa, where it was written by hand.
        return { ...q, title: W.knows(d.name), options: destino === "florianopolis" ? q.options : q.options.map(({ hint, ...o }) => (o.value === "knows_well" ? o : { ...o, hint })) };
      case "evitar":
        return beach ? q : drop(q, ["rough_sea"]);
      default:
        return q;
    }
  });
}

/** Quiz questions still open after "Conte sua viagem": the ones the text already answered are skipped. */
export function pendingQuiz(destino: TripParams["destino"], answered: readonly string[], lang: Lang = "pt", party?: Party): QuizScreen[] {
  return coreQuiz(destino, lang, party).filter((q) => !answered.includes(q.key));
}

/** `ja` in the URL: the quiz keys the free text answered ("lugares,ocasiao"). Unknown keys are ignored. */
export const parseAnswered = (raw: string | undefined): string[] => (raw ?? "").split(",").filter((k) => (QUIZ_KEYS as readonly string[]).includes(k));

/**
 * "Como vão se locomover": nobody is asked twice, nor offered what would undo an earlier choice. Arriving in their own
 * car settles it (null); by plane or bus there is no own car; a pair of cities that needs a car drops the ways without one.
 */
function wayAround(q: QuizScreen, destino: TripParams["destino"], party: Party | undefined): QuizScreen | null {
  if (party?.chegada === "own_car") return null;
  const noOwnCar = party?.chegada === "flight" || party?.chegada === "bus";
  const needsCar = destino !== "auto" && party?.com ? comboPair(destino, party.com)?.needsCar : false;
  return { ...q, options: q.options.filter((o) => !(noOwnCar && o.value === "own_car") && !(needsCar && noCarChosen(o.value))) };
}

/** The quiz screens for a destination and a group: the 4 of CORE_KEYS, then food, getting around and one last wish. */
export function coreQuiz(destino: TripParams["destino"], lang: Lang = "pt", party?: Party): QuizScreen[] {
  const all = quizFor(destino, lang, party);
  const of = (key: keyof TripParams) => all.find((q) => q.key === key)!;
  const around = wayAround(of("locomocao"), destino, party);
  const includes = party ? quizIncludes(destino, party) : [];
  const wish = TUNE_EXTRA[lang].inclui;
  const last = includes.length >= MIN_INCLUDES ? { ...wish, options: wish.options.filter((o) => includes.includes(o.value as Include)) } : of("evitar");
  // A single way left is not a question (tech lead, 02/01/2027: by bus to Urubici, only "Carro alugado"). Nothing is
  // assumed for the traveler: it stays "Tanto faz" and the itinerary explains how to get around.
  return [...CORE_KEYS.map(of), of("comida"), ...(around ? [around] : []), last].filter((q) => q.options.length >= 2);
}

/**
 * What the itinerary's recap shows: only what "Personalizar" can change, since the line ends in "Ajustar" (02/01/2027).
 * What to avoid comes first, it is what builds trust; `inclui` is out because "Você pediu" already lists it.
 */
const RECAP_KEYS = ["evitar", "comida", "locomocao"] as const;
const WITHOUT: Record<Lang, string> = { pt: "sem ", es: "sin " };

/**
 * The traveler's own answers in a few words, one per question. "Tanto faz" says nothing, and neither does a way of
 * moving around this version does not use (`local`).
 */
export function answersRecap(trip: TripParams, local: string, lang: Lang = "pt"): string[] {
  const screens = quizFor(trip.destino, lang);
  return RECAP_KEYS.flatMap((key) => {
    if (key === "locomocao" && trip.locomocao !== local) return [];
    const value = trip[key];
    const first = Array.isArray(value) ? (value as string[])[0] : String(value);
    const label = first === "none" ? undefined : screens.find((q) => q.key === key)?.options.find((o) => o.value === first)?.label;
    if (!label) return [];
    const inline = label.startsWith("Uber") ? label : label.charAt(0).toLowerCase() + label.slice(1);
    return [key === "evitar" ? WITHOUT[lang] + inline : inline];
  });
}

/** What the living "Personalizar" options look at (the trip itself): who goes, how they move, how long, how much. */
export type TuneContext = Party &
  Partial<Pick<TripParams, "categoria" | "orcamento" | "chegada" | "locomocao" | "dias" | "cozinha" | "semcozinha" | "ritmo" | "noite" | "evitar">> & {
    /** "Incluir" kinds this destination has curated places for (engine `includeOptions`); none → no "Incluir". */
    includes?: readonly Include[];
    /** Kinds of food with 3+ places here (engine `cuisineOptions`); none → no food questions. */
    cuisines?: readonly Cuisine[];
    /** The traveler lives at the destination: no way there or back to time. */
    local?: boolean;
  };

const TUNE_EXTRA: Record<Lang, { gratis: QuizScreen; trilha: QuizScreen; dirigir: QuizScreen; soneca: QuizScreen; folga: QuizScreen; inclui: QuizScreen; ida: QuizScreen; volta: QuizScreen; cozinha: QuizScreen; semcozinha: QuizScreen }> = {
  pt: {
    cozinha: {
      key: "cozinha",
      title: "O que vocês gostam de comer",
      subtitle: "Até 3. Entram em alguns jantares, quando houver um perto.",
      multi: { max: 3 },
      options: [
        { value: "japanese", label: "Japonês", emoji: "🍣" },
        { value: "pizza_pasta", label: "Pizza e massas", emoji: "🍕" },
        { value: "steak_house", label: "Churrascaria", emoji: "🥩" },
        { value: "burger", label: "Hambúrguer", emoji: "🍔" },
        { value: "seafood", label: "Frutos do mar", emoji: "🦐" },
      ],
    },
    semcozinha: {
      key: "semcozinha",
      title: "Comida que preferem evitar",
      subtitle: "Nem todo restaurante informa o que serve: confira o cardápio.",
      multi: { max: 2 },
      options: [
        { value: "japanese", label: "Japonês", emoji: "🍣" },
        { value: "pizza_pasta", label: "Pizza e massas", emoji: "🍕" },
        { value: "steak_house", label: "Churrascaria", emoji: "🥩" },
        { value: "burger", label: "Hambúrguer", emoji: "🍔" },
        { value: "seafood", label: "Frutos do mar", emoji: "🦐" },
      ],
    },
    gratis: { key: "gratis", title: "Programas pagos", options: [{ value: "free", label: "Prefiro os grátis", emoji: "🆓" }] },
    trilha: { key: "trilha", title: "Trilhas", options: [{ value: "leve", label: "Leves", emoji: "🚶" }, { value: "media", label: "Médias", emoji: "🥾" }, { value: "pesada", label: "Puxadas", emoji: "⛰️" }] },
    dirigir: { key: "dirigir", title: "Dirigir à noite", options: [{ value: "sem_noite", label: "Prefiro evitar", emoji: "🌙" }] },
    soneca: { key: "soneca", title: "Soneca das crianças", options: [{ value: "sim", label: "Pausa depois do almoço", emoji: "😴" }] },
    folga: { key: "folga", title: "Dia mais leve no meio", options: [{ value: "sim", label: "Quero", emoji: "🛋️" }, { value: "nao", label: "Não, dias cheios", emoji: "🏃" }] },
    ida: {
      key: "ida",
      title: "Saída de casa",
      options: [
        { value: "madrugada", label: "Madrugada", emoji: "🌄" },
        { value: "manha", label: "Manhã", emoji: "☀️" },
        { value: "tarde", label: "Tarde", emoji: "🌤️" },
        { value: "noite", label: "Noite", emoji: "🌙" },
        { value: "unknown", label: "Me recomende", emoji: "🧭" },
      ],
    },
    volta: {
      key: "volta",
      title: "Volta para casa",
      options: [
        { value: "manha", label: "Manhã", emoji: "☀️" },
        { value: "tarde", label: "Tarde", emoji: "🌤️" },
        { value: "noite", label: "Noite", emoji: "🌙" },
        { value: "unknown", label: "Me recomende", emoji: "🧭" },
      ],
    },
    inclui: {
      key: "inclui",
      title: "Também gostaria de visitar",
      subtitle: "Até 3, um de cada. Alguns passeios são pagos.",
      multi: { max: 3 },
      options: [
        { value: "colonial_cafe", label: "Café colonial", emoji: "☕" },
        { value: "brewery", label: "Cervejaria", emoji: "🍺" },
        { value: "winery", label: "Vinícola", emoji: "🍷" },
        { value: "boat", label: "Passeio de barco", emoji: "⛵" },
        { value: "adventure", label: "Aventura", emoji: "🪂" },
        { value: "guided_tour", label: "Tour guiado", emoji: "🚶" },
      ],
    },
  },
  es: {
    cozinha: {
      key: "cozinha",
      title: "Qué les gusta comer",
      subtitle: "Hasta 3. Entran en algunas cenas, si hay una cerca.",
      multi: { max: 3 },
      options: [
        { value: "japanese", label: "Japonesa", emoji: "🍣" },
        { value: "pizza_pasta", label: "Pizza y pastas", emoji: "🍕" },
        { value: "steak_house", label: "Parrilla", emoji: "🥩" },
        { value: "burger", label: "Hamburguesas", emoji: "🍔" },
        { value: "seafood", label: "Mariscos", emoji: "🦐" },
      ],
    },
    semcozinha: {
      key: "semcozinha",
      title: "Comida que prefieren evitar",
      subtitle: "No todos los restaurantes informan lo que sirven: revisá la carta.",
      multi: { max: 2 },
      options: [
        { value: "japanese", label: "Japonesa", emoji: "🍣" },
        { value: "pizza_pasta", label: "Pizza y pastas", emoji: "🍕" },
        { value: "steak_house", label: "Parrilla", emoji: "🥩" },
        { value: "burger", label: "Hamburguesas", emoji: "🍔" },
        { value: "seafood", label: "Mariscos", emoji: "🦐" },
      ],
    },
    gratis: { key: "gratis", title: "Programas pagos", options: [{ value: "free", label: "Prefiero los gratis", emoji: "🆓" }] },
    trilha: { key: "trilha", title: "Senderos", options: [{ value: "leve", label: "Livianos", emoji: "🚶" }, { value: "media", label: "Medios", emoji: "🥾" }, { value: "pesada", label: "Exigentes", emoji: "⛰️" }] },
    dirigir: { key: "dirigir", title: "Manejar de noche", options: [{ value: "sem_noite", label: "Prefiero evitarlo", emoji: "🌙" }] },
    soneca: { key: "soneca", title: "Siesta de los chicos", options: [{ value: "sim", label: "Pausa después del almuerzo", emoji: "😴" }] },
    folga: { key: "folga", title: "Día más tranquilo en el medio", options: [{ value: "sim", label: "Quiero", emoji: "🛋️" }, { value: "nao", label: "No, días completos", emoji: "🏃" }] },
    ida: {
      key: "ida",
      title: "Salida de casa",
      options: [
        { value: "madrugada", label: "Madrugada", emoji: "🌄" },
        { value: "manha", label: "Mañana", emoji: "☀️" },
        { value: "tarde", label: "Tarde", emoji: "🌤️" },
        { value: "noite", label: "Noche", emoji: "🌙" },
        { value: "unknown", label: "Recomendame", emoji: "🧭" },
      ],
    },
    volta: {
      key: "volta",
      title: "Vuelta a casa",
      options: [
        { value: "manha", label: "Mañana", emoji: "☀️" },
        { value: "tarde", label: "Tarde", emoji: "🌤️" },
        { value: "noite", label: "Noche", emoji: "🌙" },
        { value: "unknown", label: "Recomendame", emoji: "🧭" },
      ],
    },
    inclui: {
      key: "inclui",
      title: "También me gustaría visitar",
      subtitle: "Hasta 3, uno de cada. Algunos paseos son pagos.",
      multi: { max: 3 },
      options: [
        { value: "colonial_cafe", label: "Café colonial", emoji: "☕" },
        { value: "brewery", label: "Cervecería", emoji: "🍺" },
        { value: "winery", label: "Bodega", emoji: "🍷" },
        { value: "boat", label: "Paseo en barco", emoji: "⛵" },
        { value: "adventure", label: "Aventura", emoji: "🪂" },
        { value: "guided_tour", label: "Tour guiado", emoji: "🚶" },
      ],
    },
  },
};

const FULL_DAY_WITH_BAR: Record<Lang, string> = { pt: "Não, dias cheios e bar após o jantar", es: "No, días completos y bar después de cenar" };

/** Small kids who still nap: up to 5 years old. */
const NAP_MAX_AGE = 5;

/**
 * The "Personalizar" panel: the 6 questions besides CORE_KEYS (three are also in the quiz), plus the living options (04/12/2026)
 * that only show when they apply to this trip: free places first (budget trips), trail level (destination
 * chosen), no driving after dark (by car), the kids' nap (child up to 5) and one lighter day (5+ days).
 * Without a context (old callers, tests) only the 6 base questions.
 */
export function tuneQuiz(destino: TripParams["destino"], lang: Lang = "pt", ctx?: TuneContext): QuizScreen[] {
  const base = quizFor(destino, lang, ctx).filter((q) => !(CORE_KEYS as readonly string[]).includes(q.key));
  if (!ctx || ctx.dias === undefined) return base;
  const X = TUNE_EXTRA[lang];
  const bars = ctx.ritmo === "intense" && Boolean(ctx.noite?.includes("live_music") || ctx.noite?.includes("party"));
  // "Cervejaria e vinícola" under "Nada disso": the same two never show to be added.
  const includes = (ctx.includes ?? []).filter((kind) => kind === "colonial_cafe" || !ctx.evitar?.includes("alcohol"));
  const byCar = ctx.chegada === "own_car" || ctx.locomocao === "rental_car" || ctx.locomocao === "own_car";
  return [
    ...base,
    ...(ctx.categoria === "economico" || ctx.categoria === "mochileiro" || ctx.orcamento !== undefined ? [X.gratis] : []),
    ...(destino !== "auto" ? [X.trilha] : []),
    ...(byCar ? [X.dirigir] : []),
    ...(ctx.criancas.some((a) => a <= NAP_MAX_AGE) ? [X.soneca] : []),
    // With bars asked for on the "Ver tudo" pace, a full day ends in a bar after dinner: the option says it (tech lead, 13/12/2026).
    ...(ctx.dias >= 4 ? [bars ? { ...X.folga, options: X.folga.options.map((o) => (o.value === "nao" ? { ...o, label: FULL_DAY_WITH_BAR[lang] } : o)) } : X.folga] : []),
    // "Ida e volta" (08/12/2026): only when there is a trip to make (a local traveler has no leg to time).
    ...(ctx.dias >= 2 && !ctx.local ? [X.ida, X.volta] : []),
    ...(includes.length ? [{ ...X.inclui, options: X.inclui.options.filter((o) => includes.includes(o.value as Include)) }] : []),
    // Food (09/12/2026): only the kinds this destination has 3+ places of.
    ...(ctx.cuisines?.length
      ? [X.cozinha, X.semcozinha].map((q) => {
          // A kind marked in one list never shows in the other (liked and skipped at once makes no sense).
          const other = (q.key === "cozinha" ? ctx.semcozinha : ctx.cozinha) ?? [];
          return { ...q, options: q.options.filter((o) => ctx.cuisines!.includes(o.value as Cuisine) && !other.includes(o.value as Cuisine)) };
        })
      : []),
  ];
}

/**
 * Personalizar, most useful first (tech lead, 13/12/2026): ordered by what the traveler already told us in the form
 * and the quiz. Only answers this panel does not edit count, so a tap never moves the boxes. The budget is not here:
 * it always comes first.
 */
export function tunePriority(key: QuizScreen["key"], t: Pick<TripParams, "lugares" | "ritmo" | "noite" | "ocasiao" | "criancas" | "idosos" | "mobilidade" | "gest">): number {
  const likes = (i: TripParams["lugares"][number]) => t.lugares.includes(i);
  const fragile = t.idosos > 0 || t.mobilidade || t.gest || t.criancas.some((a) => a < 8);
  switch (key) {
    case "soneca":
      return 100;
    case "trilha":
      return likes("nature") && !fragile ? 90 : likes("nature") ? 60 : 20;
    case "comida":
      return likes("gastronomy") ? 88 : 50;
    case "cozinha":
      return likes("gastronomy") ? 86 : 48;
    case "semcozinha":
      return likes("gastronomy") ? 85 : 47; // shown inside the "cozinha" box
    case "inclui":
      return likes("gastronomy") ? 84 : likes("culture") ? 70 : 42;
    case "evitar":
      return fragile ? 80 : 40;
    case "badalado":
      return likes("beach_lively") || likes("beach_quiet") || t.noite.includes("party") ? 75 : 35;
    case "folga":
      return t.ritmo === "relaxed" || fragile ? 72 : 30;
    case "horario":
      return t.noite.includes("party") || t.noite.includes("early_night") ? 65 : 45;
    case "locomocao":
      return 55;
    case "dirigir":
      return 54; // right after the transport that brings it up
    case "ida":
      return 44;
    case "volta":
      return 43;
    default:
      return 25;
  }
}
/** `screens` by `tunePriority` (ties keep the original order). */
export const byTunePriority = (screens: QuizScreen[], t: Parameters<typeof tunePriority>[1]): QuizScreen[] =>
  [...screens].sort((a, b) => tunePriority(b.key, t) - tunePriority(a.key, t));
