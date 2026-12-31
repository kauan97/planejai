/**
 * Journey history in the admin (tech lead, 24/12/2026; migrations/0024_journey_events.sql): the people of a period
 * and, for one of them, every event in order, in sessions, with the answers, the first and the last
 * itinerary seen and each swap. Pure helpers here; the page only lays them out.
 */
import type { D1Db } from "./store";
import { DEFAULTS } from "@/prototype/query";
import { monthLabel } from "@/app/admin/labels";
import { BOOKING_KIND_LABEL, programLabel } from "@/app/admin/labels";

export type JourneyEventRow = { id: number; tab: string; rid: string | null; at: string; kind: string; page: string | null; detail: string | null; q: string | null; summary: string | null };
/**
 * How far a person went: 0 only looked at the site, 1 form, 2 quiz, 3 suggestions, 4 itinerary, 5 downloaded or sent
 * it. "pdf-app" (an attempt inside Instagram) and "copiar-link" are not a 5.
 */
export type Stage = 0 | 1 | 2 | 3 | 4 | 5;
export type JourneyPerson = { visitor: string; first: string; last: string; stage: Stage };
/** What the list and the counts look at: a period ("YYYY-MM-DDT03", end excluded) and, if any, a destination. */
export type JourneyScope = { start?: string; end?: string; destino?: string };

/** A pause longer than this starts a new session. */
export const SESSION_GAP_MS = 30 * 60_000;
export const PEOPLE_PAGE = 15;

export const STAGE_SQL = `CASE
  WHEN kind = 'marco' AND (detail = 'pdf' OR detail LIKE 'pdf:%' OR detail LIKE 'compartilhar%') THEN 5
  WHEN kind = 'roteiro' THEN 4
  WHEN kind = 'marco' AND detail LIKE 'sugestoes%' THEN 3
  WHEN kind = 'pagina' AND page LIKE '%/planejar/sugestoes%' THEN 3
  WHEN kind = 'pagina' AND page LIKE '%/planejar%' AND ('&' || q) LIKE '%&passo=_%' AND ('&' || q || '&') NOT LIKE '%&passo=0&%' THEN 2
  WHEN kind = 'pagina' AND page LIKE '%/planejar%' THEN 1
  ELSE 0 END`;

/** One row per person of the scope: visitor, first, last, stage. */
function peopleSql(scope: JourneyScope): { sql: string; args: string[] } {
  const where: string[] = [];
  const args: string[] = [];
  if (scope.start) (where.push("at >= ?"), args.push(scope.start));
  if (scope.end) (where.push("at < ?"), args.push(scope.end));
  let having = "";
  if (scope.destino) {
    // The URL leaves the default destination (Florianópolis) out, so a quiz page with none is a trip there.
    const absent = scope.destino === DEFAULTS.destino ? " OR (kind = 'pagina' AND ('&' || q) LIKE '%&passo=_%' AND ('&' || q || '&') NOT LIKE '%&passo=0&%' AND ('&' || q) NOT LIKE '%&destino=%')" : "";
    having = ` HAVING SUM(CASE WHEN (kind = 'roteiro' AND detail LIKE ?) OR (kind = 'pagina' AND ('&' || q || '&') LIKE ?)${absent} THEN 1 ELSE 0 END) > 0`;
    args.push(`${scope.destino} ·%`, `%&destino=${scope.destino}&%`);
  }
  return { sql: `SELECT visitor, MIN(at) AS first, MAX(at) AS last, MAX(${STAGE_SQL}) AS stage FROM journey_events ${where.length ? `WHERE ${where.join(" AND ")}` : ""} GROUP BY visitor${having}`, args };
}

/** The people of the scope, the latest first. `started` leaves out who only looked at the site (stage 0). */
export async function listJourneyPeople(db: D1Db, opts: JourneyScope & { limit?: number; offset?: number; stage?: Stage; started?: boolean } = {}): Promise<JourneyPerson[]> {
  const limit = Math.min(opts.limit ?? PEOPLE_PAGE, 90);
  const offset = Math.max(0, Math.floor(opts.offset ?? 0));
  const { sql, args } = peopleSql(opts);
  const stage = opts.stage === undefined ? [] : [opts.stage];
  const res = await db
    .prepare(`SELECT * FROM (${sql}) ${stage.length ? "WHERE stage = ?" : opts.started ? "WHERE stage > 0" : ""} ORDER BY last DESC, visitor LIMIT ? OFFSET ?`)
    .bind(...args, ...stage, limit, offset)
    .all<JourneyPerson>();
  return res.results;
}

/** How many people stopped at each stage (index = stage). */
export async function countJourneyStages(db: D1Db, scope: JourneyScope = {}): Promise<number[]> {
  const { sql, args } = peopleSql(scope);
  const res = await db.prepare(`SELECT stage, COUNT(*) AS n FROM (${sql}) GROUP BY stage`).bind(...args).all<{ stage: number; n: number }>();
  return [0, 1, 2, 3, 4, 5].map((i) => res.results.find((r) => r.stage === i)?.n ?? 0);
}

/** The events of the people of one page of the list, by person, in order (the latest ones if there are too many). */
export async function loadJourneys(db: D1Db, visitors: string[], scope: JourneyScope = {}): Promise<Map<string, JourneyEventRow[]>> {
  const out = new Map<string, JourneyEventRow[]>(visitors.map((v) => [v, []]));
  if (!visitors.length) return out;
  const args: string[] = [...visitors];
  let when = "";
  if (scope.start) ((when += " AND at >= ?"), args.push(scope.start));
  if (scope.end) ((when += " AND at < ?"), args.push(scope.end));
  const res = await db
    .prepare(`SELECT visitor, id, tab, rid, at, kind, page, detail, q, NULL AS summary FROM journey_events WHERE visitor IN (${visitors.map(() => "?").join(", ")})${when} ORDER BY at DESC, id DESC LIMIT 6000`)
    .bind(...args)
    .all<JourneyEventRow & { visitor: string }>();
  for (const r of res.results.reverse()) out.get(r.visitor)?.push(r);
  return out;
}

/** The channel of the person's latest itinerary that has one (trips.via), when the history itself does not say it. */
export async function journeyVia(db: D1Db, visitor: string): Promise<string | null> {
  const r = await db.prepare("SELECT via FROM trips WHERE visitante = ? AND via IS NOT NULL AND via <> '' ORDER BY created_hour DESC LIMIT 1").bind(visitor).first<{ via: string }>();
  return r?.via ?? null;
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
      case "leu":
        return { ...base, icon: "calendar", text: `Leu até o fim o dia ${r.detail ?? "?"}` };
      case "fim":
        return { ...base, icon: "flag", text: "Chegou ao fim da página" };
      case "ingresso":
        return { ...base, icon: "ticket", text: `Clicou no ingresso: ${r.detail ?? "?"}` };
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
