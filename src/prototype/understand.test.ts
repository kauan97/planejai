import { describe, expect, it } from "vitest";
import { DESTINATIONS, LISTED_IDS } from "@/data/destinations";
import { understand } from "./understand";

describe("Conte sua viagem (free text → trip parameters, by rules)", () => {
  it("says honestly what we do not cover, and still reads the rest (the eurotrip example)", () => {
    const u = understand(
      "Quero fazer uma eurotrip em maio de 2027, em torno de 15 dias para conhecer principais pontos turísticos de Lisboa, França e Itália. Gosto de praias, conhecer a cultura e comidas locais e em Paris quero pedir minha namorada em casamento.",
    );
    expect(u.outside).toEqual(expect.arrayContaining(["Europa", "Lisboa", "França", "Itália", "Paris"]));
    expect(u.trip).toMatchObject({ dias: 15, mes: 5, adultos: 2, ocasiao: "proposal", comida: ["local"] });
    expect(u.trip.destino).toBeUndefined();
    expect(u.trip.lugares).toEqual(expect.arrayContaining(["culture", "gastronomy"]));
    expect(u.answered).toContain("ocasiao");
    expect(u.answered).not.toContain("lugares"); // "praias" without a kind: the quiz still asks
  });

  it("fills a whole family trip in Santa Catarina", () => {
    const u = understand("Fim de semana em Urubici com minha esposa e 2 filhos de 4 e 9 anos, saindo de Curitiba, até R$ 3 mil. Queremos algo tranquilo, sem trilha pesada.");
    expect(u.trip).toMatchObject({ destino: "urubici", dias: 3, adultos: 2, criancas: [4, 9], orcamento: 3000, ritmo: "relaxed", evitar: ["hard_trails"] });
    expect(u.originName).toBe("curitiba");
    expect(u.kidsWithoutAge).toBe(0);
    expect(u.answered).toEqual(expect.arrayContaining(["ritmo"]));
  });

  it("counts the kids by their ages when there is no number ('as crianças de 5 e 8 anos')", () => {
    expect(understand("4 dias em Floripa, eu, meu marido e as crianças de 5 e 8 anos, saindo de Curitiba").trip).toMatchObject({ adultos: 2, criancas: [5, 8] });
    expect(understand("vamos eu e meus filhos de 3, 6 e 10 para Bombinhas").trip.criancas).toEqual([3, 6, 10]);
  });

  it("reads budgets, nights and per-person amounts", () => {
    expect(understand("5 noites em Floripa, orçamento de 4.500 reais").trip).toMatchObject({ destino: "florianopolis", dias: 6, orcamento: 4500 });
    expect(understand("eu e meu marido, uma semana, R$ 2 mil por pessoa").trip).toMatchObject({ adultos: 2, dias: 7, orcamento: 4000 });
    expect(understand("duas semanas em Bombinhas").trip.dias).toBe(14);
  });

  it("does not take the origin for the destination, nor a beach mood for the pace", () => {
    const u = understand("Saindo do Rio de Janeiro, quero praia tranquila em Bombinhas e muita balada");
    expect(u.outside).toEqual([]);
    expect(u.originName).toBe("rio de janeiro");
    expect(u.trip).toMatchObject({ destino: "bombinhas", lugares: ["beach_quiet"], noite: ["party"] });
    expect(u.trip.ritmo).toBeUndefined();
    expect(u.answered).toContain("lugares");
  });

  it("flags kids without an age instead of inventing one", () => {
    const u = understand("vamos eu, minha esposa e 3 crianças");
    expect(u.trip.criancas).toEqual([]);
    expect(u.kidsWithoutAge).toBe(3);
  });

  it("does not read Christmas or a nice view as destinations", () => {
    expect(understand("no Natal, um lugar bonito com praia").outside).toEqual([]);
  });
});

describe("negations and look-alike occasions (interview, 06/12/2026)", () => {
  it("'sem balada' is not a party night, and a wedding anniversary is not a birthday", () => {
    const r = understand("Somos um casal saindo de Curitiba, 4 dias em Bombinhas em maio, ritmo tranquilo, sem balada, aniversário de casamento");
    expect(r.trip.noite).not.toEqual(["party"]);
    expect(r.chips).not.toContain("Balada");
    expect(r.trip.ocasiao).toBe("honeymoon");
    expect(r.chips).toContain("Bodas");
    expect(understand("vamos curtir a balada no aniversário dela").chips).toEqual(expect.arrayContaining(["Balada", "Aniversário"]));
    expect(understand("nada de bares, preferimos dormir cedo").trip.noite).toEqual(["early_night"]);
    expect(understand("viagem de bodas, vamos fazer 10 anos de casados").trip.ocasiao).toBe("honeymoon");
    expect(understand("comemorar 10 anos juntos").trip.ocasiao).toBe("honeymoon");
    expect(understand("meu pai vai fazer 70 anos").trip.ocasiao).toBe("birthday");
  });
});

describe("interview of 07/12/2026: window of months, long weekend, sun, pregnancy, and what we cannot use", () => {
  const TEXT =
    "Ano que vem, quero ir pra uma cidade de sc que tenha as melhores praias. planejo ir com minha namorada gravida no primeiro semestre do ano que vem. precisa ser em feriado prolongado e de preferencia dias ensolarados.";

  it("reads the whole request instead of only the couple", () => {
    const u = understand(TEXT, "2026-12-07");
    expect(u.trip).toMatchObject({ destino: "auto", meses: [1, 2, 3, 4, 5, 6], mes: 1, feriado: true, sol: true, adultos: 2, gest: true });
    expect(u.chips).toEqual(expect.arrayContaining(["Gestante", "Em feriadão", "No 1º semestre"]));
    // "As melhores praias" is said, not silently dropped: we have no beach ranking.
    expect(u.unused.join(" ")).toMatch(/melhores praias/);
  });

  it("semesters, quarters and seasons become a window; a lone 'trimestre' is asked", () => {
    expect(understand("no segundo semestre").trip.meses).toEqual([7, 8, 9, 10, 11, 12]);
    expect(understand("no 2º trimestre").trip.meses).toEqual([4, 5, 6]);
    expect(understand("no verão").trip.meses).toEqual([12, 1, 2, 3]);
    // A named month wins over the window.
    expect(understand("em março, no primeiro semestre").trip).toMatchObject({ mes: 3 });
    expect(understand("em março, no primeiro semestre").trip.meses).toBeUndefined();
    expect(understand("algum dia no trimestre").unused.join(" ")).toMatch(/trimestre/);
    expect(understand("no primeiro trimestre").unused).toEqual([]);
  });

  it("pregnancy, long weekend and sun only when said", () => {
    expect(understand("eu e minha esposa gestante").trip.gest).toBe(true);
    expect(understand("eu e minha esposa").trip.gest).toBeUndefined();
    expect(understand("num feriadão de abril").trip.feriado).toBe(true);
    expect(understand("4 dias em abril").trip.feriado).toBeUndefined();
    expect(understand("quero dias de sol").trip.sol).toBe(true);
  });

  it("never says we lack a city we cover (Garopaba, 26/12/2026)", () => {
    const names = [...LISTED_IDS.map((id) => DESTINATIONS[id].name), "Praia do Rosa", "Beto Carrero"];
    for (const name of names) {
      const u = understand(`4 dias em ${name} em janeiro`);
      expect(u.outside, name).toEqual([]);
      expect(u.trip.destino, name).toBeTruthy();
    }
  });
});
