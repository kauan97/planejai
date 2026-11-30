import { describe, expect, it } from "vitest";
import { coreQuiz, QUIZ, quizFor, tuneQuiz } from "./quiz";

const values = (destino: Parameters<typeof quizFor>[0], key: string) => quizFor(destino).find((q) => q.key === key)!.options.map((o) => o.value);

describe("quizFor", () => {
  it("keeps the same 10 screens for every destination (stable steps in the URL)", () => {
    for (const d of ["florianopolis", "urubici", "bombinhas", "auto"] as const) expect(quizFor(d).map((q) => q.key)).toEqual(QUIZ.map((q) => q.key));
  });

  it("offers no beach in the mountains and no Uber or bus where there is none", () => {
    expect(values("urubici", "lugares")).not.toContain("beach_lively");
    expect(values("urubici", "lugares")).not.toContain("beach_quiet");
    expect(values("urubici", "locomocao")).not.toContain("ride_hailing");
    expect(values("urubici", "locomocao")).not.toContain("public_transit");
    expect(values("urubici", "evitar")).not.toContain("rough_sea");
    expect(values("bombinhas", "lugares")).toContain("beach_quiet");
    expect(values("auto", "lugares")).toContain("beach_lively");
  });

  it("names the destination, and keeps island copy and Floripa hints to Floripa", () => {
    expect(quizFor("urubici").find((q) => q.key === "conhece")!.title).toBe("Já conhece Urubici?");
    expect(quizFor("bombinhas").find((q) => q.key === "locomocao")!.title).toBe("Como vai se locomover em Bombinhas?");
    expect(quizFor("florianopolis").find((q) => q.key === "locomocao")!.title).toBe("Como vai se locomover na ilha?");
    const hints = quizFor("urubici").find((q) => q.key === "conhece")!.options.map((o) => o.hint ?? "");
    expect(hints.join(" ")).not.toMatch(/Lagoinha|Naufragados/);
  });
});

describe("short quiz and fine-tuning", () => {
  it("asks 4 questions in the quiz and leaves the other 6 for the itinerary, none lost", () => {
    for (const d of ["florianopolis", "urubici", "auto"] as const) {
      const core = coreQuiz(d).map((q) => q.key);
      const tune = tuneQuiz(d).map((q) => q.key);
      expect(core).toEqual(["lugares", "ritmo", "noite", "ocasiao"]);
      expect(tune).toHaveLength(6);
      expect([...core, ...tune].sort()).toEqual(QUIZ.map((q) => q.key).sort());
    }
  });

  it("keeps the destination-specific options in the fine-tuning too", () => {
    expect(tuneQuiz("urubici").find((q) => q.key === "evitar")!.options.map((o) => o.value)).not.toContain("rough_sea");
  });
});
