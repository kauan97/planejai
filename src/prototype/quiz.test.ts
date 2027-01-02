import { describe, expect, it } from "vitest";
import { answersRecap, coreQuiz, pendingQuiz, type Party, QUIZ, quizFor, tuneQuiz, byTunePriority, tunePriority } from "./quiz";
import type { TripParams } from "./params";
import { LISTED_IDS } from "@/data/destinations";
import { DEFAULTS } from "./query";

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
  it("keeps the other 6 questions in the itinerary, whatever the quiz asks", () => {
    for (const d of ["florianopolis", "urubici", "auto"] as const) {
      const core = coreQuiz(d).map((q) => q.key).slice(0, 4);
      const tune = tuneQuiz(d).map((q) => q.key);
      expect(core).toEqual(["lugares", "ritmo", "noite", "ocasiao"]);
      expect(tune).toHaveLength(6);
      expect([...core, ...tune].sort()).toEqual(QUIZ.map((q) => q.key).sort());
    }
  });

  const couple: Party = { adultos: 2, criancas: [] };
  const keys = (d: Parameters<typeof coreQuiz>[0], party: Party) => coreQuiz(d, "pt", party).map((q) => q.key);
  const ways = (d: Parameters<typeof coreQuiz>[0], party: Party) => coreQuiz(d, "pt", party).find((q) => q.key === "locomocao")?.options.map((o) => o.value);

  it("asks 7 questions at most, the last one being a wish when the city has 2+ kinds for the group", () => {
    const first = ["lugares", "ritmo", "noite", "ocasiao", "comida", "locomocao"];
    expect(keys("florianopolis", couple)).toEqual([...first, "inclui"]);
    expect(keys("garopaba", couple)).toEqual([...first, "evitar"]);
    expect(keys("urubici", { adultos: 2, criancas: [6] })).toEqual([...first, "evitar"]);
    expect(keys("auto", couple)).toEqual([...first, "evitar"]);
    const wish = coreQuiz("blumenau", "pt", { adultos: 2, criancas: [12] }).at(-1)!;
    expect(wish.options.map((o) => o.value).sort()).toEqual(["adventure", "colonial_cafe"]);
  });

  it("never asks how to move what the arrival already settled, nor offers a way the pair of cities cannot take", () => {
    expect(keys("florianopolis", { ...couple, chegada: "own_car" })).not.toContain("locomocao");
    expect(ways("florianopolis", { ...couple, chegada: "flight" })).not.toContain("own_car");
    expect(ways("florianopolis", couple)).toContain("own_car");
    expect(ways("florianopolis", { ...couple, com: "urubici" })).toEqual(["own_car", "rental_car"]);
  });

  it("never asks a question with a single way out, in any city, pair, group or arrival", () => {
    const cities = [...LISTED_IDS, "auto"] as const;
    const groups: Party[] = [couple, { adultos: 1, criancas: [] }, { adultos: 2, criancas: [1] }, { adultos: 2, criancas: [6, 12] }, { ...couple, gest: true }];
    for (const d of cities)
      for (const com of [undefined, ...LISTED_IDS.filter((c) => c !== d && d !== "auto")])
        for (const chegada of [undefined, "flight", "bus", "own_car"] as const)
          for (const g of groups)
            for (const lang of ["pt", "es"] as const)
              for (const q of coreQuiz(d, lang, { ...g, ...(com ? { com } : {}), ...(chegada ? { chegada } : {}) }))
                expect(q.options.length, `${d}+${com} ${chegada} ${q.key}`).toBeGreaterThanOrEqual(2);
    // By bus to the mountains the only way left was "Carro alugado" (tech lead, 02/01/2027).
    expect(keys("urubici", { ...couple, chegada: "bus" })).not.toContain("locomocao");
    expect(keys("urubici", couple)).toContain("locomocao");
  });

  it("recaps the answers in a few words, and says nothing for tanto faz or about the pregnancy", () => {
    expect(answersRecap({ ...DEFAULTS, locomocao: "ride_hailing", evitar: ["queues"] }, "ride_hailing")).toEqual(["sem fila", "Uber / 99"]);
    // A way this version does not use is not claimed; what "Personalizar" cannot change is not shown (nor a proposal spoiled).
    expect(answersRecap({ ...DEFAULTS, locomocao: "public_transit" }, "rental_car")).toEqual([]);
    expect(answersRecap({ ...DEFAULTS, lugares: ["nature"], ritmo: "relaxed", ocasiao: "proposal", gest: true }, "rental_car")).toEqual([]);
  });

  it("does not swap the last question for another one when the text already answered it", () => {
    expect(pendingQuiz("florianopolis", ["inclui"], "pt", couple).map((q) => q.key)).not.toContain("evitar");
  });

  it("keeps the destination-specific options in the fine-tuning too", () => {
    expect(tuneQuiz("urubici").find((q) => q.key === "evitar")!.options.map((o) => o.value)).not.toContain("rough_sea");
  });
});

describe("living Personalizar options (04/12/2026)", () => {
  const keys = (ctx: Parameters<typeof tuneQuiz>[2]) => tuneQuiz("florianopolis", "pt", ctx).map((q) => q.key);
  const base = { adultos: 2, criancas: [] as number[], dias: 4 };
  it("the full-day option says when the day ends in a bar (tech lead, 13/12/2026)", () => {
    const full = (ctx: object) => tuneQuiz("florianopolis", "pt", { adultos: 2, criancas: [], idosos: 0, mobilidade: false, pet: false, dias: 5, ...ctx } as never).find((q) => q.key === "folga")!.options.find((o) => o.value === "nao")!.label;
    expect(full({ ritmo: "intense", noite: ["live_music"] })).toContain("bar após o jantar");
    expect(full({ ritmo: "balanced", noite: ["live_music"] })).toBe("Não, dias cheios");
  });

  it("each option shows only when it applies to the trip", () => {
    expect(keys(base)).not.toContain("gratis");
    expect(keys({ ...base, categoria: "economico" })).toContain("gratis");
    expect(keys(base)).toContain("trilha");
    expect(tuneQuiz("auto", "pt", base).map((q) => q.key)).not.toContain("trilha");
    expect(keys(base)).not.toContain("dirigir");
    expect(keys({ ...base, chegada: "own_car" })).toContain("dirigir");
    expect(keys({ ...base, criancas: [8] })).not.toContain("soneca");
    expect(keys({ ...base, criancas: [3] })).toContain("soneca");
    expect(keys({ ...base, dias: 3 })).not.toContain("folga");
    expect(keys({ ...base, dias: 4 })).toContain("folga");
  });
});

describe("Personalizar → Incluir (07/12/2026)", () => {
  it("shows only the kinds the destination has, and none without them", async () => {
    const { tuneQuiz } = await import("./quiz");
    const ctx = { adultos: 2, criancas: [], dias: 4 };
    const inc = (includes?: ("brewery" | "colonial_cafe" | "winery")[]) => tuneQuiz("blumenau", "pt", { ...ctx, includes }).find((q) => q.key === "inclui");
    expect(inc(["winery"])?.options.map((o) => o.value)).toEqual(["winery"]);
    expect(inc([])).toBeUndefined();
    expect(inc()).toBeUndefined();
  });
});

/** Order of the Personalizar boxes (13/12/2026): by the form and quiz answers, never by what the panel itself edits. */
describe("tunePriority", () => {
  const who = { ...DEFAULTS, dias: 5 };
  const order = (over: Partial<TripParams>) => {
    const t = { ...who, ...over };
    return byTunePriority(tuneQuiz("florianopolis", "pt", { ...t, cuisines: ["seafood"], includes: ["brewery"] }), t).map((q) => q.key);
  };

  it("leads with what the traveler cares about", () => {
    expect(order({ lugares: ["nature"] })[0]).toBe("trilha");
    expect(order({ lugares: ["gastronomy"] }).slice(0, 2)).toEqual(["comida", "cozinha"]);
    expect(order({ criancas: [3], lugares: ["nature"] })[0]).toBe("soneca");
    expect(order({ criancas: [3], lugares: ["nature"] }).indexOf("trilha")).toBeGreaterThan(order({ lugares: ["nature"] }).indexOf("trilha"));
  });

  it("does not move a box because of a tap in the panel", () => {
    const common = (keys: string[]) => keys.filter((k) => order({ lugares: ["nature"] }).includes(k as never));
    for (const tap of [{ badalado: "hidden" }, { cozinha: ["seafood"] }, { trilha: "leve" }, { locomocao: "rental_car" }, { folga: "sim" }] as Partial<TripParams>[])
      expect(common(order({ lugares: ["nature"], ...tap }))).toEqual(order({ lugares: ["nature"] }));
    expect(tunePriority("dirigir", who)).toBeLessThan(tunePriority("locomocao", who));
  });
});
