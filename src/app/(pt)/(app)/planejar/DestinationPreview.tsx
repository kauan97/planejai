"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { DESTINATIONS, LISTED_IDS, type DestinationId } from "@/data/destinations";
import { DESTINATION_PREVIEW, type PreviewPhoto } from "@/prototype/runtime/previews";
import { ISLAND_PATH, PIN_AT, projectSC, SC_PATH, SC_VIEWBOX } from "@/prototype/sc-map";
import { useI18n } from "@/i18n/context";
import s from "../prototipo.module.css";

const SLIDE_MS = 4200;
const IDS = LISTED_IDS;
/** Preview in the right gutter from here (room beside the centered form); below it, the strip inside "Para onde?". */
const WIDE = "(min-width: 1280px)";

type Choice = DestinationId | "auto" | null;

/** Center of the destination's search box: where its pin goes on the state map. */
const centerOf = (id: DestinationId) => {
  if (PIN_AT[id]) return PIN_AT[id];
  const [w, sth, e, n] = DESTINATIONS[id].searchBox;
  return projectSC({ lat: (sth + n) / 2, lng: (w + e) / 2 });
};

/** True on wide screens. Only the variant that is on screen renders, so hidden photos never download. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", notify);
      return () => m.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/** The state map with the destination's pin dropping (or every destination as a dot). */
function StateMap({ pins, label, className, pinScale = 1.6 }: { pins: DestinationId[]; label: string; className?: string; pinScale?: number }) {
  return (
    <svg className={className} viewBox={`0 0 ${SC_VIEWBOX.width} ${SC_VIEWBOX.height}`} role="img" aria-label={label}>
      <path d={SC_PATH} className={s.destMapLand} />
      <path d={ISLAND_PATH} className={s.destMapLand} />
      {IDS.filter((id) => !pins.includes(id)).map((id) => {
        const c = centerOf(id);
        return <circle key={id} cx={c.x} cy={c.y} r={7} className={s.destMapDot} />;
      })}
      {pins.map((id, i) => {
        const c = centerOf(id);
        return (
          <g key={id} transform={`translate(${c.x} ${c.y}) scale(${pinScale})`}>
            <circle r={10} className={s.destMapRipple} style={{ animationDelay: `${0.85 + i * 0.15}s` }} />
            <g className={s.destMapPin} style={{ animationDelay: `${0.35 + i * 0.15}s` }}>
              <path d="M0 0 C -14 -22 -22 -32 -22 -44 A 22 22 0 1 1 22 -44 C 22 -32 14 -22 0 0 Z" />
              <circle cy={-44} r={8} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** The big card: photos sliding (cross-fade + slow zoom), the map in a glass corner, pause, dots, credit. */
function Slides({ destino, photos, tall = false }: { destino: DestinationId; photos: PreviewPhoto[]; tall?: boolean }) {
  const { t } = useI18n();
  const P = t.planner.preview;
  const name = DESTINATIONS[destino].name;
  const [index, setIndex] = useState(0);
  const [hold, setHold] = useState(false);
  const reduced = useSyncExternalStore(
    () => () => {},
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
  // Pauses only while the pointer (or keyboard focus) is on it; reduced motion: no autoplay at all.
  const playing = !hold && !reduced && photos.length > 1;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % photos.length);
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, [playing, photos.length]);

  const current = photos[index % Math.max(photos.length, 1)];
  const next = photos.length > 1 ? photos[(index + 1) % photos.length] : undefined;
  return (
    <div
      className={`${s.destPreview} ${tall ? s.destPreviewTall : ""}`}
      role="region"
      aria-roledescription={P.carousel}
      aria-label={P.aria(name)}
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      {current ? (
        <div className={s.destSlides}>
          {photos.map((p) =>
            p === current || p === next ? (
              // eslint-disable-next-line @next/next/no-img-element -- Commons thumbnail, fixed size, no optimizer on Workers
              <img
                key={p.url}
                src={p.url}
                width={p.width}
                height={p.height}
                alt={p === current ? P.photoAlt(p.name, name) : ""}
                aria-hidden={p !== current}
                className={`${s.destSlide} ${p === current ? s.destSlideOn : ""}`}
                decoding="async"
                referrerPolicy="no-referrer"
              />
            ) : null,
          )}
          <div className={s.destShade} aria-hidden />
        </div>
      ) : (
        // No reviewed photo: the map alone, bigger, never an empty box.
        <StateMap pins={[destino]} label={P.mapAria(name)} className={s.destMapAlone} pinScale={0.9} />
      )}
      {current && <StateMap pins={[destino]} label={P.mapAria(name)} className={s.destMap} />}

      <div className={s.destCaption}>
        <strong>{name}</strong>
        {current && <span>{current.name}</span>}
      </div>

      {photos.length > 1 && (
        <>
          <div className={s.destDots}>
            {photos.map((p, i) => (
              <button key={p.url} type="button" aria-label={P.goTo(i + 1, photos.length)} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)} />
            ))}
          </div>
        </>
      )}

      {current && (
        <details className={`${s.photoInfo} ${s.destPhotoInfo}`}>
          <summary aria-label={P.creditAria}>i</summary>
          <a href={current.page_url} target="_blank" rel="noopener noreferrer">
            {P.credit(current.author, current.license)}
          </a>
        </details>
      )}
    </div>
  );
}

/**
 * Desktop: the column to the right of the form (sticky). Before a choice, the state map with every
 * destination; "Me recomende", the three pins and no city photo (a photo would pick for the traveler).
 */
/**
 * The preview sits beside the first card ("Para onde?", under "Sua viagem"), top and bottom aligned with it
 * (tech lead, 06/12/2026: no longer fixed on screen; it looked odd reaching the footer). Its height follows
 * the card's (a second city row makes it taller).
 */
function pinToCardTop(aside: HTMLElement | null) {
  if (!aside) return;
  const card = aside.nextElementSibling as HTMLElement | null;
  if (!card) return;
  const size = () => aside.style.setProperty("--aside-h", `${Math.max(420, Math.round(card.getBoundingClientRect().height))}px`);
  size();
  const ro = new ResizeObserver(size);
  ro.observe(card);
  return () => ro.disconnect();
}

export function DestinationAside({ destino }: { destino: Choice }) {
  const { t } = useI18n();
  const P = t.planner.preview;
  const wide = useWide();
  if (!wide) return null;
  if (destino === null || destino === "auto")
    return (
      <aside ref={pinToCardTop} className={s.formAside} aria-label={P.asideAria}>
        <div className={s.formAsideStick}>
          <div className={`${s.destPlaceholder} ${s.destPreviewTall}`}>
            <StateMap pins={destino === "auto" ? IDS : []} label={P.stateAria} className={s.destMapAlone} pinScale={0.9} />
            <p>{destino === "auto" ? t.planner.destinations.auto : P.pick}</p>
          </div>
        </div>
      </aside>
    );
  return (
    <aside ref={pinToCardTop} className={s.formAside} aria-label={P.asideAria}>
      <div className={s.formAsideStick}>
        <Slides key={destino} destino={destino} photos={DESTINATION_PREVIEW[destino] ?? []} tall />
      </div>
    </aside>
  );
}

/**
 * Phones and tablets: an 88 px strip under the chosen destination (first photo, name, mini map), closed
 * by default so "Saindo de" stays in view; a tap opens the full slide in place.
 */
export function DestinationStrip({ destino }: { destino: Choice }) {
  const { t } = useI18n();
  const P = t.planner.preview;
  const id = useId();
  const [open, setOpen] = useState(false);
  const wide = useWide();
  if (wide || destino === null || destino === "auto") return null;
  const photos = DESTINATION_PREVIEW[destino] ?? [];
  const first = photos[0];
  const name = DESTINATIONS[destino].name;
  return (
    <div className={s.destStripWrap} key={destino}>
      <button type="button" className={s.destStrip} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {first && (
          // eslint-disable-next-line @next/next/no-img-element -- Commons thumbnail, fixed size
          <img src={first.url} width={first.width} height={first.height} alt="" className={s.destStripPhoto} decoding="async" referrerPolicy="no-referrer" />
        )}
        <span className={s.destStripText}>
          <strong>{name}</strong>
          <span>{first ? (open ? P.hidePhotos : P.showPhotos(photos.length)) : P.where}</span>
        </span>
        <StateMap pins={[destino]} label={P.mapAria(name)} className={s.destStripMap} />
      </button>
      {first && !open && (
        <a className={s.destStripCredit} href={first.page_url} target="_blank" rel="noopener noreferrer">
          {P.credit(first.author, first.license)}
        </a>
      )}
      <div id={id} className={s.destStripBody} hidden={!open}>
        {open && <Slides destino={destino} photos={photos} />}
      </div>
    </div>
  );
}
