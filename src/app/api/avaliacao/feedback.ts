import { DESTINATION_IDS } from "@/data/destinations";
import { isCode } from "../link/link";
import { fromThisSite } from "../evento/event";

/**
 * "Esse roteiro ajudou?" (docs/desenho-d1-gravacao.md, item 3): rating 1-5, optional text up to 280
 * characters, "pode mostrar sem meu nome" and the short link code of the itinerary that was rated.
 */
export const FEEDBACK_MAX_TEXT = 280;
export const FEEDBACK_VIAS = ["tela", "pdf"] as const;
export const FEEDBACK_SIGNALS = ["pdf", "share", "scroll"] as const;

export type Feedback = {
  destino: string | null;
  dias: number | null;
  nota: number;
  texto: string | null;
  publicavel: boolean;
  linkCode: string | null;
  via: (typeof FEEDBACK_VIAS)[number];
  sinal: (typeof FEEDBACK_SIGNALS)[number] | null;
  /** The itinerary row of the rating's tab (trips.id), when the screen sent it. */
  rid: string | null;
};

/** Controls and invisible characters out, spaces collapsed; null when nothing is left. */
export function cleanText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, FEEDBACK_MAX_TEXT) : null;
}

export function readFeedback(body: unknown, headers: Headers, siteHost: string): Feedback | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  // Invisible field: people never fill it, form-filling robots do.
  if (typeof b.site === "string" && b.site !== "") return null;
  const nota = b.nota;
  if (typeof nota !== "number" || !Number.isInteger(nota) || nota < 1 || nota > 5) return null;
  const via = FEEDBACK_VIAS.find((v) => v === b.via);
  if (!via) return null;
  const linkCode = typeof b.r === "string" && isCode(b.r) ? b.r : null;
  const destino = typeof b.destino === "string" && (DESTINATION_IDS as readonly string[]).includes(b.destino) ? b.destino : null;
  const dias = typeof b.dias === "number" && Number.isInteger(b.dias) && b.dias >= 1 && b.dias <= 30 ? b.dias : null;
  // Without a code and without a destination there is nothing to read the rating against.
  if (!linkCode && !destino) return null;
  const texto = cleanText(b.texto);
  const sinal = FEEDBACK_SIGNALS.find((x) => x === b.sinal) ?? null;
  const rid = typeof b.rid === "string" && /^[a-z0-9]{12}$/.test(b.rid) ? b.rid : null;
  return { destino, dias, nota, texto, publicavel: Boolean(texto) && b.publicavel === true, linkCode, via, sinal, rid };
}

/** Destination and days from the stored itinerary query (a short link), when the screen did not send them. */
export function tripOfQuery(query: string): { destino: string | null; dias: number | null } {
  const params = new URLSearchParams(query);
  const destino = params.get("destino");
  const dias = Number(params.get("dias"));
  return {
    destino: destino && (DESTINATION_IDS as readonly string[]).includes(destino) ? destino : null,
    dias: Number.isInteger(dias) && dias >= 1 && dias <= 30 ? dias : null,
  };
}

export const FEEDBACK_INSERT =
  "INSERT INTO feedback (created_at, destino, dias, nota, texto, publicavel, aprovado, link_code, via, sinal) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?8, ?9)";
/** Feedback older than 24 months goes (privacy page); run on ~1% of writes instead of a cron job. */
export const FEEDBACK_PRUNE = "DELETE FROM feedback WHERE created_at < date('now', '-24 months')";
