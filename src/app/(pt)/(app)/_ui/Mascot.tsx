import type { ReactNode } from "react";
import s from "./Mascot.module.css";

/**
 * Moods (08/12/2026, animations from the Duninha study in docs/marca/duninha-v1.html, same drawing):
 * happy = idle (blinks and bobs its head like a burrowing owl), talk, thinking, celebrate (once),
 * worried (budget that does not fit), point (tour), wave (hello). One event animation per screen.
 */
export type MascotMood = "happy" | "talk" | "thinking" | "celebrate" | "worried" | "point" | "wave";

/**
 * The guide: a burrowing owl (coruja-buraqueira), which lives in the dunes of Joaquina and Campeche.
 * It says one useful line per screen. Pure SVG + CSS (server-rendered, no JS); motion respects
 * prefers-reduced-motion. Name and final drawing are pending the visual identity.
 */
/** `live`: announce the line to screen readers (only where it changes in place, like the quiz). */
export function Mascot({ mood = "happy", children, size = 52, live = false }: { mood?: MascotMood; children?: ReactNode; size?: number; live?: boolean }) {
  return (
    <div className={s.wrap} data-mood={mood} key={mood}>
      <svg className={s.mascot} width={size} height={size * 1.15} viewBox="0 0 48 55" aria-hidden focusable="false">
        <ellipse className={s.shadow} cx="24" cy="53" rx="12" ry="1.8" />
        <g className={s.body}>
          {/* legs: burrowing owls stand tall */}
          <path className={s.leg} d="M19 44v7M29 44v7M17 51h4M27 51h4" />
          {/* body + belly */}
          <ellipse className={s.feathers} cx="24" cy="32" rx="14" ry="14" />
          <ellipse className={s.belly} cx="24" cy="35" rx="9" ry="9.5" />
          <g className={s.spots}>
            <circle cx="21" cy="33" r="1" />
            <circle cx="27" cy="33" r="1" />
            <circle cx="24" cy="37" r="1" />
            <circle cx="20" cy="39" r="0.9" />
            <circle cx="28" cy="39" r="0.9" />
          </g>
          {/* wings */}
          <path className={s.wingL} d="M11 29c-3 4-3 10 1 14 2-4 3-9 1-14z" />
          <path className={s.wingR} d="M37 29c3 4 3 10-1 14-2-4-3-9-1-14z" />
          {/* head */}
          <g className={s.head}>
            <circle cx="24" cy="17" r="13" className={s.feathers} />
            <path className={`${s.brow} ${s.browL}`} d="M12.5 13.5c3-3.5 7.5-3.8 10.5-.8" />
            <path className={`${s.brow} ${s.browR}`} d="M35.5 13.5c-3-3.5-7.5-3.8-10.5-.8" />
            <circle cx="18.2" cy="18" r="5" className={s.eyeWhite} />
            <circle cx="29.8" cy="18" r="5" className={s.eyeWhite} />
            <g className={s.eyes}>
              <circle cx="18.2" cy="18" r="3.6" className={s.iris} />
              <circle cx="29.8" cy="18" r="3.6" className={s.iris} />
              <circle cx="18.6" cy="18.2" r="1.9" className={s.pupil} />
              <circle cx="29.4" cy="18.2" r="1.9" className={s.pupil} />
              <circle cx="19.3" cy="17.2" r="0.7" fill="#fff" />
              <circle cx="30.1" cy="17.2" r="0.7" fill="#fff" />
            </g>
            <path className={s.beak} d="M22.2 22.5h3.6L24 25.8z" />
          </g>
        </g>
      </svg>
      {children && (
        <p className={s.bubble} role={live ? "status" : undefined}>
          {children}
          {mood === "thinking" && (
            <span className={s.dots} aria-hidden>
              <span />
              <span />
              <span />
            </span>
          )}
        </p>
      )}
    </div>
  );
}
