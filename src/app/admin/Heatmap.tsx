"use client";

import { useState } from "react";

const DAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const FULL = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Sequential, one hue (the brand blue), light → dark; 0 is the surface tint. */
export function heatColor(n: number, max: number): string {
  if (n <= 0 || max <= 0) return "var(--heat-0)";
  const step = Math.min(4, Math.max(1, Math.ceil((n / max) * 4)));
  return `var(--heat-${step})`;
}

/**
 * Itineraries per Brasília weekday × hour: when people plan (and when a post should go out). The readout above the
 * grid says the hovered or tapped cell; the busiest cell starts selected. Monday first, like a calendar here.
 */
export function Heatmap({ heat }: { heat: number[][] }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const max = Math.max(0, ...heat.flat());
  const start = (() => {
    for (const d of order) for (let h = 0; h < 24; h++) if (heat[d]![h] === max && max > 0) return { d, h };
    return null;
  })();
  const [sel, setSel] = useState(start);
  const total = heat.flat().reduce((a, b) => a + b, 0);
  const plural = (v: number) => `${v} roteiro${v === 1 ? "" : "s"}`;
  return (
    <div className="adm-heat-wrap">
      <p className="adm-readout" aria-live="polite">
        {sel ? (
          <>
            <strong>
              {FULL[sel.d]}, {sel.h}h–{sel.h + 1}h
            </strong>{" "}
            {plural(heat[sel.d]![sel.h]!)}
            {start && sel.d === start.d && sel.h === start.h ? <span className="adm-meta"> · o horário mais forte</span> : null}
          </>
        ) : (
          "Sem roteiros no período."
        )}
      </p>
      <div className="adm-heat" role="img" aria-label={`Roteiros por dia da semana e hora, ${plural(total)} no período. A tabela por hora está abaixo.`} onPointerLeave={() => setSel(start)}>
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="adm-heat-h" aria-hidden>
            {h % 3 === 0 ? h : ""}
          </span>
        ))}
        {order.map((d) => (
          <div key={d} className="adm-heat-row">
            <span className="adm-heat-d">{DAYS[d]}</span>
            {heat[d]!.map((n, h) => (
              <span
                key={h}
                className="adm-heat-cell"
                data-sel={sel?.d === d && sel.h === h ? "" : undefined}
                style={{ background: heatColor(n, max) }}
                onPointerEnter={() => setSel({ d, h })}
                onPointerDown={() => setSel({ d, h })}
              />
            ))}
          </div>
        ))}
      </div>
      <ul className="adm-heat-scale" aria-hidden>
        <li>menos</li>
        {[0, 1, 2, 3, 4].map((s) => (
          <li key={s}>
            <span style={{ background: `var(--heat-${s})` }} />
          </li>
        ))}
        <li>mais</li>
      </ul>
    </div>
  );
}
