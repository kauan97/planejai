import { describe, expect, it } from "vitest";
import { PERSONAS, score } from "./personas.eval";

describe("Conte sua viagem, read by the personas' own texts (written without seeing the rules)", () => {
  it("has 5 blind personas with 4 styles each (short, detailed, informal, voice-like), plus real interview texts", () => {
    const blind = PERSONAS.filter((p) => !p.textos.every((t) => t.estilo === "entrevista"));
    expect(blind).toHaveLength(5);
    for (const p of blind) expect(p.textos.map((t) => t.estilo).sort()).toEqual(["audio", "curto", "detalhado", "informal"]);
    // Texts real people typed in interviews (07/12/2026 on): kept as written.
    expect(PERSONAS.length - blind.length).toBeGreaterThanOrEqual(1);
  });

  it("reads every field the texts state (accepted gaps are documented in the fixture)", () => {
    const { checked, misses } = score();
    expect(checked).toBeGreaterThan(150);
    expect(misses).toEqual([]);
  });
});
