import { describe, expect, it } from "vitest";
import { parseTrip } from "./params";
import { decodeTrip } from "./trip";

/** Deterministic pseudo-random generator (mulberry32), so a failure is reproducible. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VALUES: Record<string, string[]> = {
  destino: ["urubici", "bombinhas", "auto", "florianopolis", "xyz", ""],
  rec: ["1", "0", "x", ""],
  var: ["1", "0", "x", ""],
  de: ["curitiba", "porto-alegre", "nowhere", "", "4209300", "ext-buenos-aires", "123", "ext-", "9999999"],
  adultos: ["0", "1", "12", "13", "2.5", "", "abc", "-1"],
  criancas: ["", "5", "0,17", "18", "3,abc", "1,2,3,4,5,6,7,8,9,10,11", ",4,", "2.5"],
  idosos: ["0", "3", "13", ""],
  pet: ["1", "0", "true", ""],
  mobilidade: ["1", "x"],
  dias: ["1", "15", "16", "0", " 7 "],
  mes: ["1", "12", "13", "0"],
  inicio: ["2026-12-10", "2026-1-1", "", "x"],
  orcamento: ["100", "99", "1000000", "1000001", "", "1500.5", "2000"],
  categoria: ["luxo", "mochileiro", "unknown", "any", "vip"],
  chegada: ["flight", "car", "unknown"],
  lugares: ["nature", "beach_quiet,culture", "a,b", "nature,culture,gastronomy,beach_lively", ""],
  ritmo: ["relaxed", "fast"],
  horario: ["early", "depends", "never"],
  comida: ["raiz,local", "local", "x", ""],
  restricoes: ["vegan", "vegan,gluten_free", "meat"],
  cozinha: ["japanese", "japanese,burger,seafood,pizza_pasta", "thai", "pizza_pasta,thai"],
  semcozinha: ["seafood", "seafood,japanese,burger", "x"],
  noite: ["party", "x"],
  locomocao: ["own_car", "walk_bike", "plane"],
  badalado: ["hidden", "x"],
  conhece: ["first_time", "x"],
  ocasiao: ["honeymoon", "x"],
  evitar: ["crowds,rough_sea", "queues,crowds,hard_trails,rough_sea,dirt_roads,early_wake_up,queues", "x"],
  quero: ["ponte-hercilio-luz,bairro-jurere", "a,b,c,d,e,f,g,h,i", "../x", "Praia"],
};

describe("decodeTrip (zod-free, browser) agrees with parseTrip (Zod, server)", () => {
  it("on defaults and on every single edge value", () => {
    expect(decodeTrip({})).toEqual(parseTrip({}));
    for (const [key, values] of Object.entries(VALUES)) {
      for (const value of values) expect(decodeTrip({ [key]: value }), `${key}=${value}`).toEqual(parseTrip({ [key]: value }));
    }
  });

  it("on 2,000 random combinations", () => {
    const random = rng(20261109);
    const keys = Object.keys(VALUES);
    for (let i = 0; i < 2000; i++) {
      const raw: Record<string, string> = {};
      for (const key of keys) if (random() < 0.5) raw[key] = VALUES[key]![Math.floor(random() * VALUES[key]!.length)]!;
      expect(decodeTrip(new URLSearchParams(raw)), new URLSearchParams(raw).toString()).toEqual(parseTrip(new URLSearchParams(raw)));
    }
  }, 20_000); // 2,000 parses: over the 5 s default when the machine is busy (dev server running)
});
