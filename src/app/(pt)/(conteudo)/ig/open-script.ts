/**
 * Counts an opening of /ig (24/12/2026): the bio holds only the domain root, so /ig is reached from story link
 * stickers and from the address typed off a comment or caption. One beacon per tab, with the tab's `via` (VIA_SCRIPT
 * ran first, in the head: "l.instagram.com" from the Instagram app, nothing when typed, or a `?via=` on the sticker).
 * Nothing from devices marked with `?interno=1`. Inline and only on this page: no JS bundle elsewhere.
 */
export const IG_OPEN_SCRIPT = `try{var k="planejai:ig-aberta";if(localStorage.getItem("planejai:interno")!=="1"&&navigator.sendBeacon&&!sessionStorage.getItem(k)){sessionStorage.setItem(k,"1");navigator.sendBeacon("/api/evento",new Blob([JSON.stringify({e:"ig",via:sessionStorage.getItem("planejai:via")||"direto"})],{type:"text/plain"}))}}catch(e){}`;

/**
 * On those same devices, the ticket links carry `interno=1`: /i/ counts on the server, which cannot see localStorage.
 */
export const IG_INTERNAL_LINKS_SCRIPT = `try{if(localStorage.getItem("planejai:interno")==="1")document.querySelectorAll('a[href^="/i/"]').forEach(function(a){a.href+="&interno=1"})}catch(e){}`;
