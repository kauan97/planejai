"use client";

import { useEffect, useState } from "react";
import { toDollars, type Ptax } from "@/app/api/cambio/ptax";
import { useI18n } from "@/i18n/context";

/** One request per page view, shared by every total on the screen. */
let pending: Promise<Ptax | null> | null = null;
const loadPtax = () =>
  (pending ??= fetch("/api/cambio")
    .then((r) => (r.status === 200 ? (r.json() as Promise<Ptax>) : null))
    .catch(() => null));

/**
 * "≈ US$ 1.240 – 1.510 (dólar PTAX del 18/12)" under the total, Spanish screens only (E3, 19/12/2026). An
 * approximation with its date; the budget stays in reais. Without a rate (offline, Banco Central down) it shows nothing.
 */
export function DollarHint({ range, className }: { range: [number, number]; className?: string }) {
  const { lang, t } = useI18n();
  const [ptax, setPtax] = useState<Ptax | null>(null);
  useEffect(() => {
    if (lang !== "es") return;
    let live = true;
    loadPtax().then((p) => live && setPtax(p));
    return () => {
      live = false;
    };
  }, [lang]);
  if (lang !== "es" || !ptax) return null;
  const fmt = (n: number) => n.toLocaleString("es-AR");
  const [min, max] = range.map((r) => toDollars(r, ptax.rate)) as [number, number];
  // The value first, in body text; the source on its own smaller line (ux-critic, 19/12/2026).
  return (
    <span style={{ display: "block" }}>
      <span style={{ display: "block", fontSize: 14 }}>≈ US$ {min === max ? fmt(min) : `${fmt(min)}\u00a0– ${fmt(max)}`}</span>
      <span className={className}>{t.itinerary.dollarSource(`${ptax.date.slice(8, 10)}/${ptax.date.slice(5, 7)}`, ptax.source === "ecb")}</span>
    </span>
  );
}
