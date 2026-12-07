import type { Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import a from "./TripArt.module.css";
import s from "../../prototipo.module.css";

/**
 * What "Montando" shows before the client reads the URL (06/12/2026: the tech lead saw only the header and
 * the footer for ~1 s). Same box sizes as the real screen (scene 9:5, owl line, bar, five steps), so nothing
 * jumps when the steps arrive. Server markup, no JS.
 */
export function BuildingFallback({ lang }: { lang: Lang }) {
  const B = uiOf(lang).building;
  return (
    <div className={s.narrow}>
      <div className={s.building}>
        <div className={a.art} aria-hidden />
        <p className={s.buildOwl} role="status">
          {B.owl}
        </p>
        <div className={s.buildBar} aria-hidden>
          <span style={{ width: 0 }} />
        </div>
        <ol className={s.stack} style={{ listStyle: "none", margin: 0, padding: 0 }} aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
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
