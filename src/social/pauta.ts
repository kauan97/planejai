/**
 * The day's research for the automatic reels (docs/desenho-reels-automaticos.md): docs/marketing/pautas/AAAA-MM-DD.json.
 * The Claude writes it at 9h in the automation session; the panel and the reel's `script.pauta` point at it.
 * Every fact carries a source and its date: a theme without a source does not get in (the AI never invents).
 */
import { z } from "zod";

export const PAUTAS_DIR = "docs/marketing/pautas";

const Source = z.object({ label: z.string().trim().min(3).max(160), url: z.url({ protocol: /^https?$/ }), date: z.iso.date() }).strict();

/** 0 to 5 each; `total` is their sum, used to rank. */
const Score = z
  .object({
    decisao: z.number().int().min(0).max(5),
    atualidade: z.number().int().min(0).max(5),
    gancho: z.number().int().min(0).max(5),
    variedade: z.number().int().min(0).max(5),
    imagem: z.number().int().min(0).max(5),
  })
  .strict();

const Candidate = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    tema: z.string().trim().min(5).max(120),
    /** The first 2 seconds: a number, a question or a contradiction. */
    gancho: z.string().trim().min(5).max(120),
    /** Why today: news, forecast, season, holiday, or "dica" for the evergreen bank. */
    porQueAgora: z.string().trim().min(5).max(300),
    fatos: z.array(z.object({ texto: z.string().trim().min(5).max(300), fonte: Source }).strict()).min(1).max(8),
    /** Guide live by the publishing day (post.json `link`). */
    guia: z.string().regex(/^\/destinos\/[a-z0-9-]+(\/[a-z0-9-]+)?$/),
    nota: Score,
    /** Why it lost, when it did (repeats a recent post, no good photo, no source...). */
    descartada: z.string().trim().min(3).max(200).optional(),
  })
  .strict();

export const PautaDaySchema = z
  .object({
    /** The day the reels go out (the research is done the day before). */
    dia: z.iso.date(),
    geradaEm: z.iso.datetime({ offset: true }),
    candidatas: z.array(Candidate).min(2).max(15),
    /** One per slot: candidate id and the post id made from it. */
    escolhidas: z.array(z.object({ slot: z.iso.datetime({ offset: true }), candidata: z.string(), post: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/) }).strict()).min(1).max(2),
    /** The theme of the next day's first reel, announced at the end of the last reel ("Amanhã: ..."). */
    reserva: z.string(),
  })
  .strict()
  .superRefine((d, ctx) => {
    const ids = new Set(d.candidatas.map((c) => c.id));
    for (const e of d.escolhidas) {
      if (!ids.has(e.candidata)) ctx.addIssue({ code: "custom", path: ["escolhidas"], message: `candidata ${e.candidata} não existe` });
      if (d.candidatas.find((c) => c.id === e.candidata)?.descartada) ctx.addIssue({ code: "custom", path: ["escolhidas"], message: `${e.candidata} foi descartada` });
      if (!e.slot.startsWith(d.dia)) ctx.addIssue({ code: "custom", path: ["escolhidas"], message: `horário ${e.slot} fora do dia ${d.dia}` });
    }
    if (!ids.has(d.reserva)) ctx.addIssue({ code: "custom", path: ["reserva"], message: `reserva ${d.reserva} não existe` });
  });
export type PautaDay = z.infer<typeof PautaDaySchema>;
