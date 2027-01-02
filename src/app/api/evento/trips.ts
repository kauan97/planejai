/**
 * One row per itinerary (migrations/0009_metrics.sql `trips`) and the places ranking (`place_hits`), written by the
 * funnel beacon (route.ts) when it carries the tab's itinerary id. Whitelisted fields only: the browser sends a
 * summary, never the query, and the summary has no `gest`, ages, cuisine or diet (trips.test.ts).
 * The admin panel reads them (docs/desenho-painel-admin.md, fase 2).
 */
import { DESTINATION_IDS, DESTINATIONS, type DestinationId } from "@/data/destinations";
import { addFeed } from "../feed";
import { brDay } from "@/app/api/day";

export const TRIP_ID = /^[a-z0-9]{12}$/;
export const PLACE_ID = /^[a-z0-9-]{1,80}$/;
export const MAX_PLACES = 80;
export const BUDGET_BANDS = ["ate-2k", "2-5k", "5-10k", "10k-mais"] as const;

/** The whitelisted summary of an itinerary, as the browser sends it with "roteiro" (track.ts tripSummary). */
export type TripSummary = {
  dias: number | null;
  versao: number | null;
  mes: number | null;
  adultos: number | null;
  criancas: number | null;
  categoria: string | null;
  ocasiao: string | null;
  orcamento: (typeof BUDGET_BANDS)[number] | null;
  origemUf: string | null;
};

/** Every key a summary may have: anything else in the beacon is dropped (never `gest`). */
export const SUMMARY_KEYS = ["dias", "versao", "mes", "adultos", "criancas", "categoria", "ocasiao", "orcamento", "uf"] as const;

const intIn = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);
const word = (v: unknown) => (typeof v === "string" && /^[a-z-]{2,30}$/.test(v) ? v : null);

export function readSummary(raw: unknown): TripSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  return {
    dias: intIn(t.dias, 1, 30),
    versao: intIn(t.versao, 1, 9),
    mes: intIn(t.mes, 1, 12),
    adultos: intIn(t.adultos, 0, 20),
    criancas: intIn(t.criancas, 0, 20),
    categoria: word(t.categoria),
    ocasiao: word(t.ocasiao),
    orcamento: BUDGET_BANDS.find((b) => b === t.orcamento) ?? null,
    origemUf: typeof t.uf === "string" && /^[a-z]{2}$/.test(t.uf) ? t.uf : null,
  };
}

export function readPlaces(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((p): p is string => typeof p === "string" && PLACE_ID.test(p)))].slice(0, MAX_PLACES);
}

/** The D1 subset used here (also a FeedDb). */
export type TripDb = {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } };
  batch?(stmts: unknown[]): Promise<unknown>;
};

export const TRIP_INSERT =
  "INSERT OR IGNORE INTO trips (id, created_hour, destino, dias, versao, via, mes, adultos, criancas, categoria, ocasiao, orcamento, origem_uf, visitante, guia, created_min) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)";
/** Another version of the same itinerary is a variation, not a new itinerary. */
export const TRIP_VERSION = "UPDATE trips SET versao = ?1, versoes = versoes + 1 WHERE id = ?2 AND versao IS NOT ?1";
export const TRIP_RATING = "UPDATE trips SET rating = ?1 WHERE id = ?2";
export const PLACE_HIT = "INSERT INTO place_hits (day, destino, place_id, kind, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, destino, place_id, kind) DO UPDATE SET n = n + 1";
export const TRIPS_PRUNE = "DELETE FROM trips WHERE created_hour < strftime('%Y-%m-%dT%H', 'now', '-365 days')";
/** One row per Brasília day × visitor that opened the form (migrations/0018_form_starts.sql). */
export const START_INSERT = "INSERT OR IGNORE INTO starts (day, visitante) VALUES (?1, ?2)";
export const STARTS_PRUNE = "DELETE FROM starts WHERE day < date('now', '-365 days')";
/** Funnel per person (23/12/2026, migrations/0021_form_steps.sql): the first time of each step per person and day. */
export const STEP_INSERT = "INSERT OR IGNORE INTO steps (day, step, visitante, secs) VALUES (?1, ?2, ?3, ?4)";
export const STEPS_PRUNE = "DELETE FROM steps WHERE day < date('now', '-365 days')";

/** The cards of the form and Continuar (26/12/2026, migrations/0032_form_cards.sql): first touch, never the value. */
export const FORM_CARDS = ["f-origem", "f-quem", "f-quando", "f-extras", "f-continuar"] as const;
export type FormCard = (typeof FORM_CARDS)[number];
const isFormCard = (d: string | null): d is FormCard => (FORM_CARDS as readonly (string | null)[]).includes(d);

/** The steps between the form and the PDF, in order (the form itself is `starts`). */
export const FORM_STEPS = [...FORM_CARDS, "q1", "q2", "q3", "q4", "q5", "q6", "q7", "sugestoes", "escolha", "roteiro", "pdf", "compartilhar"] as const;
export type FormStep = (typeof FORM_STEPS)[number];

/** Which step an event marks: a card of the form by its name, a quiz question by its number, the rest by the event. */
export function stepOf(event: string, detail: string | null): FormStep | null {
  if (event === "quiz") {
    const n = detail?.match(/^pergunta-([1-7])$/)?.[1];
    return n ? (`q${n}` as FormStep) : null;
  }
  if (event === "formulario") return isFormCard(detail) ? detail : null;
  return event === "sugestoes" || event === "escolha" || event === "roteiro" || event === "pdf" || event === "compartilhar" ? event : null;
}
export const PLACE_HITS_PRUNE = "DELETE FROM place_hits WHERE day < date('now', '-13 months')";

/** The first of each action only: a second PDF never moves pdf_at. */
const ACTION_COLUMN = { pdf: "pdf_at", compartilhar: "shared_at", salvar: "saved_at", reserva: "booked_at", personalizar: "personalized_at" } as const;
export type TripAction = keyof typeof ACTION_COLUMN;
export const isTripAction = (e: string): e is TripAction => e in ACTION_COLUMN;
export const actionSql = (e: TripAction) => `UPDATE trips SET ${ACTION_COLUMN[e]} = ?1 WHERE id = ?2 AND ${ACTION_COLUMN[e]} IS NULL`;

/** Totals that ring the bell once (tech lead: see growth without running commands). */
export const MILESTONES = [1, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];

const changed = (res: unknown) => ((res as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0) > 0;
const hour = (now: Date) => now.toISOString().slice(0, 13);

async function hitPlaces(db: TripDb, destino: string, places: string[], kind: "roteiro" | "pdf", now: Date): Promise<void> {
  if (!places.length) return;
  const day = brDay(now);
  const stmts = places.map((p) => db.prepare(PLACE_HIT).bind(day, destino, p, kind));
  // One round trip when the binding has batch (D1); one by one otherwise (tests).
  if (db.batch) await db.batch(stmts);
  else for (const s of stmts) await s.run();
}

/** "roteiro" with an id: the row (or a new version of it), its places and, on a round total, a milestone. */
export async function recordTrip(
  db: TripDb,
  ev: { rid: string; destino: string; via: string; summary: TripSummary; places: string[]; visitor?: string | null; guide?: string | null },
  now = new Date(),
): Promise<void> {
  if (!(DESTINATION_IDS as readonly string[]).includes(ev.destino)) return;
  const s = ev.summary;
  const inserted = changed(
    await db
      .prepare(TRIP_INSERT)
      .bind(ev.rid, hour(now), ev.destino, s.dias, s.versao, ev.via, s.mes, s.adultos, s.criancas, s.categoria, s.ocasiao, s.orcamento, s.origemUf, ev.visitor && TRIP_ID.test(ev.visitor) ? ev.visitor : null, ev.guide && /^\/destinos\/[a-z0-9/-]{1,120}$/.test(ev.guide) ? ev.guide : null, now.getUTCMinutes())
      .run(),
  );
  if (!inserted) {
    await db.prepare(TRIP_VERSION).bind(s.versao, ev.rid).run();
    return;
  }
  await hitPlaces(db, ev.destino, ev.places, "roteiro", now);
  const total = (await db.prepare("SELECT COUNT(*) AS n FROM trips").bind().first<{ n: number }>())?.n ?? 0;
  if (MILESTONES.includes(total)) {
    await addFeed(db, { kind: "marco", dedupe: `marco:roteiros:${total}`, title: total === 1 ? "Primeiro roteiro registrado" : `${total} roteiros registrados`, href: "/admin/roteiros" }, now);
  }
  if (Math.random() < 0.01) {
    await db.prepare(TRIPS_PRUNE).bind().run();
    await db.prepare(PLACE_HITS_PRUNE).bind().run();
    await db.prepare(STARTS_PRUNE).bind().run();
    await db.prepare(STEPS_PRUNE).bind().run();
  }
}

/** pdf / compartilhar / salvar / reserva / personalizar with an id: the first of each; the first PDF also counts its places. */
export async function recordTripAction(
  db: TripDb,
  ev: { rid: string; event: TripAction; destino: string; places: string[] },
  now = new Date(),
): Promise<void> {
  const first = changed(await db.prepare(actionSql(ev.event)).bind(now.toISOString(), ev.rid).run());
  if (!first || ev.event !== "pdf") return;
  await hitPlaces(db, ev.destino, ev.places, "pdf", now);
  const pdfs = (await db.prepare("SELECT COUNT(*) AS n FROM trips WHERE destino = ?1 AND pdf_at IS NOT NULL").bind(ev.destino).first<{ n: number }>())?.n ?? 0;
  if (pdfs === 1) await addFeed(db, { kind: "marco", dedupe: `marco:pdf:${ev.destino}`, title: `Primeiro PDF de ${(DESTINATION_IDS as readonly string[]).includes(ev.destino) ? DESTINATIONS[ev.destino as DestinationId].shortName : ev.destino}`, href: "/admin/roteiros" }, now);
}

/** "inicio" with a visitor code: this person opened the form today (reach per person in the admin). */
export async function recordStart(db: TripDb, visitor: string, now = new Date()): Promise<void> {
  if (!TRIP_ID.test(visitor)) return;
  await db.prepare(START_INSERT).bind(brDay(now), visitor).run();
}

/** A step after the form, once per person and day (the first time wins). */
export async function recordStep(db: TripDb, step: FormStep, visitor: string, secs: number | null, now = new Date()): Promise<void> {
  if (!TRIP_ID.test(visitor) || !(FORM_STEPS as readonly string[]).includes(step)) return;
  await db.prepare(STEP_INSERT).bind(brDay(now), step, visitor, secs).run();
}
