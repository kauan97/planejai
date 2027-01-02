import type { ReactNode } from "react";
import s from "../prototipo.module.css";

/** A ticket button's text: while it opens, the resting text still holds the width, so nothing around it moves. */
export function TapLabel({ opening, children }: { opening: boolean; children: ReactNode }) {
  if (!opening) return <>{children}</>;
  return (
    <span className={s.tapLabel}>
      <span>{children}</span>
      <span>Abrindo…</span>
    </span>
  );
}
