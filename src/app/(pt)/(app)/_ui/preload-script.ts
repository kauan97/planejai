import type { Lang } from "@/i18n/lang";
import { RUNTIME_ASSETS, RUNTIME_ORIGINS, RUNTIME_SPANISH } from "@/prototype/runtime/manifest";

/**
 * Inline script: one `<link rel="preload" as="fetch">` per data file the URL names. `crossorigin` makes it match the
 * loader's `fetch(url)` (load-client.ts), otherwise the file would come twice. "auto" (or an unknown value) preloads
 * nothing: the destination is only known after the engine compares the cities.
 */
export function preloadScript(lang: Lang): string {
  const spanish = lang === "es" ? RUNTIME_SPANISH : {};
  return `(function(d,e,o){try{var q=new URLSearchParams(location.search),h=Object.prototype.hasOwnProperty,u=[];[[d,q.get("destino")],[e,q.get("destino")],[d,q.get("com")],[e,q.get("com")],[o,(q.get("de")||"").replace(/^(ext|..).*/,"$1")]].forEach(function(p){if(p[1]&&h.call(p[0],p[1])&&u.indexOf(p[0][p[1]])<0)u.push(p[0][p[1]])});u.forEach(function(f){var l=document.createElement("link");l.rel="preload";l.as="fetch";l.crossOrigin="anonymous";l.href=f;document.head.appendChild(l)})}catch(x){}})(${JSON.stringify(RUNTIME_ASSETS)},${JSON.stringify(spanish)},${JSON.stringify(RUNTIME_ORIGINS.shards)})`;
}
