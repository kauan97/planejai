/**
 * Types and offers of "Cadastre seu negócio", shared by the server schema (business.ts, with zod) and the public form
 * (BusinessForm.tsx, no zod in the browser): one list, so the form never offers what the server drops.
 */
export const BUSINESS_TYPES = ["hospedagem", "temporada", "restaurante", "bar", "passeio", "atracao", "transfer", "outro"] as const;
/** Lodging that may send photos: an inn, and a house or flat let by its owner (22/12/2026). */
export const PHOTO_TYPES = ["hospedagem", "temporada"] as const;
export const hasPhotos = (tipo: string) => (PHOTO_TYPES as readonly string[]).includes(tipo);
/** "Casa ou apartamento de temporada" (22/12/2026, tech lead: owners who let their own houses). */
export const isRental = (tipo: string) => tipo === "temporada";
/** Who may give a Cadastur number: lodging, tour and transfer companies (the register's own activities, 24/12/2026). */
export const asksCadastur = (tipo: string) => tipo === "hospedagem" || tipo === "passeio" || tipo === "transfer";
/** Walking distance to the beach, in bands: what a family weighs first in a holiday house. */
export const BEACH_DISTANCE = ["100", "300", "800", "longe"] as const;
/** How the car and the stroller reach the house (travel-critic, 22/12/2026): hillside houses are common in Bombinhas. */
export const ACCESS = ["asfalto", "terra", "escadaria"] as const;
export const GENERAL_OFFERS = ["pet", "criancas", "acessivel", "estacionamento", "cafe", "reserva_online"] as const;
/**
 * What a transfer company tells us (travel-critic, 21/12/2026): car seat (CTB: required up to 7½ years, ride apps do
 * not guarantee one), airport or bus station pickup, night service, group van, surfboard/bike/stroller, private or
 * shared, waits for a late flight, foreign card (Argentines and Uruguayans). The routes go in `rotas`.
 */
export const TRANSFER_OFFERS = ["cadeirinha", "aeroporto", "noturno", "grupo", "bagagem", "privativo", "compartilhado", "espera_voo", "cartao_estrangeiro"] as const;
/** A transfer company that also runs tours, and a tour company that also does transfers. */
export const CROSS_OFFERS = ["tambem_passeio", "tambem_transfer"] as const;
/**
 * What a holiday house has (22/12/2026): a family needs a kitchen and bed linen, and a crib or high chair for a baby;
 * a washer matters on stays of a week. The parking spaces are a number of their own (`vagas`).
 */
export const RENTAL_OFFERS = ["cozinha", "roupa_cama", "ar", "wifi", "lavadora", "churrasqueira", "piscina", "piscina_condominio", "berco"] as const;
export const BUSINESS_OFFERS = [...GENERAL_OFFERS, ...TRANSFER_OFFERS, ...CROSS_OFFERS, ...RENTAL_OFFERS] as const;
export type Offer = (typeof BUSINESS_OFFERS)[number];

/** Whether the form is about transfers: a transfer company, or a tour company that ticked "também faz transfer". */
export const doesTransfer = (tipo: string, oferece: readonly string[]) => tipo === "transfer" || (tipo === "passeio" && oferece.includes("tambem_transfer"));

/** Whether the form is about tours: a tour company, or a transfer company that ticked "também faz passeios". */
export const doesTours = (tipo: string, oferece: readonly string[]) => tipo === "passeio" || (tipo === "transfer" && oferece.includes("tambem_passeio"));

type GeneralOffer = (typeof GENERAL_OFFERS)[number];
/**
 * The general offers that make sense for each type (tech lead, 21/12/2026: no breakfast on a bar). A transfer's
 * children answer is the car seat; parking means nothing to it.
 */
export const OFFERS_BY_TYPE: Record<(typeof BUSINESS_TYPES)[number], readonly GeneralOffer[]> = {
  hospedagem: ["pet", "criancas", "acessivel", "estacionamento", "cafe", "reserva_online"],
  temporada: ["pet", "criancas", "acessivel"],
  restaurante: ["pet", "criancas", "acessivel", "estacionamento", "reserva_online"],
  bar: ["pet", "acessivel", "estacionamento", "reserva_online"],
  passeio: ["pet", "criancas", "acessivel", "estacionamento", "reserva_online"],
  atracao: ["pet", "criancas", "acessivel", "estacionamento", "reserva_online"],
  transfer: ["pet", "acessivel", "reserva_online"],
  outro: ["pet", "criancas", "acessivel", "estacionamento", "reserva_online"],
};

/** The offers that make sense for a type (the form shows the same list): the rest are dropped on the server. */
export function offersFor(tipo: string, oferece: readonly string[]): readonly Offer[] {
  const general = OFFERS_BY_TYPE[tipo as keyof typeof OFFERS_BY_TYPE] ?? [];
  return [
    ...general,
    ...(isRental(tipo) ? RENTAL_OFFERS : []),
    ...(doesTransfer(tipo, oferece) ? TRANSFER_OFFERS : []),
    ...(tipo === "transfer" ? (["tambem_passeio"] as const) : tipo === "passeio" ? (["tambem_transfer"] as const) : []),
  ];
}
