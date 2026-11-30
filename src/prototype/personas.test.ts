import { describe, expect, it } from "vitest";
import { PERSONAS, score } from "./personas.eval";

describe("Conte sua viagem, read by the personas' own texts (written without seeing the rules)", () => {
  it("has 5 personas with 4 styles each (short, detailed, informal, voice-like)", () => {
    expect(PERSONAS).toHaveLength(5);
    for (const p of PERSONAS) expect(p.textos.map((t) => t.estilo).sort()).toEqual(["audio", "curto", "detalhado", "informal"]);
  });

  it("reads every field the texts state (accepted gaps are documented in the fixture)", () => {
    const { checked, misses } = score();
    expect(checked).toBeGreaterThan(150);
    expect(misses).toEqual([]);
  });
});
