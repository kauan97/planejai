"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Re-reads the page from D1 every `seconds` while the tab is visible, and when it comes back into view after that long
 * away; "Atualizar" reads right now. Each read of Métricas scans the period's trips about 25 times, and D1's free plan
 * reads 5 million rows a day: hence 2 minutes (it was 30 s until 26/12/2026) and `live={false}` for a long or past
 * period, which is read once (only periods ending today, up to 7 days, refresh on their own).
 */
export function AutoRefresh({ seconds = 120, live = true }: { seconds?: number; live?: boolean }) {
  const router = useRouter();
  const [at, setAt] = useState(() => new Date());
  const last = useRef(at.getTime());
  const refresh = useCallback(() => {
    last.current = Date.now();
    router.refresh();
    setAt(new Date());
  }, [router]);
  useEffect(() => {
    if (!live) return;
    const every = seconds * 1000;
    const tick = () => document.visibilityState === "visible" && refresh();
    const back = () => Date.now() - last.current >= every && tick();
    const timer = window.setInterval(tick, every);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [refresh, seconds, live]);
  const time = at.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const button = (
    <button type="button" className="adm-link" onClick={refresh}>
      Atualizar
    </button>
  );
  if (!live) {
    return (
      <p className="adm-live" data-off aria-live="off">
        Atualizado às <time suppressHydrationWarning>{time}</time> · {button}{" "}
        <span className="adm-meta">(ao vivo só em períodos de até 7 dias que terminam hoje)</span>
      </p>
    );
  }
  return (
    <p className="adm-live" aria-live="off">
      <span aria-hidden>●</span> Ao vivo · atualizado às{" "}
      {/* The server and the browser render a few seconds apart: the clock alone may differ (no tree rebuild). */}
      <time suppressHydrationWarning>{time}</time>, a cada {seconds % 60 ? `${seconds} s` : `${seconds / 60} min`} · {button}
    </p>
  );
}
