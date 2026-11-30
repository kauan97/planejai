import { describe, expect, it } from "vitest";
import { readBookingEmail, readDate } from "./booking-email";

// Synthetic samples in the usual wording of each channel (real e-mails, when we have them, become fixtures).
const BOOKING = `Obrigado, Ana! Sua reserva no Pousada Vila do Farol está confirmada.
Check-in: qui., 22 de jan. de 2027 (a partir das 14:00)
Check-out: dom., 25 de jan. de 2027 (até as 11:00)
2 adultos, 1 criança`;

const AIRBNB = `Reserva confirmada em Casa Azul na Lagoa
Check-in 22/01/2027 15:00
Checkout 25/01/2027 11:00`;

const AZUL = `Seu voo está confirmado! Localizador: XYZ123
Ida - 22/01/2027
AD 4567 Campinas (VCP) → Florianópolis (FLN)
Partida 10:15  Chegada 11:35
Volta - 25/01/2027
AD 4568 Florianópolis (FLN) → Campinas (VCP)
Partida 18:40  Chegada 20:00`;

const BUS = `ClickBus - Sua passagem
Ida
Origem: Curitiba - PR
Destino: Florianópolis - SC
Data: 22/01/2027
Embarque: 07:30
Chegada prevista: 12:45
Poltrona 23`;

describe("Colar o e-mail de confirmação (rules, in the browser)", () => {
  it("reads dates in the usual formats", () => {
    expect(readDate("22/01/2027")).toBe("2027-01-22");
    expect(readDate("qui., 22 de jan. de 2027")).toBe("2027-01-22");
    expect(readDate("25 de janeiro de 2027")).toBe("2027-01-25");
    expect(readDate("sem data")).toBeNull();
  });

  it("reads a hotel confirmation (Booking, Airbnb)", () => {
    expect(readBookingEmail(BOOKING)).toMatchObject({ kind: "lodging", lodging: { name: "Pousada Vila do Farol", checkin: "2027-01-22", checkout: "2027-01-25" } });
    expect(readBookingEmail(AIRBNB)).toMatchObject({ kind: "lodging", lodging: { name: "Casa Azul na Lagoa", checkin: "2027-01-22", checkout: "2027-01-25" } });
  });

  it("reads a round-trip flight: the way there and the way back", () => {
    const r = readBookingEmail(AZUL);
    expect(r.kind).toBe("flight");
    expect(r.segments).toEqual([
      { number: "AD 4567", date: "2027-01-22", departs: "10:15", arrives: "11:35", from: "VCP", to: "FLN" },
      { number: "AD 4568", date: "2027-01-25", departs: "18:40", arrives: "20:00", from: "FLN", to: "VCP" },
    ]);
  });

  it("reads a bus ticket", () => {
    const r = readBookingEmail(BUS);
    expect(r.kind).toBe("bus");
    expect(r.segments[0]).toMatchObject({ date: "2027-01-22", departs: "07:30", arrives: "12:45", from: "Curitiba - PR" });
  });

  it("says when it found nothing, instead of guessing", () => {
    expect(readBookingEmail("Olá, tudo bem? Segue o documento.")).toMatchObject({ kind: "unknown", lodging: null, segments: [] });
  });
});
