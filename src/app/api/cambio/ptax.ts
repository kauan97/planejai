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

export type Ptax = { rate: number; date: string };

/** Latest quote of the response, or null when it is missing or absurd (never show a wrong dollar). */
export function parsePtax(body: unknown): Ptax | null {
  const rows = (body as { value?: unknown })?.value;
  if (!Array.isArray(rows)) return null;
  const quotes = rows
    .map((r) => r as { cotacaoVenda?: unknown; dataHoraCotacao?: unknown })
    .filter((r): r is { cotacaoVenda: number; dataHoraCotacao: string } => typeof r.cotacaoVenda === "number" && typeof r.dataHoraCotacao === "string" && /^\d{4}-\d{2}-\d{2}/.test(r.dataHoraCotacao))
    .sort((a, b) => (a.dataHoraCotacao < b.dataHoraCotacao ? -1 : 1));
  const last = quotes.at(-1);
  if (!last || last.cotacaoVenda < 1 || last.cotacaoVenda > 20) return null;
  return { rate: last.cotacaoVenda, date: last.dataHoraCotacao.slice(0, 10) };
}

/** R$ → US$, rounded to tens (it is an approximation, not a quote). */
export const toDollars = (reais: number, rate: number) => Math.round(reais / rate / 10) * 10;
