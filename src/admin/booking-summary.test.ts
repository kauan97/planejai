import { expect, it } from "vitest";
import { TICKET_SIGHTS } from "@/prototype/ticket-list";
import { bookingSummary } from "./booking-summary";
import type { BookingSegment } from "./metrics";

const seg = (kind: BookingSegment["kind"], cliques: number, parceiro: number): BookingSegment => ({ kind, cliques, programs: [{ program: "x", cliques, parceiro, semParceiro: cliques - parceiro, lista: 0 }] });
const bc = TICKET_SIGHTS.find((t) => t.destino === "balneario-camboriu")!.id;
const blumenau = TICKET_SIGHTS.find((t) => t.destino === "blumenau")!.id;

it("does not count twice the ticket tapped inside the itinerary", () => {
  const r = bookingSummary([seg("hospedagem", 5, 0), seg("passeio", 4, 4), seg("voo", 1, 0), seg("onibus", 2, 0)], [{ place: bc, cliques: 6, bySource: { roteiro: 3, guia: 3 } }]);
  expect(r.lines.map((l) => [l.key, l.cliques])).toEqual([["ingressos", 6], ["hospedagem", 5], ["passagem", 3], ["passeio", 1]]);
  expect(r).toMatchObject({ cliques: 15, parceiro: 7 });
});

it("keeps only the tickets of the chosen destination", () => {
  const rows = [{ place: bc, cliques: 6, bySource: {} }, { place: blumenau, cliques: 2, bySource: {} }];
  expect(bookingSummary([], rows, "blumenau")).toMatchObject({ cliques: 2, lines: [{ key: "ingressos", sights: [{ place: blumenau, cliques: 2 }] }] });
  expect(bookingSummary([], [])).toEqual({ cliques: 0, parceiro: 0, lines: [] });
});
