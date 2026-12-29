/**
 * Card image of each ticketed sight (29/12/2026, home tabs by city): its own free photo, credited on the card and on
 * /creditos, or a drawing in brand colors when there is none (never a photo of another place, never the seller's
 * photos). Files and names by scripts/ticket-images.mjs.
 */
import images from "./ticket-images.json";

/** `source: "unsplash"` credits author and Unsplash; the others, author and license. */
export type TicketPhotoCredit = { source?: "unsplash"; author: string; author_url?: string; page_url: string; license: string };

const CREDITS: Partial<Record<keyof typeof images, TicketPhotoCredit>> = {
  "fg-big-wheel": { source: "unsplash", author: "Luiz Eduardo Vitesse", author_url: "https://unsplash.com/@eduardovitesse?utm_source=roteiro_sc&utm_medium=referral", page_url: "https://unsplash.com/photos/a-ferris-wheel-by-a-body-of-water-7TgrCMWV15Q?utm_source=roteiro_sc&utm_medium=referral", license: "Unsplash License" },
  "parque-unipraias": { source: "unsplash", author: "janilson furtado", author_url: "https://unsplash.com/@janilson_oficial?utm_source=roteiro_sc&utm_medium=referral", page_url: "https://unsplash.com/photos/a-couple-of-red-gondolas-hanging-from-a-wire-vFa152LPYFM?utm_source=roteiro_sc&utm_medium=referral", license: "Unsplash License" },
  "beto-carrero-world": { author: "Renato Soares, MTur Destinos", page_url: "https://www.flickr.com/photos/mturdestinos/39337720380/", license: "Domínio público" },
  "complexo-turistico-cristo-luz": { author: "Iure Góes", page_url: "https://commons.wikimedia.org/wiki/File:Noite_em_Cambori%C3%BA,_Cristo_Luz.jpg", license: "CC BY 2.0" },
  "barco-pirata-de-balneario-camboriu": { author: "yoryet", page_url: "https://commons.wikimedia.org/wiki/File:Barco_pirata_camboriu_-_panoramio.jpg", license: "CC BY 3.0" },
  "bioparque-zoo-pomerode": { author: "Marinelson Almeida", page_url: "https://commons.wikimedia.org/wiki/File:Zoo_de_Pomerode_-_SC_(8374114163).jpg", license: "CC BY 2.0" },
};

/** The credited ones, for /creditos. */
export const TICKET_PHOTO_CREDITS = CREDITS as Record<string, TicketPhotoCredit>;

export function ticketPhoto(id: string): { src: string; credit: TicketPhotoCredit | null } | null {
  if (!Object.hasOwn(images, id)) return null;
  const key = id as keyof typeof images;
  return { src: `/fotos/ingressos/${images[key]}`, credit: CREDITS[key] ?? null };
}
