/**
 * "Conte sua viagem": reads a free-text description into the trip parameters the engine already
 * understands. Rules and a small dictionary, no AI and no request: it runs in the browser on submit.
 * What it does not understand is simply asked afterwards (only the questions that are missing).
 * The text itself is never stored nor sent anywhere; only the parameters go to the URL.
 *
 * Measured against texts written by personas who never saw these rules
 * (__fixtures__/personas.json, `npx tsx src/prototype/personas.eval.ts`).
 */
import { localToday } from "./today";
import { DESTINATIONS, LISTED_IDS, townId, type Destination, type DestinationId } from "../data/destinations";
import { comboPair } from "./combo-pairs";
import type { TripParams } from "./params";
import { CUISINES, type Cuisine } from "./trip";
import { findOriginIn } from "./understand-origin";

export type Understood = {
  trip: Partial<TripParams>;
  /** Quiz questions the text already answered (the quiz skips them). */
  answered: (keyof TripParams)[];
  /** What we understood, in plain words, for the "Entendi" card. */
  chips: string[];
  /** Destinations asked for that we do not cover yet ("Paris"). */
  outside: string[];
  /** City the traveler leaves from, as written ("Curitiba"); the caller resolves it with the origin index. */
  originName: string | null;
  /** Kids mentioned without every age: the form must ask. */
  kidsWithoutAge: number;
  /** Things asked that the rules recognise but cannot use (the card says so instead of ignoring them). */
  unused: string[];
};

/**
 * Asked, recognised, but not something we can honour (07/12/2026, interview: the card stayed silent about half
 * of the text). Each one says why, in a few words.
 */
const UNUSED: [RegExp, string][] = [
  [/\b(as )?melhores praias\b|\bpraias? mais bonitas?\b/, "“as melhores praias”: não ranqueamos praias; o quiz pergunta o tipo de praia"],
  [/\b(?<!(primeiro|segundo|terceiro|quarto|1o|2o|3o|4o|1º|2º|3º|4º) )trimestre\b/, "“trimestre”: escolha os meses no formulário"],
  [/\bcruzeiro\b/, "cruzeiro"],
  [/\ball inclusive\b/, "“all inclusive”"],
  [/\b(ver neve|com neve)\b/, "neve: não dá para prever com antecedência"],
  [/\b(seguranca|lugar segur\w*|cidade segur\w*)\b/, "segurança: não temos esse dado por lugar"],
  [/\b(autis\w*|tea)\b/, "autismo: fugimos de lotação, mas não sabemos o barulho de cada lugar"],
  [/\bbeach clubs?\b/, "beach club: confira os da região na hora de reservar"],
  [/\b(fotos?|instagramav\w*)\b/, "lugares para foto: não escolhemos por isso, mas os mirantes entram"],
  [/\bsurf\w*\b/, "surfe: não sabemos as condições do mar nem indicamos escola"],
  [/\bcafes?\b(?! (da|de) manha| colonia)/, "cafés: o roteiro sugere onde almoçar e jantar"],
];

const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MONTH_LABEL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const NUMBER_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80,
};
const NUM = "(\\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze)";
const toNumber = (v: string) => NUMBER_WORDS[v] ?? Number(v);

/** Phone shorthand → words, so one set of rules reads "saimos d bh c 2 filhos" and the long form. */
const SHORTHAND: [RegExp, string][] = [
  [/\bd\b/g, "de"], [/\bc\b/g, "com"], [/\bp\b/g, "pra"], [/\bq\b/g, "que"], [/\bn\b/g, "nao"], [/\bnum\b/g, "nao"],
  [/\b(mt|mto|mta)\b/g, "muito"], [/\b(qro|qero)\b/g, "quero"], [/\bqria\b/g, "queria"], [/\b(tb|tbm)\b/g, "tambem"],
  [/\bfds\b/g, "fim de semana"], [/\b(vc|vcs)\b/g, "voce"], [/\b(gnt|agnt)\b/g, "a gente"], [/\bpq\b/g, "porque"],
  [/\bqto\b/g, "quanto"], [/\bne\b/g, "ne"], [/\bkk+\b/g, " "], [/\bhaha+\b/g, " "],
];
/** City nicknames used as origin. */
const CITY_ALIASES: Record<string, string> = {
  bh: "belo horizonte", poa: "porto alegre", sampa: "sao paulo", sp: "sao paulo", rio: "rio de janeiro", rj: "rio de janeiro",
  cwb: "curitiba", bsb: "brasilia", floripa: "florianopolis", bc: "balneario camboriu", "sao jose dos pinhais": "sao jose dos pinhais",
};
/** "já estou na cidade", "estamos aqui": there is no trip to plan to get there. */
const HERE_ALREADY = /\b(ja (estou|estamos|to|tamo|tamos) (na cidade|aqui|em|la)|(estou|estamos) (aqui|na cidade)|moro aqui|moramos aqui)\b/;
/** Airports people name instead of their city. */
const AIRPORTS = new Set(["viracopos", "guarulhos", "congonhas", "confins", "galeao", "santos dumont", "salgado filho", "afonso pena", "hercilio luz"]);

/** Covered destinations, by the words people use for them (and their best-known places). */
const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const COVERED: { id: DestinationId; pattern: RegExp; label: string }[] = (LISTED_IDS.map((id) => DESTINATIONS[id]) as { id: DestinationId; name: string; aliases: readonly string[] }[]).map((d) => ({
  id: d.id,
  pattern: new RegExp(`\\b(${[plain(d.name), ...d.aliases].join("|")})\\b`),
  label: d.name,
}));
/** Towns of the destination (`regions[].town`) in the text; the main one counts only next to another. */
function townsNamedIn(text: string, id: DestinationId): { id: string; name: string }[] {
  const destination = DESTINATIONS[id] as Destination;
  const others = [...new Set(Object.values(destination.regions).flatMap((r) => (r.town ? [r.town] : [])))]
    .filter((town) => new RegExp(`\\b${plain(town)}\\b`).test(text))
    .slice(0, 2)
    .map((name) => ({ id: townId(name), name }));
  const main = new RegExp(`\\b(${id === "balneario-camboriu" ? "bc|balneario|camboriu" : plain(destination.shortName)})\\b`);
  return others.length && main.test(text) ? [{ id, name: destination.shortName }, ...others] : others;
}
/** Every destination's name and aliases, for "de Curitiba para <destino>". */
const DESTINATION_WORDS = (LISTED_IDS.map((id) => DESTINATIONS[id]) as { name: string; aliases: readonly string[] }[]).flatMap((d) => [plain(d.name), ...d.aliases]).join("|");
/** "Vamos de avião até Florianópolis": the airport, not the destination (Urubici, Bombinhas). */
const FLIGHT_TO = /\b(aviao|voo|voar|voando|aeroporto)\b[^.,;]{0,25}\b(florianopolis|floripa|navegantes)\b/;
/** "Me ajude a escolher": the engine recommends (destino=auto). */
const ASKS_TO_PICK = /\b(me recomend\w*|recomenda\w*|nao sei (para |pra )?onde|nao sei qual|qual (e |eh )?(o )?melhor|me ajuda a decidir|me ajude a decidir|tanto faz|praia ou serra|serra ou praia|qualquer lugar|algum lugar|qual cidade|qualquer cidade|alguma cidade|uma cidade (?:de|em|do|no) (?:sc|santa catarina|litoral))\b/;

/** Popular places we do not cover yet: said honestly, never planned with made-up data. */
const OUTSIDE: [RegExp, string][] = [
  [/\beuro ?trip\b|\beuropa\b/, "Europa"], [/\bparis\b/, "Paris"], [/\bfranca\b/, "França"], [/\blisboa\b/, "Lisboa"], [/\bportugal\b/, "Portugal"],
  [/\bitalia\b/, "Itália"], [/\broma\b/, "Roma"], [/\blondres\b/, "Londres"], [/\bmadri\b|\bmadrid\b/, "Madri"], [/\bbarcelona\b/, "Barcelona"],
  [/\bnova york\b/, "Nova York"], [/\borlando\b|\bdisney\b/, "Orlando"], [/\bcancun\b/, "Cancún"], [/\bbariloche\b/, "Bariloche"],
  [/\bbuenos aires\b/, "Buenos Aires"], [/\bsantiago\b|\bchile\b/, "Chile"], [/\bgramado\b|\bcanela\b/, "Gramado"],
  [/\bporto de galinhas\b/, "Porto de Galinhas"], [/\bfernando de noronha\b|\bnoronha\b/, "Fernando de Noronha"], [/\bjericoacoara\b|\bjeri\b/, "Jericoacoara"],
  [/\bmaceio\b/, "Maceió"], [/\b(em|para|pra|ir a) natal\b/, "Natal"], [/\bsalvador\b/, "Salvador"], [/\bfortaleza\b/, "Fortaleza"],
  [/\b(em|para|pra|ir a) bonito\b|\bbonito ms\b/, "Bonito"], [/\bfoz do iguacu\b/, "Foz do Iguaçu"],
  [/\bcampos do jordao\b/, "Campos do Jordão"], [/\brio de janeiro\b/, "Rio de Janeiro"],
  [/\bbuzios\b/, "Búzios"], [/\bparaty\b|\bparati\b/, "Paraty"], [/\bilhabela\b/, "Ilhabela"],
  [/\bmonte verde\b/, "Monte Verde"], [/\barraial\b/, "Arraial do Cabo"], [/\bporto seguro\b/, "Porto Seguro"],
];

/** Lowercase without accents, punctuation kept (numbers like "R$ 5.000" need it), phone shorthand expanded. */
function fold(text: string): string {
  let out = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  for (const [re, word] of SHORTHAND) out = out.replace(re, word);
  return out.replace(/\s+/g, " ");
}

const has = (text: string, re: RegExp) => re.test(text);
/** "nada de trilha", "sem fila", "acordar cedo nem a pau": the thing the traveler does NOT want. */
const NEGATION_BEFORE = "(sem|evitar|evite|evito|odeio|detesto|nada de|nada|nem|medo de|nao (?:\\w+ ){0,2}(?:quer\\w*|gost\\w*|pod\\w*|curt\\w*|aguent\\w*|toler\\w*))";
const NEGATION_AFTER = "(nem a pau|nem pensar|de jeito nenhum|nao rola|nao da|jamais|nunca)";
const avoids = (text: string, object: string) =>
  new RegExp(`\\b${NEGATION_BEFORE}( \\w+){0,3} ${object}`).test(text) || new RegExp(`\\b${object}( \\w+){0,3} ${NEGATION_AFTER}\\b`).test(text);

/** Budget amount at a match: "3k", "R$ 2.500", "uns 5 mil", "dez mil", "dois mil e pouco", "1500 cada". */
function readMoney(text: string): { value: number; at: number; end: number } | null {
  const patterns: [RegExp, (m: RegExpExecArray) => number][] = [
    [/(?:r\$ ?)?(\d+(?:[.,]\d+)?) ?(mil|k)\b/, (m) => Math.round(Number(m[1]!.replace(",", ".")) * 1000)],
    [new RegExp(`\\b${NUM.replace("(", "(?:")} mil\\b`.replace(NUM.replace("(", "(?:"), "(um|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta)")), (m) => toNumber(m[1]!) * 1000],
    [/r\$ ?(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{2})?/, (m) => Number(m[1]!.replace(/\./g, ""))],
    [/\b(\d{1,3}(?:\.\d{3})+|\d{3,6})(?:,\d{2})? ?reais\b/, (m) => Number(m[1]!.replace(/\./g, ""))],
    // A bare number only next to money words: "uns 1500 cada", "orçamento 4000".
    [/\b(?:grana|orcamento|dinheiro|gastar|juntei|bota|bote|botar|ate|max|maximo|tenho|temos)\D{0,12}?(\d{3,6})\b(?! ?(anos|km|dias|noites|h\b|horas))/, (m) => Number(m[1])],
    [/\b(?:uns |umas )?(\d{3,6}) (?:cada|por cabeca|por pessoa)\b/, (m) => Number(m[1])],
  ];
  let best: { value: number; at: number; end: number } | null = null;
  for (const [re, value] of patterns) {
    const m = re.exec(text);
    if (m && (!best || m.index < best.at)) best = { value: value(m), at: m.index, end: m.index + m[0].length };
  }
  return best;
}

export function understand(input: string, today: string = localToday(), lang: "pt" | "es" = "pt"): Understood {
  const pt = understandPt(lang === "es" ? fromSpanish(fold(input)) : input, today);
  return lang === "es" ? toSpanish(pt, fold(input)) : pt;
}

function understandPt(input: string, today: string): Understood {
  let text = fold(input);
  const trip: Partial<TripParams> = {};
  const answered = new Set<keyof TripParams>();
  const chips: string[] = [];
  let kidsWithoutAge = 0;

  // ---- Origin first, and cut out of the text: "saindo do Rio de Janeiro" is not a destination.
  let originName: string | null = null;
  const STOP = "(?=\\s*(?:[,.;!?()/]|$|\\s(?:em|para|pra|com|no|na|ate|e|de carro|de onibus|de aviao|por|durante|entre|ou|que|porque|mas|nos|a gente|so|tambem)\\b))";
  const originPatterns = [
    new RegExp(`\\b(?:saindo|partindo|sai|saio|saimos|saem|partimos|parto|vamos sair|vou sair|indo) (?:de|do|da|desde) ([a-z][a-z' -]*?)${STOP}`, "g"),
    new RegExp(`\\b(?:moro|moramos|mora|morando|vivo|vivemos) (?:em|no|na) ([a-z][a-z' -]*?)${STOP}`, "g"),
    new RegExp(`\\b(?:a gente|nos|eu) (?:e|somos|sou) (?:de|do|da) ([a-z][a-z' -]*?)${STOP}`, "g"),
    new RegExp(`\\bde (?!aviao|carro|onibus)([a-z][a-z' -]*?) (?=(?:pra|para|ate) (?:${DESTINATION_WORDS}|navegantes|sc|santa catarina)\\b)`, "g"),
  ];
  const originHits = originPatterns
    .flatMap((re) => [...text.matchAll(re)])
    .map((m) => ({ index: m.index, raw: m[0], name: m[1]!.trim() }))
    .filter((h) => h.name && !AIRPORTS.has(h.name) && !/^(aviao|carro|onibus|ferias|casa|la|aqui|novo)$/.test(h.name))
    .sort((a, b) => a.index - b.index);
  if (originHits[0]) {
    originName = CITY_ALIASES[originHits[0].name] ?? originHits[0].name;
    for (const h of originHits) text = text.replace(h.raw, " ");
  } else {
    // "2 amigos, ribeirão preto, 7 dias", "casal de poa": a city dropped in the text, looked up in the origins index.
    const toSc = /\b(sc|santa catarina)\b/.test(text) || COVERED.some((d) => d.pattern.test(text));
    const found = findOriginIn(text, (name) => OUTSIDE.some(([re]) => re.test(name)), toSc);
    if (found) {
      originName = found.name;
      text = text.replace(found.raw, " ");
    } else if (HERE_ALREADY.test(text)) {
      // Already in town: the trip starts there, with no arrival (the engine's "local" mode).
      const here = COVERED.find((d) => d.pattern.test(text));
      if (here) originName = plain(here.label);
    }
  }

  // ---- Destination: covered ones (the flight target does not count), then the honest "not yet".
  const destinationText = text.replace(FLIGHT_TO, " ");
  const covered = COVERED.filter((d) => d.pattern.test(destinationText));
  // One covered destination wins ("Gramado ou Floripa" → Floripa, Gramado said as "not yet");
  // two of ours, or "praia ou serra?", "me ajuda a decidir": the engine recommends.
  // Two of ours joined by "e", "+", "depois", "juntar/combinar" (never "ou"): a combined trip (combo.ts, 05/12/2026).
  const at = (d: (typeof covered)[number]) => destinationText.search(d.pattern);
  const pair = covered.length === 2 ? [...covered].sort((x, y) => at(x) - at(y)) : null;
  const between = pair ? destinationText.slice(at(pair[0]!), at(pair[1]!)) : "";
  const combined = pair !== null && !/\bou\b/.test(between) && (/(\be\b|\+|\bdepois\b)/.test(between) || /\b(juntar|combinar|dividir|duas cidades)\b/.test(text)) && comboPair(pair[0]!.id, pair[1]!.id) !== null;
  if (combined) {
    trip.destino = pair[0]!.id;
    trip.com = pair[1]!.id;
    chips.push(`${pair[0]!.label} + ${pair[1]!.label}`);
  } else if (covered.length === 1) {
    trip.destino = covered[0]!.id;
    chips.push(covered[0]!.label);
  } else if (covered.length >= 2 || ASKS_TO_PICK.test(text)) {
    trip.destino = "auto";
    chips.push(covered.length >= 2 ? `Destino: me ajude a escolher (${covered.map((c) => c.label).join(" ou ")})` : "Destino: me recomende");
  }
  // "Blumenau e Pomerode", "Penha": the towns named inside one destination, so each gets its day.
  if (covered.length === 1) {
    const named = townsNamedIn(destinationText, covered[0]!.id);
    if (named.length) {
      trip.cidades = named.map((n) => n.id);
      chips.push(`Incluir ${named.map((n) => n.name).join(" e ")}`);
    }
  }
  const outside = OUTSIDE.filter(([re]) => re.test(text)).map(([, label]) => label);
  // No city named, but the wish only fits one of ours: the festival is Blumenau's, fireplace and cold wine are the serra's.
  const oktoberfest = /\b(oktober|oktoberfest|octoberfest)\b/.test(text);
  if (!trip.destino && !outside.length) {
    const only = oktoberfest ? "blumenau" : /\blareira\b/.test(text) || (/\b(frio|friozinho)\b/.test(text) && /\b(serra|vinhos?|vinicolas?|chale)\b/.test(text)) ? "urubici" : null;
    if (only) {
      trip.destino = only;
      chips.push(COVERED.find((c) => c.id === only)!.label);
    }
  }

  // ---- How long: "5 dias", "quatro noites" (= 5 days), "uma semana", "fim de semana".
  const days = new RegExp(`\\b${NUM} ?(dias|diarias)\\b`).exec(text);
  // "1 dia", "só um dia livre"; never "dia 20" nor "um dia de praia".
  const oneDay = /\b(1 dia|(?:so|apenas|tenho|temos) um dia|um dia (?:livre|so|inteiro))\b(?! de (?!janeiro|viagem))/.test(text);
  const nights = new RegExp(`\\b${NUM} ?noites?\\b`).exec(text);
  const weeks = new RegExp(`\\b${NUM} semanas?\\b`).exec(text);
  const fromDays = days ? toNumber(days[1]!) : null;
  const fromNights = nights ? toNumber(nights[1]!) + 1 : null;
  const dias =
    fromDays !== null || fromNights !== null
      ? Math.max(fromDays ?? 0, fromNights ?? 0)
      : weeks ? toNumber(weeks[1]!) * 7 : has(text, /\b(uma|1) semana\b/) ? 7 : has(text, /\b(fim|final) de semana\b/) ? 3 : oneDay ? 1 : null;
  if (dias !== null && dias > 0) {
    trip.dias = Math.max(1, Math.min(15, dias));
    chips.push(`${trip.dias} dia${trip.dias > 1 ? "s" : ""}${dias > 15 ? " (máximo por enquanto)" : ""}`);
  }

  // ---- When: month (abbreviations like "mar" collide with the sea, so only full names).
  const namedMonth = MONTHS.findIndex((m) => new RegExp(`\\b${m}\\b`).test(text));
  const month = namedMonth < 0 && oktoberfest ? 9 : namedMonth;
  // ---- Exact dates (tech lead, 05/12/2026): "11 de maio", "de 11 a 15 de maio", "11/05 a 15/05", "até 15 de maio".
  // With the nights or days, the other end follows ("11 de maio, 4 noites" → until 15 de maio).
  const exact = exactDates(text, today, trip.dias ?? null);
  if (exact) {
    trip.inicio = exact.start;
    trip.mes = Number(exact.start.slice(5, 7));
    if (exact.days) trip.dias = exact.days;
    const label = (iso: string) => `${Number(iso.slice(8, 10))} de ${MONTH_LABEL[Number(iso.slice(5, 7)) - 1]}`;
    const end = trip.dias ? addDaysIso(exact.start, trip.dias - 1) : null;
    // One chip for when and how long ("De 11 de maio a 15 de maio (5 dias)") instead of two.
    const daysChip = chips.findIndex((c) => /^\d+ dias?\b/.test(c));
    if (end && daysChip >= 0) chips.splice(daysChip, 1);
    chips.push(end ? `De ${label(exact.start)} a ${label(end)} (${trip.dias} dia${trip.dias! > 1 ? "s" : ""})${exact.capped ? " (máximo por enquanto)" : ""}` : `A partir de ${label(exact.start)}`);
  } else if (month >= 0) {
    trip.mes = month + 1;
    chips.push(`Em ${MONTH_LABEL[month]}`);
  } else {
    // A window instead of a month (07/12/2026): "primeiro semestre", "2º trimestre", "no verão". "Ano que vem" needs
    // nothing: a month without a year is always the next one ahead.
    const period = PERIODS.find(([re]) => re.test(text));
    if (period) {
      trip.meses = period[1];
      trip.mes = period[1][0]!;
      chips.push(period[2]);
    }
  }
  // "Feriado prolongado", "feriadão": only long weekends (the form lists them inside the window).
  if (!exact && has(text, /\b(feriado prolongado|feriados prolongados|feriadao|feriadoes|algum feriado|num feriado|em um feriado|emendar (um |o )?feriado)\b/)) {
    trip.feriado = true;
    chips.push("Em feriadão");
  }
  // "De preferência dias ensolarados": the historical rain weighs more in the dates. Never a promise of sun.
  if (has(text, /\b(ensolarad\w*|dias? de sol|com sol|sem chuva|pouca chuva|menos chuva|tempo bom|sol garantido)\b/)) {
    trip.sol = true;
    chips.push("Menos chuva (pelo histórico)");
  }

  // ---- Kids: "2 filhos de 4 e 9", "2 filhos (5 e 2)", "Davi (5 anos)", "ela tem um aninho", "os 2 pequenos".
  const KID_NOUN = "(filh[oa]s|criancas|pequenos|pequenas|netos|netas|baixinhos|guris?|gurias|moleques|bebes)";
  const kidsGroup = new RegExp(`\\b${NUM} ${KID_NOUN}\\b(?:\\s*\\(|,? (?:de|com) )?((?:\\s*\\d{1,2}(?: anos)?\\)?(?:, | e |\\)| ))*)`).exec(text);
  const oneKid = /\b(?:um|uma|meu|minha|nosso|nossa|1) (filh[oa]|crianca|bebe|guri|guria|net[oa])\b(?:,? (?:de|com|tem) (\d{1,2}) (anos?|meses))?/.exec(text);
  const namedAges = [...text.matchAll(/\b[a-z]+ \((\d{1,2}) anos?\)/g)].map((m) => Number(m[1])).filter((a) => a <= 17);
  const kidContext = /\b(filh|crianca|pequen|bebe|neto|neta|guri|moleque)/.test(text);
  const toldAges = kidContext
    ? [...text.matchAll(new RegExp(`\\btem (?:um |uma )?(\\d{1,2}|um|uma|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)( (?:anos|aninhos?|ano)\\b|\\b)(?! (?:dias|reais|mil|noites|horas))`, "g"))]
        .map((m) => (/aninho|ano\b/.test(m[2] ?? "") || /^\d+$/.test(m[1]!) || NUMBER_WORDS[m[1]!] ? toNumber(m[1]!) : NaN))
        .filter((a) => Number.isFinite(a) && a <= 17)
    : [];
  // Without a count, the ages say how many: "as crianças de 5 e 8 anos", "meus filhos de 3, 6 e 10" (video take, 06/12/2026).
  const agesOnly = kidsGroup ? null : new RegExp(`\\b${KID_NOUN} (?:de|com) (\\d{1,2}(?:(?:, | e )\\d{1,2})+)(?: anos)?\\b`).exec(text);
  const agesOnlyList = agesOnly ? [...agesOnly[2]!.matchAll(/\d{1,2}/g)].map((m) => Number(m[0])).filter((a) => a <= 17) : [];
  // "os dois guri, um de 7 e outro de 10".
  const oneAndOther = kidContext ? /\buma? de (\d{1,2})(?: anos)?,? e (?:o |a )?outr[oa] (?:de )?(\d{1,2})\b/.exec(text) : null;
  if (oneAndOther) namedAges.push(...[Number(oneAndOther[1]), Number(oneAndOther[2])].filter((a) => a <= 17));
  if (kidsGroup || oneKid || namedAges.length || agesOnlyList.length || (kidContext && toldAges.length)) {
    const count = kidsGroup ? toNumber(kidsGroup[1]!) : Math.max(namedAges.length, toldAges.length, agesOnlyList.length, oneKid ? 1 : 0);
    const groupAges = kidsGroup ? [...(kidsGroup[3] ?? "").matchAll(/\d{1,2}/g)].map((m) => Number(m[0])) : agesOnlyList;
    const oneAge = oneKid?.[2] ? [oneKid[3] === "meses" ? Math.floor(Number(oneKid[2]) / 12) : Number(oneKid[2])] : oneKid?.[1] === "bebe" ? [0] : [];
    const ages = (groupAges.length ? groupAges : namedAges.length ? namedAges : toldAges.length ? toldAges : oneAge).filter((a) => a <= 17).slice(0, count);
    trip.criancas = ages;
    kidsWithoutAge = Math.max(0, count - ages.length);
    chips.push(`${count} criança${count > 1 ? "s" : ""}${ages.length ? ` (${ages.join(" e ")} ${ages.length === 1 && ages[0] === 1 ? "ano" : "anos"})` : ""}`);
  }
  if (!trip.criancas && /(?<!\b(?:sem|nao (?:vai|vao|vou|vamos)) )\b(com|e|mais) (as |os |o |a |meus? |minhas? |noss[oa]s? )?(criancas?|filh[oa]s?|gurizada|net[oa]s?)\b/.test(text)) {
    // Children named without a number: the form opens with one age to fill, and the "+" adds the others.
    trip.criancas = [];
    kidsWithoutAge = 1;
    chips.push("Com crianças");
  }
  const kids = (trip.criancas?.length ?? 0) + kidsWithoutAge;

  // ---- Seniors: "meus pais idosos", "meus pais, de 74 e 70 anos", "minha mãe tá com setenta".
  const parents = /\bmeus pais\b/.test(text) || (/\bmeu pai\b/.test(text) && /\bminha mae\b/.test(text));
  const seniorHint = /\b(idos\w*|aposentad\w*|terceira idade|sessenta|setenta|oitenta|[6-9]\d anos|de [6-9]\d e [6-9]\d)\b/.test(text);
  const grandparents = /\bmeus avos\b/.test(text) ? 2 : /\b(minha avo|meu avo)\b/.test(text) ? 1 : 0;
  // "Somos idosos", "casal de idosos": the travelers themselves, so no other adult.
  const seniorCouple = /\b(casal( de)? idos[oa]s?|(nos |ambos |os dois )?somos (os dois |ambos |um casal( de)? )?idos[oa]s?)\b/.test(text);
  const seniorsN = new RegExp(`\\b${NUM} idos[oa]s\\b`).exec(text);
  // "Minha mãe de 63 anos", "meu sogro, 71".
  const elder = [...text.matchAll(/\b(?:minha mae|meu pai|minha sogra|meu sogro|minha tia|meu tio)\b[^.;]{0,8}?\b([6-9]\d)\b/g)].length;
  const seniors = grandparents || (parents && seniorHint ? 2 : seniorCouple ? 2 : seniorsN ? toNumber(seniorsN[1]!) : elder ? elder : /\bidos[oa]\b/.test(text) && !parents ? 1 : 0);
  if (seniors) {
    trip.idosos = seniors;
    chips.push(`${seniors} idoso${seniors > 1 ? "s" : ""}`);
  }

  // ---- Adults: explicit counts first, then couples, friends, "eu e o Rodrigo".
  const adultsN = new RegExp(`\\b${NUM} adult[oa]s\\b`).exec(text);
  const couplesN = new RegExp(`\\b${NUM} casais\\b`).exec(text);
  const couples = couplesN ? toNumber(couplesN[1]!) * 2 : /\bcasal (de )?amig[oa]s\b/.test(text) && /\b(marido|esposa|namorad[oa]|noiv[oa]|mulher)\b/.test(text) ? 4 : null;
  const friendsN = new RegExp(`\\b${NUM} (amig[oa]s|parcas|brothers|manos|amigos e amigas)\\b`).exec(text);
  const plusN = new RegExp(`\\beu e mais ${NUM}\\b`).exec(text) ?? new RegExp(`\\b(?:eu(?:,| e| mais| com)?|com) (?:mais |os |as |uns |umas |meus |minhas )?${NUM} (?:amig[oa]s|parcas|brothers|manos)\\b`).exec(text);
  const peopleN = new RegExp(`\\b${NUM} pessoas\\b`).exec(text);
  const weAre = new RegExp(`\\b(somos|seremos|vamos em|viagem (para|pra)|grupo de) ${NUM}( pessoas)?\\b(?! casa)`).exec(text);
  // "eu e o Lucas com a Camila e o Bruno": the writer plus each name.
  const named = /\beu((?:,? (?:e|com) (?:o|a) (?!cachorr|cao|gat|pet|dog|crianc|filh|bebe|guri|net[oa]\b)[a-z]+)+)/.exec(text);
  const namedCount = named ? [...named[1]!.matchAll(/(?:e|com) (?:o|a) /g)].length + 1 : 0;
  const total = weAre ? toNumber(weAre[weAre.length - 2]!) : peopleN ? toNumber(peopleN[1]!) : null;
  const couple = /\b(minha|meu|o meu|a minha)? ?(namorad[ao]|espos[ao]|marido|noiv[ao]|companheir[ao]|parceir[ao]|mozao|mozinho)\b|\b(a|minha) (mulher|patroa)\b|\b(minha|meu|uma|um) (melhor )?amig[oa]\b|\beu e (a |o )?(minha|meu) (mae|pai|sogr[oa]|ti[oa]|irma|irmao|prim[oa])\b|\b(casal|nos dois|a dois|em casamento)\b|\beu e (o|a) [a-z]+\b(?! (anos|dias))/;
  const alone = /\b(sozinh[oa]|so eu)\b/;
  const partner = /\b(namorad[ao]|marido|espos[ao]|mulher|patroa|noiv[ao]|companheir[ao]|casal)\b/;
  const adultos = adultsN
    ? toNumber(adultsN[1]!)
    : couples ?? (plusN ? toNumber(plusN[1]!) + 1 : friendsN ? toNumber(friendsN[1]!) : namedCount > 2 ? namedCount : total !== null ? Math.max(seniors ? 0 : 1, total - kids - seniors) : seniorCouple ? 0 : parents && seniors ? 1 : couple.test(text) ? (elder && !partner.test(text) ? 1 : 2) : elder && /\beu\b/.test(text) ? 1 : alone.test(text) ? 1 : null);
  if (adultos !== null) {
    trip.adultos = Math.max(seniors ? 0 : 1, Math.min(12, adultos));
    if (trip.adultos) chips.push(`${trip.adultos} adulto${trip.adultos > 1 ? "s" : ""}`);
  }
  if (has(text, /\b(cachorr\w*|cao|pet|gat[oa]|golden|labrador|vira-lata|dog)\b/)) [(trip.pet = true), chips.push("Com pet")];
  // Pregnancy (07/12/2026): a calmer trip; sensitive data, kept only in the URL of this device.
  if (has(text, /\b(gravida|gestante|gravidez|gestacao|esperando (um |uma )?(bebe|nenem|filh[oa])|barriga de \d+ meses)\b/)) [(trip.gest = true), chips.push("Gestante")];
  if (has(text, /\b(cadeira de rodas|mobilidade reduzida|cadeirante|andador|bengala|dificuldade (de|pra|para) (andar|caminhar)|nao pode (caminhar|andar)|anda com dificuldade)\b/)) [(trip.mobilidade = true), chips.push("Mobilidade reduzida")];

  // ---- Budget, after the group (per person and per couple multiply).
  const money = readMoney(text);
  if (money) {
    const after = text.slice(money.end, money.end + 40);
    const people = (trip.adultos ?? 2) + kids + (trip.idosos ?? 0);
    const budget = /^\D{0,12}\b(por pessoa|por cabeca|cada|cada um|por um)\b/.test(after) || /\bcada (um )?bota\b/.test(text.slice(Math.max(0, money.at - 25), money.at))
      ? money.value * people
      : /^\D{0,12}\bpor casal\b/.test(after)
        ? money.value * Math.max(1, Math.round(people / 2))
        : money.value;
    if (budget >= 100 && budget <= 1_000_000) {
      trip.orcamento = budget;
      chips.push(`Até R$ ${budget.toLocaleString("pt-BR")}`);
    }
  }

  // ---- How they get there and around: "vamos de X" wins over "acesso de carro".
  const goBy = /\b(?:vamos|vou|ir|indo|iremos|pretendemos ir|pensamos em ir|queremos ir) (?:de|d) (aviao|carro|onibus)\b/.exec(text);
  // "Não sei se de avião ou de carro": still to decide. "Medo de avião" is not a flight.
  const undecided = /\b(aviao|carro|onibus) ou (de |d )?(aviao|carro|onibus)\b/.test(text);
  const noFlight = /\b(medo|sem|nao|odeio|detesto|nunca)\b[^,.;]{0,16}\baviao\b|\baviao (es)?(ta|e|ficou|muito|mto|mt)\b[^,.;]{0,8}\bcar[oa]\b/.test(text);
  const busTrip = /\bonibus\b/.test(text) && !/\b(sem|nao|andar|passear|rodar|medo)\b[^,.;]{0,14}\bonibus\b|\bonibus (turistico|de turismo|urbano|la)\b/.test(text);
  const arrival = undecided ? null : goBy?.[1] ?? (!noFlight && has(text, /\b(aviao|voando|voo|passage(?:m|ns) aereas?|aeroporto)\b/) ? "aviao" : has(text, /\b(de carro|carro proprio|nosso carro|meu carro|no carro)\b/) && !has(text, /\bcarro alugado\b/) ? "carro" : busTrip ? "onibus" : null);
  if (arrival === "aviao") [(trip.chegada = "flight"), chips.push("Indo de avião")];
  else if (arrival === "carro") [(trip.chegada = "own_car"), chips.push("Indo de carro")];
  else if (arrival === "onibus") [(trip.chegada = "bus"), chips.push("Indo de ônibus")];
  // ---- "Ida e volta" (08/12/2026): when they leave home and when they head back, as a period. Only conjugated
  // verbs ("saio sexta à noite", "voltamos domingo cedo"): "gostamos de sair à noite" is about the nights out.
  const backWhen = (w: string) => (/madrugada|cedo|manha/.test(w) ? "manha" : /tarde|almoco/.test(w) ? "tarde" : "noite");
  const outWhen = (w: string) => (/madrugada|cedinho|bem cedo/.test(w) ? "madrugada" : backWhen(w));
  // The whole text: "saio de madrugada" was taken out above as an origin candidate ("saio de <cidade>").
  const full = fold(input);
  const PERIOD = String.raw`(de madrugada|cedinho|bem cedo|cedo|de manha|pela manha|a tarde|de tarde|pela tarde|depois do almoco|a noite|de noite|pela noite|depois do (?:trabalho|expediente|servico))`;
  const DAYS = String.raw`(?:(?:na |no )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)? )?`;
  const outbound = new RegExp(String.raw`\b(?:saio|saimos|sairemos|vou sair|vamos sair|partimos|pegamos a estrada|pego a estrada) (?:de casa )?${DAYS}${PERIOD}\b(?! (?:pra|para) (?:balada|curtir|beber|jantar|dancar))`).exec(full);
  const back = new RegExp(String.raw`\b(?:volto|voltamos|voltaremos|vou voltar|vamos voltar|retornamos|regressamos|voltando) (?:pra casa |para casa )?${DAYS}${PERIOD}\b`).exec(text);
  if (outbound) {
    const v = outWhen(outbound[1]!);
    trip.ida = v;
    chips.push(`Saída ${v === "madrugada" ? "de madrugada" : v === "manha" ? "de manhã" : v === "tarde" ? "à tarde" : "à noite"}`);
  }
  if (back) {
    const v = backWhen(back[1]!);
    trip.volta = v;
    chips.push(`Volta ${v === "manha" ? "de manhã" : v === "tarde" ? "à tarde" : "à noite"}`);
  }
  if (has(text, /\b(alugar (um )?carro|aluga (um )?carro|carro alugado|locar (um )?carro)\b/)) [(trip.locomocao = "rental_car"), answered.add("locomocao"), chips.push("Carro alugado")];
  else if (has(text, /\b(uber|99|aplicativo)\b/)) [(trip.locomocao = "ride_hailing"), answered.add("locomocao"), chips.push("Uber/99")];

  // ---- Category ("sem muito luxo, mas confortável" is comfort, not luxury).
  if (has(text, /\b(mochil\w*|hostel|albergue|o mais barato possivel|casa dividida)\b/)) [(trip.categoria = "mochileiro"), chips.push("Mochileiro")];
  else if (has(text, /\b(economic\w*|barat\w*|gastar pouco|apertad\w*)\b/)) [(trip.categoria = "economico"), chips.push("Econômico")];
  else if (has(text, /\b(luxo|luxuos\w*|resort|5 estrelas|cinco estrelas)\b/) && !has(text, /\b(sem|nada de|nao precisa( ser)?) (muito )?(luxo|ostentacao)\b/)) [(trip.categoria = "luxo"), chips.push("Luxo")];
  else if (has(text, /\b(conforto|confortavel|caprichad\w*|coisa boa|hotel bonito|sem (muito )?luxo)\b/)) [(trip.categoria = "conforto"), chips.push("Conforto")];

  // ---- What to avoid, read before the interests ("nada de trilha" is not a love of trails).
  const evitar: NonNullable<TripParams["evitar"]> = [];
  if (avoids(text, "(trilhas?|caminhada|caminhar|subida|nada (muito )?puxado|muito puxado)") || has(text, /\bnada (muito )?puxado\b/)) evitar.push("hard_trails");
  if (avoids(text, "(pegar )?filas?")) evitar.push("queues");
  if (avoids(text, "(praias? )?(lotad\\w*|multid\\w*|muita gente|cheio de gente|lugar(es)? cheios?|barulh\\w*)")) evitar.push("crowds");
  if (avoids(text, "(estradas? de (terra|chao)|chao batido)")) evitar.push("dirt_roads");
  if (avoids(text, "(acordar (muito )?cedo|madrugar)")) evitar.push("early_wake_up");
  if (avoids(text, "(mar (agitado|grosso|bravo)|ondas?( fortes?)?)")) evitar.push("rough_sea");
  // "Não bebo", "sem álcool", "não gosto de cerveja" (tech lead, 13/12/2026). "Não bebo café" is not about alcohol.
  if (has(text, /\bnao (bebo|bebe|bebemos|bebem)\b(?! (cafe|leite|refri\w*|agua|suco))/) || avoids(text, "(cervej\\w*|vinhos?|vinicolas?|alcool|bebidas? alcoolicas?|chopp?e?)")) evitar.push("alcohol");
  if (evitar.length) [(trip.evitar = evitar), answered.add("evitar"), chips.push(`Sem: ${evitar.map((e) => AVOID_LABEL[e]).join(", ")}`)];
  // Cut the avoided things out, so they do not count as interests below.
  const liked = text.replace(new RegExp(`\\b${NEGATION_BEFORE}( \\w+){0,3}? (trilhas?|caminhadas?|praias? lotadas?|mar \\w+|ondas?)\\b`, "g"), " ");

  // ---- Interests: beach mood (read and cut before the pace), nature, culture, food.
  const lugares: NonNullable<TripParams["lugares"]> = [];
  let genericBeach = false;
  const quietBeach = /\b(praias?|agua|mar)( [\w,]+){0,3} (tranquil\w*|desert\w*|calm\w*|vazi\w*|sossegad\w*|escondid\w*|sem ondas)\b/;
  const livelyBeach = /\b(praias?( \w+){0,2} (agitad\w*|movimentad\w*|badalad\w*|famos\w*|com galera|com agito|com gente)|agito)\b/;
  if (quietBeach.test(liked)) lugares.push("beach_quiet");
  if (livelyBeach.test(liked)) lugares.push("beach_lively");
  // Surf has no interest of its own: the beach with waves is the closest one.
  if (!lugares.length && /\b(surf\w*|surf trip)\b/.test(liked)) lugares.push("beach_lively");
  let rest = liked.replace(new RegExp(quietBeach.source, "g"), " praia ").replace(new RegExp(livelyBeach.source, "g"), " praia ");
  if (!lugares.length && /\bpraias?\b/.test(rest)) genericBeach = true;
  if (has(rest, /\b(trilhas?|natureza|cachoeiras?|montanhas?|ecoturismo|mergulh\w*|passeio de barco|snorkel|paisage\w*)\b/)) lugares.push("nature");
  if (has(rest, /\b(cultura|historia|historic\w*|museus?|arquitetura|igrejas?|coisa antiga)\b/)) lugares.push("culture");
  if (has(rest, /\b(gastronomi\w*|comer bem|comida boa|boa comida|comidinha boa|culinaria|frutos do mar|bons restaurantes|restaurantes? bo\w*|restaurante especial|vinhos?|jantar bom|comida local|comidas locais|comida tipica)\b/)) lugares.push("gastronomy");
  rest = "";
  if (lugares.length) {
    trip.lugares = lugares.slice(0, 3);
    // "Praia" without a kind: the quiz still asks (agitada or deserta), with the rest already ticked.
    if (!genericBeach) answered.add("lugares");
    chips.push(trip.lugares.map((l) => LUGAR_LABEL[l]).join(", "));
  } else if (genericBeach) chips.push("Praia (o quiz pergunta qual)");
  if (has(text, /\b(comidas?|culinaria|pratos?) (locais|local|tipic\w*|da regiao|regional|regionais)\b/)) [(trip.comida = ["local"]), answered.add("comida")];
  const restricoes: NonNullable<TripParams["restricoes"]> = [];
  if (has(text, /\bvegan\w*\b/)) restricoes.push("vegan");
  else if (has(text, /\bvegetarian\w*\b/)) restricoes.push("vegetarian");
  if (has(text, /\b(sem gluten|celiac\w*|nao pode comer gluten|intolerante a gluten)\b/)) restricoes.push("gluten_free");
  if (has(text, /\b(sem lactose|intolerante a lactose|nao tolera lactose|intolerancia a lactose)\b/)) restricoes.push("lactose_free");
  if (restricoes.length) [(trip.restricoes = restricoes), chips.push(restricoes.map((r) => DIET_LABEL[r]).join(", "))];
  // Kinds of food (09/12/2026): "amamos sushi" favors one dinner a day; "sem frutos do mar" / "alergia a camarão"
  // asks to skip it. A negation counts only within the same clause (no comma or period in between).
  const foodLiked: Cuisine[] = [];
  const avoided: Cuisine[] = [];
  for (const kind of CUISINES) {
    for (const m of text.matchAll(new RegExp(FOOD_WORDS[kind].source, "g"))) {
      const before = text.slice(Math.max(0, (m.index ?? 0) - 40), m.index);
      const list = /\b(sem|nao|nada de|alergi\w*|alergic\w*|evit\w*|odei\w*|menos|tirando)\b[^.,;!?]*$/.test(before) ? avoided : foodLiked;
      if (!list.includes(kind)) list.push(kind);
    }
  }
  const likedOnly = foodLiked.filter((k) => !avoided.includes(k)).slice(0, 3);
  if (likedOnly.length) [(trip.cozinha = likedOnly), chips.push(`Gostam de ${likedOnly.map((k) => FOOD_LABEL[k]).join(", ")}`)];
  const skip = avoided.slice(0, 2);
  if (skip.length) [(trip.semcozinha = skip), chips.push(`Evitar ${skip.map((k) => FOOD_LABEL[k]).join(", ")}`)];

  // ---- Pace (the beach mood words were cut above).
  const paceText = liked.replace(new RegExp(quietBeach.source, "g"), " ");
  if (has(paceText, /\b(tranquil\w*|relax\w*|descans\w*|sem pressa|devagar|sossego|calma|sem correria|nada corrido|nao (pode ser|quero|queremos|queria) (nada |muito )?(corrid[oa]|correria))\b/)) [(trip.ritmo = "relaxed"), answered.add("ritmo"), chips.push("Ritmo tranquilo")];
  else if (has(paceText, /\b(intens\w*|aproveitar (ao )?maximo|ver tudo|conhecer tudo|correria|tudo que der)\b/)) [(trip.ritmo = "intense"), answered.add("ritmo"), chips.push("Ritmo intenso")];

  // ---- Evenings.
  // "sem balada", "nada de festa": not a party night (interview, 06/12/2026); the quiz asks the evening instead.
  const noParty = avoids(text, "(baladas?|festas?|vida noturna|noitadas?|night)");
  const noBars = avoids(text, "(barzinhos?|bares|bar)");
  if (!noParty && has(text, /\b(balada|festas?|sair a noite|vida noturna|noite (e |eh )?braba|night)\b/)) [(trip.noite = ["party"]), answered.add("noite"), chips.push("Balada")];
  else if (!noBars && has(text, /\b(musica ao vivo|barzinhos?|bares|bar)\b/) && !has(text, /\bbar com vista\b/)) [(trip.noite = ["live_music"]), answered.add("noite"), chips.push("Barzinho e música")];
  else if (has(text, /\b(por do sol|entardecer)\b/)) [(trip.noite = ["sunset_drinks"]), answered.add("noite"), chips.push("Pôr do sol")];
  else if (has(text, /\b(dormir cedo|dormem cedo|dormem (as )?\d+h?|jantar cedo|noite cedo)\b/)) [(trip.noite = ["early_night"]), answered.add("noite"), chips.push("Noites cedo")];

  // ---- Occasion.
  const youngest = Math.min(...(trip.criancas ?? []), 99);
  const occasion: [RegExp | boolean, TripParams["ocasiao"], string][] = [
    [/\b(pedido de casamento|pedir (?:\w+ ){0,3}em casamento)\b/, "proposal", "Pedido de casamento"],
    [/\blua de mel\b/, "honeymoon", "Lua de mel"],
    // Wedding anniversary (tech lead, 06/12/2026): same romantic trip as a honeymoon, but the person reads "Bodas".
    [/\b(bodas|aniversario de (casamento|casados|namoro)|\d{1,2} anos (de )?(casados|casamento|juntos|namoro))\b/, "honeymoon", "Bodas"],
    // A wedding anniversary ("bodas", "10 anos de casados") is not the traveler's birthday (no option for it yet: the quiz asks).
    [/\b(aniversario|niver)\b(?! de (casamento|namoro|casados))|\b((vai )?faz(er)? \d{1,2}(?!\d)(?!( anos)? (de )?(casados|casamento|namoro|juntos|relacionamento))( anos)?|faz (sessenta|setenta|oitenta|trinta|quarenta|cinquenta) anos)\b/, "birthday", "Aniversário"],
    [/\b(primeira viagem com (o |a )?(bebe|nenem)|nunca viaj\w* com (o |a )?\w+)\b/.test(text) && youngest <= 2, "first_trip_with_baby", "Primeira viagem com bebê"],
    [/\b(amig[oa]s|galera|turma|parcas|brothers)\b/.test(text) && !/\bcasal (de )?amig[oa]s\b/.test(text), "friends", "Viagem de amigos"],
  ];
  const occ = occasion.find(([test]) => (typeof test === "boolean" ? test : test.test(text)));
  if (occ) [(trip.ocasiao = occ[1]), answered.add("ocasiao"), chips.push(occ[2])];

  const unused = UNUSED.filter(([re]) => re.test(text)).map(([, label]) => label);
  return { trip, answered: [...answered], chips, outside, originName, kidsWithoutAge, unused };
}

const LUGAR_LABEL: Record<NonNullable<TripParams["lugares"]>[number], string> = {
  beach_lively: "praia agitada",
  beach_quiet: "praia tranquila",
  nature: "trilha e natureza",
  culture: "história e cultura",
  gastronomy: "gastronomia",
};
/** The words for each kind of food ("massa" alone is slang for "great": only the plural counts). */
const FOOD_WORDS: Record<Cuisine, RegExp> = {
  japanese: /\b(sushis?|japones\w*|comida japonesa|temakis?|sashimis?)\b/,
  pizza_pasta: /\b(pizzas?|pizzaria\w*|massas|macarrao|lasanhas?|comida italiana|cantina italiana)\b/,
  steak_house: /\b(churrasc\w*|rodizio de carnes?|picanha|costela|parrilla)\b/,
  burger: /\b(hamburguer\w*|burgers?|hamburgueria\w*)\b/,
  seafood: /\b(frutos do mar|camar\w*|ostras?|peixes?|sequencia de camarao)\b/,
};
const FOOD_LABEL: Record<Cuisine, string> = { japanese: "japonês", pizza_pasta: "pizza e massas", steak_house: "churrascaria", burger: "hambúrguer", seafood: "frutos do mar" };
const DIET_LABEL: Record<NonNullable<TripParams["restricoes"]>[number], string> = { vegetarian: "vegetariano", vegan: "vegano", gluten_free: "sem glúten", lactose_free: "sem lactose" };
const AVOID_LABEL: Record<NonNullable<TripParams["evitar"]>[number], string> = {
  queues: "filas",
  crowds: "lugares lotados",
  hard_trails: "trilha pesada",
  rough_sea: "mar agitado",
  dirt_roads: "estrada de terra",
  early_wake_up: "acordar cedo",
  alcohol: "cervejaria e vinícola",
};

/** Windows of months people say instead of one month. */
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const PERIODS: [RegExp, number[], string][] = [
  [/\b(primeiro|1o|1º|1) semestre\b/, range(1, 6), "No 1º semestre"],
  [/\b(segundo|2o|2º|2) semestre\b/, range(7, 12), "No 2º semestre"],
  [/\b(primeiro|1o|1º|1) trimestre\b/, range(1, 3), "No 1º trimestre"],
  [/\b(segundo|2o|2º|2) trimestre\b/, range(4, 6), "No 2º trimestre"],
  [/\b(terceiro|3o|3º|3) trimestre\b/, range(7, 9), "No 3º trimestre"],
  [/\b(quarto|4o|4º|4) trimestre\b/, range(10, 12), "No 4º trimestre"],
  [/\b(no|neste|nesse|proximo|durante o) verao\b|\bverao que vem\b/, [12, 1, 2, 3], "No verão"],
  [/\b(no|neste|nesse|proximo|durante o) inverno\b|\binverno que vem\b/, [6, 7, 8], "No inverno"],
];
const MONTH_RE = MONTHS.join("|");
const addDaysIso = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
/** Day and month → the next date on or after today (this year or the next). */
function nextDate(day: number, month: number, today: string): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const d = new Date(Date.UTC(y, month - 1, day));
    if (d.getUTCMonth() !== month - 1) return null; // 31 de abril
    const iso = d.toISOString().slice(0, 10);
    if (iso >= today) return iso;
  }
  return null;
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** A return said for more days than the longest trip we build still starts on the right day, with the maximum. */
const MAX_DAYS = 15;
const FARTHEST_RETURN = 45;
const DATE_ABBREVIATIONS: Record<string, string> = {
  jan: "janeiro", fev: "fevereiro", feb: "fevereiro", mar: "marco", abr: "abril", mai: "maio", may: "maio", jun: "junho", jul: "julho",
  ago: "agosto", set: "setembro", sep: "setembro", out: "outubro", oct: "outubro", nov: "novembro", dez: "dezembro", dic: "dezembro", ene: "janeiro",
};
const GOES = /\b(ida|indo|ir|vou|vamos|iremos|cheg\w+|comec\w+|inicio|embarc?\w*|a partir|check ?-?in)\b/;
// "Saída" is not here: it is the way out from home or from the hotel, and the calendar order tells which.
const COMES_BACK = /\b(volt(?:a|o|amos|ando|ar|aremos|arei)(?! (?:a|para|pra|pro) (?!casa|dia\b|o dia\b|\d))|retorn\w+|regress\w+|ate|embora|termin\w+|check ?-?out)\b/;
type DateMention = { day: number; month: number | null; role: "go" | "back" | null; gap: string };

/** Every date in the text, in order: "11 de maio", "11/05", "dia 11", "ida 11", and the first half of "11 a 15 de maio". */
function dateMentions(raw: string): DateMention[] {
  const text = raw
    .replace(/\b(primeiro|1[oº°]) de (?=[a-z])/g, "1 de ")
    .replace(/\b(\d{1,2})[ /-](?:de )?(jan|fev|feb|mar|abr|mai|may|jun|jul|ago|set|sep|out|oct|nov|dez|dic|ene)\b\.?/g, (_, d: string, m: string) => `${d} de ${DATE_ABBREVIATIONS[m]}`)
    .replace(/\bdia (\d{1,2}) do (\d{1,2})\b/g, "dia $1/$2")
    .replace(/\bida e volta\b/g, " ");
  const out: DateMention[] = [];
  let last = 0;
  const token = new RegExp(`(?<![\\d.,/$])(\\d{1,2})(?: de (${MONTH_RE})\\b|/(\\d{1,2})(?:/\\d{2,4})?(?![\\d/]))?`, "g");
  for (const m of text.matchAll(token)) {
    const after = text.slice(m.index + m[0].length);
    const gap = text.slice(last, m.index);
    const month = m[2] ? MONTHS.indexOf(m[2]) + 1 : m[3] ? Number(m[3]) : null;
    const near = gap.split(/[;.!?]/).at(-1)!.trim().split(/ +/).slice(-6).join(" ");
    const role = lastRole(near);
    if (month === null) {
      if (/^\d|^[.,]\d|^ ?(h\b|hs\b|:|hora|dia|noite|diaria|semana|ano|mes|km|mil\b|k\b|reais|pessoa|adulto|crianca|filh|amig|casa|quarto|%)/.test(after)) continue;
      const said = /\bdias? (?:o )?$/.test(gap) || /\b(?:ida|volta|volto|voltamos|voltando|retorno|chego|chegamos|chegada|saida):? (?:no |em |o )?$/.test(gap);
      const halfOfRange = new RegExp(`^ ?(?:a|ao|ate|e|-|–) (?:o |ao )?(?:dia )?\\d{1,2}(?: de (?:${MONTH_RE})\\b|/\\d{1,2}\\b)`).test(after) || /^ ?[-–] ?\d{1,2}\/\d/.test(after);
      const secondOfRange = out.length > 0 && /^ ?(?:a|ao|ate|-|–) ?(?:o |ao )?(?:dia )?$/.test(gap);
      if (!said && !halfOfRange && !secondOfRange) continue;
    }
    const day = Number(m[1]);
    if (day < 1 || day > 31 || (month !== null && (month < 1 || month > 12))) continue;
    out.push({ day, month, role, gap });
    last = m.index + m[0].length;
  }
  return out;
}
/** The word that names the date: the last one before it ("ida dia 10 e volta dia 15"). */
function lastRole(before: string): DateMention["role"] {
  const at = (re: RegExp) => Math.max(-1, ...[...before.matchAll(new RegExp(re.source, "g"))].map((m) => m.index));
  const [go, back] = [at(GOES), at(COMES_BACK)];
  return go < 0 && back < 0 ? null : go > back ? "go" : "back";
}
/** "10 a 15", "10 e 15", "10/01, 15/01": nothing between the two but the link. */
const LINKED = /^[\s,]*(?:(?:a|ao|ate|e|ou|-|–)\s*)?(?:o |ao )?(?:no )?(?:dia )?$/;

/**
 * Exact dates in the text. The two ends come from a range ("de 11 a 15 de maio") or from the way there and the way back
 * said apart ("vou dia 10 de janeiro e volto dia 15", 28/12/2026: the return used to be dropped). One date is the start,
 * or the end when said as "até/volta"; the end with known days gives the start. Null when there is no date.
 */
export function exactDates(text: string, today: string, days: number | null): { start: string; days: number | null; capped?: boolean } | null {
  const found = dateMentions(text);
  if (!found.length) return null;
  const named = MONTHS.findIndex((m) => new RegExp(`\\b${m}\\b`).test(text)) + 1 || null;

  let pair: [DateMention, DateMention] | null = null;
  const back = found.findLast((d) => d.role === "back");
  if (back) {
    const at = found.indexOf(back);
    // The way there may come after ("volto dia 15 de janeiro, chego dia 10"); an unnamed date only counts before.
    const go = found.findLast((d) => d.role === "go") ?? found.slice(0, at).findLast((d) => d.role !== "back");
    if (go) pair = [go, back];
  }
  if (!pair) {
    const i = found.findIndex((d, k) => k > 0 && (LINKED.test(d.gap) || /\bsa(?:ida|io|imos|indo)\b/.test(d.gap)));
    if (i > 0) pair = [found[i - 1]!, found[i]!];
  }

  if (pair) {
    const range = rangeOf(pair, named, today);
    if (range) {
      const n = daysBetween(range.start, range.end) + 1;
      // "5 dias entre 10 e 25 de janeiro" is a window: the days they said stay.
      const window = /\bentre\b/.test(text) && /^ e (?:o )?(?:dia )?$/.test(pair[1].gap);
      if (window && (n > MAX_DAYS || (days !== null && days < n))) return { start: range.start, days: null };
      if (n <= MAX_DAYS) return { start: range.start, days: n };
      return n <= FARTHEST_RETURN ? { start: range.start, days: MAX_DAYS, capped: true } : { start: range.start, days: null };
    }
  }

  const one = found.find((d) => d.month !== null) ?? found.find((d) => d.role === "go" && named !== null);
  if (!one) return null;
  const date = nextDate(one.day, one.month ?? named!, today);
  if (!date) return null;
  if (one.role === "back") {
    if (!days) return null; // only the way back, without how long: the form asks
    const start = addDaysIso(date, -(days - 1));
    return start >= today ? { start, days } : null;
  }
  return { start: date, days: null };
}

/** Both ends as dates. A day without its month borrows it: from the other end, from a month in the text, or the next one. */
function rangeOf([a, b]: [DateMention, DateMention], named: number | null, today: string): { start: string; end: string } | null {
  const before = (month: number) => (month === 1 ? 12 : month - 1);
  const after = (month: number) => (month === 12 ? 1 : month + 1);
  let startMonth = a.month ?? (b.month !== null ? (a.day <= b.day ? b.month : before(b.month)) : named);
  if (startMonth === null) {
    const month = Number(today.slice(5, 7));
    startMonth = a.day >= Number(today.slice(8, 10)) ? month : after(month);
  }
  const start = nextDate(a.day, startMonth, today);
  if (!start) return null;
  const end = nextDate(b.day, b.month ?? (b.day >= a.day ? startMonth : after(startMonth)), start);
  return end ? { start, end } : null;
}

/**
 * "Contá tu viaje" (E4, 14/12/2026): the Spanish text (Rioplatense and general) becomes the Portuguese words the rules
 * above already read, so one set of rules serves both; the chips come back in Spanish (`toSpanish`). The text is
 * folded first (lowercase, no accents). Longer phrases before single words.
 */
const ES_TO_PT: [RegExp, string | ((...m: string[]) => string)][] = [
  // "o"/"u" is "or" in Spanish (first: later rules write the Portuguese article "o").
  [/\b(o|u)\b/g, "ou"],
  [/\b(recomendame|recomendanos)\b/g, "me recomende"], [/\bno se (a )?donde\b/g, "nao sei para onde"], [/\bcual es (el )?mejor\b/g, "qual e o melhor"], [/\bsierra\b/g, "serra"],
  // Origin and who.
  [/\b(saliendo|partiendo) (de|desde)\b/g, "saindo de"], [/\b(salimos|salgo) (de|desde)\b/g, "saimos de"], [/\bvivimos en\b/g, "moramos em"], [/\bvivo en\b/g, "moro em"],
  [/\bsomos de\b/g, "nos somos de"], [/\bsoy de\b/g, "eu sou de"], [/\b(bs ?as|baires|caba|capital federal)\b/g, "buenos aires"], [/\bmontevideo\b/g, "montevideu"], [/\basuncion\b/g, "assuncao"],
  [/\b(mi|la) (novia|pareja)\b/g, "minha namorada"], [/\b(mi|el) novio\b/g, "meu namorado"], [/\bmi (esposa|mujer|senora)\b/g, "minha esposa"], [/\bmi (esposo|marido)\b/g, "meu marido"],
  [/\b(nosotros dos|los dos|las dos|en pareja)\b/g, "nos dois"], [/\b(dos|2) parejas\b/g, "dois casais"], [/\bpareja de amig([oa])s\b/g, "casal de amig$1s"], [/\bpareja\b/g, "casal"],
  [/\b(viajo|voy|vamos) (solo|sola)\b/g, "vou sozinho"], [/\byo y (el|la) ([a-z]+)\b/g, (_, art: string, name: string) => `eu e ${art === "el" ? "o" : "a"} ${name}`], [/\byo y mi\b/g, "eu e minha"],
  [/\bmis (hijos|hijas|chicos|nenes)\b/g, "meus filhos"], [/\b(hijos|hijas|nenes|chicos|chiquitos)\b/g, "filhos"], [/\b(hijo|hija|nene|nena)\b/g, "filho"], [/\b(ninos|ninas)\b/g, "criancas"], [/\b(nino|nina)\b/g, "crianca"],
  [/\bmis padres\b/g, "meus pais"], [/\bmis abuelos\b/g, "meus avos"], [/\bmi abuel[oa]\b/g, "minha avo"], [/\b(personas mayores|adultos mayores|tercera edad)\b/g, "idosos"], [/\bjubilad\w*\b/g, "aposentados"],
  [/\b(perr[oa]s?|perrit[oa]s?|mascotas?)\b/g, "cachorro"], [/\bembarazada\b/g, "gravida"], [/\bsilla de ruedas\b/g, "cadeira de rodas"], [/\bmovilidad reducida\b/g, "mobilidade reduzida"], [/\bbaston\b/g, "bengala"],
  [/\btiene\b/g, "tem"], [/\btienen\b/g, "tem"], [/\bmeses\b/g, "meses"],
  // When and how long.
  [/\bdel (\d{1,2}) al (\d{1,2})\b/g, "de $1 a $2"], [/\bal (?:dia )?(\d{1,2})\b/g, "a $1"], [/\bel (?:dia )?(\d{1,2})\b/g, "dia $1"],
  [/\b(vuelta|regreso)\b/g, "volta"], [/\b(vuelvo|volvemos|volviendo|regresamos)\b/g, "voltamos"], [/\b(llego|llegamos|llegada|llegando)\b/g, "chegamos"], [/\bfin de semana largo\b/g, "feriadao"], [/\bfinde largo\b/g, "feriadao"], [/\bfinde\b/g, "fim de semana"], [/\bferiado largo\b/g, "feriado prolongado"],
  [/\bnoches?\b/g, "noites"], [/\benero\b/g, "janeiro"], [/\bfebrero\b/g, "fevereiro"], [/\bmarzo\b/g, "marco"], [/\bmayo\b/g, "maio"], [/\bjunio\b/g, "junho"], [/\bjulio\b/g, "julho"],
  [/\bs[e]?tiembre\b/g, "setembro"], [/\bseptiembre\b/g, "setembro"], [/\boctubre\b/g, "outubro"], [/\bnoviembre\b/g, "novembro"], [/\bdiciembre\b/g, "dezembro"],
  [/\bverano\b/g, "verao"], [/\binvierno\b/g, "inverno"], [/\bprimer\b/g, "primeiro"], [/\bsin lluvia\b/g, "sem chuva"], [/\bpoca lluvia\b/g, "pouca chuva"], [/\bbuen tiempo\b/g, "tempo bom"],
  // Numbers.
  [/\buno\b/g, "um"], [/\buna\b/g, "uma"], [/\bdos\b/g, "dois"], [/\bcuatro\b/g, "quatro"], [/\bsiete\b/g, "sete"], [/\bocho\b/g, "oito"], [/\bnueve\b/g, "nove"], [/\bdiez\b/g, "dez"], [/\bonce\b/g, "onze"],
  [/\bveinte\b/g, "vinte"], [/\btreinta\b/g, "trinta"], [/\bcuarenta\b/g, "quarenta"], [/\bcincuenta\b/g, "cinquenta"],
  // Money: reais only (no exchange rate yet: dollars and pesos are flagged by toSpanish).
  [/\bpresupuesto\b/g, "orcamento"], [/\breales\b/g, "reais"], [/\bpor persona\b/g, "por pessoa"], [/\bpor pareja\b/g, "por casal"], [/\bcada uno\b/g, "cada um"], [/\bhasta\b/g, "ate"],
  [/\btenemos\b/g, "temos"], [/\btengo\b/g, "tenho"],
  // Getting there and around.
  [/\b(en|de) avion\b/g, "de aviao"], [/\bvuelos?\b/g, "voo"], [/\baeropuerto\b/g, "aeroporto"], [/\b(vamos|voy|ir|iremos) en (auto|coche|carro)\b/g, "vamos de carro"], [/\ben (auto|coche)\b/g, "de carro"],
  [/\b(vamos|voy|ir) en (micro|colectivo|bus|omnibus)\b/g, "vamos de onibus"], [/\ben (micro|colectivo|bus|omnibus)\b/g, "de onibus"], [/\balquilar (un )?(auto|coche)\b/g, "alugar carro"], [/\b(auto|coche) alquilado\b/g, "carro alugado"],
  // Category.
  [/\bmochiler\w*\b/g, "mochileiro"], [/\blujos[oa]s?\b/g, "luxuoso"], [/\blujo\b/g, "luxo"], [/\bconfortable\b/g, "confortavel"], [/\bcomod[oa]\b/g, "confortavel"],
  // Avoid.
  [/\bno (tomo|tomamos|bebo|bebemos)\b/g, "nao bebo"], [/\bno (nos|me) gusta(n)?\b/g, "nao gostamos de"], [/\bno quiero\b/g, "nao quero"], [/\bno queremos\b/g, "nao queremos"], [/\bno\b/g, "nao"],
  [/\bsin\b/g, "sem"], [/\bodio\b/g, "odeio"], [/\b(senderos?|trekkings?|caminatas?)\b/g, "trilhas"], [/\bcolas\b/g, "filas"], [/\b(llen[oa]s? de gente|multitud(es)?|abarrotad[oa]s?)\b/g, "lotadas"],
  [/\b(caminos? de (tierra|ripio)|ripio)\b/g, "estrada de terra"], [/\blevantar(se|nos|me)? temprano\b/g, "acordar cedo"], [/\bmadrugar\b/g, "madrugar"], [/\bolas\b/g, "ondas"], [/\bmar picado\b/g, "mar agitado"],
  [/\bcervezas?\b/g, "cerveja"], [/\bvinos?\b/g, "vinho"], [/\bbodegas?\b/g, "vinicolas"],
  // Interests.
  [/\bplayas\b/g, "praias"], [/\bplaya\b/g, "praia"], [/\bdesiertas?\b/g, "desertas"], [/\bcon (movida|onda|gente)\b/g, "agitada"], [/\bmovida\b/g, "agito"], [/\bnaturaleza\b/g, "natureza"], [/\bcascadas?\b/g, "cachoeiras"],
  [/\bmontanas?\b/g, "montanhas"], [/\bbuceo\b/g, "mergulho"], [/\bpaseos? en barco\b/g, "passeio de barco"], [/\bpaisajes?\b/g, "paisagem"], [/\bmuseos\b/g, "museus"], [/\biglesias\b/g, "igrejas"],
  [/\bcomer bien\b/g, "comer bem"], [/\bbuena comida\b/g, "boa comida"], [/\bmariscos\b/g, "frutos do mar"], [/\bbuenos restaurantes\b/g, "bons restaurantes"],
  [/\bpastas\b/g, "massas"], [/\basados?\b/g, "churrasco"], [/\bhamburguesas?\b/g, "hamburguer"], [/\bcamarones\b/g, "camarao"], [/\bpescados?\b/g, "peixe"], [/\blactosa\b/g, "lactose"],
  // Pace and nights.
  [/\brelajad[oa]s?\b/g, "relax"], [/\bsin (apuro|prisa)\b/g, "sem pressa"], [/\bver todo\b/g, "ver tudo"], [/\bconocer todo\b/g, "conhecer tudo"], [/\baprovechar al maximo\b/g, "aproveitar ao maximo"],
  [/\bboliches?\b/g, "balada"], [/\bsalir de noche\b/g, "sair a noite"], [/\bvida nocturna\b/g, "vida noturna"], [/\bfiestas?\b/g, "festa"], [/\bmusica en vivo\b/g, "musica ao vivo"],
  [/\b(atardecer|puesta del sol|puesta de sol)\b/g, "por do sol"], [/\bdormir temprano\b/g, "dormir cedo"], [/\btemprano\b/g, "cedo"],
  // Occasion and choosing.
  [/\bluna de miel\b/g, "lua de mel"], [/\b(pedida de mano|pedirle casamiento|pedirle matrimonio|propuesta de matrimonio)\b/g, "pedido de casamento"], [/\baniversario de casados\b/g, "aniversario de casamento"],
  [/\b(cumpleanos|cumple)\b/g, "aniversario"], [/\bprimer viaje con (el|la) bebe\b/g, "primeira viagem com o bebe"],
  // Small words last.
  [/\ben el\b/g, "no"], [/\ben la\b/g, "na"], [/\b(los|las) (filhos|criancas)\b/g, "os $2"],
  [/\by\b/g, "e"], [/\bcon\b/g, "com"], [/\ben\b/g, "em"], [/\bdel\b/g, "de"], [/\bmis\b/g, "meus"], [/\bmi\b/g, "meu"], [/\byo\b/g, "eu"], [/\bnosotros\b/g, "nos"],
  [/\bquiero\b/g, "quero"], [/\bnos gusta\b/g, "gostamos de"], [/\bdias\b/g, "dias"],
];
function fromSpanish(folded: string): string {
  let out = folded;
  for (const [re, pt] of ES_TO_PT) out = typeof pt === "string" ? out.replace(re, pt) : out.replace(re, pt);
  return out;
}

const ES_MONTH: Record<string, string> = {
  janeiro: "enero", fevereiro: "febrero", março: "marzo", abril: "abril", maio: "mayo", junho: "junio",
  julho: "julio", agosto: "agosto", setembro: "septiembre", outubro: "octubre", novembro: "noviembre", dezembro: "diciembre",
};
const ES_EXACT: Record<string, string> = {
  "Destino: me recomende": "Destino: recomendame", "Em feriadão": "En fin de semana largo", "Menos chuva (pelo histórico)": "Menos lluvia (según el histórico)",
  "Com pet": "Con mascota", Gestante: "Embarazada", "Mobilidade reduzida": "Movilidad reducida", "Indo de avião": "En avión", "Indo de carro": "En auto", "Indo de ônibus": "En micro",
  "Carro alugado": "Auto alquilado", "Uber/99": "Uber/99", Mochileiro: "Mochilero", Econômico: "Económico", Luxo: "Lujo", Conforto: "Confort",
  "Praia (o quiz pergunta qual)": "Playa (el quiz pregunta cuál)", "Ritmo tranquilo": "Ritmo tranquilo", "Ritmo intenso": "Ritmo intenso", Balada: "Boliche",
  "Barzinho e música": "Bares y música", "Pôr do sol": "Atardecer", "Noites cedo": "Noches tempranas", "Pedido de casamento": "Pedida de mano", "Lua de mel": "Luna de miel",
  Bodas: "Aniversario de casados", Aniversário: "Cumpleaños", "Primeira viagem com bebê": "Primer viaje con el bebé", "Viagem de amigos": "Viaje de amigos",
  "No 1º semestre": "En el 1.er semestre", "No 2º semestre": "En el 2.º semestre", "No 1º trimestre": "En el 1.er trimestre", "No 2º trimestre": "En el 2.º trimestre",
  "No 3º trimestre": "En el 3.er trimestre", "No 4º trimestre": "En el 4.º trimestre", "No verão": "En verano", "No inverno": "En invierno",
};
/** Labels that come inside a list ("Sem: filas, trilha pesada"). */
const ES_LABEL: Record<string, string> = {
  "praia agitada": "playa con movida", "praia tranquila": "playa tranquila", "trilha e natureza": "senderos y naturaleza", "história e cultura": "historia y cultura", gastronomia: "gastronomía",
  vegetariano: "vegetariano", vegano: "vegano", "sem glúten": "sin gluten", "sem lactose": "sin lactosa",
  filas: "filas", "lugares lotados": "lugares llenos", "trilha pesada": "senderos exigentes", "mar agitado": "mar picado", "estrada de terra": "caminos de tierra", "acordar cedo": "madrugar",
  "cervejaria e vinícola": "cervecería y bodega", japonês: "japonesa", "pizza e massas": "pizza y pastas", churrascaria: "parrilla", hambúrguer: "hamburguesa", "frutos do mar": "mariscos",
};
const ES_PERIOD: Record<string, string> = { "de madrugada": "de madrugada", "de manhã": "a la mañana", "à tarde": "a la tarde", "à noite": "a la noche" };
const ES_OUTSIDE: Record<string, string> = { Itália: "Italia", França: "Francia", Madri: "Madrid", "Nova York": "Nueva York", "Foz do Iguaçu": "Foz de Iguazú" };
const ES_UNUSED = [
  "“las mejores playas”: no armamos rankings de playas; el quiz pregunta el tipo de playa",
  "“trimestre”: elegí los meses en el formulario",
  "crucero",
  "“all inclusive”",
  "nieve: no se puede prever con anticipación",
  "seguridad: no tenemos ese dato por lugar",
  "autismo: evitamos las aglomeraciones, pero no sabemos cuánto ruido hay en cada lugar",
  "beach club: consultá los de la zona al reservar",
  "lugares para fotos: no elegimos por eso, pero los miradores entran",
  "surf: no sabemos las condiciones del mar ni indicamos escuela",
  "cafés: el itinerario sugiere dónde almorzar y cenar",
];
const list = (v: string) => v.split(", ").map((x) => ES_LABEL[x] ?? x).join(", ");
const plural = (n: string, one: string, many: string) => `${n} ${n === "1" ? one : many}`;
function chipEs(c: string): string {
  if (ES_EXACT[c]) return ES_EXACT[c];
  let m: RegExpExecArray | null;
  if ((m = /^Incluir (.*)$/.exec(c))) return `Incluir ${m[1]!.replace(/ e /g, " y ")}`;
  if ((m = /^Destino: me ajude a escolher \((.*)\)$/.exec(c))) return `Destino: ayudame a elegir (${m[1]!.replace(/ ou /g, " o ")})`;
  if ((m = /^(\d+) dias?( \(máximo por enquanto\))?$/.exec(c))) return plural(m[1]!, "día", "días") + (m[2] ? " (máximo por ahora)" : "");
  if ((m = /^De (\d+) de (\S+) a (\d+) de (\S+) \((\d+) dias?\)( \(máximo por enquanto\))?$/.exec(c))) return `Del ${m[1]} de ${ES_MONTH[m[2]!]} al ${m[3]} de ${ES_MONTH[m[4]!]} (${plural(m[5]!, "día", "días")})${m[6] ? " (máximo por ahora)" : ""}`;
  if ((m = /^A partir de (\d+) de (\S+)$/.exec(c))) return `Desde el ${m[1]} de ${ES_MONTH[m[2]!]}`;
  if ((m = /^Em (\S+)$/.exec(c)) && ES_MONTH[m[1]!]) return `En ${ES_MONTH[m[1]!]}`;
  if ((m = /^(\d+) crianças?(?: \((.*) anos\))?$/.exec(c))) return plural(m[1]!, "niño", "niños") + (m[2] ? ` (${m[2].replace(/ e /g, " y ")} años)` : "");
  if ((m = /^(\d+) idosos?$/.exec(c))) return plural(m[1]!, "persona mayor", "personas mayores");
  if ((m = /^(\d+) adultos?$/.exec(c))) return plural(m[1]!, "adulto", "adultos");
  if ((m = /^Até R\$ (.*)$/.exec(c))) return `Hasta R$ ${m[1]}`;
  if ((m = /^Saída (.*)$/.exec(c))) return `Salida ${ES_PERIOD[m[1]!] ?? m[1]}`;
  if ((m = /^Volta (.*)$/.exec(c))) return `Vuelta ${ES_PERIOD[m[1]!] ?? m[1]}`;
  if ((m = /^Sem: (.*)$/.exec(c))) return `Sin: ${list(m[1]!)}`;
  if ((m = /^Gostam de (.*)$/.exec(c))) return `Les gusta: ${list(m[1]!)}`;
  if ((m = /^Evitar (.*)$/.exec(c))) return `Evitar: ${list(m[1]!)}`;
  if (c.split(", ").every((x) => ES_LABEL[x])) return list(c);
  return c; // a destination's name
}
/** Dollars and pesos (E3 brings the exchange rate): said, never converted with a made-up rate. */
const FOREIGN_MONEY = /\b(dolares|usd|us\$|u\$s|pesos)\b/;
function toSpanish(u: Understood, folded?: string): Understood {
  const foreign = Boolean(folded && FOREIGN_MONEY.test(folded));
  const { orcamento: _drop, ...trip } = u.trip;
  return {
    ...u,
    trip: foreign ? trip : u.trip,
    chips: u.chips.filter((c) => !(foreign && c.startsWith("Até R$"))).map(chipEs),
    outside: u.outside.map((o) => ES_OUTSIDE[o] ?? o),
    unused: u.unused.map((label) => ES_UNUSED[UNUSED.findIndex(([, l]) => l === label)] ?? label).concat(foreign ? ["valores en dólares o pesos: poné el presupuesto en reales"] : []),
  };
}
