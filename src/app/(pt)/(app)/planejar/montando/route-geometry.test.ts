import { describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "@/data/destinations";
import { edgeStart, inside, onIsland, onLand, project } from "./route-geometry";
import { destinationPoint } from "./RouteMap";

/** The loading map (08/12/2026): real places on the logo's Santa Catarina. */
describe("route map geometry", () => {
  it("every destination's pin stands on land (the island for Florianópolis)", () => {
    for (const id of DESTINATION_IDS) {
      const p = destinationPoint(id);
      expect(inside(p) || onIsland(p), id).toBe(true);
    }
    const floripa = destinationPoint("florianopolis");
    expect(onIsland(floripa)).toBe(true);
  });

  it("the projection keeps the state's geography: west to east, north to south", () => {
    const chapeco = project(-27.1, -52.62);
    const lages = project(-27.82, -50.33);
    const joinville = project(-26.3, -48.85);
    const criciuma = project(-28.68, -49.37);
    expect(inside(chapeco) && inside(lages) && inside(joinville) && inside(criciuma)).toBe(true);
    expect(chapeco.x).toBeLessThan(lages.x);
    expect(lages.x).toBeLessThan(joinville.x);
    expect(joinville.y).toBeLessThan(criciuma.y);
  });

  it("a coastal point in the simplified sea is pulled onto land", () => {
    const p = onLand(project(-27.14, -48.47)); // Bombinhas' tip
    expect(inside(p)).toBe(true);
  });

  it("an origin outside the state starts on the edge, in its real direction", () => {
    const floripa = destinationPoint("florianopolis");
    expect(edgeStart(floripa, project(-23.55, -46.63)).side).toBe("top"); // São Paulo: north
    expect(edgeStart(floripa, project(-30.03, -51.23)).side).toBe("bottom"); // Porto Alegre: south
    const asuncion = edgeStart(floripa, project(-25.26, -57.58));
    expect(asuncion.side).toBe("left"); // Assunção: west
    // Curitiba (just north of the border) starts at the top, left of Florianópolis.
    const curitiba = edgeStart(floripa, project(-25.43, -49.27));
    expect(curitiba.side).toBe("top");
    expect(curitiba.at.x).toBeLessThan(floripa.x);
  });
});
