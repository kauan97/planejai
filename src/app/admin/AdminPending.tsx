"use client";

import { useEffect, useState } from "react";

/** A page that never arrives (offline, a hung Worker) gives the old one back after this long. */
const GIVE_UP_MS = 20_000;

type Pending = { kind: "page"; wide: boolean; top: number } | { kind: "filter" | "form" } | null;

/** Screens with `adm-main-wide`: the skeleton keeps their width, so the content does not jump when it lands. */
const WIDE = new Set(["/admin/metricas", "/admin/jornada", "/admin/roteiros"]);

export const isWideScreen = (pathname: string): boolean => WIDE.has(pathname.replace(/\/$/, ""));

/** Links that only open something on this page, or leave the panel, get no loading state. */
export function isPanelNavigation(href: string, here: string): boolean {
  const url = new URL(href, here);
  const now = new URL(here);
  if (url.origin !== now.origin || !url.pathname.startsWith("/admin")) return false;
  return !(url.pathname === now.pathname && url.search === now.search);
}

/** A filter, a period or a pager: same screen with another query. The page stays, dimmed, instead of a skeleton. */
export function isSameScreen(href: string, here: string): boolean {
  return new URL(href, here).pathname === new URL(here).pathname;
}

/** Hands back what a tap marked as busy: on Back (bfcache) and when the page never came. */
function clearBusy() {
  document.querySelectorAll("[aria-busy='true']").forEach((el) => {
    el.removeAttribute("aria-busy");
    if (el instanceof HTMLButtonElement) el.disabled = false;
  });
}

/**
 * Tap feedback for the panel (tech lead, 25/12/2026: "às vezes tenho impressão de lentidão"). Admin links and forms
 * are plain HTML, so the next page only paints once the Worker has read D1 and GitHub. On the tap: the thin bar on
 * top, as in the itinerary tool, and, for another screen, the page swapped for a skeleton with that screen's own
 * frame (`adm-main`, `adm-card`). A filter only dims the page it is on. A form keeps the page and marks
 * its button busy (no double tap). Coming back with the Back button (bfcache) clears it.
 */
export function AdminPending() {
  const [pending, setPending] = useState<Pending>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      // The menu and the bell live in the top layer: left open, they would cover the loading page. Also on a tap on
      // the screen we are already on, which loads nothing new.
      a.closest<HTMLElement>("[popover]:popover-open")?.hidePopover();
      if (!isPanelNavigation(a.href, location.href)) return;
      if (isSameScreen(a.href, location.href)) {
        a.setAttribute("aria-busy", "true");
        return setPending({ kind: "filter" });
      }
      const top = document.querySelector(".adm-top")?.getBoundingClientRect().height ?? 0;
      setPending({ kind: "page", wide: isWideScreen(new URL(a.href).pathname), top });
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
      // The period form is a GET: a filter, like the period pills next to it.
      setPending({ kind: form.method === "get" ? "filter" : "form" });
    };
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setPending(null);
      clearBusy();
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
    if (pending.kind === "page") window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.dataset.pending = pending.kind;
    const id = window.setTimeout(() => {
      clearBusy();
      setPending(null);
    }, GIVE_UP_MS);
    return () => {
      delete document.documentElement.dataset.pending;
      window.clearTimeout(id);
    };
  }, [pending]);

  if (!pending) return null;
  return (
    <>
      <div className="adm-navbar" role="progressbar" aria-label={pending.kind === "form" ? "Enviando" : "Carregando a página"} />
      {pending.kind === "page" && (
        <div className="adm-skeleton" aria-hidden="true" style={{ top: pending.top }}>
          <div className={pending.wide ? "adm-main adm-main-wide" : "adm-main"}>
            <span className="adm-sk adm-sk-title" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="adm-card">
                <span className="adm-sk adm-sk-head" />
                <span className="adm-sk" />
                <span className="adm-sk adm-sk-short" />
                <span className="adm-sk adm-sk-block" />
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
