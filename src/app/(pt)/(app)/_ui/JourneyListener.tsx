"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { cleanQuery, withChannel, journey, tapLabel } from "./journey";

/**
 * Journey history in the app (journey.ts): each page with its query (the form and quiz answers live in the URL) and
 * each tap by its visible label. Rendered once by the app frame, inside a Suspense (it reads the query).
 */
/** The last page sent: React's dev double effects and a re-render with the same URL never repeat it. */
let lastPage = "";

export function JourneyListener() {
  const path = usePathname();
  const params = useSearchParams();
  const search = params.toString();
  useEffect(() => {
    const key = `${path}?${search}`;
    if (key === lastPage) return;
    lastPage = key;
    journey("pagina", { q: cleanQuery(withChannel(search)) });
  }, [path, search]);
  useEffect(() => {
    const onTap = (e: MouseEvent) => {
      const label = tapLabel(e.target as Element | null);
      if (label) journey("clique", { d: label });
    };
    document.addEventListener("click", onTap, { capture: true });
    return () => document.removeEventListener("click", onTap, { capture: true });
  }, []);
  return null;
}
