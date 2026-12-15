/**
 * Where this visit came from, kept for the tab (anonymous funnel, track.ts): `via` (pdf, wa, video,
 * pousada...) or `utm_source`; else, on the first page only, the referrer's host ("google.com"), prefixed
 * "guia-" when the visit landed on a guide (/destinos). Inline: no JS bundle.
 * Since 15/12/2026 it also counts a guide or hub visit ("guia", once per page and tab), only when the session came
 * from Instagram (via starting with "ig-") and the device is not internal (`?interno=1`, INTERNAL_SCRIPT runs first): organic guide traffic stays static, with no Worker or D1 cost (seo-critic).
 */
export const VIA_SCRIPT = `try{var q=new URLSearchParams(location.search),v=q.get("via")||q.get("utm_source");if(!v&&!sessionStorage.getItem("planejai:via")){var h=document.referrer?new URL(document.referrer).hostname.replace(/^www\\./,""):"";if(h===location.hostname)h="";if(location.pathname.indexOf("/destinos")===0)v="guia-"+(h||"direto");else if(h)v=h}if(v)sessionStorage.setItem("planejai:via",v.toLowerCase().slice(0,40));var s=sessionStorage.getItem("planejai:via")||"",a=location.pathname.split("/").filter(Boolean);if(a[0]==="es")a.shift();var k="planejai:guia:"+location.pathname;if(s.indexOf("ig-")===0&&localStorage.getItem("planejai:interno")!=="1"&&a[0]==="destinos"&&a[1]&&navigator.sendBeacon&&!sessionStorage.getItem(k)){sessionStorage.setItem(k,"1");navigator.sendBeacon("/api/evento",new Blob([JSON.stringify({e:"guia",destino:a[1],via:s,d:"guia-"+(a[2]||a[1])})],{type:"text/plain"}))}}catch(e){}`;
