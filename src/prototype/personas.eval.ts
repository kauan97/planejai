/**
 * Scores understand.ts against the personas' texts (src/prototype/__fixtures__/personas.json):
 * per field, what the text says (`esperado`, written by whoever wrote the text, without seeing the
 * rules) against what the extractor read. Shared by the test and by `npx tsx` for a full report.
 */
import personas from "./__fixtures__/personas.json";
import { understand } from "./understand";

export type Expected = {
  destino?: string;
  foraDeSC?: string[];
  origem?: string;
  dias?: number;
  mes?: number;
  adultos?: number;
  idosos?: number;
  criancas?: number[];
  criancasSemIdade?: number;
  orcamento?: number;
  pet?: boolean;
  mobilidade?: boolean;
  lugares?: string[];
  ritmo?: string;
  noite?: string;
  ocasiao?: string;
  evitar?: string[];
  categoria?: string;
  chegada?: string;
  locomocao?: string;
  restricoes?: string[];
  nota?: string;
};
export type PersonaText = { estilo: string; texto: string; esperado: Expected; gap?: string[] };
export type Persona = { id: string; nome: string; perfil: string; textos: PersonaText[] };
export const PERSONAS = (personas as { personas: Persona[] }).personas;

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const sameSet = (a: readonly unknown[] = [], b: readonly unknown[] = []) => a.length === b.length && a.every((x) => b.includes(x));

export type Miss = { persona: string; estilo: string; field: string; expected: unknown; got: unknown };

/** Every field the text states that the extractor read differently (or not at all). */
export function score(): { checked: number; misses: Miss[] } {
  let checked = 0;
  const misses: Miss[] = [];
  for (const p of PERSONAS) {
    for (const t of p.textos) {
      const u = understand(t.texto);
      const got: Record<string, unknown> = {
        ...u.trip,
        noite: u.trip.noite?.[0], // the fixture names one evening style; the quiz now takes several
        origem: u.originName,
        foraDeSC: u.outside,
        criancasSemIdade: u.kidsWithoutAge || undefined,
      };
      for (const [field, expected] of Object.entries(t.esperado)) {
        if (field === "nota" || expected === undefined || expected === null) continue;
        if (t.gap?.includes(field)) continue; // known and accepted gap, documented in the fixture
        checked++;
        const value = got[field];
        const ok =
          field === "origem"
            ? typeof value === "string" && fold(value) === fold(String(expected))
            : field === "foraDeSC"
              ? (expected as string[]).length === 0 || (value as string[]).length > 0 // "said we don't cover it" is what matters
              : Array.isArray(expected)
                ? sameSet(expected, value as unknown[])
                : value === expected;
        if (!ok) misses.push({ persona: p.id, estilo: t.estilo, field, expected, got: value });
      }
    }
  }
  return { checked, misses };
}

if (process.argv[1]?.endsWith("personas.eval.ts")) {
  const { checked, misses } = score();
  console.log(`${checked - misses.length}/${checked} campos lidos certo (${Math.round(((checked - misses.length) / checked) * 100)}%)`);
  for (const m of misses) console.log(`${m.persona} [${m.estilo}] ${m.field}: esperado ${JSON.stringify(m.expected)}, lido ${JSON.stringify(m.got)}`);
}
