/**
 * "Colar o e-mail de confirmação": reads a pasted confirmation (hotel, flight or bus) by rules, in the
 * browser. Nothing is sent nor stored: the result is shown for the traveler to confirm, and only what
 * the itinerary needs (hotel, dates, arrival and departure times) is kept with the saved trip.
 * Covers the usual Portuguese wording of Booking, Hotels.com, Airbnb, Azul, Gol, LATAM and bus sites;
 * anything not found is simply left for the traveler to fill in.
 */

export type ReadSegment = {
  /** "AD 4567" for flights; null for buses or when not found. */
  number: string | null;
  date: string | null;
  departs: string | null;
  arrives: string | null;
  from: string | null;
  to: string | null;
};
export type ReadBooking = {
  kind: "lodging" | "flight" | "bus" | "unknown";
  lodging: { name: string | null; checkin: string | null; checkout: string | null } | null;
  /** In the order they appear: the first is the way there, the last (if more than one) the way back. */
  segments: ReadSegment[];
};

const MONTHS: Record<string, number> = {
  jan: 1, janeiro: 1, fev: 2, fevereiro: 2, mar: 3, marco: 3, abr: 4, abril: 4, mai: 5, maio: 5, jun: 6, junho: 6,
  jul: 7, julho: 7, ago: 8, agosto: 8, set: 9, setembro: 9, out: 10, outubro: 10, nov: 11, novembro: 11, dez: 12, dezembro: 12,
};
const AIRLINES = "(AD|G3|LA|JJ|2Z|AR|H2|JA|AA|UA|CM|AV|TP)";

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\r/g, "");
const pad = (n: number) => String(n).padStart(2, "0");

/** First date in a piece of text, as YYYY-MM-DD: "22/01/2027", "22 de janeiro de 2027", "qui., 22 jan. 2027". */
export function readDate(text: string, fallbackYear?: number): string | null {
  const t = fold(text).toLowerCase();
  const numeric = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/.exec(t);
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(t);
  const words = /\b(\d{1,2})\.?\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:de\s+)?(\d{4})?\b/.exec(t);
  const found = [
    numeric && { at: numeric.index, value: [Number(numeric[3]!.length === 2 ? `20${numeric[3]}` : numeric[3]), Number(numeric[2]), Number(numeric[1])] },
    iso && { at: iso.index, value: [Number(iso[1]), Number(iso[2]), Number(iso[3])] },
    words && { at: words.index, value: [Number(words[3] ?? fallbackYear ?? 0), MONTHS[words[2]!]!, Number(words[1])] },
  ]
    .filter((x): x is { at: number; value: number[] } => Boolean(x) && x!.value[0]! > 2000 && x!.value[1]! >= 1 && x!.value[1]! <= 12 && x!.value[2]! >= 1 && x!.value[2]! <= 31)
    .sort((a, b) => a.at - b.at)[0];
  return found ? `${found.value[0]}-${pad(found.value[1]!)}-${pad(found.value[2]!)}` : null;
}

const readTime = (text: string) => {
  const m = /\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/.exec(text);
  return m ? `${pad(Number(m[1]))}:${m[2]}` : null;
};

/** Value after a label on the same line ("Check-in: qui, 22 jan 2027 a partir das 14:00"). */
const after = (text: string, label: RegExp) => {
  const m = new RegExp(`${label.source}\\s*[:\\-–]?\\s*([^\\n]{0,120})`, "i").exec(text);
  return m ? m[m.length - 1]!.trim() : null;
};

function readLodging(text: string): ReadBooking["lodging"] {
  const t = fold(text);
  const year = Number(/\b(20\d{2})\b/.exec(t)?.[1] ?? 0) || undefined;
  const checkinLine = after(t, /(check-?in|entrada|chegada)/);
  const checkoutLine = after(t, /(check-?out|saida)/);
  const namePatterns = [
    /(?:hotel|pousada|acomoda[cç][aã]o|propriedade|hospedagem|estabelecimento)\s*:\s*([^\n]{3,80})/i,
    /sua reserva (?:em|no|na|para o|para a)\s+([^\n.!]{3,80}?)\s+(?:est[aá]|foi)\s+confirmad/i,
    /reserva confirmada (?:em|no|na)\s+([^\n.!]{3,80})/i,
    /(?:estadia|hospedagem) (?:em|no|na)\s+([^\n.!]{3,80})/i,
  ];
  const nameMatch = namePatterns.map((re) => re.exec(text.normalize("NFC"))).find(Boolean);
  const name = nameMatch?.[1]?.replace(/\s+/g, " ").trim() ?? null;
  const checkin = checkinLine ? readDate(checkinLine, year) : null;
  const checkout = checkoutLine ? readDate(checkoutLine, year) : null;
  return name || checkin || checkout ? { name, checkin, checkout } : null;
}

function readFlights(text: string): ReadSegment[] {
  const t = fold(text);
  const year = Number(/\b(20\d{2})\b/.exec(t)?.[1] ?? 0) || undefined;
  const hits = [...t.matchAll(new RegExp(`\\b${AIRLINES}\\s?(\\d{3,4})\\b`, "g"))];
  const segments: ReadSegment[] = [];
  hits.forEach((h, i) => {
    const number = `${h[1]} ${h[2]}`;
    if (segments.some((s) => s.number === number)) return;
    // From the line before this flight number (the "Ida - 22/01" heading) to the next flight number,
    // never back into the previous flight's times.
    const lineStart = t.lastIndexOf("\n", h.index) + 1;
    const previousLine = lineStart > 0 ? t.lastIndexOf("\n", lineStart - 2) + 1 : 0;
    const previousEnd = i > 0 ? hits[i - 1]!.index + hits[i - 1]![0].length : 0;
    const chunk = t.slice(Math.max(previousLine, previousEnd), hits[i + 1]?.index ?? h.index + 400);
    const iatas = [...chunk.matchAll(/\(([A-Z]{3})\)|\b([A-Z]{3})\s*(?:→|->|-|–|para)\s*([A-Z]{3})\b/g)].flatMap((m) => [m[1], m[2], m[3]].filter(Boolean) as string[]);
    const departsLine = after(chunk, /(partida|saida|decolagem|embarque)/i);
    const arrivesLine = after(chunk, /(chegada|pouso|desembarque)/i);
    const times = [...chunk.matchAll(/\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/g)].map((m) => `${pad(Number(m[1]))}:${m[2]}`);
    segments.push({
      number,
      date: readDate(chunk, year),
      departs: (departsLine && readTime(departsLine)) ?? times[0] ?? null,
      arrives: (arrivesLine && readTime(arrivesLine)) ?? times[1] ?? null,
      from: iatas[0] ?? null,
      to: iatas[1] ?? null,
    });
  });
  return segments;
}

function readBus(text: string): ReadSegment[] {
  const t = fold(text);
  const year = Number(/\b(20\d{2})\b/.exec(t)?.[1] ?? 0) || undefined;
  // One block per trip: split at each "Ida"/"Volta" heading when present.
  const blocks = t.split(/\n\s*(?=(?:ida|volta|viagem de (?:ida|volta))\b)/i).filter((b) => /embarque|partida|saida/i.test(b));
  return (blocks.length ? blocks : [t]).map((b) => ({
    number: null,
    date: readDate(b, year),
    departs: readTime(after(b, /(embarque|partida|saida)/i) ?? "") ,
    arrives: readTime(after(b, /(desembarque|chegada prevista|chegada)/i) ?? ""),
    from: after(b, /origem/i)?.split(/\s{2,}|\n/)[0] ?? null,
    to: after(b, /destino/i)?.split(/\s{2,}|\n/)[0] ?? null,
  }));
}

export function readBookingEmail(text: string): ReadBooking {
  const t = fold(text);
  const flights = readFlights(text);
  if (flights.length) return { kind: "flight", lodging: null, segments: flights };
  if (/\b(onibus|rodoviaria|poltrona|clickbus|buser|guiche)\b/i.test(t)) return { kind: "bus", lodging: null, segments: readBus(text) };
  const lodging = readLodging(text);
  if (lodging) return { kind: "lodging", lodging, segments: [] };
  return { kind: "unknown", lodging: null, segments: [] };
}
