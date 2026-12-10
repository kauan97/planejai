"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { glideToTell, TELL_ID } from "./tell-glide";

/** The footer's "Conte sua viagem": on the home it glides to the box in the same tap; elsewhere it opens /#conte. */
export function TellTripLink({ children }: { children: ReactNode }) {
  return (
    <Link
      href={`/#${TELL_ID}`}
      prefetch={false}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        if (location.pathname !== "/") return;
        if (glideToTell()) {
          e.preventDefault();
          history.replaceState(history.state, "", `/#${TELL_ID}`);
        }
      }}
    >
      {children}
    </Link>
  );
}
