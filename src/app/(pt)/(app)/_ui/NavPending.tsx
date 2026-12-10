"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import s from "../prototipo.module.css";

/** Content routes (guides, hubs, institutional pages): a click there shows the article skeleton. */
const CONTENT_PATH = /^\/(es\/)?(destinos|sobre|privacidade|termos)(\/|$)/;
/** A navigation that never lands (offline, an error page) gives the old page back after this long. */
const GIVE_UP_MS = 15_000;

type Pending = { kind: "content" | "other"; from: string } | null;

/**
 * Feedback on the tap, before the next page arrives (tech lead, 10/12/2026: on a slow connection a guide link
 * took ~1 s to react). Next shows nothing until the page's data is in when the prefetch did not finish, so this
 * listens to clicks on internal links: a guide or hub swaps the page for its skeleton at once; any other page
 * gets only the thin bar on top (the app screens have their own loading states). It clears when the route
 * changes. Children stay mounted (only hidden), so a navigation that never lands restores the page as it was.
 */
export function NavPending({ children, label }: { children: ReactNode; label: string }) {
  const pathname = usePathname();
  const [pending, setPending] = useState<Pending>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      // Next's <Link> prevents the default and routes on the client; a plain link reloads the page (the browser's
      // own spinner is the feedback there).
      if (!e.defaultPrevented) return;
      setPending({ kind: CONTENT_PATH.test(url.pathname) ? "content" : "other", from: location.pathname });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Landed (or went somewhere else, like Back): the new page replaces the skeleton.
  useEffect(() => setPending(null), [pathname]);

  useEffect(() => {
    if (!pending) return;
    if (pending.kind === "content") window.scrollTo({ top: 0, behavior: "instant" });
    const id = window.setTimeout(() => setPending(null), GIVE_UP_MS);
    return () => window.clearTimeout(id);
  }, [pending]);

  const skeleton = pending?.kind === "content";
  return (
    <>
      {pending && <div className={s.navBar} role="progressbar" aria-label={label} />}
      <div style={{ display: skeleton ? "none" : "contents" }}>{children}</div>
      {skeleton && <GuideSkeleton label={label} />}
    </>
  );
}

/** The shape of a guide (crumbs, title, line, cover, paragraphs), fixed heights so nothing jumps when it arrives. */
function GuideSkeleton({ label }: { label: string }) {
  const line = (w: string, h = 16) => <span className={s.skeletonBlock} style={{ width: w, height: h, borderRadius: 8 }} />;
  return (
    <div className={`${s.guideMain} ${s.navSkeleton}`} aria-busy="true" aria-live="polite">
      <span className={s.srOnly}>{label}</span>
      {line("45%", 14)}
      <div className={s.skeleton}>
        {line("92%", 30)}
        {line("70%", 30)}
      </div>
      {line("55%", 14)}
      <span className={s.skeletonBlock} style={{ aspectRatio: "16 / 9", width: "100%" }} />
      <div className={s.skeleton}>
        {line("100%")}
        {line("96%")}
        {line("98%")}
        {line("80%")}
      </div>
      <div className={s.skeleton}>
        {line("40%", 22)}
        {line("100%")}
        {line("94%")}
        {line("60%")}
      </div>
    </div>
  );
}
