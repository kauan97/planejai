"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** One series: its name in the legend and the readout, and its slot color (validated set, admin.css --serie-*). */
export type LineSeries = { name: string; color: string; on?: boolean };
/**
 * One x position. `values[i]` belongs to series i; null = no data yet (later hours of today), the line stops there.
 * `compare`: the same position in the previous period, drawn for series 0 as a gray dashed line.
 */
export type LinePoint = { key: string; axis: string; label: string; values: (number | null)[]; compare?: number | null; partial?: boolean };

const M = { top: 22, right: 34, bottom: 26, left: 34 };
const HEIGHT = 240;

/** A round upper bound and 3–5 gridlines: 0, 2, 4, 6 or 0, 5, 10, 15, 20. */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const s = Math.max(1, step);
  const top = Math.ceil(max / s) * s;
  const out: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += s) out.push(Math.round(v * 100) / 100);
  return out;
}

/** Which x labels fit: about one every 70 px, always the first and the last. */
export function tickIndexes(n: number, width: number): number[] {
  if (n <= 1) return n ? [0] : [];
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(width / 70))));
  const out: number[] = [];
  for (let i = 0; i < n; i += every) out.push(i);
  if (out.at(-1) !== n - 1) {
    if (n - 1 - out.at(-1)! < every / 2) out.pop();
    out.push(n - 1);
  }
  return out;
}

/** End labels of the series pushed apart so two close values never overlap (min 13 px). */
export function spreadLabels(ys: { i: number; y: number }[], min = 13): Map<number, number> {
  const sorted = [...ys].sort((a, b) => a.y - b.y);
  for (let k = 1; k < sorted.length; k++) if (sorted[k]!.y - sorted[k - 1]!.y < min) sorted[k]!.y = sorted[k - 1]!.y + min;
  return new Map(sorted.map((s) => [s.i, s.y]));
}

function pathOf(xs: number[], ys: (number | null)[]): string {
  let d = "";
  let pen = false;
  ys.forEach((y, i) => {
    if (y === null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${xs[i]!.toFixed(1)},${y.toFixed(1)}`;
    pen = true;
  });
  return d;
}

/**
 * Line chart of the admin metrics: one y axis (counts), up to 3 series plus the previous period, a crosshair that
 * snaps to the nearest x and a readout line above the plot with every series at that x (touch has no hover; the
 * readout never covers the lines). Arrow keys move along the x axis. The table view lives on the page.
 */
export function LineChart({ points, series, label, compareName, unit = "" }: { points: LinePoint[]; series: LineSeries[]; label: string; compareName?: string; unit?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(680);
  const [on, setOn] = useState(() => series.map((s) => s.on !== false));
  const [showCompare, setShowCompare] = useState(true);
  const lastReal = (() => {
    for (let i = points.length - 1; i >= 0; i--) if (points[i]!.values.some((v) => v !== null)) return i;
    return points.length - 1;
  })();
  const [sel, setSel] = useState(lastReal);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setSel((s) => Math.min(s, Math.max(0, points.length - 1))), [points.length]);

  const n = points.length;
  const hasCompare = !!compareName && points.some((p) => p.compare != null);
  const visible = series.map((_, i) => on[i]);
  const all = points.flatMap((p) => [...p.values.filter((_, i) => visible[i]), ...(hasCompare && showCompare && visible[0] ? [p.compare] : [])]).filter((v): v is number => v != null);
  const ticks = niceTicks(Math.max(0, ...all));
  const top = ticks.at(-1)!;
  const w = width - M.left - M.right;
  const h = HEIGHT - M.top - M.bottom;
  const xs = points.map((_, i) => M.left + (n === 1 ? w / 2 : (i * w) / (n - 1)));
  const y = (v: number) => M.top + h - (v / top) * h;
  const dots = n <= 31;
  const cur = points[sel];
  const fmt = (v: number | null | undefined) => (v == null ? "–" : `${v.toLocaleString("pt-BR")}${unit}`);

  const pick = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !n) return;
    const x = clientX - r.left;
    let best = 0;
    xs.forEach((px, i) => {
      if (Math.abs(px - x) < Math.abs(xs[best]! - x)) best = i;
    });
    setSel(best);
  };
  const onKey = (e: KeyboardEvent) => {
    const next = e.key === "ArrowLeft" ? sel - 1 : e.key === "ArrowRight" ? sel + 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    setSel(Math.max(0, Math.min(n - 1, next)));
  };
  const toggle = (i: number) => setOn((o) => (o.filter(Boolean).length === 1 && o[i] ? o : o.map((v, k) => (k === i ? !v : v))));

  // End labels: the last real value of each visible series, next to the line end.
  const ends = series
    .map((_, i) => {
      if (!visible[i]) return null;
      let k = n - 1;
      while (k >= 0 && points[k]!.values[i] == null) k--;
      return k < 0 ? null : { i, k, v: points[k]!.values[i]!, y: y(points[k]!.values[i]!) };
    })
    .filter((e): e is { i: number; k: number; v: number; y: number } => e !== null);
  const endY = spreadLabels(ends.map((e) => ({ i: e.i, y: e.y })));
  const peak = (() => {
    if (!visible[0]) return null;
    let best = -1;
    points.forEach((p, i) => {
      const v = p.values[0];
      if (v != null && v > 0 && (best < 0 || v > points[best]!.values[0]!)) best = i;
    });
    return best >= 0 && best !== ends.find((e) => e.i === 0)?.k ? best : null;
  })();
  const ticksX = tickIndexes(n, w);

  return (
    <div className="adm-line">
      {/* The legend is the readout: each key shows its value at the selected x and turns its line on or off. */}
      <p className="adm-readout">
        {cur ? (
          <>
            <strong>{cur.label}</strong>
            {cur.partial && <span className="adm-meta"> (parcial)</span>}
          </>
        ) : (
          " "
        )}
      </p>
      <p className="adm-sr" aria-live="polite">
        {cur
          ? `${cur.label}: ${series
              .map((s, i) => (visible[i] ? `${s.name} ${fmt(cur.values[i])}` : null))
              .filter(Boolean)
              .join(", ")}${hasCompare && showCompare && visible[0] ? `, ${compareName} ${fmt(cur.compare)}` : ""}`
          : ""}
      </p>
      <ul className="adm-line-legend">
        {series.map((s, i) => (
          <li key={s.name}>
            <button type="button" aria-pressed={on[i]} onClick={() => toggle(i)}>
              <span className="adm-line-key" style={{ background: s.color }} aria-hidden /> {s.name}
              {on[i] && <b>{fmt(cur?.values[i])}</b>}
            </button>
          </li>
        ))}
        {hasCompare && (
          <li>
            <button type="button" aria-pressed={showCompare} onClick={() => setShowCompare((v) => !v)}>
              <span className="adm-line-key" data-dash aria-hidden /> {compareName}
              {showCompare && visible[0] && <b>{fmt(cur?.compare)}</b>}
            </button>
          </li>
        )}
      </ul>
      <div
        ref={box}
        className="adm-line-plot"
        role="group"
        aria-label={`${label} Use as setas para percorrer.`}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerMove={(e: PointerEvent) => pick(e.clientX)}
        onPointerDown={(e: PointerEvent) => pick(e.clientX)}
      >
        <svg width={width} height={HEIGHT} aria-hidden>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? "adm-line-base" : "adm-line-grid"} />
              <text x={M.left - 6} y={y(t) + 4} textAnchor="end" className="adm-line-tick">
                {t.toLocaleString("pt-BR")}
              </text>
            </g>
          ))}
          {ticksX.map((i) => (
            <text key={points[i]!.key} x={xs[i]} y={HEIGHT - 8} textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"} className="adm-line-tick">
              {points[i]!.axis}
            </text>
          ))}
          {cur && <line x1={xs[sel]} x2={xs[sel]} y1={M.top - 6} y2={M.top + h} className="adm-line-cross" />}
          {hasCompare && showCompare && visible[0] && (
            <path
              d={pathOf(
                xs,
                points.map((p) => (p.compare == null ? null : y(p.compare))),
              )}
              className="adm-line-compare"
            />
          )}
          {visible[0] &&
            (() => {
              const ys = points.map((p) => (p.values[0] == null ? null : y(p.values[0])));
              const first = ys.findIndex((v) => v !== null);
              const last = ends.find((e) => e.i === 0)?.k ?? -1;
              if (first < 0 || last <= first) return null;
              return (
                <path
                  d={`${pathOf(xs.slice(first, last + 1), ys.slice(first, last + 1))}L${xs[last]!.toFixed(1)},${(M.top + h).toFixed(1)}L${xs[first]!.toFixed(1)},${(M.top + h).toFixed(1)}Z`}
                  fill={series[0]!.color}
                  className="adm-line-area"
                />
              );
            })()}
          {series.map((s, i) => {
            if (!visible[i]) return null;
            const ys = points.map((p) => (p.values[i] == null ? null : y(p.values[i]!)));
            const partial = points.at(-1)?.partial && ys.at(-1) != null && n > 1;
            const solid = partial ? [...ys.slice(0, -1), null] : ys;
            return (
              <g key={s.name}>
                <path d={pathOf(xs, solid)} stroke={s.color} className="adm-line-path" />
                {/* The running hour or today is still filling: a faint dashed link and a hollow marker, so it never reads as a drop. */}
                {partial && <path d={pathOf(xs.slice(-2), ys.slice(-2))} stroke={s.color} className="adm-line-path adm-line-partial" strokeDasharray="3 5" />}
                {partial && sel !== n - 1 && <circle cx={xs[n - 1]} cy={ys[n - 1]!} r={4} stroke={s.color} className="adm-line-hollow" />}
                {dots && ys.map((v, k) => (v === null || k === sel || (partial && k === n - 1) ? null : <circle key={k} cx={xs[k]} cy={v} r={2.5} fill={s.color} className="adm-line-dot" />))}
                {ys[sel] != null && <circle cx={xs[sel]} cy={ys[sel]!} r={5} fill={s.color} className="adm-line-sel" />}
              </g>
            );
          })}
          {peak !== null && points[peak]!.values[0] != null && (
            <text x={xs[peak]} y={y(points[peak]!.values[0]!) - 9} textAnchor="middle" className="adm-line-label">
              {points[peak]!.values[0]!.toLocaleString("pt-BR")}
            </text>
          )}
          {ends.map((e) => (
            <text key={e.i} x={xs[e.k]! + 8} y={(endY.get(e.i) ?? e.y) + 4} className="adm-line-label">
              {e.v.toLocaleString("pt-BR")}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
