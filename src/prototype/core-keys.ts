import type { TripParams } from "./params";

/** The 4 quiz questions that shape the versions most. Apart from quiz.ts so the suggestions screen does not load the whole quiz. */
export const CORE_KEYS = ["lugares", "ritmo", "noite", "ocasiao"] as const satisfies readonly (keyof TripParams)[];
