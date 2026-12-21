"use client";

import { useState } from "react";

export type Bar = { key: string; axis: string; roteiro: number; kept: number; readout: string; partial?: boolean };

/**
 * Bar chart of itineraries (each trip once) with the part that became a PDF or share at the base. The numbers of the
 * selected bar sit on a fixed line above the bars (touch has no hover, and a floating tip covered the legend); the
 * last bar starts selected. Axis labels: first, the peak and the last bar.
 */
export function Bars({ bars, label }: { bars: Bar[]; label: string }) {
  const [sel, setSel] = useState(bars.length - 1);
  const max = Math.max(1, ...bars.map((b) => b.roteiro));
  const peak = bars.findIndex((b) => b.roteiro === max && b.roteiro > 0);
  const last = bars.length - 1;
  const current = bars[sel] ?? bars[last];
  return (
    <div className="adm-dchart">
      <p className="adm-readout" aria-live="polite">
        {current?.readout}
      </p>
      <div className="adm-chart adm-chart-daily" role="group" aria-label={label}>
        {bars.map((b, i) => (
          <button
            key={b.key}
            type="button"
            className="adm-col"
            aria-label={b.readout}
            aria-pressed={i === sel}
            data-partial={b.partial || undefined}
            onMouseEnter={() => setSel(i)}
            onFocus={() => setSel(i)}
            onClick={() => setSel(i)}
          >
            <span className="adm-dbar" style={{ height: b.roteiro ? `${(b.roteiro / max) * 100}%` : "2px", flex: "none" }} data-zero={b.roteiro === 0 || undefined}>
              {b.kept > 0 && <span className="adm-dbar-kept" style={{ height: `${(b.kept / b.roteiro) * 100}%` }} />}
            </span>
            {(i === last || i === peak) && b.roteiro > 0 && (
              <span className="adm-dbar-label" aria-hidden style={{ bottom: `calc(${(b.roteiro / max) * 100}% + 2px)` }}>
                {b.roteiro}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="adm-chart-axis adm-chart-ticks" aria-hidden>
        {bars.map((b, i) => (
          <span key={b.key}>{i === 0 || i === last || (i === peak && peak > 1 && peak < last - 1) ? b.axis : ""}</span>
        ))}
      </div>
    </div>
  );
}
