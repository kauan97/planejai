/**
 * Geometry of the "Montando sua viagem" map (08/12/2026): the logo's outline of Santa Catarina (map units of
 * Logo.tsx, viewBox -12 -40 534.5 431.8) and where a real place falls on it. The outline is a simplified IBGE
 * drawing in a plain equirectangular projection, calibrated on its bounding box: west edge -53.836° at x 13, north
 * edge -25.956° at y 15, ~88.5 units per degree of longitude and ~99.4 per degree of latitude (cos 27.5° apart).
 * The island is drawn a little apart from the coast, so a point near it snaps to its middle.
 */
import { ISLAND, STATE } from "../../_ui/Logo";

export type Pt = { x: number; y: number };

const WEST = -53.836;
const NORTH = -25.956;
const KX = 88.5;
const KY = 99.4;

/** A latitude/longitude in the logo's map units (may fall outside the state). */
export const project = (lat: number, lng: number): Pt => ({ x: 13 + (lng - WEST) * KX, y: 15 + (NORTH - lat) * KY });

const polygon = (d: string): Pt[] => [...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
const STATE_POLY = polygon(STATE);
const ISLAND_POLY = polygon(ISLAND);
const ISLAND_MID: Pt = { x: 496, y: 178 };
/** Well inside the state (Planalto, near Lages): what a coastal point is pulled towards. */
const INLAND: Pt = { x: 330, y: 215 };

/** Even-odd ray casting. */
export function inside(p: Pt, poly: Pt[] = STATE_POLY): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

export const onIsland = (p: Pt) => inside(p, ISLAND_POLY);

/**
 * A place of the state on the drawing: on the island (or in the sea next to it) its middle; on the mainland,
 * pulled a little inland when the simplified coast left it in the sea, so the pin always stands on land.
 */
export function onLand(p: Pt): Pt {
  if (onIsland(p) || Math.hypot(p.x - ISLAND_MID.x, p.y - ISLAND_MID.y) < 16) return ISLAND_MID;
  const step = 2;
  let q = p;
  for (let i = 0; i < 80 && !inside(q); i++) {
    const d = Math.hypot(INLAND.x - q.x, INLAND.y - q.y) || 1;
    q = { x: q.x + ((INLAND.x - q.x) / d) * step, y: q.y + ((INLAND.y - q.y) / d) * step };
  }
  // A few units more, so the pin's tip is not on the line of the coast.
  const d = Math.hypot(INLAND.x - q.x, INLAND.y - q.y) || 1;
  return inside(p) ? p : { x: q.x + ((INLAND.x - q.x) / d) * 6, y: q.y + ((INLAND.y - q.y) / d) * 6 };
}

/** The drawing's frame (viewBox of the loading map): room above and below the state for the edge starts. */
export const FRAME = { x: -20, y: -48, w: 550, h: 448 };
const EDGE = { top: FRAME.y + 14, bottom: FRAME.y + FRAME.h - 14, left: FRAME.x + 14, right: FRAME.x + FRAME.w - 14 };

/**
 * Where a route from outside the state starts: on the frame's edge, in the real direction of the origin. Only the
 * top, bottom and left edges (east is the sea); the point slides along the edge when the line would leave by the
 * right side (São Paulo, seen from Florianópolis, is "up").
 */
export function edgeStart(dest: Pt, origin: Pt): { at: Pt; side: "top" | "bottom" | "left" } {
  const dx = origin.x - dest.x;
  const dy = origin.y - dest.y;
  const hits: { t: number; side: "top" | "bottom" | "left" }[] = [];
  if (dy < 0) hits.push({ t: (EDGE.top - dest.y) / dy, side: "top" });
  if (dy > 0) hits.push({ t: (EDGE.bottom - dest.y) / dy, side: "bottom" });
  if (dx < 0) hits.push({ t: (EDGE.left - dest.x) / dx, side: "left" });
  const first = hits.filter((h) => h.t > 0).sort((a, b) => a.t - b.t)[0];
  if (!first) return { at: { x: dest.x, y: EDGE.top }, side: "top" };
  const x = dest.x + dx * first.t;
  const y = dest.y + dy * first.t;
  const clampX = (v: number) => Math.min(EDGE.right - 30, Math.max(EDGE.left, v));
  const clampY = (v: number) => Math.min(EDGE.bottom, Math.max(EDGE.top, v));
  return { at: first.side === "left" ? { x: EDGE.left, y: clampY(y) } : { x: clampX(x), y: first.side === "top" ? EDGE.top : EDGE.bottom }, side: first.side };
}

/** A gentle arc from a to b (quadratic, bent to the left of the travel direction), as path commands after "M a". */
export function arc(a: Pt, b: Pt): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const bend = Math.min(60, len * 0.18);
  const cx = mx + ((b.y - a.y) / len) * bend;
  const cy = my - ((b.x - a.x) / len) * bend;
  return `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}
