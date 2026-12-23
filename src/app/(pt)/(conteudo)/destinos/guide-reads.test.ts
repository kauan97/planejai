import { describe, expect, it } from "vitest";
import { isPlannerLink, readMarks } from "./guide-reads";

describe("how far a guide was read", () => {
  // Text from 100 px to 2100 px on the page; a 700 px screen.
  it("nothing at the top, the middle at half the text, the end when the marker is on screen", () => {
    expect(readMarks(100, 2100, 700)).toEqual([]);
    expect(readMarks(-400, 1600, 700)).toEqual(["meio"]);
    expect(readMarks(-1500, 500, 700)).toEqual(["meio", "fim"]);
  });
  it("a jump to the end (table of contents) also counts the middle; a short guide is read on arrival", () => {
    expect(readMarks(-3000, 650, 700)).toEqual(["meio", "fim"]);
    expect(readMarks(80, 600, 700)).toEqual(["meio", "fim"]);
  });
  it("only links that open the planner are triggers", () => {
    const base = "https://roteirosc.com.br/destinos/bombinhas/praias";
    expect(isPlannerLink("/planejar?destino=bombinhas&dias=4", base)).toBe(true);
    expect(isPlannerLink("https://roteirosc.com.br/es/planejar", base)).toBe(true);
    expect(isPlannerLink("/destinos/bombinhas", base)).toBe(false);
    expect(isPlannerLink("/planejar-viagem", base)).toBe(false);
    expect(isPlannerLink("http://[bad", base)).toBe(false);
  });
});
