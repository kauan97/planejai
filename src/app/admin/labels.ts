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

/** Funnel per person (metrics.ts stepFunnel). */
export const STEP_LABEL: Record<string, string> = {
  form: "Abriram o formulário",
  "f-origem": "De onde ou para onde",
  "f-quem": "Quem vai",
  "f-quando": "Quando",
  "f-extras": "Opcionais",
  "f-continuar": "Tocaram em Continuar",
  q1: "Pergunta 1",
  q2: "Pergunta 2",
  q3: "Pergunta 3",
  q4: "Pergunta 4",
  q5: "Pergunta 5",
  q6: "Pergunta 6",
  q7: "Pergunta 7",
  sugestoes: "Viram as sugestões",
  escolha: "Escolheram uma",
  roteiro: "Viram o roteiro",
  pdf: "Baixaram o PDF",
  compartilhar: "Compartilharam",
};

/** Seconds as "42 s", "1 min 20 s" or "12 min". */
export function secsLabel(secs: number | null): string {
  if (secs === null) return "–";
  if (secs < 60) return `${secs} s`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m >= 10 || !s ? `${m} min` : `${m} min ${s} s`;
}

/** Booking click segments (metrics.ts bookingClicks). */
export const BOOKING_KIND_LABEL: Record<string, string> = {
  hospedagem: "Hospedagem",
  voo: "Voo",
  onibus: "Ônibus",
  carro: "Aluguel de carro",
  passeio: "Passeios e ingressos",
  seguro: "Seguro viagem",
  esim: "Chip de internet (eSIM)",
};

/** The companies of booking.ts (same labels as its buttons); unknown ids read from the slug. */
const PROGRAM_LABEL: Record<string, string> = {
  booking: "Booking",
  hoteis: "Hoteis.com",
  airbnb: "Airbnb",
  hostelworld: "Hostelworld",
  "google-voos": "Google Voos",
  skyscanner: "Skyscanner",
  clickbus: "ClickBus",
  buser: "Buser",
  deonibus: "DeÔnibus",
  civitatis: "Civitatis",
  parksnet: "Parksnet",
  rentcars: "Rentcars",
  qeeq: "QEEQ",
  airalo: "Airalo",
  saily: "Saily",
  "melhor-seguro": "Melhor Seguro",
};
export const programLabel = (id: string) => PROGRAM_LABEL[id] ?? placeLabel(id);
