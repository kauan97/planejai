/**
 * Dollar PTAX (Banco Central do Brasil, open data, free): the selling rate of the last business day, for the
 * "≈ US$" next to the total on the Spanish screens (E3, 19/12/2026). The budget stays in reais: a dollar or peso
 * value never becomes the budget.
 */

/** Olinda wants MM-DD-YYYY. */
const us = (iso: string) => `${iso.slice(5, 7)}-${iso.slice(8, 10)}-${iso.slice(0, 4)}`;

/** The last 10 days: covers weekends and holidays (no quote on those days). */
export function ptaxUrl(today: string): string {
  const from = new Date(`${today}T12:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 10);
  const params = `@dataInicial='${us(from.toISOString().slice(0, 10))}'&@dataFinalCotacao='${us(today)}'&$format=json&$select=cotacaoVenda,dataHoraCotacao`;
  return `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?${params}`;
}

/** `ecb`: the European Central Bank reference rate (Frankfurter, open data), used when the Banco Central refuses
 * the request: Olinda answers 403 to Cloudflare's IPs (seen in production on 19/12/2026). */
export type Ptax = { rate: number; date: string; source: "ptax" | "ecb" };

export const ECB_URL = "https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL";

const sane = (rate: number) => rate >= 1 && rate <= 20;

/** `{ date, rates: { BRL } }` from Frankfurter, or null when it is missing or absurd. */
export function parseEcb(body: unknown): Ptax | null {
  const b = body as { date?: unknown; rates?: { BRL?: unknown } } | null;
  const rate = b?.rates?.BRL;
  const date = b?.date;
  if (typeof rate !== "number" || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !sane(rate)) return null;
  return { rate, date, source: "ecb" };
}

/** Latest quote of the response, or null when it is missing or absurd (never show a wrong dollar). */
export function parsePtax(body: unknown): Ptax | null {
  const rows = (body as { value?: unknown })?.value;
  if (!Array.isArray(rows)) return null;
  const quotes = rows
    .map((r) => r as { cotacaoVenda?: unknown; dataHoraCotacao?: unknown })
    .filter((r): r is { cotacaoVenda: number; dataHoraCotacao: string } => typeof r.cotacaoVenda === "number" && typeof r.dataHoraCotacao === "string" && /^\d{4}-\d{2}-\d{2}/.test(r.dataHoraCotacao))
    .sort((a, b) => (a.dataHoraCotacao < b.dataHoraCotacao ? -1 : 1));
  const last = quotes.at(-1);
  if (!last || !sane(last.cotacaoVenda)) return null;
  return { rate: last.cotacaoVenda, date: last.dataHoraCotacao.slice(0, 10), source: "ptax" };
}

/** R$ → US$, rounded to tens (it is an approximation, not a quote). */
export const toDollars = (reais: number, rate: number) => Math.round(reais / rate / 10) * 10;
