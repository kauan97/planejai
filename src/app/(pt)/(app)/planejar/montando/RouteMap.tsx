import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { ISLAND, PIN, STATE } from "../../_ui/Logo";
import { arc, edgeStart, FRAME, inside, onIsland, onLand, project, type Pt } from "./route-geometry";
import m from "./RouteMap.module.css";

export type Place = { name: string; lat: number; lng: number };

/** Where a destination stands on the map: its "centro" region (the island's middle for Florianópolis). */
export function destinationPoint(id: DestinationId): Pt {
  const regions = DESTINATIONS[id].regions as Record<string, { center: { lat: number; lng: number } }>;
  const c = (regions.centro ?? Object.values(regions)[0]!).center;
  return onLand(project(c.lat, c.lng));
}

/**
 * The "Montando sua viagem" map (08/12/2026, tech lead chose it with the ux and product critics): the logo's Santa
 * Catarina, the dashed route drawn from the traveler's origin to the destination(s), one stretch per line of the
 * list (`stage` of `total`), and the brand's orange pin dropping on the destination at the end. An origin outside
 * the state starts on the frame's edge in its real direction, labelled "de X"; already there, the pin just pulses.
 * SVG + CSS only, fixed aspect ratio; with reduced motion the route is already drawn.
 */
export function RouteMap({ origin, local: here, stops, stage, total, fromLabel }: {
  /** Null while the origin is still loading: no route and no pin yet. */
  origin: Place | null;
  /** Already at the destination: no route, the pin pulses. */
  local: boolean;
  stops: DestinationId[];
  stage: number;
  total: number;
  fromLabel: (name: string) => string;
}) {
  const points = stops.map(destinationPoint);
  const last = points.at(-1)!;
  const raw = origin ? project(origin.lat, origin.lng) : null;
  const local = here || (raw !== null && Math.hypot(raw.x - points[0]!.x, raw.y - points[0]!.y) < 14);
  const pending = !origin && !here;
  const inState = raw !== null && (inside(raw) || onIsland(raw));
  const edge = raw && !inState ? edgeStart(points[0]!, raw) : null;
  const start = local || !raw ? null : inState ? onLand(raw) : edge!.at;
  const d = start ? `M${start.x.toFixed(1)} ${start.y.toFixed(1)} ${points.map((p, i) => arc(i ? points[i - 1]! : start, p)).join(" ")}` : "";
  // The route leads the list a little: half a stretch already drawn while the first line works.
  const progress = Math.min(1, (stage + 0.5) / total);
  const done = stage >= total;
  // The label sits inside the frame, next to where the route starts.
  const label = origin && start && !local ? fromLabel(origin.name) : null;
  const anchor = !start ? "middle" : start.x > FRAME.x + FRAME.w * 0.6 ? "end" : start.x < FRAME.x + FRAME.w * 0.3 ? "start" : "middle";
  const labelY = !start ? 0 : edge?.side === "bottom" ? start.y - 18 : start.y + (edge ? 34 : -18);
  return (
    <div className={m.wrap} aria-hidden>
      <svg viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}`} className={m.svg}>
        <defs>
          {/* The dashes are revealed by a solid stroke in a mask (a dashed line cannot be "drawn" by itself). */}
          <mask id="rm-reveal" maskUnits="userSpaceOnUse" x={FRAME.x} y={FRAME.y} width={FRAME.w} height={FRAME.h}>
            <path d={d} pathLength={1} className={m.reveal} style={{ strokeDashoffset: 1 - progress }} />
          </mask>
        </defs>
        <path d={STATE} className={m.land} />
        <path d={ISLAND} className={m.land} />
        {d && <path d={d} className={m.route} mask="url(#rm-reveal)" />}
        {start && <circle cx={start.x} cy={start.y} r={9} className={m.origin} />}
        {label && (
          <text x={start!.x} y={labelY} textAnchor={anchor} className={m.label}>
            {label}
          </text>
        )}
        {points.slice(0, -1).map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={8} className={m.stop} data-on={progress >= (i + 1) / points.length || undefined} />
            <text x={p.x - 14} y={p.y + 6} textAnchor="end" className={m.label}>
              {DESTINATIONS[stops[i]!].shortName}
            </text>
          </g>
        ))}
        <g transform={`translate(${(last.x - 50 * 0.55).toFixed(1)} ${(last.y - 96 * 0.55).toFixed(1)}) scale(0.55)`}>
          <g className={m.pin} data-drop={(!pending && (done || local)) || undefined} data-local={local || undefined}>
            <ellipse cx={50} cy={98} rx={16} ry={5} className={m.pinShadow} />
            <path d={PIN} className={m.pinBody} />
            <circle cx={50} cy={37} r={12.5} className={m.pinDot} />
          </g>
        </g>
        <text x={last.x} y={last.y + 34} textAnchor={last.x > FRAME.x + FRAME.w * 0.75 ? "end" : "middle"} className={`${m.label} ${m.labelDest}`} data-on={(!pending && (done || local)) || undefined}>
          {stops.map((id) => DESTINATIONS[id].shortName).at(-1)}
        </text>
      </svg>
    </div>
  );
}
