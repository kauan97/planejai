import type { Lang } from "@/i18n/lang";
import { preloadScript } from "./preload-script";

/**
 * Starts the download of the trip's data while the JS is still arriving (28/12/2026). The itinerary opened from a
 * link waited for HTML → JS → data, one after the other: 108 KB that only started at ~4 s on a slow phone. The
 * shell stays static: the browser reads the URL, no Worker CPU.
 */
export function DataPreload({ lang }: { lang: Lang }) {
  return <script dangerouslySetInnerHTML={{ __html: preloadScript(lang) }} />;
}
