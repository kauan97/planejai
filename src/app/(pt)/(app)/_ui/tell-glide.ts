/**
 * "Conte sua viagem" from the footer (09/12/2026, tech lead: it should glide up and focus the text box).
 * Shared by the box itself (arriving on /#conte from another page) and by the footer link (already on the home,
 * where the click is the user gesture iOS needs to open the keyboard).
 */
export const TELL_ID = "conte";

export function glideToTell(): boolean {
  const form = document.getElementById(TELL_ID);
  const box = form?.querySelector("textarea");
  if (!form || !box) return false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  form.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
  box.focus({ preventScroll: true });
  return true;
}
