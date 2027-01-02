/** The own car on a trip by plane or bus becomes a rented one, and the version says so (02/01/2027). */
import { describe, expect, it } from "vitest";
import { buildVersions } from "./engine";
import { decodeTrip } from "./params";

const versions = (q: Record<string, string>) => buildVersions(decodeTrip({ dias: "5", mes: "1", adultos: "2", ...q }));

describe("local transport that the trip does not have", () => {
  it.each(["public_transit", "ride_hailing", "walk_bike"])("Urubici by %s stays without a car: nobody is sent to drive", (locomocao) => {
    for (const v of versions({ destino: "urubici", locomocao })) expect(v.local).toBe(locomocao);
  });

  it.each(["flight", "bus"])("the own car stays home when going by %s", (chegada) => {
    for (const v of versions({ destino: "florianopolis", locomocao: "own_car", chegada })) {
      expect(v.local).toBe("rental_car");
      expect(v.reasons[0]).toContain("carro próprio fica em casa");
    }
  });

  it("keeps a choice that works, without a note", () => {
    for (const v of versions({ destino: "florianopolis", locomocao: "public_transit" })) {
      expect(v.local).toBe("public_transit");
      expect(v.reasons.join(" ")).not.toContain("fica em casa");
    }
    for (const v of versions({ destino: "florianopolis", locomocao: "own_car", chegada: "own_car" })) expect(v.local).toBe("own_car");
  });
});
