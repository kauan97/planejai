/**
 * "Conte sua viagem": reads a free-text description into the trip parameters the engine already
 * understands. Rules and a small dictionary, no AI and no request: it runs in the browser on submit.
 * What it does not understand is simply asked afterwards (only the questions that are missing).
 * The text itself is never stored nor sent anywhere; only the parameters go to the URL.
 *
 * Measured against texts written by personas who never saw these rules
 * (__fixtures__/personas.json, `npx tsx src/prototype/personas.eval.ts`).
 */
import { DESTINATIONS, LISTED_IDS, type DestinationId } from "../data/destinations";
import { comboPair } from "./combo-pairs";
import type { TripParams } from "./params";
import { CUISINES, type Cuisine } from "./trip";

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
/** Airports people name instead of their city. */
const AIRPORTS = new Set(["viracopos", "guarulhos", "congonhas", "confins", "galeao", "santos dumont", "salgado filho", "afonso pena", "hercilio luz"]);

/** Covered destinations, by the words people use for them (and their best-known places). */
const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const COVERED: { id: DestinationId; pattern: RegExp; label: string }[] = (LISTED_IDS.map((id) => DESTINATIONS[id]) as { id: DestinationId; name: string; aliases: readonly string[] }[]).map((d) => ({
  id: d.id,
  pattern: new RegExp(`\\b(${[plain(d.name), ...d.aliases].join("|")})\\b`),
  label: d.name,
}));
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
  [/\b(em|para|pra|ir a) bonito\b|\bbonito ms\b/, "Bonito"], [/\bfoz do iguacu\b/, "Foz do Iguaçu"], [/\bbalneario camboriu\b/, "Balneário Camboriú"],
  [/\bcampos do jordao\b/, "Campos do Jordão"], [/\brio de janeiro\b/, "Rio de Janeiro"], [/\bbeto carrero\b/, "Penha"],
  [/\bgaropaba\b|\bpraia do rosa\b/, "Garopaba"], [/\bbuzios\b/, "Búzios"], [/\bparaty\b|\bparati\b/, "Paraty"], [/\bilhabela\b/, "Ilhabela"],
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

export function understand(input: string, today: string = new Date().toISOString().slice(0, 10)): Understood {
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
    new RegExp(`\\bde (?!aviao|carro|onibus)([a-z][a-z' -]*?) (?:pra|para|ate) (?:${DESTINATION_WORDS}|navegantes|sc|santa catarina)\\b`, "g"),
  ];
  const originHits = originPatterns
    .flatMap((re) => [...text.matchAll(re)])
    .map((m) => ({ index: m.index, raw: m[0], name: m[1]!.trim() }))
    .filter((h) => h.name && !AIRPORTS.has(h.name) && !/^(aviao|carro|onibus|ferias|casa|la|aqui|novo)$/.test(h.name))
    .sort((a, b) => a.index - b.index);
  if (originHits[0]) {
    originName = CITY_ALIASES[originHits[0].name] ?? originHits[0].name;
    for (const h of originHits) text = text.replace(h.raw, " ");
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
  const outside = OUTSIDE.filter(([re]) => re.test(text)).map(([, label]) => label);

  // ---- How long: "5 dias", "quatro noites" (= 5 days), "uma semana", "fim de semana".
  const days = new RegExp(`\\b${NUM} ?(dias|diarias)\\b`).exec(text);
  const nights = new RegExp(`\\b${NUM} ?noites?\\b`).exec(text);
  const weeks = new RegExp(`\\b${NUM} semanas?\\b`).exec(text);
  const fromDays = days ? toNumber(days[1]!) : null;
  const fromNights = nights ? toNumber(nights[1]!) + 1 : null;
  const dias =
    fromDays !== null || fromNights !== null
      ? Math.max(fromDays ?? 0, fromNights ?? 0)
      : weeks ? toNumber(weeks[1]!) * 7 : has(text, /\b(uma|1) semana\b/) ? 7 : has(text, /\b(fim|final) de semana\b/) ? 3 : null;
  if (dias !== null && dias > 0) {
    trip.dias = Math.max(1, Math.min(15, dias));
    chips.push(`${trip.dias} dia${trip.dias > 1 ? "s" : ""}${dias > 15 ? " (máximo por enquanto)" : ""}`);
  }

  // ---- When: month (abbreviations like "mar" collide with the sea, so only full names).
  const month = MONTHS.findIndex((m) => new RegExp(`\\b${m}\\b`).test(text));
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
    chips.push(end ? `De ${label(exact.start)} a ${label(end)} (${trip.dias} dia${trip.dias! > 1 ? "s" : ""})` : `A partir de ${label(exact.start)}`);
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
  const KID_NOUN = "(filh[oa]s|criancas|pequenos|pequenas|netos|netas|baixinhos)";
  const kidsGroup = new RegExp(`\\b${NUM} ${KID_NOUN}\\b(?:\\s*\\(|,? (?:de|com) )?((?:\\s*\\d{1,2}(?: anos)?\\)?(?:, | e |\\)| ))*)`).exec(text);
  const oneKid = /\b(?:um|uma|meu|minha|1) (filh[oa]|crianca|bebe)\b(?: (?:de|com) (\d{1,2}) (anos|meses))?/.exec(text);
  const namedAges = [...text.matchAll(/\b[a-z]+ \((\d{1,2}) anos?\)/g)].map((m) => Number(m[1])).filter((a) => a <= 17);
  const kidContext = /\b(filh|crianca|pequen|bebe|neto|neta)/.test(text);
  const toldAges = kidContext
    ? [...text.matchAll(new RegExp(`\\btem (?:um |uma )?(\\d{1,2}|um|uma|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)( (?:anos|aninhos?|ano)\\b|\\b)(?! (?:dias|reais|mil|noites|horas))`, "g"))]
        .map((m) => (/aninho|ano\b/.test(m[2] ?? "") || /^\d+$/.test(m[1]!) || NUMBER_WORDS[m[1]!] ? toNumber(m[1]!) : NaN))
        .filter((a) => Number.isFinite(a) && a <= 17)
    : [];
  // Without a count, the ages say how many: "as crianças de 5 e 8 anos", "meus filhos de 3, 6 e 10" (video take, 06/12/2026).
  const agesOnly = kidsGroup ? null : new RegExp(`\\b${KID_NOUN} (?:de|com) (\\d{1,2}(?:(?:, | e )\\d{1,2})+)(?: anos)?\\b`).exec(text);
  const agesOnlyList = agesOnly ? [...agesOnly[2]!.matchAll(/\d{1,2}/g)].map((m) => Number(m[0])).filter((a) => a <= 17) : [];
  if (kidsGroup || oneKid || namedAges.length || agesOnlyList.length || (kidContext && toldAges.length)) {
    const count = kidsGroup ? toNumber(kidsGroup[1]!) : Math.max(namedAges.length, toldAges.length, agesOnlyList.length, oneKid ? 1 : 0);
    const groupAges = kidsGroup ? [...(kidsGroup[3] ?? "").matchAll(/\d{1,2}/g)].map((m) => Number(m[0])) : agesOnlyList;
    const oneAge = oneKid?.[2] ? [oneKid[3] === "meses" ? 0 : Number(oneKid[2])] : oneKid?.[1] === "bebe" ? [0] : [];
    const ages = (groupAges.length ? groupAges : namedAges.length ? namedAges : toldAges.length ? toldAges : oneAge).filter((a) => a <= 17).slice(0, count);
    trip.criancas = ages;
    kidsWithoutAge = Math.max(0, count - ages.length);
    chips.push(`${count} criança${count > 1 ? "s" : ""}${ages.length ? ` (${ages.join(" e ")} anos)` : ""}`);
  }
  const kids = (trip.criancas?.length ?? 0) + kidsWithoutAge;

  // ---- Seniors: "meus pais idosos", "meus pais, de 74 e 70 anos", "minha mãe tá com setenta".
  const parents = /\bmeus pais\b/.test(text) || (/\bmeu pai\b/.test(text) && /\bminha mae\b/.test(text));
  const seniorHint = /\b(idos\w*|aposentad\w*|terceira idade|sessenta|setenta|oitenta|[6-9]\d anos|de [6-9]\d e [6-9]\d)\b/.test(text);
  const grandparents = /\bmeus avos\b/.test(text) ? 2 : /\b(minha avo|meu avo)\b/.test(text) ? 1 : 0;
  const seniors = grandparents || (parents && seniorHint ? 2 : /\bidos[oa]\b/.test(text) && !parents ? 1 : 0);
  if (seniors) {
    trip.idosos = seniors;
    chips.push(`${seniors} idoso${seniors > 1 ? "s" : ""}`);
  }

  // ---- Adults: explicit counts first, then couples, friends, "eu e o Rodrigo".
  const adultsN = new RegExp(`\\b${NUM} adult[oa]s\\b`).exec(text);
  const couples = new RegExp(`\\b(dois|2) casais\\b`).test(text) ? 4 : /\bcasal (de )?amig[oa]s\b/.test(text) && /\b(marido|esposa|namorad[oa]|noiv[oa]|mulher)\b/.test(text) ? 4 : null;
  const friendsN = new RegExp(`\\b${NUM} (amig[oa]s|parcas|brothers|manos|amigos e amigas)\\b`).exec(text);
  const plusN = new RegExp(`\\beu e mais ${NUM}\\b`).exec(text);
  const weAre = new RegExp(`\\b(somos|seremos|vamos em|viagem (para|pra)|grupo de) ${NUM}( pessoas)?\\b(?! casa)`).exec(text);
  // "eu e o Lucas com a Camila e o Bruno": the writer plus each name.
  const named = /\beu((?:,? (?:e|com) (?:o|a) [a-z]+)+)/.exec(text);
  const namedCount = named ? [...named[1]!.matchAll(/(?:e|com) (?:o|a) /g)].length + 1 : 0;
  const total = weAre ? toNumber(weAre[weAre.length - 2]!) : null;
  const couple = /\b(minha|meu|o meu|a minha)? ?(namorad[ao]|espos[ao]|marido|noiv[ao]|companheir[ao]|parceir[ao]|mozao|mozinho)\b|\b(casal|nos dois|a dois|em casamento)\b|\beu e (o|a) [a-z]+\b(?! (anos|dias))/;
  const alone = /\b(sozinh[oa]|so eu)\b/;
  const adultos = adultsN
    ? toNumber(adultsN[1]!)
    : couples ?? (plusN ? toNumber(plusN[1]!) + 1 : friendsN ? toNumber(friendsN[1]!) : namedCount > 2 ? namedCount : total !== null ? Math.max(1, total - kids - seniors) : parents && seniors ? 1 : couple.test(text) ? 2 : alone.test(text) ? 1 : null);
  if (adultos !== null) {
    trip.adultos = Math.max(1, Math.min(12, adultos));
    chips.push(`${trip.adultos} adulto${trip.adultos > 1 ? "s" : ""}`);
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
  const arrival = goBy?.[1] ?? (has(text, /\b(de aviao|voando|voo|passage(?:m|ns) aereas?|aeroporto)\b/) ? "aviao" : has(text, /\b(de carro|carro proprio|nosso carro|meu carro|no carro)\b/) && !has(text, /\bcarro alugado\b/) ? "carro" : has(text, /\bde onibus\b/) ? "onibus" : null);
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
  if (has(text, /\b(alugar (um )?carro|aluga (um )?carro|carro alugado|locar (um )?carro)\b/)) [(trip.locomocao = "rental_car"), chips.push("Carro alugado")];
  else if (has(text, /\b(uber|99|aplicativo)\b/)) [(trip.locomocao = "ride_hailing"), chips.push("Uber/99")];

  // ---- Category ("sem muito luxo, mas confortável" is comfort, not luxury).
  if (has(text, /\b(mochil\w*|hostel|albergue|o mais barato possivel|casa dividida)\b/)) [(trip.categoria = "mochileiro"), chips.push("Mochileiro")];
  else if (has(text, /\b(economic\w*|barat\w*|gastar pouco|apertad\w*)\b/)) [(trip.categoria = "economico"), chips.push("Econômico")];
  else if (has(text, /\b(luxo|luxuos\w*|resort|5 estrelas|cinco estrelas)\b/) && !has(text, /\b(sem|nada de|nao precisa( ser)?) (muito )?(luxo|ostentacao)\b/)) [(trip.categoria = "luxo"), chips.push("Luxo")];
  else if (has(text, /\b(conforto|confortavel|caprichad\w*|coisa boa|hotel bonito|sem (muito )?luxo)\b/)) [(trip.categoria = "conforto"), chips.push("Conforto")];

  // ---- What to avoid, read before the interests ("nada de trilha" is not a love of trails).
  const evitar: NonNullable<TripParams["evitar"]> = [];
  if (avoids(text, "(trilhas?|caminhada|caminhar|subida|nada (muito )?puxado|muito puxado)") || has(text, /\bnada (muito )?puxado\b/)) evitar.push("hard_trails");
  if (avoids(text, "(pegar )?filas?")) evitar.push("queues");
  if (avoids(text, "(praias? )?(lotad\\w*|multid\\w*|muita gente|cheio de gente)")) evitar.push("crowds");
  if (avoids(text, "(estradas? de (terra|chao)|chao batido)")) evitar.push("dirt_roads");
  if (avoids(text, "(acordar (muito )?cedo|madrugar)")) evitar.push("early_wake_up");
  if (avoids(text, "(mar (agitado|grosso|bravo)|ondas?( fortes?)?)")) evitar.push("rough_sea");
  // "Não bebo", "sem álcool", "não gosto de cerveja" (tech lead, 13/12/2026). "Não bebo café" is not about alcohol.
  if (has(text, /\bnao (bebo|bebe|bebemos|bebem)\b(?! (cafe|leite|refri\w*|agua|suco))/) || avoids(text, "(cervej\\w*|vinhos?|vinicolas?|alcool|bebidas? alcoolicas?|chopp?e?)")) evitar.push("alcohol");
  if (evitar.length) [(trip.evitar = evitar), chips.push(`Sem: ${evitar.map((e) => AVOID_LABEL[e]).join(", ")}`)];
  // Cut the avoided things out, so they do not count as interests below.
  const liked = text.replace(new RegExp(`\\b${NEGATION_BEFORE}( \\w+){0,3}? (trilhas?|caminhadas?|praias? lotadas?|mar \\w+|ondas?)\\b`, "g"), " ");

  // ---- Interests: beach mood (read and cut before the pace), nature, culture, food.
  const lugares: NonNullable<TripParams["lugares"]> = [];
  let genericBeach = false;
  const quietBeach = /\b(praias?|agua|mar)( [\w,]+){0,3} (tranquil\w*|desert\w*|calm\w*|vazi\w*|sossegad\w*|escondid\w*|sem ondas)\b/;
  const livelyBeach = /\b(praias?( \w+){0,2} (agitad\w*|movimentad\w*|badalad\w*|famos\w*|com galera|com agito|com gente)|agito)\b/;
  if (quietBeach.test(liked)) lugares.push("beach_quiet");
  if (livelyBeach.test(liked)) lugares.push("beach_lively");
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
  if (has(text, /\b(comidas?|culinaria|pratos?) (locais|local|tipic\w*|da regiao|regional|regionais)\b/)) trip.comida = ["local"];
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
  if (has(paceText, /\b(tranquil\w*|relax\w*|descans\w*|sem pressa|devagar|sossego|calma)\b/)) [(trip.ritmo = "relaxed"), answered.add("ritmo"), chips.push("Ritmo tranquilo")];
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

/**
 * Exact dates in the text: a range gives the start and the days; one date is the start, or the end when said
 * as "até/voltando/volta dia"; the end with known days gives the start. Null when there is no date.
 */
export function exactDates(text: string, today: string, days: number | null): { start: string; days: number | null } | null {
  const month = (name: string) => MONTHS.indexOf(name) + 1;
  // Ranges: "de 11 a 15 de maio", "11 de maio a 2 de junho", "11/05 a 15/05".
  const range =
    new RegExp(`\\b(\\d{1,2})(?: de (${MONTH_RE}))? (?:a|ate|-) (?:o dia |dia )?(\\d{1,2}) de (${MONTH_RE})\\b`).exec(text) ??
    null;
  const numRange = /\b(\d{1,2})\/(\d{1,2}) (?:a|ate|-) (\d{1,2})\/(\d{1,2})\b/.exec(text);
  let from: [number, number] | null = null;
  let to: [number, number] | null = null;
  if (range) {
    const endMonth = month(range[4]!);
    from = [Number(range[1]), range[2] ? month(range[2]) : endMonth];
    to = [Number(range[3]), endMonth];
  } else if (numRange) {
    from = [Number(numRange[1]), Number(numRange[2])];
    to = [Number(numRange[3]), Number(numRange[4])];
  }
  if (from && to) {
    const start = nextDate(from[0], from[1], today);
    if (!start) return null;
    const end = nextDate(to[0], to[1], start);
    if (!end) return null;
    const n = daysBetween(start, end) + 1;
    return n >= 1 && n <= 15 ? { start, days: n } : { start, days: null };
  }
  // One date: "11 de maio", "dia 11/05". The end when said as "até", "voltando", "volta".
  const one = new RegExp(`\\b(ate |voltando |volta |retorno |retornando )?(?:o |no )?(?:dia )?(\\d{1,2}) de (${MONTH_RE})\\b`).exec(text);
  const oneNum = /\b(ate |voltando |volta |retorno |retornando )?(?:o |no )?(?:dia )?(\d{1,2})\/(\d{1,2})\b(?!\/|\d)/.exec(text);
  const hit = one ? { end: Boolean(one[1]), day: Number(one[2]), month: month(one[3]!) } : oneNum ? { end: Boolean(oneNum[1]), day: Number(oneNum[2]), month: Number(oneNum[3]) } : null;
  if (!hit) return null;
  const date = nextDate(hit.day, hit.month, today);
  if (!date) return null;
  if (hit.end) {
    if (!days) return null; // only the way back, without how long: the form asks
    const start = addDaysIso(date, -(days - 1));
    return start >= today ? { start, days } : null;
  }
  return { start: date, days: null };
}
