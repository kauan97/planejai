import { describe, expect, it } from "vitest";
import { applyGeoFixes, inside, nearestOnSegments } from "./fix-geo";

// A crescent beach: its bounding-box center is in the sea, outside the sand.
const crescent: [{ lat: number; lng: number }, { lat: number; lng: number }][] = [];
const pts = [
  { lat: 0, lng: 0 }, { lat: 0.004, lng: 0.002 }, { lat: 0.008, lng: 0 },
  { lat: 0.008, lng: 0.0005 }, { lat: 0.004, lng: 0.0025 }, { lat: 0, lng: 0.0005 }, { lat: 0, lng: 0 },
];
for (let i = 1; i < pts.length; i++) crescent.push([pts[i - 1]!, pts[i]!]);

describe("fix-geo", () => {
  it("knows a box center that falls outside a crescent and snaps it to the shape", () => {
    const center = { lat: 0.004, lng: 0.00125 };
    expect(inside(center, crescent)).toBe(false);
    const near = nearestOnSegments(center, crescent);
    expect(near.metres).toBeGreaterThan(25);
    expect(near.point.lng).toBeGreaterThan(0.0015);
  });

  it("keeps a point that is inside the area", () => {
    expect(inside({ lat: 0.004, lng: 0.0022 }, crescent)).toBe(true);
  });

  it("applies the saved fixes to the candidates", () => {
    const fixed = applyGeoFixes([{ id: "a", geo: { lat: 1, lng: 1 } }, { id: "b", geo: { lat: 2, lng: 2 } }], { a: { lat: 5, lng: 6, from: { lat: 1, lng: 1 }, osm: "way/1", reason: "outside" } });
    expect(fixed.map((p) => p.geo)).toEqual([{ lat: 5, lng: 6 }, { lat: 2, lng: 2 }]);
  });
});
