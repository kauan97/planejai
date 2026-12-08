"use client";

import { createContext } from "react";

/** Changes the itinerary in place: given the new /roteiro?… href (see RoteiroClient). */
export const ReplaceContext = createContext<(href: string) => void>((href) => {
  window.location.assign(href);
});

/** True while a change made through ReplaceContext is being recomputed (spinners and the top progress bar). */
export const PendingContext = createContext(false);
