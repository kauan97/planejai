/** Display labels of the metrics screens. Place names come from the slug (readable by design: ids.json), so the
 * admin bundle never pulls the destinations' runtime data. */
import { DESTINATIONS } from "@/data/destinations";

export const destName = (id: string) => (id in DESTINATIONS ? DESTINATIONS[id as keyof typeof DESTINATIONS].shortName : id);

export const placeLabel = (slug: string) => {
  const s = slug.replace(/-/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const pct = (v: number | null, digits = 0) => (v === null ? "–" : `${(v * 100).toFixed(digits).replace(".", ",")}%`);

export const num = (n: number) => n.toLocaleString("pt-BR");

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthLabel = (m: number | null) => (m ? MONTHS[m - 1] : null);

export const BUDGET_LABEL: Record<string, string> = { "ate-2k": "até R$ 2 mil", "2-5k": "R$ 2–5 mil", "5-10k": "R$ 5–10 mil", "10k-mais": "R$ 10 mil ou mais" };

/** "2026-12-18T14" (UTC hour) → "sex., 18/12, 11h" in Brasília. */
const HOUR = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit" });
export const hourLabel = (h: string) => `${HOUR.format(new Date(`${h}:00:00Z`))}h`;

const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
export const dayLabel = (d: string) => DAY.format(new Date(`${d}T00:00:00Z`));
