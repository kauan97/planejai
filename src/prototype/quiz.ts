/**
 * The 10 preference questions (the spec's screen 1, "Quem vai?", lives in the form). Since 09/11/2026
 * the quiz asks only the 4 that shape the versions most (CORE_KEYS); the other 6 are a fine-tuning
 * panel in the itinerary, where each answer recomputes the trip on the spot.
 * Every single-choice screen offers "Tanto faz"; some also "Não sei" (= recommend for me).
 */
import { DESTINATIONS } from "../data/destinations";
import type { TripParams } from "./params";

export type QuizOption = { value: string; label: string; emoji: string; hint?: string };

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
export const CORE_KEYS = ["lugares", "ritmo", "noite", "ocasiao"] as const satisfies readonly (keyof TripParams)[];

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
      { value: "intense", label: "Ver tudo", emoji: "⚡", hint: "3 programas por dia" },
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
      { value: "raiz", label: "Boteco e frutos do mar raiz", emoji: "🍤" },
      { value: "quiet", label: "Restaurante tranquilo", emoji: "🍝" },
      { value: "fine_dining", label: "Alta gastronomia", emoji: "🍷" },
      { value: "local", label: "Comida típica da região", emoji: "🦪" },
    ],
  },
  {
    key: "noite",
    title: "E a noite?",
    options: [
      { value: "live_music", label: "Barzinho com música ao vivo", emoji: "🎸" },
      { value: "party", label: "Balada", emoji: "🪩" },
      { value: "sunset_drinks", label: "Pôr do sol com drink", emoji: "🍹" },
      { value: "early_night", label: "Jantar e cama", emoji: "😴" },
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
      { value: "honeymoon", label: "Lua de mel", emoji: "🥂" },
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
    multi: { max: 6 },
    options: [
      { value: "queues", label: "Fila", emoji: "🚶" },
      { value: "crowds", label: "Lugar lotado", emoji: "👥" },
      { value: "hard_trails", label: "Trilha puxada", emoji: "⛰️" },
      { value: "rough_sea", label: "Mar agitado", emoji: "🌊" },
      { value: "dirt_roads", label: "Estrada de terra", emoji: "🟫" },
      { value: "early_wake_up", label: "Acordar cedo", emoji: "⏰" },
    ],
  },
];

/**
 * The quiz for a destination: same 10 screens (the progress bar and the URL steps stay stable),
 * with options and copy that make sense there. No beach answers in the mountains, no Uber or bus
 * where there is none (destinations.ts), and the destination's own name. "Me recomende" (auto)
 * keeps every option, since the answers help choose the destination.
 */
export function quizFor(destino: TripParams["destino"]): QuizScreen[] {
  if (destino === "auto") {
    return QUIZ.map((q) =>
      q.key === "locomocao" ? { ...q, title: "Como vai se locomover lá?" } : q.key === "conhece" ? { ...q, title: "Já conhece o destino?", options: q.options.map(({ hint: _, ...o }) => o) } : q,
    );
  }
  const d = DESTINATIONS[destino];
  const beach = d.kind === "beach";
  const island = d.windSides !== null;
  const drop = (q: QuizScreen, values: string[]) => ({ ...q, options: q.options.filter((o) => !values.includes(o.value)) });
  const label = (q: QuizScreen, value: string, patch: Partial<QuizOption>) => ({ ...q, options: q.options.map((o) => (o.value === value ? { ...o, ...patch } : o)) });

  return QUIZ.map((q) => {
    switch (q.key) {
      case "lugares":
        return beach ? q : label(drop(q, ["beach_lively", "beach_quiet"]), "nature", { label: "Cachoeiras, trilhas e mirantes", emoji: "🏞️" });
      case "comida":
        return beach ? q : label(label(q, "raiz", { label: "Comida caseira e boteco", emoji: "🍲" }), "local", { emoji: "🧀" });
      case "locomocao": {
        const missing = [...(d.transport.rideHailing === "none" ? ["ride_hailing"] : []), ...(d.transport.transit === "none" ? ["public_transit"] : []), ...(d.transport.walkableRegions.length ? [] : ["walk_bike"])];
        return { ...drop(q, missing), title: island ? "Como vai se locomover na ilha?" : `Como vai se locomover em ${d.shortName}?` };
      }
      case "conhece":
        // The "knows well" hint names places only for Floripa, where it was written by hand.
        return { ...q, title: `Já conhece ${d.name}?`, options: destino === "florianopolis" ? q.options : q.options.map(({ hint, ...o }) => (o.value === "knows_well" ? o : { ...o, hint })) };
      case "evitar":
        return beach ? q : drop(q, ["rough_sea"]);
      default:
        return q;
    }
  });
}

/** Quiz questions still open after "Conte sua viagem": the ones the text already answered are skipped. */
export function pendingQuiz(destino: TripParams["destino"], answered: readonly string[]): QuizScreen[] {
  return coreQuiz(destino).filter((q) => !answered.includes(q.key));
}

/** `ja` in the URL: the quiz keys the free text answered ("lugares,ocasiao"). Unknown keys are ignored. */
export const parseAnswered = (raw: string | undefined): string[] => (raw ?? "").split(",").filter((k) => (CORE_KEYS as readonly string[]).includes(k));

/** The 4 quiz screens for a destination, in CORE_KEYS order. */
export function coreQuiz(destino: TripParams["destino"]): QuizScreen[] {
  const all = quizFor(destino);
  return CORE_KEYS.map((key) => all.find((q) => q.key === key)!);
}

/** The other 6 questions: the itinerary's "Ajustar o roteiro" panel. */
export function tuneQuiz(destino: TripParams["destino"]): QuizScreen[] {
  return quizFor(destino).filter((q) => !(CORE_KEYS as readonly string[]).includes(q.key));
}
