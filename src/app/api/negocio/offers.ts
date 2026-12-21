/**
 * Types and offers of "Cadastre seu negócio", shared by the server schema (business.ts, with zod) and the public form
 * (BusinessForm.tsx, no zod in the browser): one list, so the form never offers what the server drops.
 */
export const BUSINESS_TYPES = ["hospedagem", "restaurante", "bar", "passeio", "atracao", "transfer", "outro"] as const;
export const GENERAL_OFFERS = ["pet", "criancas", "acessivel", "estacionamento", "cafe", "reserva_online"] as const;
/**
 * What a transfer company tells us (travel-critic, 21/12/2026): car seat (CTB: required up to 7½ years, ride apps do
 * not guarantee one), airport or bus station pickup, night service, group van, surfboard/bike/stroller, private or
 * shared, waits for a late flight, foreign card (Argentines and Uruguayans). The routes go in `rotas`.
 */
export const TRANSFER_OFFERS = ["cadeirinha", "aeroporto", "noturno", "grupo", "bagagem", "privativo", "compartilhado", "espera_voo", "cartao_estrangeiro"] as const;
/** A transfer company that also runs tours, and a tour company that also does transfers. */
export const CROSS_OFFERS = ["tambem_passeio", "tambem_transfer"] as const;
export const BUSINESS_OFFERS = [...GENERAL_OFFERS, ...TRANSFER_OFFERS, ...CROSS_OFFERS] as const;
export type Offer = (typeof BUSINESS_OFFERS)[number];

/** Whether the form is about transfers: a transfer company, or a tour company that ticked "também faz transfer". */
export const doesTransfer = (tipo: string, oferece: readonly string[]) => tipo === "transfer" || (tipo === "passeio" && oferece.includes("tambem_transfer"));

/** The offers that make sense for a type (the form shows the same list): the rest are dropped on the server. */
export function offersFor(tipo: string, oferece: readonly string[]): readonly Offer[] {
  const transfer = doesTransfer(tipo, oferece);
  return [
    ...GENERAL_OFFERS.filter((o) => (tipo === "transfer" ? o === "criancas" || o === "acessivel" || o === "reserva_online" : true)),
    ...(transfer ? TRANSFER_OFFERS : []),
    ...(tipo === "transfer" ? (["tambem_passeio"] as const) : tipo === "passeio" ? (["tambem_transfer"] as const) : []),
  ];
}
