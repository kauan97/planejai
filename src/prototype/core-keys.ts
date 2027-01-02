import type { TripParams } from "./params";

/** The 4 quiz questions that shape the versions most. Apart from quiz.ts so the suggestions screen does not load the whole quiz. */
export const CORE_KEYS = ["lugares", "ritmo", "noite", "ocasiao"] as const satisfies readonly (keyof TripParams)[];

/**
 * Everything the quiz may ask (02/01/2027: up to 7 screens, it was 4). The last three also stay in "Personalizar";
 * of `inclui` and `evitar` only one is asked (quiz-includes.ts says which).
 */
export const QUIZ_KEYS = [...CORE_KEYS, "comida", "locomocao", "inclui", "evitar"] as const satisfies readonly (keyof TripParams)[];
