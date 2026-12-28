/**
 * Journey history in the admin (tech lead, 24/12/2026; migrations/0024_journey_events.sql): the people of the last
 * 30 days and, for one of them, every event in order, in sessions, with the answers, the first and the last
 * itinerary seen and each swap. Pure helpers here; the page only lays them out.
 */
import type { D1Db } from "./store";
import { monthLabel } from "@/app/admin/labels";
import { BOOKING_KIND_LABEL, programLabel } from "@/app/admin/labels";

export type JourneyEventRow = { id: number; tab: string; rid: string | null; at: string; kind: string; page: string | null; detail: string | null; q: string | null; summary: string | null };
export type JourneyPerson = { visitor: string; first: string; last: string; events: number; tabs: number; roteiros: number; trocas: number; dias: number; pdf: number; reservas: number };

/** A pause longer than this starts a new session. */
export const SESSION_GAP_MS = 30 * 60_000;
export const PEOPLE_PAGE = 30;

export async function listJourneyPeople(db: D1Db, opts: { limit?: number; offset?: number; reached?: boolean } = {}): Promise<JourneyPerson[]> {
  const limit = Math.min(opts.limit ?? PEOPLE_PAGE, 100);
  const offset = Math.max(0, Math.floor(opts.offset ?? 0));
  const res = await db
    .prepare(
      `SELECT visitor, MIN(at) AS first, MAX(at) AS last, COUNT(*) AS events, COUNT(DISTINCT tab) AS tabs,
        SUM(kind = 'roteiro') AS roteiros, SUM(kind = 'troca') AS trocas, SUM(kind = 'dia') AS dias,
        SUM(kind = 'marco' AND detail = 'pdf') AS pdf, SUM(kind = 'marco' AND detail LIKE 'reserva%') AS reservas
        FROM journey_events GROUP BY visitor ${opts.reached ? "HAVING SUM(kind = 'roteiro') > 0" : ""} ORDER BY last DESC LIMIT ? OFFSET ?`,
    )
    .bind(limit, offset)
    .all<JourneyPerson>();
  return res.results;
}

export async function countJourneyPeople(db: D1Db, reached = false): Promise<number> {
  const r = await db
    .prepare(`SELECT COUNT(*) AS n FROM (SELECT visitor FROM journey_events GROUP BY visitor ${reached ? "HAVING SUM(kind = 'roteiro') > 0" : ""})`)
    .bind()
    .first<{ n: number }>();
  return r?.n ?? 0;
}

export async function loadJourney(db: D1Db, visitor: string): Promise<JourneyEventRow[]> {
  const res = await db.prepare("SELECT id, tab, rid, at, kind, page, detail, q, summary FROM journey_events WHERE visitor = ? ORDER BY at, id LIMIT 3000").bind(visitor).all<JourneyEventRow>();
  return res.results;
}

/** Consecutive events with no pause over SESSION_GAP_MS. */
export function sessions<T extends { at: string }>(rows: T[]): T[][] {
  const out: T[][] = [];
  let last = 0;
  for (const r of rows) {
    const t = Date.parse(r.at);
    if (!out.length || t - last > SESSION_GAP_MS) out.push([]);
    out[out.length - 1]!.push(r);
    last = t;
  }
  return out;
}

/** The trip keys of the URL, as the form and the quiz ask them. Keys left out are plumbing (step, pins, origin of the visit). */
export const KEY_LABEL: Record<string, string> = {
  destino: "Destino",
  com: "Combinar com",
  de: "Origem (código IBGE)",
  adultos: "Adultos",
  criancas: "Crianças (idades)",
  idosos: "Idosos",
  pet: "Pet",
  mobilidade: "Mobilidade reduzida",
  dias: "Dias",
  mes: "Mês",
  meses: "Meses possíveis",
  feriado: "Feriado",
  sol: "Só com sol",
  inicio: "Data de ida",
  hosp: "Hospedagem própria",
  chega: "Chega às",
  parte: "Parte às",
  orcamento: "Orçamento",
  categoria: "Categoria",
  chegada: "Como chega",
  ida: "Horário da ida",
  volta: "Horário da volta",
  lugares: "Tipo de lugar",
  ritmo: "Ritmo",
  horario: "Horário",
  comida: "Comida",
  restricoes: "Restrições",
  cozinha: "Cozinha que quer",
  semcozinha: "Cozinha que evita",
  noite: "Noite",
  locomocao: "Locomoção",
  badalado: "Badalado",
  conhece: "Já conhece",
  ocasiao: "Ocasião",
  evitar: "Evitar",
  gratis: "Grátis",
  trilha: "Trilha",
  dirigir: "Dirigir",
  soneca: "Soneca",
  folga: "Folga",
  inclui: "Incluir",
  quero: "Quer ver",
  cidades: "Cidades citadas",
};
const HIDDEN_KEYS = new Set(["passo", "ja", "fixo", "pular", "via", "rec", "versao", "v", "dia"]);

/** One answer as read: "1" is yes on a yes/no, the month by name, the budget in reais. */
export function answerValue(key: string, value: string): string {
  if (value === "1" && ["pet", "mobilidade", "feriado", "sol"].includes(key)) return "sim";
  if (value === "0" && ["pet", "mobilidade", "feriado", "sol"].includes(key)) return "não";
  if (key === "mes") return monthLabel(Number(value)) ?? value;
  if (key === "meses") return value.split(",").map((m) => monthLabel(Number(m)) ?? m).join(", ");
  if (key === "orcamento" && /^\d+$/.test(value)) return `R$ ${Number(value).toLocaleString("pt-BR")}`;
  if (key === "criancas") return value ? `${value.split(",").join(", ")} anos` : "nenhuma";
  return value.split(",").join(", ");
}

/** Every answer in a query, in the order of KEY_LABEL. */
export function answers(q: string | null): { key: string; label: string; value: string }[] {
  const p = new URLSearchParams(q ?? "");
  return Object.keys(KEY_LABEL)
    .filter((k) => p.has(k))
    .map((k) => ({ key: k, label: KEY_LABEL[k]!, value: answerValue(k, p.get(k)!) }));
}

/** What changed between two queries of the same person: the answer of a quiz step, a Personalizar chip. */
export function answerChanges(before: string | null, after: string | null): string[] {
  const a = new URLSearchParams(before ?? "");
  const b = new URLSearchParams(after ?? "");
  const out: string[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    if (HIDDEN_KEYS.has(k) || !(k in KEY_LABEL) || a.get(k) === b.get(k)) continue;
    const label = KEY_LABEL[k]!;
    out.push(b.has(k) ? `${label}: ${answerValue(k, b.get(k)!)}` : `${label}: removido`);
  }
  if (a.get("fixo") !== b.get("fixo") && b.has("fixo")) out.push("Paradas travadas ou trocadas");
  return out;
}

const PAGE_LABEL: [RegExp, string][] = [
  [/^\/(es)?$/, "Início"],
  [/^(\/es)?\/planejar\/sugestoes/, "Sugestões"],
  [/^(\/es)?\/planejar/, "Formulário"],
  [/^(\/es)?\/roteiro/, "Roteiro"],
  [/^(\/es)?\/r\//, "Link curto"],
  [/^(\/es)?\/viagens/, "Minhas viagens"],
  [/^(\/es)?\/avaliar/, "Avaliar"],
  [/^(\/es)?\/creditos/, "Créditos"],
];
export const pageLabel = (page: string | null) => (page ? (PAGE_LABEL.find(([re]) => re.test(page))?.[1] ?? page) : "–");

const MARK_LABEL: Record<string, string> = {
  sugestoes: "Viu as sugestões",
  pdf: "Baixou o PDF",
  "pdf-app": "Tentou o PDF dentro do app",
  "abrir-chrome": "Tocou em Abrir no Chrome",
  "copiar-link": "Copiou o link do roteiro",
  compartilhar: "Compartilhou",
  salvar: "Salvou a viagem",
  whatsapp: "Tocou no WhatsApp",
  personalizar: "Abriu o Personalizar",
  "dia-leve": "Recebeu um dia mais leve",
  "ritmo-normal": "Preferiu o dia cheio",
  dica: "Viu a dica",
  guia: "Veio de um guia",
};

/** A funnel mark ("reserva:hospedagem-booking", "escolha:versao-2") in words. */
export function markLabel(detail: string | null): string {
  const [event, rest] = (detail ?? "").split(/:(.*)/s) as [string, string | undefined];
  if (event === "escolha") return `Escolheu a ${rest?.match(/\d/)?.[0] ?? "?"}ª sugestão${rest?.endsWith("-barata") ? " (a mais barata)" : ""}`;
  if (event === "reserva" && rest) {
    const [kind, ...prog] = rest.split("-");
    return `Clicou em reserva: ${BOOKING_KIND_LABEL[kind!] ?? kind} · ${programLabel(prog.join("-"))}`;
  }
  if (event === "dica" && rest) return `Viu a dica: ${rest}`;
  if (event === "guia" && rest) return `Veio do guia ${rest.replace(/^guia-/, "")}`;
  return MARK_LABEL[event] ?? detail ?? "–";
}

/** The engine's slot ids, as the itinerary says them. */
export const SLOT_LABEL: Record<string, string> = { morning: "manhã", lunch: "almoço", afternoon: "tarde", sunset: "pôr do sol", dinner: "jantar", night: "noite", breakfast: "café", arrival: "chegada", departure: "partida" };
/** "Dia 2 · lunch: A → B" or "Dia 2: morning A · lunch B" with the slots in Portuguese. */
export const slotsInPortuguese = (text: string) => text.replace(/(^|: |· )([a-z]+)(?= |:)/g, (m, pre: string, slot: string) => (SLOT_LABEL[slot] ? `${pre}${SLOT_LABEL[slot]}` : m));

export type JourneyLine = { id: number; at: string; kind: string; icon: "file" | "route" | "check" | "star" | "pin" | "share" | "send" | "ticket" | "sparkles" | "flag" | "calendar"; text: string; changes: string[]; summary: string | null; page: string | null };

/** Each event as one line of the history; a page shows the answers it changed since the page before. */
export function journeyLines(rows: JourneyEventRow[]): JourneyLine[] {
  let lastQ: string | null = null;
  return rows.map((r) => {
    const base = { id: r.id, at: r.at, kind: r.kind, changes: [] as string[], summary: null as string | null, page: r.page };
    switch (r.kind) {
      case "pagina": {
        const passo = new URLSearchParams(r.q ?? "").get("passo");
        const label = pageLabel(r.page);
        const changes = answerChanges(lastQ, r.q);
        lastQ = r.q;
        return { ...base, icon: "file", text: label === "Formulário" && passo && passo !== "0" ? `Quiz · pergunta ${passo}` : `Abriu: ${label}`, changes };
      }
      case "clique":
        return { ...base, icon: "check", text: `Tocou em “${r.detail ?? "?"}”` };
      case "dia":
        return { ...base, icon: "calendar", text: `Viu o dia ${r.detail ?? "?"}` };
      case "troca":
        return { ...base, icon: "sparkles", text: `Trocou ${slotsInPortuguese(r.detail ?? "")}` };
      case "edicao":
        return { ...base, icon: "sparkles", text: r.detail ?? "Editou o roteiro" };
      case "roteiro":
        return { ...base, icon: "route", text: `Roteiro na tela: ${r.detail ?? ""}`, summary: r.summary && slotsInPortuguese(r.summary) };
      case "marco": {
        const d = r.detail ?? "";
        const icon = d.startsWith("pdf") ? "file" : d.startsWith("reserva") ? "ticket" : d.startsWith("compartilhar") ? "share" : d.startsWith("whatsapp") ? "send" : "star";
        return { ...base, icon, text: markLabel(d) };
      }
      default:
        return { ...base, icon: "flag", text: r.kind };
    }
  });
}

/** The first and the last itinerary the person saw, with the URL that opens it again (the last /roteiro page before it). */
export function firstAndLast(rows: JourneyEventRow[]): { first: { row: JourneyEventRow; q: string | null } | null; last: { row: JourneyEventRow; q: string | null } | null; count: number } {
  const shown: { row: JourneyEventRow; q: string | null }[] = [];
  let q: string | null = null;
  for (const r of rows) {
    if (r.kind === "pagina" && r.page && /^(\/es)?\/roteiro/.test(r.page)) q = r.q;
    if (r.kind === "roteiro") shown.push({ row: r, q });
  }
  return { first: shown[0] ?? null, last: shown.length > 1 ? shown[shown.length - 1]! : null, count: shown.length };
}

/** The answers that built the first itinerary: the query of the first /roteiro page, else the last form page. */
export function firstAnswers(rows: JourneyEventRow[]): string | null {
  const roteiro = rows.find((r) => r.kind === "pagina" && r.page && /^(\/es)?\/roteiro/.test(r.page));
  if (roteiro) return roteiro.q;
  return [...rows].reverse().find((r) => r.kind === "pagina" && r.page && /^(\/es)?\/planejar/.test(r.page))?.q ?? null;
}
