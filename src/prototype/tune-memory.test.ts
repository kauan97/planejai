import { beforeEach, describe, expect, it, vi } from "vitest";
import { decodeTrip } from "./trip";
import { forgetTune, rememberTune, TUNE_MEMORY_MS, tuneSignature, withTuneMemory } from "./tune-memory";

const T0 = Date.UTC(2026, 11, 29, 12);
/** The browser's storage, in memory (the tests run in Node). */
const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
});
const trip = (raw: Record<string, string>) => decodeTrip(raw);

describe("what Personalizar marked survives a trip back to the quiz", () => {
  beforeEach(() => store.clear());

  it("fills what the address leaves out, and the address wins", () => {
    rememberTune(trip({ dias: "7", semcozinha: "japanese,seafood", evitar: "alcohol", trilha: "media" }), T0);
    expect(withTuneMemory({ dias: "5", trilha: "leve" }, T0 + 60 * 60 * 1000)).toEqual({
      dias: "5",
      trilha: "leve",
      semcozinha: "japanese,seafood",
      evitar: "alcohol",
    });
  });

  it("forgets only the question the quiz asked again and got tanto faz", () => {
    rememberTune(trip({ comida: "local", evitar: "alcohol" }), T0);
    forgetTune("comida", trip({ comida: "local" }), T0 + 1); // still marked: nothing to forget
    forgetTune("lugares", trip({}), T0 + 1); // not a Personalizar question
    expect(withTuneMemory({}, T0 + 1)).toEqual({ comida: "local", evitar: "alcohol" });
    forgetTune("comida", trip({}), T0 + 1);
    expect(withTuneMemory({}, T0 + 1)).toEqual({ evitar: "alcohol" });
    expect(withTuneMemory({}, T0 + TUNE_MEMORY_MS + 1)).toEqual({}); // the clock did not restart
    rememberTune(trip({ comida: "local" }), T0);
    forgetTune("comida", trip({}), T0);
    expect(store.size).toBe(0);
  });

  it("expires three hours after the last change", () => {
    rememberTune(trip({ evitar: "alcohol" }), T0);
    expect(withTuneMemory({}, T0 + TUNE_MEMORY_MS)).toEqual({ evitar: "alcohol" });
    expect(withTuneMemory({}, T0 + TUNE_MEMORY_MS + 1)).toEqual({});
    expect(store.size).toBe(0);
  });

  it("never keeps the pregnancy, the budget nor who travels", () => {
    rememberTune(trip({ gest: "1", orcamento: "3000", criancas: "4", evitar: "alcohol" }), T0);
    expect([...store.values()].join()).not.toMatch(/gest|orcamento|criancas/);
    expect(withTuneMemory({}, T0)).toEqual({ evitar: "alcohol" });
  });

  it("forgets when everything goes back to neutral", () => {
    rememberTune(trip({ evitar: "alcohol" }), T0);
    rememberTune(trip({ dias: "7" }), T0);
    expect(withTuneMemory({}, T0)).toEqual({});
  });

  it("drops the answers the new trip has no question for", () => {
    rememberTune(trip({ dias: "7", criancas: "3", chegada: "own_car", soneca: "sim", dirigir: "nao", folga: "sim", evitar: "alcohol" }), T0);
    expect(Object.keys(withTuneMemory({ dias: "3", chegada: "bus" }, T0)).sort()).toEqual(["chegada", "dias", "evitar"]);
  });

  it("a food liked in the address is not skipped by the memory", () => {
    rememberTune(trip({ semcozinha: "japanese,seafood" }), T0);
    expect(withTuneMemory({ cozinha: "japanese" }, T0)).toEqual({ cozinha: "japanese", semcozinha: "seafood" });
  });

  it("ignores broken storage and tells a preference from a swap", () => {
    localStorage.setItem("planejai:tune", "{oops");
    expect(withTuneMemory({ dias: "4" }, T0)).toEqual({ dias: "4" });
    expect(tuneSignature(trip({ dias: "4" }))).toBe(tuneSignature(trip({ dias: "6", ritmo: "calm" })));
    expect(tuneSignature(trip({ evitar: "alcohol" }))).not.toBe(tuneSignature(trip({})));
  });
});
