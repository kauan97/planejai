"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Re-reads the page from D1 every `seconds` while the tab is visible, and right away when it comes back into view.
 * `live={false}` (23/12/2026): a long or past period is read once, with an "Atualizar" button. Each read of Métricas
 * scans the period's trips about 25 times, and D1's free plan reads 5 million rows a day: only the periods that are
 * still happening (ending today, up to 7 days) refresh on their own.
 */
export function AutoRefresh({ seconds = 30, live = true }: { seconds?: number; live?: boolean }) {
  const router = useRouter();
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    if (!live) return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      setAt(new Date());
    };
    const timer = window.setInterval(refresh, seconds * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, seconds, live]);
  const time = at.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  if (!live) {
    return (
      <p className="adm-live" data-off aria-live="off">
        Atualizado às <time suppressHydrationWarning>{time}</time> ·{" "}
        <button
          type="button"
          className="adm-link"
          onClick={() => {
            router.refresh();
            setAt(new Date());
          }}
        >
          Atualizar
        </button>{" "}
        <span className="adm-meta">(ao vivo só em períodos de até 7 dias que terminam hoje)</span>
      </p>
    );
  }
  return (
    <p className="adm-live" aria-live="off">
      <span aria-hidden>●</span> Ao vivo · atualizado às{" "}
      {/* The server and the browser render a few seconds apart: the clock alone may differ (no tree rebuild). */}
      <time suppressHydrationWarning>{time}</time>, a cada {seconds} s
    </p>
  );
}
