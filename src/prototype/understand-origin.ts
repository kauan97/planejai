/**
 * The city people leave from when they just drop its name: "somos de Londrina" has a verb (understand.ts reads it),
 * "2 amigos, Ribeirão Preto, 7 dias" and "casal de Poa" do not. Looks the words up in the origins index, by population.
 * Half of the simulated travelers wrote it this way and silently got São Paulo (27/12/2026).
 */
import { originIndexEntries } from "./origins";

export type FoundOrigin = { name: string; raw: string };

/** Cities whose names are everyday words, states, or a person's name: never read, not even after "de". */
const NEVER = new Set(
  `navegantes,redencao,patrocinio,esmeraldas,horizonte,cruzeiro,viana,castro,pinheiro,pinheiros,amparo,estancia,bezerros,escada,registro,
extrema,limoeiro,olimpia,granja,viseu,barra,piedade,palmeira,palmeiras,palmares,altos,vigia,uniao,lapa,laguna,torres,colinas,salinas,gramado,canela,
socorro,oliveira,custodia,castelo,bonito,prainha,machado,prado,alianca,pilar,posse,portao,estreito,esplanada,estrela,capela,cruz,esperanca,trindade,
bandeirantes,maravilha,floresta,soledade,alegre,buriti,cachoeira,cachoeiras,conde,prata,queimadas,pombos,mutum,jardim,nazare,triunfo,sacramento,marco,
batalha,milagres,forquilha,condado,reserva,independencia,carolina,brotas,valente,casa nova,laranjeiras,conceicao,santa catarina,goias,parana,bahia,para,
amazonas,serra,natal,colombo,passos,paulista,resende,salto,sorriso,formosa,assis,leme,poa,contagem,mesquita,lagarto,balsas,codo,santana,santiago,
florianopolis,blumenau,balneario camboriu,camboriu,itapema,penha,bombinhas,porto belo,urubici,sao joaquim,pomerode,garopaba,imbituba`
    .split(",")
    .map((v) => v.trim()),
);
/** Fine after "de" ("casal de Santos"), too risky on their own. */
const ONLY_AFTER_DE = new Set("vitoria,franca,palmas,americana,santos,patos,araras,toledo,caxias,timon,alvorada,uba,mage,sao jose,santa maria,sao carlos,santa rita,sao vicente".split(","));
const NICKNAMES: Record<string, string> = { bh: "belo horizonte", poa: "porto alegre", cwb: "curitiba", bsb: "brasilia", sampa: "sao paulo" };
const NICKNAMES_AFTER_DE: Record<string, string> = { sp: "sao paulo", rj: "rio de janeiro", rio: "rio de janeiro" };

const TOP_AFTER_DE = 1500;
const TOP_LOOSE = 320;
const MAX_WORDS = 5;

/** "praia de X", "perto de X": the "de" does not say where they come from. */
const NOT_FROM = /\b(praias?|serras?|morro|ilha|lagoa|festas?|viagem|viaje|roteiro|passeios?|cidade|trilhas?|parque|museu|feriado|dia|aeroporto|perto|lado|vale|interior|sul|norte|litoral|centro|regiao|cerca|playas?|playa|ciudad|alem|antes|depois|dentro|fora)$/;
/** "em X", "conhecer X", "passando por X": somewhere to go, not where they come from. */
const GOING_TO = /\b(em|no|na|nos|nas|en|para|pra|pro|por|via|passando|conhecer|conocer|visitar|ate|hasta|ver|ir|ou|o|a|ao)$/;

let byName: { source: unknown; map: Map<string, { name: string; rank: number }> } | null = null;
function names(): Map<string, { name: string; rank: number }> | null {
  const entries = originIndexEntries();
  if (!entries) return null;
  if (byName?.source !== entries) {
    const map = new Map<string, { name: string; rank: number }>();
    entries.forEach((e, rank) => {
      for (const key of [e.key, e.alias]) if (key && !map.has(key)) map.set(key, { name: e.key, rank });
    });
    byName = { source: entries, map };
  }
  return byName.map;
}

/**
 * `text` lowercase, without accents, punctuation kept. `isOutside`: a famous destination we do not cover ("curitiba"
 * alone may be where they want to go), read as origin without "de" only when `goingToSc`.
 */
export function findOriginIn(text: string, isOutside: (name: string) => boolean = () => false, goingToSc = false): FoundOrigin | null {
  const map = names();
  if (!map) return null;
  const words = [...text.matchAll(/[a-z0-9'-]+/g)].map((m) => ({ word: m[0], at: m.index, end: m.index + m[0].length }));
  let loose: FoundOrigin | null = null;
  for (let i = 0; i < words.length; i++) {
    for (let n = Math.min(MAX_WORDS, words.length - i); n >= 1; n--) {
      const last = words[i + n - 1]!;
      const span = text.slice(words[i]!.at, last.end);
      if (/[^a-z0-9' -]/.test(span)) continue;
      const key = span.replace(/[^a-z0-9]+/g, " ").trim();
      const before = text.slice(0, words[i]!.at).trimEnd();
      const after = text.slice(last.end).trimStart();
      const from = /(?:^|[^a-z0-9])(?:de|do|da|desde)$/.exec(before);
      const wordBefore = from ? before.slice(0, from.index + (from[0].length > 2 && !/^[a-z]/.test(from[0]) ? 1 : 0)).trimEnd() : before;
      const strong = Boolean(from) && !NOT_FROM.test(wordBefore);
      if (key === "rio" && /^(do|dos|grande|vermelho|negro|branco|claro|verde)\b/.test(after)) continue;
      const nickname = NICKNAMES[key] ?? (strong ? NICKNAMES_AFTER_DE[key] : undefined);
      const hit = nickname ? { name: nickname, rank: 0 } : map.get(key);
      if (!hit || (!nickname && NEVER.has(key))) continue;
      // "mato grosso do sul", "rio grande do norte": a state, not the city.
      if (/^do (sul|norte)\b/.test(after)) break;
      if (strong && hit.rank < TOP_AFTER_DE) {
        const start = from!.index + from![0].search(/[a-z]/);
        return { name: hit.name, raw: text.slice(start, last.end) };
      }
      const alone = !from && !GOING_TO.test(before) && !/^ou\b/.test(after) && !ONLY_AFTER_DE.has(key);
      if (!loose && alone && hit.rank < TOP_LOOSE && (goingToSc || !isOutside(key))) loose = { name: hit.name, raw: span };
      break;
    }
  }
  return loose;
}
