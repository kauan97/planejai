import type { Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { ISLAND, STATE } from "../../_ui/Logo";
import { FRAME } from "./route-geometry";
import m from "./RouteMap.module.css";
import s from "../../prototipo.module.css";

/**
 * What "Montando" shows before the client reads the URL: the same card (the state's map, the title line and three
 * lines) with grey bars where the trip's text goes, so nothing jumps when it arrives. Server markup, no JS.
 */
export function BuildingFallback({ lang }: { lang: Lang }) {
  const B = uiOf(lang).building;
  return (
    <div className={`${s.narrow} ${s.buildScreen}`}>
      <div className={`${s.card} ${s.building}`}>
        <div className={m.wrap} aria-hidden>
          <svg viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}`} className={m.svg}>
            <path d={STATE} className={m.land} />
            <path d={ISLAND} className={m.land} />
          </svg>
        </div>
        <div className={s.buildHead}>
          <span className={s.buildOwlSlot} aria-hidden />
          <p className={s.buildTitle} role="status">
            {B.title("…").replace(/ …$/, "…").replace(/ (para|a)…$/, "…")}
          </p>
        </div>
        <ol className={s.buildList} aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className={s.buildStep} data-state="todo">
              <span className={s.buildIcon} />
              <span className={s.buildSkeleton} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
