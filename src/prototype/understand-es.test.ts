import { describe, expect, it } from "vitest";
import { understand } from "./understand";

const TODAY = "2026-12-14";
const es = (text: string) => understand(text, TODAY, "es");
/** Portuguese words that must never reach a Spanish screen (the chips and notes of the "Entendí" card). */
const PT_ONLY = /\b(crianças?|idosos?|até|praia|trilha|ônibus|avião|chuva|noites?|Indo|Viagem|Gostam|Sem:|Luxo|Econômico|Conforto|Mochileiro|me recomende|ajude|feriadão|Em (janeiro|fevereiro|março|maio|junho|julho|setembro|outubro|novembro|dezembro))\b/;

describe("Contá tu viaje (E4, 14/12/2026): Spanish text, same rules", () => {
  it("a couple from Buenos Aires, Rioplatense", () => {
    const u = es("Somos de Buenos Aires, mi novia y yo, 7 días en Floripa en enero, playas tranquilas y buena comida, hasta R$ 9.000");
    expect(u.originName).toBe("buenos aires");
    expect(u.trip).toMatchObject({ destino: "florianopolis", dias: 7, mes: 1, adultos: 2, orcamento: 9000 });
    expect(u.trip.lugares).toEqual(expect.arrayContaining(["beach_quiet", "gastronomy"]));
    expect(u.chips).toEqual(expect.arrayContaining(["7 días", "En enero", "2 adultos", "Hasta R$ 9.000"]));
  });

  it("a family with kids' ages, by car, no trails", () => {
    const u = es("Salimos de Montevideo en auto, somos 4: mi esposa, yo y dos hijos de 5 y 9 años. Diez noches en Bombinhas en febrero, sin senderos");
    expect(u.originName).toBe("montevideu");
    expect(u.trip).toMatchObject({ destino: "bombinhas", dias: 11, mes: 2, criancas: [5, 9], adultos: 2, chegada: "own_car" });
    expect(u.trip.evitar).toContain("hard_trails");
    expect(u.chips).toEqual(expect.arrayContaining(["2 niños (5 y 9 años)", "En auto"]));
  });

  it("exact dates, honeymoon, by plane", () => {
    const u = es("Luna de miel del 10 al 16 de marzo, vamos en avión desde Córdoba, algo de lujo");
    expect(u.trip).toMatchObject({ inicio: "2027-03-10", dias: 7, ocasiao: "honeymoon", chegada: "flight", categoria: "luxo" });
    expect(u.chips).toEqual(expect.arrayContaining(["Luna de miel", "Lujo", "En avión", "Del 10 de marzo al 16 de marzo (7 días)"]));
  });

  it("friends who want the nights out", () => {
    const u = es("4 amigos, finde largo en Balneário Camboriú, boliches y playa con movida");
    expect(u.trip).toMatchObject({ destino: "balneario-camboriu", adultos: 4, noite: ["party"], ocasiao: "friends", feriado: true });
    expect(u.chips).toEqual(expect.arrayContaining(["Boliche", "Viaje de amigos", "En fin de semana largo"]));
  });

  it("'recomendame', 'playa o sierra': the engine picks", () => {
    expect(es("No sé a dónde ir, playa o sierra, 5 días en julio").trip.destino).toBe("auto");
  });

  it("dollars or pesos: never read as reais", () => {
    const u = es("Dos adultos, 6 días en Floripa, presupuesto de 2000 dólares");
    expect(u.trip.orcamento).toBeUndefined();
    expect(u.unused.join(" ")).toMatch(/reales/);
  });

  it("no Portuguese reaches the Spanish chips", () => {
    for (const text of [
      "Somos de Rosario, con mis padres jubilados de 72 y 70 años y mi hija de 3, 5 noches en Urubici en julio, tranquilo, sin madrugar, sin colas",
      "Viajo sola, mochilera, una semana en Garopaba en el verano, vegetariana, sin mariscos, me gusta el atardecer",
      "Embarazada, con mi marido y el perro, 4 días en Blumenau en octubre, por persona 1500 reales, alquilar auto",
    ]) {
      const u = es(text);
      for (const chip of [...u.chips, ...u.unused]) expect(chip, text).not.toMatch(PT_ONLY);
      expect(u.chips.length, text).toBeGreaterThan(3);
    }
  });

  it("Portuguese is untouched", () => {
    expect(understand("5 dias em Floripa em março, eu e minha namorada", TODAY).chips).toContain("Em março");
  });
});
