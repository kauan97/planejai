/** Interface text for server components (both languages: nothing here reaches the browser bundle). */
import type { Lang } from "./lang";
import { ui as es } from "./ui/es";
import { ui as pt, type UiText } from "./ui/pt";

export const uiOf = (lang: Lang): UiText => (lang === "es" ? es : pt);
