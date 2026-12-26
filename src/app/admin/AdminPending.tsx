"use client";

import { useEffect, useState } from "react";

/** A page that never arrives (offline, a hung Worker) gives the old one back after this long. */
const GIVE_UP_MS = 20_000;

type Pending = "page" | "form" | null;

/** Links that only open something on this page, or leave the panel, get no loading state. */
export function isPanelNavigation(href: string, here: string): boolean {
  const url = new URL(href, here);
  const now = new URL(here);
  if (url.origin !== now.origin || !url.pathname.startsWith("/admin")) return false;
  return !(url.pathname === now.pathname && url.search === now.search);
}

/**
 * Tap feedback for the panel (tech lead, 25/12/2026: "às vezes tenho impressão de lentidão"). Admin links and forms
 * are plain HTML, so the next page only paints once the Worker has read D1 and GitHub. On the tap: the thin bar on
 * top, as in the itinerary tool, and, for a link, the page swapped for a skeleton. A form keeps the page and marks
 * its button busy (no double tap). Coming back with the Back button (bfcache) clears it.
 */
export function AdminPending() {
  const [pending, setPending] = useState<Pending>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      if (isPanelNavigation(a.href, location.href)) setPending("page");
    };
    const onSubmit = (e: SubmitEvent) => {
      if (e.defaultPrevented) return;
      const form = e.target as HTMLFormElement;
      const button = e.submitter instanceof HTMLButtonElement ? e.submitter : null;
      if (button) {
        button.setAttribute("aria-busy", "true");
        // After the submit has read the button's own name/value.
        window.setTimeout(() => (button.disabled = true), 0);
      }
      form.setAttribute("aria-busy", "true");
      setPending("form");
    };
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setPending(null);
      document.querySelectorAll("[aria-busy='true']").forEach((el) => {
        el.removeAttribute("aria-busy");
        if (el instanceof HTMLButtonElement) el.disabled = false;
      });
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  useEffect(() => {
    if (!pending) return;
    if (pending === "page") window.scrollTo({ top: 0, behavior: "instant" });
    const id = window.setTimeout(() => setPending(null), GIVE_UP_MS);
    return () => window.clearTimeout(id);
  }, [pending]);

  if (!pending) return null;
  return (
    <>
      <div className="adm-navbar" role="progressbar" aria-label={pending === "form" ? "Enviando" : "Carregando a página"} />
      {pending === "page" && (
        <div className="adm-skeleton" aria-hidden="true">
          <span className="adm-sk adm-sk-title" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="adm-sk-card">
              <span className="adm-sk adm-sk-line" />
              <span className="adm-sk adm-sk-line adm-sk-short" />
              <span className="adm-sk adm-sk-block" />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
