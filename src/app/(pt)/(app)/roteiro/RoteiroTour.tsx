"use client";

/**
 * First-visit tour of the itinerary as a spotlight (tech lead, 07/12/2026): the page goes dark and a light ring
 * moves over each part while the owl explains it in a speech balloon. Two lengths (tech lead, 27/12/2026: 6 of 10
 * skipped the long one): by itself on the first itinerary, three steps (Trocar, Personalizar, Baixar PDF); from
 * "Ajuda", the whole screen (Personalizar, Resumo, Mapa, the first stop, its "Trocar" and "Editar" with the menu
 * open, Baixar PDF and "Reservar sua viagem"). The last step gets an orange ring.
 *
 * Targets are marked in ItineraryView with `data-tour` (plus #personalizar-botao); a step whose target is missing or
 * hidden (no booking list on a shared link…) is skipped and the count follows. The overlay blocks every tap on the
 * page (the target included): the balloon is the only thing to press. Seen once per device, marked when finished or
 * skipped; reopened from "Ajuda".
 */
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useI18n } from "@/i18n/context";
import { Mascot } from "../_ui/Mascot";
import { TOUR_PIN_EVENT } from "./TripMap";
import { arrivedWithPass } from "../_ui/track";
import s from "../toolStyles";

export const TOUR_KEY = "planejai:tour-roteiro";
/** The owl's "Personalizar" balloon: the tour explains the same, so going to its last step counts as seeing it.
 *  Skipping does not (27/12/2026: 6 of 10 skipped it and never heard of Personalizar). */
const TIP_KEY = "planejai:dica-personalizar";
/** Opens (detail true) or closes (false) the "Editar" menu of the tour's stop; StopMenu listens. */
/** Fired when the tour ends: the booking card shines (ItineraryView). */
export const BOOK_SHINE_EVENT = "planejai:book-shine";
export const TOUR_MENU_EVENT = "planejai:tour-menu";

/** First visit: what most people need, nothing else. */
export const FIRST_STEPS = ["swap", "personalize", "pdf"] as const;
/** From "Ajuda": the whole screen. */
export const FULL_STEPS = [
  "personalize",
  "summary",
  "map",
  "stop",
  "menu",
  "pdf",
  "book",
] as const;
export type TourStep = (typeof FIRST_STEPS | typeof FULL_STEPS)[number];

export const tourSeen = () => {
  try {
    return localStorage.getItem(TOUR_KEY) !== null;
  } catch {
    return true; // storage blocked: never nag
  }
};
const markSeen = (completed = false) => {
  try {
    localStorage.setItem(TOUR_KEY, "1");
    if (completed) localStorage.setItem(TIP_KEY, "1");
  } catch {}
};

/** Opens the tour by itself on the first itinerary of this device (not on a shared, view-only link). */
export function useFirstTour(
  enabled: boolean,
  /** Something else took over the screen meanwhile (Personalizar open): the tour waits for the next itinerary. */
  isBusy: () => boolean = () => false,
): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // From "Abrir no Chrome" the PDF bar is on top (Actions): the tour waits for the next itinerary.
    if (!enabled || tourSeen() || arrivedWithPass()) return;
    const startY = window.scrollY;
    const timer = window.setTimeout(() => {
      if (Math.abs(window.scrollY - startY) > 80) return; // already reading: try again on the next itinerary
      if (isBusy()) return;
      setOpen(true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return [open, setOpen];
}

const PHONE = "(max-width: 759px)";
const isPhone = () => window.matchMedia(PHONE).matches;
const visible = (el: Element | null | undefined): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return (
    r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"
  );
};
/** The element a step lights up: the first visible match. */
function targetOf(step: TourStep): HTMLElement | null {
  const list =
    step === "personalize"
      ? [document.getElementById("personalizar-botao")]
      : [...document.querySelectorAll(`[data-tour="${step}"]`)];
  return list.find(visible) ?? null;
}

/** `shape`: on the menu step, the light's outline (a tab over the buttons, then the menu), as an SVG path. */
type Box = { x: number; y: number; w: number; h: number; shape?: string };

/**
 * Menu step (tech lead, 08/12/2026): one box around the buttons and the menu also lit the stop's text in the corner,
 * mixed with the menu. The light becomes a tab (Trocar + Editar) sitting on the menu: one outline, no corner.
 */
function tabShape(buttons: DOMRect, menu: DOMRect, pad: number): string | undefined {
  if (menu.top < buttons.bottom - 2) return undefined; // the menu opened above or over the buttons: plain box
  const tL = Math.round(buttons.left - pad), tR = Math.round(buttons.right + pad), tT = Math.round(buttons.top - pad);
  const tB = Math.round(buttons.bottom + pad);
  const mL = Math.round(menu.left - pad), mR = Math.round(menu.right + pad), mT = Math.round(menu.top - pad), mB = Math.round(menu.bottom + pad);
  // Apart (the menu placed lower to fit the window): two lights, never the text between them.
  if (mT > tB) return `M${tL} ${tT}H${tR}V${tB}H${tL}Z M${mL} ${mT}H${mR}V${mB}H${mL}Z`;
  const join = Math.round((buttons.bottom + menu.top) / 2);
  return `M${tL} ${tT}H${tR}V${join}H${mR}V${mB}H${mL}V${join}H${tL}Z`;
}
/** The step's target is on the page (maybe folded on a phone until onPrepare opens it). */
const present = (step: TourStep) =>
  (step === "personalize"
    ? document.getElementById("personalizar-botao")
    : document.querySelector(`[data-tour="${step}"]`)) !== null;

/** The lit box: the target (and on the menu step, the open menu), padded, kept inside the window and off the balloon. */
function measure(step: TourStep, el: HTMLElement, reserveBottom: number): Box {
  const r = el.getBoundingClientRect();
  let { left, top, right, bottom } = r;
  if (step === "menu") {
    // Phones: the menu sits above the dim layer, so it must stop above the owl on top of the balloon, or the owl
    // ends up behind it (tech lead, 08/12/2026). Measured, not a fixed guess: the menu scrolls inside.
    const open = document.querySelector<HTMLElement>("[data-tour-menu]");
    if (open && reserveBottom > 0) {
      const room = window.innerHeight - reserveBottom - 8 - open.getBoundingClientRect().top;
      open.style.maxHeight = `${Math.max(160, Math.round(room))}px`;
    }
    // Trocar and Editar are one step (tech lead, 07/12/2026): light both buttons and the open menu.
    for (const extra of [
      document.querySelector<HTMLElement>('[data-tour="swap"]'),
      document.querySelector<HTMLElement>("[data-tour-menu]"),
    ]) {
      if (!visible(extra)) continue;
      const m = extra.getBoundingClientRect();
      left = Math.min(left, m.left);
      top = Math.min(top, m.top);
      right = Math.max(right, m.right);
      bottom = Math.max(bottom, m.bottom);
    }
  }
  // The stop: a little more light below, for its distance and time line (tech lead, 07/12/2026).
  // Down to the end of the time/distance line under it, never into the next stop (ux-critic, 07/12/2026).
  if (step === "stop") {
    const next = el
      .closest('[class*="timelineItem"]')
      ?.nextElementSibling?.querySelector<HTMLElement>('[class*="connector"]');
    bottom = visible(next)
      ? next.getBoundingClientRect().bottom - 2
      : bottom + 12;
  }
  const pad = isPhone() ? 6 : 8;
  let shape: string | undefined;
  if (step === "menu") {
    const swap = document.querySelector<HTMLElement>('[data-tour="swap"]');
    const menu = document.querySelector<HTMLElement>("[data-tour-menu]");
    if (visible(menu)) {
      const a = r;
      const b = visible(swap) ? swap.getBoundingClientRect() : a;
      const buttons = new DOMRect(Math.min(a.left, b.left), Math.min(a.top, b.top), Math.max(a.right, b.right) - Math.min(a.left, b.left), Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top));
      shape = tabShape(buttons, menu.getBoundingClientRect(), pad);
    }
  }
  const x = Math.max(4, left - pad);
  const y = Math.max(4, top - pad);
  const w = Math.min(window.innerWidth - 4, right + pad) - x;
  // A target taller than the window (Resumo open, the map column) is cut where the balloon starts.
  const h = Math.min(bottom + pad, window.innerHeight - reserveBottom - 4) - y;
  return { x, y, w, h: Math.max(24, h), shape };
}

/** Scrolls so the target sits in the free part of the window (below the app bar, above a phone balloon); resolves when done. */
function bringIntoView(
  el: HTMLElement,
  reserveBottom: number,
  extraBelow = 0,
): Promise<void> {
  const r = el.getBoundingClientRect();
  const freeTop = 72;
  const free = window.innerHeight - reserveBottom - 16 - freeTop;
  const height = r.height + extraBelow;
  const want = height > free ? freeTop + 8 : freeTop + (free - height) / 2;
  const delta = r.top - want;
  if (Math.abs(delta) < 8) return Promise.resolve();
  // A long way (Resumo at the bottom of a desktop page) jumps: a smooth glide over the whole itinerary takes
  // more than a second and the light would chase it.
  const reduce =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    Math.abs(delta) > window.innerHeight * 1.2;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener("scrollend", finish);
      resolve();
    };
    window.addEventListener("scrollend", finish, { once: true });
    window.setTimeout(finish, reduce ? 80 : 650); // Safari has no scrollend
    window.scrollBy({ top: delta, behavior: reduce ? "auto" : "smooth" });
  });
}

export type BookKind = "hospedagem" | "voo" | "onibus" | "carro" | "esim";

type Place = {
  side: "below" | "above" | "left" | "right" | "sheet-top" | "sheet-bottom";
  top?: number;
  left?: number;
};

export function RoteiroTour({
  open,
  full,
  onClose,
  onPrepare,
  partner,
  bookKinds,
}: {
  open: boolean;
  /** Opened from "Ajuda": every step, not only the first visit's three. */
  full: boolean;
  onClose: () => void;
  /** Called before a step is measured (on phones: open the stop's day). */
  onPrepare: (step: TourStep) => void;
  /** A partner link in the itinerary: the last step says reserving through it keeps the app free (the CDC/CONAR line). */
  partner: boolean;
  /** What this itinerary has to book, in the list's order: the last step names only these. */
  bookKinds: readonly BookKind[];
}) {
  const { t } = useI18n();
  const T = t.tour;
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [phone, setPhone] = useState(false);
  const [place, setPlace] = useState<Place>({ side: "sheet-bottom" });
  const balloon = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const run = useRef(0);
  const titleId = useId();
  const bodyId = useId();

  const step = steps[index];
  const last = index === steps.length - 1;
  /** Room the phone balloon takes at the bottom (the lit box stops above it). On the PDF step it goes to the top. */
  const reserve = (current: TourStep) =>
    isPhone() && current !== "pdf" ? (balloon.current?.offsetHeight ?? 230) + 20 : 0;

  // Open: the steps that have a target now. Closing always folds the tour's menu back.
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    setPhone(isPhone());
    // Phones: the map is behind a "Mapa" button, so its step is left out (tech lead, 07/12/2026).
    setSteps(
      (full ? FULL_STEPS : FIRST_STEPS).filter((id) => present(id) && !(id === "map" && isPhone())),
    );
    // Seen as soon as it shows: closing the app halfway must not bring it back on the next itinerary.
    markSeen();
    setIndex(0);
    setBox(null);
    // Starts hidden in the middle (wide screens) and glides to its first place, like the light.
    setPlace(isPhone() ? { side: "sheet-bottom" } : { side: "below", top: window.innerHeight / 2 - 115, left: window.innerWidth / 2 - 200 });
    return () => {
      window.dispatchEvent(new CustomEvent(TOUR_MENU_EVENT, { detail: false }));
      window.dispatchEvent(new CustomEvent(TOUR_PIN_EVENT, { detail: false }));
      delete document.documentElement.dataset.tourStep;
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The balloon beside the lit box: a sheet on phones; below, above or to the left of it on wider screens. */
  const placeBalloon = useCallback((b: Box, current: TourStep) => {
    const bh = balloon.current?.offsetHeight ?? 230;
    const bw = balloon.current?.offsetWidth ?? 380;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    if (isPhone()) {
      // Bottom sheet, unless the target sits low and there is room above it.
      setPlace(
        b.y + b.h > vh - bh - 24 && b.y > bh + 32
          ? { side: "sheet-top" }
          : { side: "sheet-bottom" },
      );
      return;
    }
    const centered = Math.max(
      16,
      Math.min(b.x + b.w / 2 - bw / 2, vw - bw - 16),
    );
    // The stop: to its right, over the map (not the target), so the day's header above stays in view.
    if (current === "stop" && b.x + b.w + 24 + bw <= vw - 16)
      setPlace({
        side: "right",
        top: Math.max(16, Math.min(b.y + 24, vh - bh - 16)),
        left: b.x + b.w + 24,
      });
    // The menu: the owl and her balloon to the left of the light (tech lead, 07/12/2026).
    else if (current === "menu" && b.x - bw - 24 >= 16)
      setPlace({
        side: "left",
        top: Math.max(16, Math.min(b.y, vh - bh - 16)),
        left: b.x - bw - 24,
      });
    // Left column (trip card, booking list): beside it, so the balloon never hides what comes next. Not
    // Personalizar: beside it is "Ajuda", which the last step points to.
    else if (current !== "personalize" && b.x + b.w / 2 < vw * 0.4 && b.x + b.w + 24 + bw <= vw - 16)
      setPlace({
        side: "right",
        top: Math.max(16, Math.min(b.y + 24, vh - bh - 16)),
        left: b.x + b.w + 24,
      });
    else if (b.h > vh * 0.55 || b.x > vw * 0.55)
      setPlace({
        side: "left",
        top: Math.max(16, Math.min(b.y + 24, vh - bh - 16)),
        left: Math.max(16, b.x - bw - 24),
      });
    else if (b.y + b.h + 20 + bh <= vh - 16)
      setPlace({ side: "below", top: b.y + b.h + 20, left: centered });
    else
      setPlace({
        side: "above",
        top: Math.max(16, b.y - bh - 20),
        left: centered,
      });
  }, []);

  const light = useCallback(
    (current: TourStep) => {
      const el = targetOf(current);
      if (!el) return;
      const b = measure(current, el, reserve(current));
      setBox(b);
      placeBalloon(b, current);
    },
    [placeBalloon], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Each step: prepare, bring the target into view, open the menu on its step, then move the light there.
  useLayoutEffect(() => {
    if (!open || !step) return;
    const id = ++run.current;
    window.dispatchEvent(new CustomEvent(TOUR_MENU_EVENT, { detail: false }));
    window.dispatchEvent(new CustomEvent(TOUR_PIN_EVENT, { detail: false }));
    // TripMap reads it: a pin tapped during the tour opens its popup without moving the page.
    document.documentElement.dataset.tourStep = step;
    onPrepare(step);
    // Two frames: the day opened by onPrepare is laid out before the target is looked up.
    const frames = new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    void frames
      .then(() => {
        if (id !== run.current) return Promise.reject(new Error("stale"));
        const el = targetOf(step);
        if (!el) {
          // Not visible after all: skip it (the count already left room only for present targets).
          setSteps((list) => list.filter((x) => x !== step));
          return Promise.reject(new Error("skip"));
        }
        // The PDF bar is always on screen: nothing to scroll.
        if (step === "pdf") return;
        // Inside a scrolling column (the sticky left column on desktop holds "Reservar sua viagem"): bring it
        // into that column's view first.
        for (
          let p = el.parentElement;
          p && p !== document.body;
          p = p.parentElement
        ) {
          if (
            p.scrollHeight > p.clientHeight + 4 &&
            /auto|scroll/.test(getComputedStyle(p).overflowY)
          ) {
            const pr = p.getBoundingClientRect();
            const er = el.getBoundingClientRect();
            if (er.top < pr.top || er.bottom > pr.bottom)
              p.scrollTop += er.top - pr.top - 8;
            break;
          }
        }
        // The menu opens below its button: leave room for it in the scroll.
        return bringIntoView(
          el,
          reserve(step),
          step === "menu" ? Math.min(540, window.innerHeight * 0.6) : 0,
        );
      })
      .then(() => {
        if (id !== run.current) return;
        if (step === "menu")
          window.dispatchEvent(
            new CustomEvent(TOUR_MENU_EVENT, { detail: true }),
          );
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (id !== run.current) return;
            light(step);
            heading.current?.focus({ preventScroll: true });
            // The map: the first pin pulses, inviting a tap (the light lets taps through there).
            if (step === "map")
              window.dispatchEvent(
                new CustomEvent(TOUR_PIN_EVENT, { detail: true }),
              );
            // The menu pops in (scale 0.6 → 1): light it again once it has its real size.
            // The menu pops in (scale) and then places itself: light again until it has settled.
            if (step === "menu")
              for (const ms of [260, 520, 900])
                window.setTimeout(() => {
                  if (id === run.current) light(step);
                }, ms);
          }),
        );
      })
      .catch(() => {});
  }, [open, step]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tour drives the scroll. A user scroll would slide the page under the light and leave the fixed
  // "Editar" menu behind its button, so wheel, touch and scroll keys are swallowed while it is open.
  // Exceptions: the lit map (zoom and pan are part of the step) and the menu when it scrolls itself.
  useEffect(() => {
    if (!open) return;
    const mayScroll = (t: EventTarget | null) => {
      if (!(t instanceof Element)) return false;
      const menu = t.closest<HTMLElement>("[data-tour-menu]");
      if (menu) return menu.scrollHeight > menu.clientHeight + 1;
      return (
        document.documentElement.dataset.tourStep === "map" &&
        !!t.closest('[data-tour="map"]')
      );
    };
    const block = (e: Event) => {
      if (!mayScroll(e.target)) e.preventDefault();
    };
    const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
    const keys = (e: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(e.key)) return;
      const t = e.target;
      if (t instanceof HTMLElement && t.closest("button, a, input, textarea, select, [data-tour-menu]")) return;
      e.preventDefault();
    };
    window.addEventListener("wheel", block, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
      window.removeEventListener("keydown", keys);
    };
  }, [open]);

  // Keep the light on its target when the page moves under it (rotation, the map or the day's weather line
  // loading late: a line added above moves the target without resizing it, so the page's own height is watched too).
  useEffect(() => {
    if (!open || !step) return;
    let frame = 0;
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => light(step));
    };
    window.addEventListener("scroll", again, { passive: true });
    window.addEventListener("resize", again);
    const el = targetOf(step);
    const ro = new ResizeObserver(again);
    if (el) ro.observe(el);
    ro.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", again);
      window.removeEventListener("resize", again);
      ro.disconnect();
    };
  }, [open, step, light]);

  const finish = useCallback(
    (toBooking: boolean, completed = false) => {
      run.current++;
      markSeen(completed);
      window.dispatchEvent(new CustomEvent(TOUR_MENU_EVENT, { detail: false }));
      onClose();
      // "Reservar sua viagem" winks once the page is back at the top (ItineraryView BookChecklist).
      window.dispatchEvent(new Event(BOOK_SHINE_EVENT));
      // Back to the top of the itinerary (tech lead, 07/12/2026); on wide screens the booking list is right there.
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
      const head =
        toBooking && !isPhone()
          ? document.getElementById("reservar-titulo")
          : null;
      if (head) {
        head.tabIndex = -1;
        head.focus({ preventScroll: true });
      } else opener.current?.focus({ preventScroll: true });
    },
    [onClose],
  );
  // The lit "Baixar PDF" works: tapping it closes the tour (as completed) and the button does its job.
  useEffect(() => {
    if (!open || step !== "pdf") return;
    const el = targetOf("pdf");
    const used = () => {
      run.current++;
      markSeen(true);
      onClose();
    };
    el?.addEventListener("click", used);
    return () => el?.removeEventListener("click", used);
  }, [open, step, onClose]);
  const go = (to: number) => {
    if (to >= 0 && to < steps.length) setIndex(to);
  };

  if (!open || !step) return null;
  // Exact dates: no "Por que essas datas?" in the card, so the copy does not promise it.
  const noDates =
    step === "summary" &&
    !document.querySelector('[data-tour="summary"] details');
  const stepCopy = T.steps[noDates ? "summaryNoDates" : step];
  const copy =
    step === "book" && bookKinds.length > 0
      ? {
          ...stepCopy,
          body: T.bookBody(bookKinds.map((k) => T.bookWhat[k])),
        }
      : stepCopy;
  // The closing step: "Baixar PDF" on the first visit, "Reservar sua viagem" from "Ajuda" (the PDF when nothing to book).
  const final = last && (step === "book" || step === "pdf");
  const floating = place.side !== "sheet-top" && place.side !== "sheet-bottom";
  return (
    <div className={`${s.tourLayer} ${s.noPrint}`}>
      {/* Blocks every tap on the page, the lit target included, except the map and "Baixar PDF". */}
      <div
        className={s.tourBlock}
        aria-hidden
        onClick={() => heading.current?.focus({ preventScroll: true })}
        style={
          (step === "map" || step === "pdf") && box
            ? {
                // The target stays usable inside the light: a hole in the blocker (even-odd path).
                clipPath: `path(evenodd, "M0 0H${window.innerWidth}V${window.innerHeight}H0Z M${box.x} ${box.y}h${box.w}v${box.h}h${-box.w}Z")`,
              }
            : undefined
        }
      />
      <div
        className={s.tourHole}
        aria-hidden
        data-final={final || undefined}
        data-ready={box && !box.shape ? true : undefined}
        style={
          box
            ? { transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }
            : undefined
        }
      />
      {box?.shape && (
        <svg
          className={s.tourShape}
          aria-hidden
          width={window.innerWidth}
          height={window.innerHeight}
        >
          <path
            d={`M0 0H${window.innerWidth}V${window.innerHeight}H0Z ${box.shape}`}
            fillRule="evenodd"
            className={s.tourShapeDim}
          />
          <path d={box.shape} className={s.tourShapeHalo} />
          <path d={box.shape} className={s.tourShapeRing} />
        </svg>
      )}
      <div
        ref={balloon}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className={s.tourCard}
        data-side={place.side}
        data-final={final || undefined}
        data-ready={box ? true : undefined}
        style={floating ? { transform: `translate(${place.left}px, ${place.top}px)` } : undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            finish(false);
          } else if (e.key === "ArrowRight") go(index + 1);
          else if (e.key === "ArrowLeft") go(index - 1);
          else if (e.key === "Tab") {
            // Focus stays in the balloon.
            const items = [
              ...(balloon.current?.querySelectorAll<HTMLElement>("button") ??
                []),
            ];
            const first = items[0];
            const end = items[items.length - 1];
            if (
              e.shiftKey &&
              (document.activeElement === first ||
                document.activeElement === heading.current)
            ) {
              e.preventDefault();
              end?.focus();
            } else if (!e.shiftKey && document.activeElement === end) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className={s.tourOwl} aria-hidden>
          <Mascot
            mood={final ? "celebrate" : index === 0 ? "wave" : "point"}
            size={58}
          />
        </div>
        <div className={s.tourBubble} key={step}>
          <div className={s.tourTop}>
            <span className={s.tourProgress}>
              {T.progress(index + 1, steps.length)}
            </span>
            {final && <span className={s.tourBadge}>{T.finalBadge}</span>}
          </div>
          <h2 id={titleId} ref={heading} tabIndex={-1} className={s.tourTitle}>
            {copy.title}
          </h2>
          <div id={bodyId} className={s.tourBody}>
            <p>{copy.body}</p>
            {final && !full && <p>{T.more}</p>}
            {step === "book" && partner && (
              <p className={s.tourPartner}>{T.bookPartner}</p>
            )}
          </div>
          <div className={s.tourFoot}>
            <div className={s.tourDots} aria-hidden>
              {steps.map((id, i) => (
                <span
                  key={id}
                  data-on={i === index || undefined}
                  data-done={i < index || undefined}
                />
              ))}
            </div>
            <div className={s.tourActions}>
              {!last && (
                <button
                  type="button"
                  className={`${s.linkBtn} ${s.tourSkip}`}
                  onClick={() => finish(false)}
                >
                  {T.skip}
                </button>
              )}
              {index > 0 && (
                <button
                  type="button"
                  className={`${s.btn} ${s.btnGhost} ${s.tourBtn}`}
                  onClick={() => go(index - 1)}
                >
                  {T.back}
                </button>
              )}
              <button
                type="button"
                className={`${s.btn} ${s.tourBtn} ${final ? s.tourCta : ""}`}
                onClick={() => (last ? finish(step === "book", true) : go(index + 1))}
              >
                {last
                  ? final
                    ? phone || step !== "book"
                      ? T.doneTop
                      : T.done
                    : T.close
                  : T.next}
              </button>
            </div>
          </div>
        </div>
      </div>
      <p className={s.srOnly} aria-live="polite">
        {`${T.progress(index + 1, steps.length)}: ${copy.title}`}
      </p>
    </div>
  );
}
