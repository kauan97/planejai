/**
 * What the Métricas screen reads from the journeys (31/12/2026, docs/desenho-painel-admin.md): how far people get, how
 * much of the itinerary they read and which channel brings the ones who arrive. Always people (one visitor code, one
 * person), all from the same source, so the numbers of the screen agree with each other and with Jornadas.
 */
import { DEFAULTS } from "@/prototype/query";
import { STAGE_SQL } from "./journey";
import { channelOf, type Channel } from "./journey-view";
import { tripWhere, type TripFilter } from "./metrics";
import { hourRange, type Period } from "./period";
import type { D1Db } from "./store";

/** First Brasília day with journeys: before it there is nothing to count here. */
export const JOURNEY_SINCE = "2026-12-24";
/** How many days of the itinerary the reading card shows. */
export const READ_DAYS = 3;

export type ReachStep = { key: "formulario" | "quiz" | "sugestoes" | "roteiro"; pessoas: number; rate: number | null; stopped: number; worst: boolean };
/** `Sem origem`: the page did not tell the channel (every person from before 31/12/2026 without `via` in the URL). */
export type ChannelRow = { canal: Channel | "Sem origem"; comecaram: number; chegaram: number };
export type Reading = { opened: number; days: number[]; end: number };
export type Usage = {
  /** People who opened the form, and how many of them reached the itinerary. */
  started: number;
  reached: number;
  steps: ReachStep[];
  /** People who opened an itinerary without passing by the form (a link somebody sent, a ready guide trip). */
  byLink: number;
  channels: ChannelRow[];
  /** Null while no reading was recorded in the period. */
  reading: Reading | null;
};

type Row = { stage: number; started: number; opened: number; via: string | null; guide: number; readOpened: number; end: number } & Record<`d${number}`, number>;

/** Trips to one destination: the itinerary says it, or the answers do (the URL leaves the default destination out). */
function destinoHaving(destino?: string): { sql: string; args: string[] } {
  if (!destino) return { sql: "", args: [] };
  const absent = destino === DEFAULTS.destino ? " OR (kind = 'pagina' AND ('&' || q) LIKE '%&passo=_%' AND ('&' || q || '&') NOT LIKE '%&passo=0&%' AND ('&' || q) NOT LIKE '%&destino=%')" : "";
  return { sql: ` HAVING SUM(CASE WHEN (kind = 'roteiro' AND detail LIKE ?) OR (kind = 'pagina' AND ('&' || q || '&') LIKE ?)${absent} THEN 1 ELSE 0 END) > 0`, args: [`${destino} ·%`, `%&destino=${destino}&%`] };
}

/** The `via` of the earliest page that carried one: MIN() of "<at>|<query>". */
const viaOf = (first: string | null) => (first ? new URLSearchParams(first.slice(first.indexOf("|") + 1)).get("via") : null);

export async function usage(db: D1Db, period: Pick<Period, "from" | "to">, opts: { destino?: string } = {}): Promise<Usage> {
  const [start, end] = hourRange(period);
  const having = destinoHaving(opts.destino);
  // The reading is counted only over who opened an itinerary after it began to be recorded: before, everybody would look like "did not read".
  const since = (await db.prepare("SELECT MIN(at) AS at FROM journey_events WHERE kind IN ('leu', 'fim')").bind().first<{ at: string | null }>())?.at ?? null;
  const days = Array.from({ length: READ_DAYS }, (_, i) => `MAX(CASE WHEN kind = 'leu' AND detail LIKE '${i + 1} de %' THEN 1 ELSE 0 END) AS d${i + 1}`).join(", ");
  const res = await db
    .prepare(
      `SELECT MAX(${STAGE_SQL}) AS stage, MAX(CASE WHEN ${STAGE_SQL} BETWEEN 1 AND 3 THEN 1 ELSE 0 END) AS started, MAX(kind = 'roteiro') AS opened,
        MIN(CASE WHEN ('&' || q) LIKE '%&via=_%' THEN at || '|' || q END) AS via, MAX(CASE WHEN kind = 'marco' AND detail LIKE 'guia:%' THEN 1 ELSE 0 END) AS guide,
        MAX(CASE WHEN kind = 'roteiro' AND at >= ? THEN 1 ELSE 0 END) AS readOpened, ${days}, MAX(kind = 'fim') AS end
      FROM journey_events WHERE at >= ? AND at < ? GROUP BY visitor${having.sql}`,
    )
    // Without any reading yet, "9999" keeps the count at zero.
    .bind(since?.slice(0, 13) ?? "9999", start, end, ...having.args)
    .all<Row>();
  const rows = res.results;
  const starters = rows.filter((r) => r.started);
  const at = (n: number) => starters.filter((r) => r.stage >= n).length;
  const counts = [starters.length, at(2), at(3), at(4)];
  const lost = [0, 1, 2].map((i) => counts[i]! - counts[i + 1]!);
  const most = Math.max(...lost);
  const keys = ["formulario", "quiz", "sugestoes", "roteiro"] as const;

  const by = new Map<ChannelRow["canal"], ChannelRow>();
  for (const r of starters) {
    const via = viaOf(r.via);
    const canal = via ? channelOf(via) : r.guide ? "Guias" : "Sem origem";
    const c = by.get(canal) ?? { canal, comecaram: 0, chegaram: 0 };
    c.comecaram++;
    if (r.stage >= 4) c.chegaram++;
    by.set(canal, c);
  }
  const last = (c: ChannelRow) => (c.canal === "Sem origem" ? 2 : c.canal === "Outros" ? 1 : 0);

  const readers = rows.filter((r) => r.readOpened);
  return {
    started: counts[0]!,
    reached: counts[3]!,
    steps: keys.map((key, i) => ({ key, pessoas: counts[i]!, rate: counts[0] ? counts[i]! / counts[0] : null, stopped: lost[i] ?? 0, worst: most > 0 && lost[i] === most && lost.indexOf(most) === i })),
    byLink: rows.filter((r) => r.opened && !r.started).length,
    channels: [...by.values()].sort((a, b) => last(a) - last(b) || b.comecaram - a.comecaram),
    reading: readers.length ? { opened: readers.length, days: Array.from({ length: READ_DAYS }, (_, i) => readers.filter((r) => r[`d${i + 1}`]).length), end: readers.filter((r) => r.end).length } : null,
  };
}

/** Itineraries of the filter with at least one stop swapped, and their people. */
export async function swappedCount(db: D1Db, f: TripFilter): Promise<{ roteiros: number; pessoas: number }> {
  const w = tripWhere({ ...f, swapped: true });
  const r = await db.prepare(`SELECT COUNT(*) AS roteiros, COUNT(DISTINCT visitante) AS pessoas FROM trips WHERE ${w.sql}`).bind(...w.args).first<{ roteiros: number; pessoas: number }>();
  return r ?? { roteiros: 0, pessoas: 0 };
}

/** Which of the trips on screen had a stop swapped (by the visitor index). */
export async function swappedTrips(db: D1Db, trips: { id: string; visitante: string | null }[]): Promise<Set<string>> {
  const ids = new Set(trips.map((t) => t.id));
  const people = [...new Set(trips.flatMap((t) => t.visitante ?? []))].slice(0, 90);
  if (!people.length) return new Set();
  const res = await db.prepare(`SELECT DISTINCT rid FROM journey_events WHERE kind = 'troca' AND visitor IN (${people.map(() => "?").join(", ")})`).bind(...people).all<{ rid: string | null }>();
  return new Set(res.results.flatMap((r) => (r.rid && ids.has(r.rid) ? r.rid : [])));
}
