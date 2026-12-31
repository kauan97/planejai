import { TICKET_SIGHTS } from "@/prototype/ticket-list";
import type { BookingKind, BookingSegment, TicketRow } from "./metrics";

export type BookingLine = { key: "hospedagem" | "ingressos" | "passagem" | "carro" | "passeio" | "outros"; cliques: number; sights: { place: string; cliques: number }[] };
export type BookingSummary = { cliques: number; parceiro: number; lines: BookingLine[] };

const LINE_OF: Record<BookingKind, BookingLine["key"]> = { hospedagem: "hospedagem", voo: "passagem", onibus: "passagem", carro: "carro", passeio: "passeio", seguro: "outros", esim: "outros" };
const DESTINO_OF = new Map<string, string>(TICKET_SIGHTS.map((t) => [t.id, t.destino]));

/**
 * One line per kind of booking, tickets included (taps, not people). A ticket tapped inside the itinerary is recorded
 * twice, as a ticket and as a `passeio` click, so those leave the `passeio` line.
 */
export function bookingSummary(segments: BookingSegment[], tickets: TicketRow[], destino?: string): BookingSummary {
  const sold = tickets.filter((t) => t.cliques > 0 && (!destino || DESTINO_OF.get(t.place) === destino));
  const ticketTaps = sold.reduce((n, t) => n + t.cliques, 0);
  const inItinerary = sold.reduce((n, t) => n + (t.bySource.roteiro ?? 0), 0);
  const lines = new Map<BookingLine["key"], number>();
  let parceiro = ticketTaps;
  for (const s of segments) {
    const twice = s.kind === "passeio" ? inItinerary : 0;
    lines.set(LINE_OF[s.kind], (lines.get(LINE_OF[s.kind]) ?? 0) + Math.max(0, s.cliques - twice));
    parceiro += Math.max(0, s.programs.reduce((n, p) => n + p.parceiro, 0) - twice);
  }
  if (ticketTaps) lines.set("ingressos", ticketTaps);
  const all = [...lines].filter(([, n]) => n > 0).map(([key, cliques]) => ({ key, cliques, sights: key === "ingressos" ? sold.map(({ place, cliques }) => ({ place, cliques })).sort((a, b) => b.cliques - a.cliques) : [] }));
  return { cliques: all.reduce((n, l) => n + l.cliques, 0), parceiro, lines: all.sort((a, b) => b.cliques - a.cliques) };
}
