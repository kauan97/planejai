/**
 * Public content pages (/destinos/<cidade>/<pagina>): one JSON per page in content/<cidade>/, validated
 * here and by the quality gate in content.test.ts (design approved on 01/12/2026: JSON, not MDX).
 * Text never types a number the data has (climate, prices): data blocks render it. Text never says a
 * price, an opening time or a phone ("confira no site oficial").
 */
import { z } from "zod";
import { DESTINATION_IDS, type DestinationId } from "../data/destinations";

const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const Destino = z.enum(DESTINATION_IDS as [DestinationId, ...DestinationId[]]);

/** State-wide pages (/destinos/santa-catarina/...): not a destination of the engine (design of 02/12/2026). */
export const STATE_ID = "santa-catarina" as const;
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * A source behind the text. `validoAte`: the fact expires (Blue Flag season, a place closed for works, a court
 * decision); after that date content.test.ts fails with "revisar", so nobody has to remember (02/12/2026).
 */
const Fonte = z.object({ nome: z.string(), url: z.string().url(), consultadoEm: IsoDate, validoAte: IsoDate.optional() });

/** Minimal markdown: paragraphs, "- " lists, **bold** and [links](/path or https://…). Rendered by markdown.tsx. */
const Markdown = z.string().min(1);

export const ContentBlock = z.discriminatedUnion("tipo", [
  /** `ingressos`: sights this text talks about; their ticket buttons go below it, while the offer is valid (tickets.ts). */
  z.object({ tipo: z.literal("texto"), titulo: z.string().optional(), md: Markdown, ingressos: z.array(Slug).min(1).max(4).optional() }),
  /** Places from our data (runtime): photo, region, the reviewed reason, rain and access badges. */
  z.object({ tipo: z.literal("lugares"), titulo: z.string(), intro: Markdown.optional(), ids: z.array(Slug).min(2).max(12), destino: Destino.optional() }),
  /** A checklist: short items, each a fact or an action. */
  z.object({ tipo: z.literal("dicas"), titulo: z.string(), itens: z.array(z.string().min(8)).min(3).max(12) }),
  /** The 12-month climate table from our data (data/<destino>/climate.json): the text interprets, never types the numbers. */
  z.object({ tipo: z.literal("clima"), titulo: z.string(), intro: Markdown.optional(), regiao: Slug.optional() }),
  /**
   * An example itinerary built by the engine at build time ("N dias" pages): fixed group and month, the
   * destination itself as origin (no travel legs). The text around it never repeats stops or times.
   */
  z.object({ tipo: z.literal("roteiro"), titulo: z.string(), intro: Markdown.optional(), dias: z.number().int().min(2).max(10), mes: z.number().int().min(1).max(12), perfil: z.enum(["casal", "familia", "amigos"]) }),
  /** National holidays and long weekends of a year, from dates.ts (the text never types the dates). */
  z.object({ tipo: z.literal("feriados"), titulo: z.string(), intro: Markdown.optional(), ano: z.number().int().min(2026).max(2035) }),
  /** Opens the planner with the destination (and days) filled in. */
  z.object({ tipo: z.literal("cta"), titulo: z.string(), texto: z.string(), dias: z.number().int().min(1).max(15).optional(), mes: z.number().int().min(1).max(12).optional() }),
]);
export type ContentBlock = z.infer<typeof ContentBlock>;

export const ContentPage = z.object({
  destino: z.union([Destino, z.literal(STATE_ID)]),
  pagina: Slug,
  tipo: z.enum(["o-que-fazer", "como-se-preparar", "quando-ir", "onde-ficar", "dias", "lugar"]),
  /** <title>: the words people search ("O que fazer em Florianópolis: …"). */
  title: z.string().min(20).max(70),
  description: z.string().min(70).max(155),
  h1: z.string().min(10).max(90),
  /** The one query this page answers; unique across the site (no two pages competing). */
  queryAlvo: z.string().min(5),
  publicadoEm: IsoDate,
  revisadoEm: IsoDate,
  /** A real person signs (decided 02/12/2026: first-hand experience counts for travel content). */
  revisor: z.object({ nome: z.string().min(3), sobre: z.string().min(3) }),
  /** Written with AI support (offline, Claude Code) and reviewed: said on the page. */
  apoioIA: z.boolean(),
  /** Sources behind the facts in the text, with the date they were checked. */
  fontes: z.array(Fonte).min(1),
  /**
   * "Em 30 segundos" (06/12/2026, interview: guides felt massive on the phone): 3 to 5 short lines on top with
   * the answer, written by the copywriter. Same rules as the text (no price, hours or phone); never repeats the H1.
   */
  resumo: z.array(z.string().min(20).max(120)).length(3).optional(),
  /**
   * Cover of the guide's card on /destinos and the hub (06/12/2026): the id of a place in our data with a
   * reviewed photo, picked by hand (the first place's photo repeated across guides). No cover: an icon card.
   */
  capa: z.string().min(2).optional(),
  blocos: z.array(ContentBlock).min(3),
});
export type ContentPage = z.infer<typeof ContentPage>;

/**
 * Text of a city hub (/destinos/<cidade>), in content/hubs/<cidade>.json (02/12/2026): every hub had the
 * same generic paragraph, a duplicate-content risk across cities (seo-critic). Written by the copywriter.
 */
export const CityHubContent = z.object({
  destino: z.enum(DESTINATION_IDS as [DestinationId, ...DestinationId[]]),
  /** <title>, with the search words ("o que fazer", "onde ficar"...). */
  title: z.string().min(30).max(70),
  description: z.string().min(80).max(160),
  /** 80 to 150 words: where it is, who it suits, the best time (from the climate data), how to get there. No price. */
  intro: z.string().min(450).max(1100),
  /** Three guides to start with ("pagina" slugs of this city), shown above the full list. */
  comecar: z.array(z.string()).length(3),
  revisadoEm: IsoDate,
  fontes: z.array(Fonte).default([]),
});
export type CityHubContent = z.infer<typeof CityHubContent>;

/**
 * A place page (/destinos/<cidade>/<id>), design approved on 02/12/2026 (docs/desenho-paginas-lugar.md):
 * editorial text in content/lugares/<cidade>/<id>.json, by the copywriter; the facts the data already has
 * (region, photo and credit, access, sea, wind, nearby places, guides that cite it) come from the data.
 */
export const PlacePage = z.object({
  destino: Destino,
  /** The place id in our data: also its URL slug (stable; a rename goes through data:rename and a 301). */
  id: Slug,
  title: z.string().min(20).max(70),
  description: z.string().min(70).max(155),
  h1: z.string().min(5).max(90),
  /** The one query this page answers; unique across the site, guides included. */
  queryAlvo: z.string().min(5),
  /** Opening text: what the place is and who it suits, answered in the first lines. */
  intro: Markdown,
  /** 2 to 5 short sections: how to get there, the sea or the trail, best time, with children, what is near. */
  secoes: z.array(z.object({ titulo: z.string().min(3), md: Markdown })).min(2).max(5),
  publicadoEm: IsoDate,
  revisadoEm: IsoDate,
  revisor: z.object({ nome: z.string().min(3), sobre: z.string().min(3) }),
  fontes: z.array(Fonte).min(1),
});
export type PlacePage = z.infer<typeof PlacePage>;
