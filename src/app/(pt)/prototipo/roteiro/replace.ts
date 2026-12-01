"use client";

import { createContext } from "react";

/** Changes the itinerary in place: given the new /prototipo/roteiro?… href (see RoteiroClient). */
export const ReplaceContext = createContext<(href: string) => void>((href) => {
  window.location.assign(href);
});
