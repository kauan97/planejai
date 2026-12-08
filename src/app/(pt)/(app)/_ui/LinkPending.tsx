"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import s from "../prototipo.module.css";

/**
 * Inside a <Link>: its icon becomes a spinner while the next page loads (tech lead, 08/12/2026: the first visit to
 * /planejar took a moment with no feedback). Server pages can use it; only this bit is client code.
 */
export function LinkPending({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return pending ? <span className={s.linkSpinner} aria-hidden /> : children;
}
