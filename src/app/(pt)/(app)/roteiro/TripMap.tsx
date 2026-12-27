"use client";

import { useEffect, useId, useRef, useState } from "react";
import s from "../prototipo.module.css";
import { useI18n } from "@/i18n/context";

export type TripMapStop = {
  lat: number;
  lng: number;
  name: string;
  /** "Praia", "Restaurante"… */
  kind: string;
  /** Slot ("Manhã") and, when the itinerary shows times, "09:00–12:55". */
  when: string;
  time: string | null;
  /** "~5 min · 2,8 km da parada anterior" (estimate already shown in the list). */
  travel: string | null;
  region: string;
  /** Sunset time for the sunset stop ("19:12"). */
  sunset: string | null;
  /** id of the stop in the list (`parada-<day>-<slot>`). */
  anchor: string;
};
/** The tour's map step (RoteiroTour): true makes the first pin pulse as an invitation to tap it, false stops it. */
export const TOUR_PIN_EVENT = "planejai:tour-pin";

export type TripMapDay = {
  number: number;
  label: string;
  /** "Dia 1": beside the list (desktop) the chips stay on one row; the full label goes to the tooltip. */
  short: string;
  color: string;
  sectionId: string;
  km: number;
  stops: TripMapStop[];
};

/** OpenFreeMap: free vector tiles from OpenStreetMap data, no key, no request limit (credit shown by the style). */
const STYLE_URL = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
};

/** One color per day; all keep ≥ 4.5:1 contrast with the white number on the pin and the active chip. */
export const DAY_COLORS = [
  "#0b6fa4",
  "#c2410c",
  "#7c3aed",
  "#15803d",
  "#be185d",
  "#475569",
  "#a16207",
  "#0f766e",
  "#b91c1c",
  "#ca8a04",
  "#4d7c0f",
  "#9d174d",
  "#57534e",
  "#92400e",
  "#6d28d9",
];

/**
 * The first map waits for the list to settle: the first interaction (pointer, scroll, key, touch) or a
 * few idle seconds. Building MapLibre (WebGL, tiles) right at load blocked the main thread for seconds
 * on slow machines and pushed the itinerary's own paint (Lighthouse TBT 3.9 s on desktop, 02/12/2026).
 * Later builds (swaps, theme) run at once.
 */
let ready: Promise<void> | null = null;
function mapReady(): Promise<void> {
  ready ??= new Promise<void>((resolve) => {
    const events = [
      "pointermove",
      "pointerdown",
      "scroll",
      "keydown",
      "touchstart",
      "wheel",
    ] as const;
    const go = () => {
      for (const e of events) removeEventListener(e, go);
      resolve();
    };
    for (const e of events)
      addEventListener(e, go, { once: true, passive: true });
    setTimeout(
      () =>
        typeof requestIdleCallback === "function"
          ? requestIdleCallback(go, { timeout: 2000 })
          : go(),
      4000,
    );
  });
  return ready;
}

type Lib = typeof import("maplibre-gl");
type MapInstance = import("maplibre-gl").Map;
const HOUSE_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDark = () => document.documentElement.dataset.theme === "dark";

/**
 * The whole trip on a map: numbered pins and a line per day, one color per day, the lodging as a
 * house. Wide screens: next to the list, which drives it (the day in view stands out; a day chip
 * scrolls the list there). Phones: the "Mapa" view, where the chips filter a day.
 * A pin opens its name, time, travel and "Ver no roteiro" / "Rota". MapLibre loads with `import()`.
 */
export function TripMap({
  days,
  base,
  focusDay,
  onFocusDay,
  followScroll,
  onShowInList,
  selected,
}: {
  days: TripMapDay[];
  base: { lat: number; lng: number; name: string };
  /** Phones: the day shown alone (chips); null = whole trip. */
  focusDay: number | null;
  onFocusDay: (day: number | null) => void;
  /** Wide screens: the list drives the map (scroll spy); chips scroll the list. */
  followScroll: boolean;
  onShowInList: (anchor: string) => void;
  /** The stop picked in the list (its anchor): the map glides there and opens its popup. */
  selected?: string | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const M = t.map;
  const chipBar = useRef<HTMLDivElement>(null);
  const chipBarId = useId();
  // Which ends of the chip row are hidden: an arrow shows on that side.
  const [edges, setEdges] = useState({ left: false, right: false });
  const measureEdges = () => {
    const el = chipBar.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) =>
      e.left === left && e.right === right ? e : { left, right },
    );
  };
  useEffect(() => {
    const el = chipBar.current;
    if (!el) return;
    measureEdges();
    const ro = new ResizeObserver(measureEdges);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.length]);
  const slide = (dir: -1 | 1) =>
    chipBar.current?.scrollBy({
      left: dir * chipBar.current.clientWidth * 0.7,
      behavior: reducedMotion() ? "auto" : "smooth",
    });
  const map = useRef<{
    map: MapInstance;
    lib: Lib;
    markers: {
      day: number;
      el: HTMLElement;
      anchor?: string;
      marker: import("maplibre-gl").Marker;
      popup: import("maplibre-gl").Popup;
      at: [number, number];
    }[];
  } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [inView, setInView] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [dark, setDark] = useState(false);
  const key = JSON.stringify([
    days.map((d) => d.stops.map((x) => x.anchor + x.lat + x.time)),
    base.lat,
    base.lng,
  ]);
  const showList = useRef(onShowInList);
  /** The stop clicked on the map (not in the list): no glide nor day refit, which made the popup flicker. */
  const pickedOnMap = useRef<string | null>(null);
  showList.current = onShowInList;
  const follow = useRef(followScroll);
  follow.current = followScroll;

  // The map follows the app theme (OpenFreeMap "dark" style), also when it is switched later.
  useEffect(() => {
    setDark(isDark());
    const watch = new MutationObserver(() => setDark(isDark()));
    watch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => watch.disconnect();
  }, []);

  // Build the map (again when the itinerary changes: swaps, edits; or the theme).
  useEffect(() => {
    if (!box.current) return;
    let alive = true;
    mapReady()
      .then(() =>
        // Effects never run on the server; the check keeps the library (1 MB) out of the server bundle.
        typeof window === "undefined"
          ? Promise.reject(new Error("map: browser only"))
          : Promise.all([
              import("maplibre-gl"),
              import("maplibre-gl/dist/maplibre-gl.css"),
            ]),
      )
      .then(([mod]) => {
        // The package is CommonJS: bundlers expose it as `default` or as the namespace itself.
        const lib = ((mod as unknown as { default?: Lib }).default ??
          mod) as Lib;
        if (!alive || !box.current) return;
        // Born framed on the trip: fitting only after "load" (all tiles in) showed the whole world on slow phones.
        const start = new lib.LngLatBounds(
          [base.lng, base.lat],
          [base.lng, base.lat],
        );
        for (const d of days)
          for (const x of d.stops) start.extend([x.lng, x.lat]);
        const m = new lib.Map({
          container: box.current,
          style: dark ? STYLE_URL.dark : STYLE_URL.light,
          attributionControl: { compact: true },
          cooperativeGestures: !followScroll,
          bounds: start,
          fitBoundsOptions: { padding: 56, maxZoom: 14 },
        });
        m.addControl(
          new lib.NavigationControl({ showCompass: false }),
          "bottom-right",
        );
        const markers: NonNullable<typeof map.current>["markers"] = [];

        const addPin = (
          el: HTMLElement,
          at: [number, number],
          content: HTMLElement,
          day: number,
          anchor?: string,
        ) => {
          const popup = new lib.Popup({
            offset: 18,
            closeButton: false,
            maxWidth: "280px",
          }).setDOMContent(content);
          // Keyboard: the popup's first action gets focus; Esc closes it and returns to the pin.
          popup.on("open", () =>
            content.querySelector<HTMLElement>("button, a")?.focus(),
          );
          // The pin whose card is open pulses, so the eye finds it (tech lead, 07/12/2026).
          popup.on("open", () => el.classList.add(s.tripPinOpen!));
          popup.on("close", () => el.classList.remove(s.tripPinOpen!));
          content.addEventListener("keydown", (e) => {
            if (e.key !== "Escape") return;
            popup.remove();
            el.focus();
          });
          const marker = new lib.Marker({ element: el })
            .setLngLat(at)
            .setPopup(popup)
            .addTo(m);
          markers.push({ day, el, anchor, marker, popup, at });
        };

        const home = document.createElement("button");
        home.type = "button";
        home.className = `${s.tripPin} ${s.tripPinHome}`;
        home.innerHTML = HOUSE_SVG;
        home.setAttribute("aria-label", `${M.lodging}: ${base.name}`);
        const homeCard = document.createElement("div");
        homeCard.className = s.tripPopup!;
        homeCard.append(
          Object.assign(document.createElement("strong"), {
            textContent: M.lodging,
          }),
          Object.assign(document.createElement("span"), {
            textContent: base.name,
          }),
        );
        addPin(home, [base.lng, base.lat], homeCard, 0);

        for (const d of days) {
          d.stops.forEach((stop, i) => {
            const el = document.createElement("button");
            el.type = "button";
            el.className = `${s.tripPin}${stop.sunset ? ` ${s.tripPinSunset}` : ""}`;
            el.style.background = d.color;
            el.textContent = String(i + 1);
            el.setAttribute("aria-label", M.pin(d.number, i + 1, stop.name));
            const card = document.createElement("div");
            card.className = s.tripPopup!;
            const line = (text: string, className?: string) =>
              Object.assign(document.createElement("span"), {
                textContent: text,
                className: className ?? "",
              });
            card.append(
              line(`${stop.kind} · ${stop.region}`, s.tripPopupKind),
              Object.assign(document.createElement("strong"), {
                textContent: stop.name,
              }),
              line(
                `${t.itinerary.day(d.number)} · ${stop.when}${stop.time ? ` · ${stop.time}` : ""}`,
              ),
            );
            if (stop.sunset) card.append(line(M.sunset(stop.sunset)));
            if (stop.travel) card.append(line(stop.travel));
            // Lean popup (04/12/2026): next to the list a click on the pin already shows the stop, and "Rota"
            // lives in the stop itself. Only phones (map alone on screen) keep the way back to the list.
            if (!follow.current) {
              const actions = document.createElement("div");
              actions.className = s.tripPopupActions!;
              const go = Object.assign(document.createElement("button"), {
                type: "button",
                textContent: M.showInList,
              });
              go.onclick = () => showList.current(stop.anchor);
              actions.append(go);
              card.append(actions);
            }
            // Next to the list (wide screens), a pin also brings its stop into view in the itinerary.
            el.addEventListener("click", () => {
              // Picked on the map itself: the pin is in view and MapLibre opens its popup, so nothing moves.
              pickedOnMap.current = stop.anchor;
              el.classList.remove(s.tripPinInvite!);
              // During the tour the page stays put: only the popup opens.
              if (follow.current && !document.documentElement.dataset.tourStep)
                showList.current(stop.anchor);
            });
            addPin(el, [stop.lng, stop.lat], card, d.number, stop.anchor);
          });
        }
        m.on("load", () => {
          // Each day as a straight dashed line (lodging → stops in order), on a light casing so it
          // reads over green and yellow areas. Straight lines, not roads: the legend says so.
          for (const d of days) {
            if (!d.stops.length) continue;
            m.addSource(`dia-${d.number}`, {
              type: "geojson",
              data: {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: [
                    [base.lng, base.lat],
                    ...d.stops.map((x) => [x.lng, x.lat]),
                  ],
                },
              },
            });
            m.addLayer({
              id: `dia-${d.number}-casing`,
              type: "line",
              source: `dia-${d.number}`,
              paint: {
                "line-color": dark ? "#0b1419" : "#ffffff",
                "line-width": 6,
                "line-opacity": 0.6,
              },
            });
            m.addLayer({
              id: `dia-${d.number}`,
              type: "line",
              source: `dia-${d.number}`,
              paint: {
                "line-color": d.color,
                "line-width": 3.5,
                "line-opacity": 0.85,
                "line-dasharray": [2, 1.5],
              },
            });
          }
          setReady(true);
        });
        map.current = { map: m, lib, markers };
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      map.current?.map.remove();
      map.current = null;
      setReady(false);
    };
    // `key` covers `days` and `base` (new objects on every render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, followScroll, dark]);

  // The tour's invitation: the first stop's pin pulses until it is tapped or the step ends.
  useEffect(() => {
    const onInvite = (e: Event) => {
      const markers = map.current?.markers ?? [];
      for (const x of markers) x.el.classList.remove(s.tripPinInvite!);
      if ((e as CustomEvent<boolean>).detail)
        markers.find((x) => x.day !== 0)?.el.classList.add(s.tripPinInvite!);
    };
    window.addEventListener(TOUR_PIN_EVENT, onInvite);
    return () => window.removeEventListener(TOUR_PIN_EVENT, onInvite);
  }, []);

  // Wide screens: the day section crossing the upper part of the screen is the one in view.
  useEffect(() => {
    if (!followScroll) return;
    const sections = days
      .map((d) => document.getElementById(d.sectionId))
      .filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (visible)
          setInView(
            days.find((d) => d.sectionId === visible.target.id)?.number ?? null,
          );
      },
      { rootMargin: "-20% 0px -60% 0px" },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, followScroll]);

  /** The day that stands out: phones, the chosen chip; wide screens, the day in view (unless "Todos"). */
  // A stop picked in the list: glide there and open its popup (the others close).
  useEffect(() => {
    const current = map.current;
    if (!current || !ready) return;
    // Selection cleared (the traveler scrolled the itinerary): close the popups.
    if (!selected) {
      for (const x of current.markers) if (x.popup.isOpen()) x.popup.remove();
      return;
    }
    const target = current.markers.find((x) => x.anchor === selected);
    if (!target) return;
    // Next frame: a click on the pin itself already toggles its popup (MapLibre's own handler runs after
    // ours); opening it here first made that toggle close it again.
    const onMap = pickedOnMap.current === selected;
    const frame = requestAnimationFrame(() => {
      for (const x of current.markers)
        if (x !== target && x.popup.isOpen()) x.popup.remove();
      if (!target.popup.isOpen()) target.marker.togglePopup();
      if (!onMap)
        current.map.easeTo({
          center: target.at,
          zoom: Math.max(current.map.getZoom(), 12.5),
          duration: reducedMotion() ? 0 : 700,
        });
      pickedOnMap.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, ready]);

  // A picked stop decides the day on the map (its id is "parada-<day>-<slot>"): centering it in the list can
  // leave more of the previous day on screen, and the map used to jump back to that day (04/12/2026).
  const selectedDay = selected ? Number(selected.split("-")[1]) || null : null;
  const highlighted = followScroll
    ? showAll
      ? null
      : (selectedDay ?? inView)
    : focusDay;
  const current = days.find((d) => d.number === highlighted) ?? null;

  useEffect(() => {
    const now = map.current;
    if (!now || !ready) return;
    const { map: m, lib, markers } = now;
    for (const mk of markers)
      mk.el.classList.toggle(
        s.tripPinDim!,
        highlighted !== null && mk.day !== 0 && mk.day !== highlighted,
      );
    for (const d of days) {
      if (!m.getLayer(`dia-${d.number}`)) continue;
      const on = highlighted === null || d.number === highlighted;
      m.setPaintProperty(`dia-${d.number}`, "line-opacity", on ? 0.85 : 0.12);
      m.setPaintProperty(
        `dia-${d.number}-casing`,
        "line-opacity",
        on ? 0.6 : 0,
      );
    }
    // A pin picked on the map already sits in view: keep the frame (refitting moved the open popup).
    if (pickedOnMap.current && pickedOnMap.current === selected) return;
    const shown =
      highlighted === null
        ? days
        : days.filter((d) => d.number === highlighted);
    const bounds = new lib.LngLatBounds(
      [base.lng, base.lat],
      [base.lng, base.lat],
    );
    for (const d of shown)
      for (const x of d.stops) bounds.extend([x.lng, x.lat]);
    m.fitBounds(bounds, {
      padding: 56,
      maxZoom: 14,
      duration: reducedMotion() ? 0 : 600,
    });
    // Keep the active chip visible in the scrolling bar.
    chipBar.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({
        inline: "center",
        block: "nearest",
        behavior: reducedMotion() ? "auto" : "smooth",
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlighted, ready, key]);

  const pick = (day: number | null) => {
    if (!followScroll) return onFocusDay(day);
    setShowAll(day === null);
    if (day !== null)
      document
        .getElementById(days.find((d) => d.number === day)!.sectionId)
        ?.scrollIntoView({
          block: "start",
          behavior: reducedMotion() ? "auto" : "smooth",
        });
  };

  return (
    <div
      className={`${s.tripMapWrap} ${highlighted === null ? s.tripMapAll : ""}`}
    >
      {/* The day chips live here on every screen; next to the list (desktop) a chip scrolls to its day and the
          day in view lights up (07/12/2026, tech lead: no day bar in the left column any more). */}
      {/* One row, never wrapped (tech lead, 07/12/2026): arrows slide it when the days do not fit. */}
      <div className={s.tripMapChipsWrap}>
        {edges.left && (
          <button
            type="button"
            className={`${s.chipArrow} ${s.chipArrowLeft}`}
            aria-controls={chipBarId}
            aria-label={M.prevDays}
            onClick={() => slide(-1)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path
                d="m15 18-6-6 6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
        <div
          ref={chipBar}
          id={chipBarId}
          className={s.tripMapChips}
          role="group"
          aria-label={followScroll ? M.goToDay : M.showOnMap}
          onScroll={measureEdges}
        >
          <button
            type="button"
            className={s.chip}
            aria-pressed={highlighted === null}
            onClick={() => pick(null)}
          >
            {M.all}
          </button>
          {days
            .filter((d) => d.stops.length)
            .map((d) => (
              <button
                key={d.number}
                type="button"
                className={`${s.chip} ${s.dayChip}`}
                aria-pressed={highlighted === d.number}
                title={d.label}
                style={{ ["--day-color" as string]: d.color }}
                onClick={() => pick(d.number)}
              >
                <span className={s.dayDot} aria-hidden />
                {d.short}
              </button>
            ))}
        </div>
        {edges.right && (
          <button
            type="button"
            className={`${s.chipArrow} ${s.chipArrowRight}`}
            aria-controls={chipBarId}
            aria-label={M.nextDays}
            onClick={() => slide(1)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path
                d="m9 18 6-6-6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
      {failed ? (
        <p className={`${s.small} ${s.muted}`} style={{ padding: 16 }}>
          {M.failed}
        </p>
      ) : (
        <div
          ref={box}
          className={s.tripMap}
          role="region"
          aria-label={M.aria}
        />
      )}
      <p className={s.tripMapFoot} aria-live="polite">
        {followScroll ? null : current ? (
          <span>
            <strong>{t.itinerary.day(current.number)}</strong>:{" "}
            {M.dayStops(current.stops.length)}
            {current.km ? ` · ~${Math.round(current.km)} km` : ""}
          </span>
        ) : (
          <span>
            {M.total(
              days.reduce((n, d) => n + d.stops.length, 0),
              days.length,
            )}
          </span>
        )}
        <span className={s.muted}>
          {M.legend(days.some((d) => d.stops.some((x) => x.sunset)))}
        </span>
      </p>
    </div>
  );
}
