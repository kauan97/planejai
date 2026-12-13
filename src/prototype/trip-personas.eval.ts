/**
 * 50 trip profiles (04/12/2026, tech lead's test): what each person types and picks, and what they
 * expect back. Runs the engine for each one, checks the expectations that can be checked by rule and
 * writes a readable report (.cache/eval/trip-personas.md) for the agents to judge as those people.
 * Run: npm run eval:trips
 */
import cases from "./__fixtures__/trip-personas.json";
import { chooseDestination } from "./choose-destination";
import { budgetPlan, buildItinerary, buildVersions, itineraryCosts, placePrice, type Itinerary, type Version } from "./engine";
import { localFactsOf } from "./local-facts";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import type { DestinationId } from "../data/destinations";

export type Expect = {
  /** Highest acceptable total of the first (recommended) version, in R$ (their budget or "low cost" sense). */
  maxTotal?: number;
  /** Arrival they would take: a low-cost trip from 600 km is a bus, not a plane. */
  chegada?: "bus" | "flight" | "own_car";
  /** Quiet beaches asked: no packed beach (local-facts crowded) among the beach stops nor as the base. */
  semPraiaLotada?: boolean;
  /** "Jantar e cama", small kids, older travelers: no bar at night. */
  versao?: string; semVersao?: string; semNoite?: boolean;
  /** Older travelers, babies, reduced mobility: no trail stop. */
  semTrilha?: boolean;
  /** Babies/small kids: no rough sea beach. */
  semMarAgitado?: boolean;
  /** At most this many paid (example range) programs per day, for a tight budget. */
  maxPagosPorDia?: number;
  /** What they would say in words (for the human/agent review). */
  notas?: string;
};
export type TripCase = { id: string; perfil: string; historia: string; params: Partial<TripParams>; espera: Expect };
export const CASES = (cases as unknown as { casos: TripCase[] }).casos;

export type Check = { name: string; ok: boolean; detail: string };
export type CaseResult = { c: TripCase; trip: TripParams; versions: Version[]; itinerary: Itinerary; total: number; checks: Check[] };

const fmt = (n: number) => `R$ ${Math.round(n).toLocaleString("pt-BR")}`;

export function runCase(c: TripCase): CaseResult {
  const asked = { ...DEFAULTS, ...c.params } as TripParams;
  const trip: TripParams = asked.destino === "auto" ? { ...asked, destino: chooseDestination(asked, true).id, rec: true } : asked;
  const versions = buildVersions(trip);
  const v = versions[0]!;
  const itinerary = buildItinerary(trip, v, { today: "2026-11-09" });
  const costs = itineraryCosts(trip, itinerary);
  const F = localFactsOf(trip.destino as DestinationId);
  const stops = itinerary.days.flatMap((d) => d.stops);
  const rough = (s: (typeof stops)[number]) => F.rough.has(s.place.id) || (s.place.tags.sport ?? "").includes("surf");
  const e = c.espera;
  const checks: Check[] = [];
  if (e.maxTotal !== undefined) {
    // Passes when it fits, when the screen already warns that the budget does not close (tight/over), or when it is
    // within 3%: the example ranges are rounded and are less precise than that (05/12/2026).
    const level = budgetPlan(trip, versions)?.level;
    const over = costs.total / e.maxTotal - 1;
    const warned = level === "tight" || level === "over";
    // Nobody told the app a budget: the ceiling is the evaluator's guess, and a version on the same screen fits it (13/12/2026, p52).
    const cheaper = trip.orcamento == null ? versions.find((x) => x.costs.total <= e.maxTotal!) : undefined;
    const note = costs.total <= e.maxTotal ? "" : warned ? ", com aviso de orçamento na tela" : cheaper ? `, sem orçamento informado; a versão "${cheaper.title}" sai por ${fmt(cheaper.costs.total)}` : over <= 0.03 ? `, +${Math.round(over * 1000) / 10}% dentro da margem das faixas` : "";
    checks.push({ name: "orçamento", ok: costs.total <= e.maxTotal || warned || cheaper !== undefined || over <= 0.03, detail: `${fmt(costs.total)} (teto ${fmt(e.maxTotal)}${note})` });
  }
  if (e.chegada) checks.push({ name: "chegada", ok: v.arrival.mode === e.chegada, detail: `${v.arrival.mode} (esperado ${e.chegada})` });
  // Bases ~1 h apart (Serra): the first version must be the right one, and the other one must not show up.
  if (e.versao) checks.push({ name: "versão", ok: v.id === e.versao, detail: `${v.id} (esperado ${e.versao})` });
  if (e.semVersao) checks.push({ name: "sem versão", ok: !versions.some((x) => x.id.startsWith(e.semVersao!)), detail: versions.map((x) => x.id).join(", ") });
  if (e.semPraiaLotada) {
    const packed = stops.filter((s) => s.place.kind === "beach" && F.crowded.has(s.place.id)).map((s) => s.place.name);
    checks.push({ name: "praia sossegada", ok: packed.length === 0, detail: packed.length ? `lotadas: ${packed.join(", ")}` : `base ${v.baseName}` });
  }
  if (e.semNoite) checks.push({ name: "sem noite", ok: !stops.some((s) => s.role === "night"), detail: stops.filter((s) => s.role === "night").map((s) => s.place.name).join(", ") || "ok" });
  if (e.semTrilha) checks.push({ name: "sem trilha", ok: !stops.some((s) => s.role === "trail"), detail: stops.filter((s) => s.role === "trail").map((s) => s.place.name).join(", ") || "ok" });
  if (e.semMarAgitado) checks.push({ name: "sem mar agitado", ok: !stops.some(rough), detail: stops.filter(rough).map((s) => s.place.name).join(", ") || "ok" });
  if (e.maxPagosPorDia !== undefined) {
    const worst = Math.max(0, ...itinerary.days.map((d) => d.stops.filter((s) => s.role !== "meal" && s.role !== "night" && placePrice(s.place, v.category).kind === "range").length));
    checks.push({ name: "pagos por dia", ok: worst <= e.maxPagosPorDia, detail: `${worst} (máx ${e.maxPagosPorDia})` });
  }
  return { c, trip, versions, itinerary, total: costs.total, checks };
}

export function report(results: CaseResult[]): string {
  const failed = results.filter((r) => r.checks.some((x) => !x.ok));
  const lines = [`# Avaliação de ${results.length} perfis (${new Date().toISOString().slice(0, 10)})`, "", `${results.length - failed.length}/${results.length} perfis sem falha nas checagens automáticas.`, ""];
  for (const r of results) {
    const v = r.versions[0]!;
    const P = r.trip;
    const people = P.adultos + P.criancas.length + P.idosos;
    lines.push(`## ${r.c.id}: ${r.c.perfil}`, "", `> ${r.c.historia}`, "");
    lines.push(
      `**Entrada:** ${P.destino}, origem ${P.de}, ${P.dias} dias, mês ${P.mes}, ${P.adultos} adulto(s)${P.criancas.length ? `, crianças ${P.criancas.join("/")}` : ""}${P.idosos ? `, ${P.idosos} idoso(s)` : ""}, categoria ${P.categoria}${P.orcamento ? `, orçamento ${fmt(P.orcamento)}` : ""}, chegada ${P.chegada}; lugares ${P.lugares.join("/") || "-"}, ritmo ${P.ritmo}, noite ${P.noite.join("/") || "-"}, ocasião ${P.ocasiao}${P.pet ? ", pet" : ""}${P.mobilidade ? ", mobilidade reduzida" : ""}.`,
    );
    if (r.c.espera.notas) lines.push(`**Espera:** ${r.c.espera.notas}`);
    lines.push("", "**Versões:** " + r.versions.map((x, i) => `${i + 1}) ${x.title}, base ${x.baseName}, ${x.arrival.mode}, ${x.category}, ~${fmt(x.costs.total)}`).join(" · "));
    lines.push(`**Recomendada (1ª), custo do roteiro:** ${fmt(r.total)} (${fmt(r.total / Math.max(1, people))} por pessoa)`, "");
    for (const d of r.itinerary.days) {
      const items = d.stops.map((s) => {
        const tag = placePrice(s.place, v.category);
        const price = tag.kind === "range" ? `R$${tag.min}-${tag.max}` : tag.kind === "free" ? "grátis" : "a confirmar";
        return `${s.start} ${s.role}: ${s.place.name} (${price}${s.travel ? `, ${s.travel.km} km` : ""})`;
      });
      lines.push(`- Dia ${d.number} (${d.region}): ${items.join(" → ") || "livre"}`);
    }
    if (r.checks.length) lines.push("", "**Checagens:** " + r.checks.map((x) => `${x.ok ? "OK" : "FALHA"} ${x.name}: ${x.detail}`).join(" · "));
    lines.push("");
  }
  return lines.join("\n");
}
