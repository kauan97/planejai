"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { ACCESS, asksCadastur, BEACH_DISTANCE, doesTours, doesTransfer, hasPhotos, isRental, offersFor, type Offer } from "@/app/api/negocio/offers";
import { hoursProblem, siteLink } from "@/app/api/negocio/fields";
import { PHOTO_BYTES_MAX, PHOTO_MAX, PHOTO_QUALITY, PHOTO_SIDE } from "@/app/api/negocio/photos";
import type { TourOption } from "@/app/api/negocio/tours";
import { SITE } from "@/app/site";
import { track } from "../../(app)/_ui/track";
import s from "../../(app)/prototipo.module.css";
import { FormIcon, type FormIconName } from "./FormIcon";
import { useTurnstile } from "./turnstile-client";

/**
 * The "Cadastre seu negócio" form (21/12/2026): plain JSON to /api/negocio, checked again by Zod there
 * (src/app/api/negocio/business.ts). The same names and limits as the server; no zod here (client bundle).
 */
const TYPES = [
  ["hospedagem", "Pousada, hotel ou hostel"],
  ["temporada", "Casa ou apartamento de temporada"],
  ["restaurante", "Restaurante ou café"],
  ["bar", "Bar ou balada"],
  ["passeio", "Passeio"],
  ["atracao", "Atração ou parque"],
  ["transfer", "Transfer ou traslado"],
  ["outro", "Outro"],
] as const;
const PRICES = [
  ["economico", "Econômico"],
  ["conforto", "Conforto"],
  ["luxo", "Luxo"],
] as const;
/** The same offer reads differently per type ("ingresso online" for an attraction). */
const OFFER_LABEL_BY_TYPE: Partial<Record<string, Partial<Record<Offer, string>>>> = {
  restaurante: { reserva_online: "Reserva de mesa online" },
  bar: { reserva_online: "Reserva de mesa online" },
  atracao: { reserva_online: "Ingresso online" },
  transfer: { acessivel: "Veículo acessível para cadeira de rodas", pet: "Leva pet" },
};
/** Examples per type: what an owner of that kind of place should tell (examples only, never stored as data). */
const HOURS: Record<string, [string, string]> = {
  hospedagem: ["Check-in, check-out e temporada", "Ex.: check-in à tarde, check-out de manhã; aberto o ano todo"],
  temporada: ["Entrada, saída e época de aluguel", "Ex.: entrada 14h, saída 11h"],
  restaurante: ["Horários", "Ex.: ter a dom, almoço e jantar; fecha em junho"],
  bar: ["Horários", "Ex.: qui a sáb à noite; música ao vivo na sexta"],
  passeio: ["Saídas e temporada", "Ex.: saídas diárias de dezembro a março, só com tempo bom"],
  atracao: ["Horários", "Ex.: ter a dom; fecha na segunda e em dia de chuva forte"],
  transfer: ["Horário de atendimento", "Ex.: todos os dias, com reserva antecipada"],
  outro: ["Horários", "Ex.: seg a sáb, horário comercial"],
};
const ABOUT: Record<string, string> = {
  hospedagem: "O que a hospedagem tem de especial e o que o hóspede precisa saber antes (acesso, estrada de chão, escadas)",
  temporada: "O que a casa tem de especial e o que a família precisa saber antes (escadas, rua de chão, mercado perto, vista)",
  restaurante: "A especialidade da casa e o que o cliente precisa saber antes (fila, reserva, cardápio infantil)",
  bar: "O estilo da casa, a música e o que o cliente precisa saber antes",
  passeio: "O que o passeio inclui, de onde sai e o que levar",
  atracao: "O que ver, quanto tempo reservar para a visita e o que saber antes",
  transfer: "Com quanto tempo de antecedência reservar, quanto tempo espera no aeroporto, se o preço inclui pedágio",
  outro: "O que faz a visita valer a pena e o que o viajante precisa saber antes",
};
/** Labels of the offers; which ones show for each type comes from offersFor (shared with the server). */
const OFFER_LABEL: Record<Offer, string> = {
  pet: "Aceita pet",
  criancas: "Boa para crianças",
  acessivel: "Acessível para cadeira de rodas",
  estacionamento: "Estacionamento",
  cafe: "Café da manhã incluso",
  reserva_online: "Reserva online",
  cadeirinha: "Cadeirinha ou assento infantil",
  aeroporto: "Busca no aeroporto ou na rodoviária",
  noturno: "Atende à noite (22h às 6h)",
  grupo: "Van para grupos (5 pessoas ou mais)",
  bagagem: "Leva prancha, bike ou carrinho de bebê",
  privativo: "Transfer privativo",
  compartilhado: "Transfer compartilhado",
  espera_voo: "Espera voo atrasado",
  cartao_estrangeiro: "Aceita cartão estrangeiro",
  tambem_passeio: "Também faz passeios",
  tambem_transfer: "Também faz transfer",
  cozinha: "Cozinha equipada",
  roupa_cama: "Roupa de cama e banho",
  ar: "Ar-condicionado nos quartos",
  wifi: "Wi-fi",
  lavadora: "Máquina de lavar",
  churrasqueira: "Churrasqueira",
  piscina: "Piscina privativa",
  piscina_condominio: "Piscina do condomínio",
  berco: "Berço ou cadeirão para bebê",
};
const BEACH_SHORT: Record<(typeof BEACH_DISTANCE)[number], string> = { "100": "Pé na areia", "300": "Até 300 m", "800": "Até 800 m", longe: "Mais longe" };
const BEACH_NOTE: Record<(typeof BEACH_DISTANCE)[number], string> = { "100": "até 100 m", "300": "", "800": "", longe: "mais de 800 m" };
const ACCESS_SHORT: Record<(typeof ACCESS)[number], string> = { asfalto: "Rua asfaltada", terra: "Ladeira ou terra", escadaria: "Escadaria" };
const ACCESS_ICON: Record<(typeof ACCESS)[number], FormIconName> = { asfalto: "car", terra: "mountain", escadaria: "footprints" };
/** One icon per offer, so the list reads at a glance (tech lead, 22/12/2026: icons and a pleasant form). */
const OFFER_ICON: Record<Offer, FormIconName> = {
  pet: "paw",
  criancas: "users",
  acessivel: "accessibility",
  estacionamento: "car",
  cafe: "coffee",
  reserva_online: "calendarCheck",
  cadeirinha: "baby",
  aeroporto: "planeLanding",
  noturno: "moon",
  grupo: "users",
  bagagem: "luggage",
  privativo: "user",
  compartilhado: "userRound",
  espera_voo: "clock",
  cartao_estrangeiro: "creditCard",
  tambem_passeio: "map",
  tambem_transfer: "car",
  cozinha: "chefHat",
  roupa_cama: "bed",
  ar: "snowflake",
  wifi: "wifi",
  lavadora: "washer",
  churrasqueira: "flame",
  piscina: "pool",
  piscina_condominio: "building",
  berco: "baby",
};

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,80}\.[a-z]{2,}$/i;
const PHONE = /^\+?\d{10,13}$/;
const digits = (v: string) => v.replace(/[\s().-]/g, "");
/** A house number, or "s/n" (and the ways people write it) for places without one. */
const NUMBER = /^(\d{1,6}[a-z]?|s\/n|sn|s\.n\.?|sem n[uú]mero)$/;

/** Loose shape of a listing link (the server is the strict one: own host only, query string dropped). */
const LISTING = {
  booking: /^(https?:\/\/)?(www\.|m\.)?booking\.com\/[^\s]{2,}$/i,
  airbnb: /^(https?:\/\/)?(www\.|m\.)?airbnb\.(com|com\.[a-z]{2}|[a-z]{2})\/[^\s]{2,}$/i,
};

type City = { id: string; name: string; ibge: string[] };
type CepNote = { kind: "ok" | "street" | "outside" | "unknown" | "offline"; text: string };

/**
 * ViaCEP (free, no key; only the business CEP leaves the device): street, neighborhood and town. Small towns such as
 * Bombinhas have one CEP for the whole town, so the street often comes empty and is typed by hand.
 */
export async function lookupCep(cep: string, cities: City[], fetcher: typeof fetch = fetch): Promise<{ street: string; city: string | null; note: CepNote }> {
  try {
    const res = await fetcher(`https://viacep.com.br/ws/${cep}/json/`);
    const j = (await res.json()) as { erro?: unknown; logradouro?: string; bairro?: string; localidade?: string; ibge?: string };
    if (!res.ok || j.erro) return { street: "", city: null, note: { kind: "unknown", text: "Não achamos esse CEP. Confira os números ou siga preenchendo." } };
    const city = cities.find((c) => c.ibge.includes(j.ibge ?? "")) ?? null;
    const street = [j.logradouro, j.bairro].filter(Boolean).join(", ");
    if (!city) return { street, city: null, note: { kind: "outside", text: `${j.localidade ?? "Esse CEP"} ainda não está entre as cidades do Roteiro SC. Pode cadastrar mesmo assim, escolhendo a cidade mais próxima.` } };
    if (!j.logradouro) return { street, city: city.id, note: { kind: "street", text: `CEP geral de ${j.localidade}: escreva a rua e o bairro.` } };
    return { street, city: city.id, note: { kind: "ok", text: `${j.localidade}: confira a rua e o bairro.` } };
  } catch {
    return { street: "", city: null, note: { kind: "offline", text: "Não conseguimos buscar o CEP agora. Preencha a rua e a cidade." } };
  }
}
/** "48999990000" → "(48) 99999-9999"; landlines "(48) 3333-4444"; "+55…" keeps the country code. Partial input stays partial. */
export function maskPhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  const intl = raw.trim().startsWith("+");
  let prefix = "";
  if (intl || (d.startsWith("55") && d.length > 11)) {
    prefix = `+${d.slice(0, 2)} `;
    d = d.slice(2);
  }
  d = d.slice(0, 11);
  if (d.length <= 2) return prefix + (d ? `(${d}` : "");
  const area = `(${d.slice(0, 2)}) `;
  const rest = d.slice(2);
  const cut = rest.startsWith("9") ? 5 : 4;
  return prefix + area + (rest.length > cut ? `${rest.slice(0, cut)}-${rest.slice(cut)}` : rest);
}

/** The person's e-mail, without spaces and in lower case (24/12/2026: the two notices go to it). */
export const maskEmail = (raw: string) => raw.replace(/\s+/g, "").toLowerCase();

/** Only an e-mail since 24/12/2026 (tech lead): with a phone the person never got "recebido" and "aprovado". */
export const contactOk = (v: string) => EMAIL.test(v.trim());

/** The size a photo is drawn at: the longest side down to `max`, never up. */
export function fitSize(width: number, height: number, max = PHOTO_SIDE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/**
 * A photo redrawn at most PHOTO_SIDE px, as WebP where the browser encodes it (Chrome, Android) and JPEG elsewhere
 * (Safari answers PNG to WebP, so the type is checked): ~100–200 KB instead of 5 MB on 4G. The redraw drops EXIF (GPS
 * of the house included); createImageBitmap applies the EXIF rotation. null when the browser cannot open the file.
 */
async function shrinkPhoto(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    for (const [type, quality] of [
      ["image/webp", PHOTO_QUALITY],
      ["image/jpeg", PHOTO_QUALITY],
      ["image/jpeg", 0.55],
    ] as const) {
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, quality));
      if (blob && blob.type === type && blob.size <= PHOTO_BYTES_MAX) return blob;
    }
    return null;
  } catch {
    return null;
  }
}
type Photo = { key: number; blob: Blob; url: string };

/** A section title with its icon. */
function Legend({ icon, children }: { icon: FormIconName; children: ReactNode }) {
  return (
    <legend className={s.bizLegend}>
      <span className={s.bizLegendIcon}>
        <FormIcon name={icon} />
      </span>
      {children}
    </legend>
  );
}

/**
 * A number with − and + (44 px each), the way the lodging apps ask it; the middle can also be typed. Starts empty, so
 * a size is never sent that the owner did not choose; the first + gives the minimum.
 */
function Stepper(props: {
  id: string;
  name: string;
  label: string;
  icon: FormIconName;
  min: number;
  max: number;
  optional?: boolean;
  note?: string;
  error?: string;
  onValue?: () => void;
}) {
  const { id, name, label, icon, min, max, optional, note, error, onValue } = props;
  const [value, setValue] = useState("");
  const n = value === "" ? null : Number(value);
  const set = (v: string) => {
    setValue(v);
    onValue?.();
  };
  return (
    <div className={s.bizStep}>
      <span className={s.bizStepIcon}>
        <FormIcon name={icon} size={22} />
      </span>
      <label className={s.bizStepLabel} htmlFor={id}>
        {label}
        {(optional || note) && <span className={`${s.small} ${s.muted}`}>{[optional && "opcional", note].filter(Boolean).join(" · ")}</span>}
      </label>
      <div className={s.bizStepCtl}>
        <button type="button" className={s.bizStepBtn} aria-label={`Menos: ${label}`} disabled={n === null || n <= min} onClick={() => set(String(Math.max(min, (n ?? min) - 1)))}>
          <FormIcon name="minus" size={18} />
        </button>
        <input
          className={s.bizStepVal}
          id={id}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          placeholder="–"
          value={value}
          onChange={(e) => set(e.currentTarget.value.replace(/\D/g, "").slice(0, 2))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-erro` : undefined}
        />
        <button type="button" className={s.bizStepBtn} aria-label={`Mais: ${label}`} disabled={n !== null && n >= max} onClick={() => set(String(n === null ? min : Math.min(max, n + 1)))}>
          <FormIcon name="plus" size={18} />
        </button>
      </div>
      {error && (
        <span id={`${id}-erro`} className={`${s.warnText} ${s.bizStepErr}`}>
          {error}
        </span>
      )}
    </div>
  );
}

/** One answer among a few, as buttons with icons (radios underneath); tapping the chosen one again clears it. */
function Choice<T extends string>({ name, legend, options }: { name: string; legend: string; options: readonly { value: T; label: string; note?: string; icon?: FormIconName }[] }) {
  const [picked, setPicked] = useState("");
  return (
    <fieldset className={`${s.bizChoice} ${s.bizWide}`}>
      <legend className={s.label}>
        {legend} <span className={s.muted}>(opcional)</span>
      </legend>
      <div className={s.bizChoiceRow}>
        {options.map((o) => (
          <label key={o.value} className={s.bizTile}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={picked === o.value}
              onChange={() => setPicked(o.value)}
              onClick={() => picked === o.value && setPicked("")}
            />
            {o.icon && <FormIcon name={o.icon} size={22} />}
            <span>
              {o.label}
              {o.note && <small>{o.note}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** robot: Turnstile gave no token or the server refused it (turnstile-client.ts). */
type State = "idle" | "sending" | "sent" | "invalid" | "failed" | "robot";
/** Where a business reaches us when the form fails (tech lead, 21/12/2026). */
const HELP_EMAIL = SITE.email;
/** Opens the chat with a ready message; the person only adds the business details. */
const HELP_WHATSAPP = `https://wa.me/5512981860481?text=${encodeURIComponent("Olá! Tentei cadastrar meu negócio no site do Roteiro SC e não consegui. Seguem os dados:")}`;
const INVALID = "Faltou algum campo obrigatório. Confira os campos marcados acima.";

type Field =
  | "nome" | "cep" | "destino" | "endereco" | "numero" | "passeios" | "rotas" | "capacidade" | "quartos" | "banheiros" | "booking" | "airbnb" | "whatsapp" | "fotos_direitos"
  | "site" | "horarios" | "contato_nome" | "contato" | "consentimento";
/** Fields only some types have (or optional ones): the check gets them only when they are on screen. */
type Optional = "passeios" | "rotas" | "capacidade" | "quartos" | "banheiros" | "fotos_direitos" | "site" | "horarios";
const ERROR: Record<Field, string> = {
  nome: "Informe o nome do negócio.",
  cep: "Informe o CEP com 8 números.",
  destino: "Escolha a cidade.",
  endereco: "Informe a rua e o bairro.",
  numero: "Informe o número, ou marque “Sem número”.",
  passeios: "Marque ao menos um passeio ou escreva em “Outros passeios”.",
  rotas: "Diga as rotas e as áreas que vocês atendem.",
  capacidade: "Quantas pessoas cabem, de 1 a 40.",
  quartos: "Quantos quartos, de 0 a 20 (0 para quitinete ou estúdio).",
  banheiros: "Quantos banheiros, de 1 a 20.",
  fotos_direitos: "Marque a caixa acima para confirmar que as fotos são suas, ou remova as fotos.",
  booking: "Cole o link do anúncio no Booking (booking.com/hotel/...), ou deixe em branco.",
  airbnb: "Cole o link do anúncio no Airbnb (airbnb.com.br/rooms/...), ou deixe em branco.",
  whatsapp: "Informe o WhatsApp do negócio, com DDD.",
  site: "Use o site (seunegocio.com.br) ou o Instagram com @ (@seunegocio). Ou deixe em branco.",
  horarios: "Só horários aqui. E-mail e site vão nos outros campos.",
  contato_nome: "Informe seu nome.",
  contato: "Informe seu e-mail (nome@exemplo.com). É por ele que avisamos quando o cadastro chegar e quando entrar no app.",
  consentimento: "Marque a caixa acima para autorizar o contato sobre este cadastro.",
};
const ORDER: Field[] = ["nome", "cep", "destino", "endereco", "numero", "whatsapp", "passeios", "capacidade", "quartos", "banheiros", "rotas", "airbnb", "booking", "site", "horarios", "fotos_direitos", "contato_nome", "contato", "consentimento"];
const inRange = (v: string | undefined, min: number, max: number) => /^\d{1,2}$/.test((v ?? "").trim()) && Number(v) >= min && Number(v) <= max;

/** The same rules as the server (src/app/api/negocio/business.ts), field by field, for messages next to each one. */
/**
 * `need`: the transfer routes, the tours and the house's size are required only for those types (doesTransfer,
 * doesTours, isRental), and the photo rights only when there are photos.
 */
export function checkFields(
  v: Record<Exclude<Field, Optional>, string> & Partial<Record<Optional, string>>,
  need: { rotas?: boolean; passeios?: boolean; rental?: boolean; photos?: boolean } = {},
): Field[] {
  const bad: Field[] = [];
  if (v.nome.trim().length < 2) bad.push("nome");
  if (!/^\d{8}$/.test(digits(v.cep))) bad.push("cep");
  if (!v.destino) bad.push("destino");
  if (v.endereco.trim().length < 3) bad.push("endereco");
  if (!NUMBER.test(v.numero.trim().toLowerCase())) bad.push("numero");
  if (!PHONE.test(digits(v.whatsapp.trim()))) bad.push("whatsapp");
  if (need.passeios && !(v.passeios ?? "").trim()) bad.push("passeios");
  if (need.rental && !inRange(v.capacidade, 1, 40)) bad.push("capacidade");
  if (need.rental && !inRange(v.quartos, 0, 20)) bad.push("quartos");
  if (need.rental && !inRange(v.banheiros, 1, 20)) bad.push("banheiros");
  if (need.rotas && (v.rotas ?? "").trim().length < 3) bad.push("rotas");
  if (v.airbnb.trim() && !LISTING.airbnb.test(v.airbnb.trim())) bad.push("airbnb");
  if (v.booking.trim() && !LISTING.booking.test(v.booking.trim())) bad.push("booking");
  if (siteLink(v.site) === false) bad.push("site");
  if (hoursProblem(v.horarios)) bad.push("horarios");
  if (need.photos && v.fotos_direitos !== "on") bad.push("fotos_direitos");
  if (v.contato_nome.trim().length < 2) bad.push("contato_nome");
  if (!contactOk(v.contato)) bad.push("contato");
  if (v.consentimento !== "on") bad.push("consentimento");
  return bad;
}

export function BusinessForm({ cities, tours }: { cities: City[]; tours: Record<string, TourOption[]> }) {
  const id = useId();
  const [state, setState] = useState<State>("idle");
  const [errors, setErrors] = useState<Field[]>([]);
  const [round, setRound] = useState(0);
  const [cepNote, setCepNote] = useState<CepNote | null>(null);
  const [tipo, setTipo] = useState("hospedagem");
  const [alsoTransfer, setAlsoTransfer] = useState(false);
  const [alsoTours, setAlsoTours] = useState(false);
  const [city, setCity] = useState("");
  const showTours = doesTours(tipo, alsoTours ? ["tambem_passeio"] : []);
  const cityTours = tours[city] ?? [];
  const needsRoutes = doesTransfer(tipo, alsoTransfer ? ["tambem_transfer"] : []);
  const offers = offersFor(tipo, alsoTransfer ? ["tambem_transfer"] : []);
  const [noNumber, setNoNumber] = useState(false);
  /** "Cadastrar outro imóvel": the same owner, so the type, the city and who is sending stay filled in. */
  const [keep, setKeep] = useState<{ contato_nome: string; contato: string } | null>(null);
  const rental = isRental(tipo);
  const lodging = hasPhotos(tipo);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNote, setPhotoNote] = useState<{ text: string; bad: boolean } | null>(null);
  const photoSeq = useRef(0);
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;
  // The previews are object URLs: let them go when the form goes.
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  async function addPhotos(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = "";
    if (!files.length) return;
    const room = PHOTO_MAX - photosRef.current.length;
    setPhotoBusy(true);
    setPhotoNote(null);
    const added: Photo[] = [];
    let failed = 0;
    for (const file of files.slice(0, room)) {
      const blob = await shrinkPhoto(file);
      if (blob) added.push({ key: ++photoSeq.current, blob, url: URL.createObjectURL(blob) });
      else failed++;
    }
    setPhotos((p) => [...p, ...added]);
    setPhotoBusy(false);
    const notes = [
      files.length > room ? `Cabem ${PHOTO_MAX} fotos: ficaram as primeiras.` : "",
      failed ? `Não conseguimos abrir ${failed === 1 ? "uma foto" : `${failed} fotos`}. Tente em JPG.` : "",
    ].filter(Boolean);
    setPhotoNote(notes.length ? { text: notes.join(" "), bad: failed > 0 } : null);
  }
  function removePhoto(key: number) {
    setPhotos((p) => {
      const gone = p.find((x) => x.key === key);
      if (gone) URL.revokeObjectURL(gone.url);
      const rest = p.filter((x) => x.key !== key);
      if (!rest.length) setErrors((e) => e.filter((k) => k !== "fotos_direitos"));
      return rest;
    });
    setPhotoNote(null);
  }

  /** Mask as the person types; the message only after leaving the field (no red while still typing). */
  function onContact(input: HTMLInputElement) {
    const value = maskEmail(input.value);
    if (value !== input.value) input.value = value;
    if (errors.includes("contato") && contactOk(value)) setErrors((e) => e.filter((k) => k !== "contato"));
  }
  function checkOnBlur(name: "contato" | "whatsapp" | "site" | "horarios", value: string) {
    const bad =
      name === "site" ? siteLink(value) === false
      : name === "horarios" ? hoursProblem(value)
      : name === "contato" ? Boolean(value.trim()) && !contactOk(value)
      : Boolean(value.trim()) && !PHONE.test(digits(value));
    setErrors((e) => (bad ? (e.includes(name) ? e : [...e, name]) : e.filter((k) => k !== name)));
  }
  const looked = useRef("");

  async function onCep(input: HTMLInputElement) {
    const d = digits(input.value).replace(/\D/g, "").slice(0, 8);
    input.value = d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
    if (d.length !== 8 || looked.current === d) return;
    looked.current = d;
    const form = input.form!;
    const r = await lookupCep(d, cities);
    setCepNote(r.note);
    const street = form.elements.namedItem("endereco") as HTMLInputElement;
    const city = form.elements.namedItem("destino") as HTMLSelectElement;
    if (r.street && !street.value.trim()) street.value = r.street;
    if (r.city) {
      city.value = r.city;
      setCity(r.city);
    }
    setErrors((e) => e.filter((k) => k !== "cep" && (k !== "destino" || !r.city)));
    (form.elements.namedItem(r.note.kind === "ok" ? "numero" : "endereco") as HTMLInputElement).focus();
  }
  const thanks = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLDivElement & HTMLParagraphElement>(null);
  const robotBox = useRef<HTMLDivElement>(null);
  /** The anti-robot step of "Enviar": checking (waiting for Cloudflare) and asking (its box wants a click). */
  const [asking, setAsking] = useState(false);
  const [checking, setChecking] = useState(false);
  const turnstile = useTurnstile(robotBox, setAsking);
  const f = (name: string) => `${id}-${name}`;
  // The form is long and the thanks card short: once it is on screen, bring it into view and give it the focus.
  useEffect(() => {
    if (state !== "sent" || !thanks.current) return;
    thanks.current.scrollIntoView({ block: "center" });
    thanks.current.focus({ preventScroll: true });
  }, [state]);

  function showErrors(bad: Field[], form: HTMLFormElement) {
    setErrors(bad);
    setState("invalid");
    requestAnimationFrame(() => {
      const first = ORDER.find((k) => bad.includes(k));
      const el = first ? form.querySelector<HTMLElement>(first === "passeios" ? '[name="passeios"], [name="passeios_outros"]' : `[name="${first}"]`) : null;
      if (el) {
        el.focus();
        el.scrollIntoView({ block: "center" });
      } else message.current?.scrollIntoView({ block: "center" });
    });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const text = (k: string) => String(data.get(k) ?? "").trim();
    const numero = data.get("sem_numero") === "on" ? "s/n" : text("numero");
    const passeios = [...data.getAll("passeios").map(String), text("passeios_outros")].join(" ").trim();
    const sending = lodging ? photos : [];
    const bad = checkFields(
      { ...(Object.fromEntries(ORDER.map((k) => [k, text(k)])) as Record<Field, string>), numero, passeios },
      { rotas: needsRoutes, passeios: showTours, rental, photos: sending.length > 0 },
    );
    if (bad.length) return showErrors(bad, form);
    setErrors([]);
    setState("sending");
    const body = {
      tipo: text("tipo"),
      nome: text("nome"),
      destino: text("destino"),
      endereco: text("endereco"),
      cep: text("cep"),
      numero,
      complemento: text("complemento") || undefined,
      booking: text("booking") || undefined,
      airbnb: text("airbnb") || undefined,
      site: text("site") || undefined,
      whatsapp: text("whatsapp"),
      whatsapp_publico: tipo === "hospedagem" && data.get("whatsapp_publico") === "on",
      // Only what a Cadastur number is made of; a stray word is dropped rather than blocking the whole form.
      cadastur: asksCadastur(tipo) ? /^[0-9./-]{6,30}$/.test(text("cadastur").replace(/\s+/g, "")) ? text("cadastur").replace(/\s+/g, "") : undefined : undefined,
      horarios: text("horarios") || undefined,
      faixa: text("faixa") || undefined,
      oferece: data.getAll("oferece").map(String),
      rotas: text("rotas") || undefined,
      passeios: data.getAll("passeios").map(String),
      passeios_outros: text("passeios_outros") || undefined,
      ...(rental
        ? {
            capacidade: text("capacidade"),
            quartos: text("quartos"),
            banheiros: text("banheiros"),
            vagas: text("vagas") || undefined,
            estadia_min: text("estadia_min") || undefined,
            praia: text("praia") || undefined,
            acesso: text("acesso") || undefined,
          }
        : {}),
      fotos_direitos: sending.length > 0 && data.get("fotos_direitos") === "on",
      descricao: text("descricao") || undefined,
      contato_nome: text("contato_nome"),
      contato: text("contato"),
      consentimento: data.get("consentimento") === "on",
      site_url: text("site_url") || undefined,
    };
    // The anti-robot check at the last moment: a token lives 5 minutes (turnstile-client.ts).
    setChecking(true);
    const human = await turnstile.token();
    setChecking(false);
    if (!human) {
      setState("robot");
      requestAnimationFrame(() => message.current?.scrollIntoView({ block: "center" }));
      return;
    }
    const proof = { "x-turnstile": human };
    try {
      // With photos, multipart: the same JSON in "dados" and the shrunk JPEGs in "foto".
      let res: Response;
      if (sending.length) {
        const upload = new FormData();
        upload.set("dados", JSON.stringify(body));
        sending.forEach((p, i) => upload.append("foto", p.blob, `${i + 1}.${p.blob.type === "image/webp" ? "webp" : "jpg"}`));
        res = await fetch("/api/negocio", { method: "POST", headers: proof, body: upload });
      } else res = await fetch("/api/negocio", { method: "POST", headers: { "content-type": "text/plain", ...proof }, body: JSON.stringify(body) });
      turnstile.reset();
      // Any 4xx or 5xx: the fields already passed the same checks here, so the person gets a way to reach us.
      const next: State = res.ok ? "sent" : res.status === 403 ? "robot" : "failed";
      setState(next);
      // One anonymous count per business sent, with where the visit came from (via): the bio, a story, WhatsApp...
      if (next === "sent") track("negocio", "-", String(Date.now()));
      if (next === "sent") setKeep(rental ? { contato_nome: body.contato_nome, contato: body.contato } : null);
      if (next !== "sent") requestAnimationFrame(() => message.current?.scrollIntoView({ block: "center" }));
    } catch {
      turnstile.reset();
      setState("failed");
      requestAnimationFrame(() => message.current?.scrollIntoView({ block: "center" }));
    }
  }

  if (state === "sent")
    return (
      <div ref={thanks} tabIndex={-1} className={s.bizThanks} role="status">
        <strong>Recebemos seu cadastro. Obrigado!</strong>
        <p>Uma pessoa vai conferir antes de entrar no app. Só falamos com você se precisarmos de algum detalhe.</p>
        <div className={s.bizThanksActions}>
          <button
            type="button"
            className={s.btn}
            onClick={() => {
              setState("idle");
              setCepNote(null);
              const same = rental && keep;
              if (!same) {
                setTipo("hospedagem");
                setCity("");
                setKeep(null);
              }
              setAlsoTransfer(false);
              setAlsoTours(false);
              setNoNumber(false);
              photos.forEach((p) => URL.revokeObjectURL(p.url));
              setPhotos([]);
              setPhotoNote(null);
              looked.current = "";
              setRound((r) => r + 1);
            }}
          >
            {rental ? "Cadastrar outro imóvel" : "Cadastrar outro negócio"}
          </button>
          <Link href="/">Voltar ao início</Link>
        </div>
      </div>
    );

  const invalid = (k: Field) => errors.includes(k);
  const aria = (k: Field) => (invalid(k) ? { "aria-invalid": true as const, "aria-describedby": f(`${k}-erro`) } : {});
  const hint = (k: Field) =>
    invalid(k) && (
      <span id={f(`${k}-erro`)} className={s.warnText}>
        {ERROR[k]}
      </span>
    );
  /** A checkbox is easy to miss (the tech lead forgot this one): its error is a balloon pointing at the box. */
  const bubble = (k: "fotos_direitos" | "consentimento") =>
    invalid(k) && (
      <span id={f(`${k}-erro`)} className={s.bizBubble} role="alert">
        <FormIcon name="alert" size={18} />
        {ERROR[k]}
      </span>
    );
  const ticked = (k: "fotos_direitos" | "consentimento") => (e: ChangeEvent<HTMLInputElement>) => {
    if (e.currentTarget.checked) setErrors((x) => x.filter((y) => y !== k));
  };

  return (
    <form key={round} className={s.bizForm} onSubmit={submit} onFocusCapture={turnstile.warm} noValidate>
      <p className={`${s.small} ${s.muted}`}>Os campos sem &ldquo;(opcional)&rdquo; são obrigatórios.</p>
      <fieldset className={s.bizSet}>
        <Legend icon="house">{rental ? "O imóvel" : "O negócio"}</Legend>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("tipo")}>Tipo</label>
          <select className={s.select} id={f("tipo")} name="tipo" defaultValue={tipo} onChange={(e) => {
            setTipo(e.currentTarget.value);
            setAlsoTransfer(false);
            setAlsoTours(false);
          }}>
            {TYPES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("nome")}>{rental ? "Nome do imóvel ou do anúncio" : "Nome do negócio"}</label>
          <input
            className={s.input}
            id={f("nome")}
            name="nome"
            maxLength={120}
            autoComplete={rental ? "off" : "organization"}
            placeholder={rental ? "Ex.: Casa da Figueira" : undefined}
            {...aria("nome")}
          />
          {hint("nome")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("cep")}>CEP</label>
          <input
            className={`${s.input} ${s.bizShort}`}
            id={f("cep")}
            name="cep"
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            placeholder="00000-000"
            onChange={(e) => void onCep(e.currentTarget)}
            {...aria("cep")}
          />
          {hint("cep")}
          {cepNote && (
            <span className={`${s.small} ${cepNote.kind === "ok" ? s.muted : ""}`} role="status">
              {cepNote.text}
            </span>
          )}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("destino")}>Cidade</label>
          <select className={s.select} id={f("destino")} name="destino" defaultValue={city} onChange={(e) => setCity(e.currentTarget.value)} {...aria("destino")}>
            <option value="" disabled>Escolha a cidade</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {hint("destino")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("endereco")}>Rua e bairro</label>
          <input className={s.input} id={f("endereco")} name="endereco" maxLength={200} autoComplete="off" placeholder="Ex.: Rua Pitangueira, Bombas" {...aria("endereco")} />
          {hint("endereco")}
          {rental && <span className={`${s.small} ${s.muted}`}>O endereço completo serve só para conferirmos o imóvel. No site aparece só o bairro.</span>}
        </div>
        <div className={s.bizRow}>
          <div className={s.field}>
            <label className={s.label} htmlFor={f("numero")}>Número</label>
            <input
              className={s.input}
              id={f("numero")}
              name="numero"
              inputMode="numeric"
              maxLength={7}
              autoComplete="off"
              disabled={noNumber}
              {...aria("numero")}
            />
            {hint("numero")}
            <label className={s.bizCheck}>
              <input
                type="checkbox"
                name="sem_numero"
                checked={noNumber}
                onChange={(e) => {
                  const on = e.currentTarget.checked;
                  setNoNumber(on);
                  if (!on) return;
                  const number = e.currentTarget.form?.elements.namedItem("numero") as HTMLInputElement | null;
                  if (number) number.value = "";
                  setErrors((er) => er.filter((k) => k !== "numero"));
                }}
              />
              Sem número
            </label>
          </div>
          <div className={s.field}>
            <label className={s.label} htmlFor={f("complemento")}>
              Complemento <span className={s.muted}>(opcional)</span>
            </label>
            <input className={s.input} id={f("complemento")} name="complemento" maxLength={120} autoComplete="off" placeholder="Ex.: km 3, casa 2" />
          </div>
        </div>

        <div className={s.field}>
          <label className={s.label} htmlFor={f("whatsapp")}>{rental ? "WhatsApp para reservas" : "WhatsApp do negócio"}</label>
          <input
            className={s.input}
            id={f("whatsapp")}
            name="whatsapp"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={20}
            placeholder="(48) 99999-9999"
            onChange={(e) => {
              const v = maskPhone(e.currentTarget.value);
              if (v !== e.currentTarget.value) e.currentTarget.value = v;
            }}
            onBlur={(e) => checkOnBlur("whatsapp", e.currentTarget.value)}
            {...aria("whatsapp")}
          />
          {hint("whatsapp")}
          {tipo === "hospedagem" && (
            <label className={s.bizCheck}>
              <input type="checkbox" name="whatsapp_publico" />
              <span>Pode mostrar este WhatsApp no roteiro, para os viajantes chamarem vocês direto. Ele fica visível para quem vê o roteiro.</span>
            </label>
          )}
        </div>

        {asksCadastur(tipo) && (
          <div className={s.field}>
            <label className={s.label} htmlFor={f("cadastur")}>
              Número do Cadastur <span className={s.muted}>(opcional)</span>
            </label>
            <input className={s.input} id={f("cadastur")} name="cadastur" inputMode="numeric" maxLength={30} autoComplete="off" placeholder="Ex.: 12.345678.10.0001-2" />
            <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
              Conferimos na base do Ministério do Turismo e mostramos o selo. Sem ele, o negócio aparece do mesmo jeito.
            </p>
          </div>
        )}

        {showTours && (
          <fieldset className={s.bizChecks}>
            <legend className={s.label}>Quais passeios vocês fazem</legend>
            {hint("passeios")}
            {!city ? (
              <p className={`${s.small} ${s.muted}`}>Escolha a cidade para ver os passeios que já estão no Roteiro SC.</p>
            ) : (
              cityTours.map((t) => (
                <label key={t.id} className={s.bizCheck}>
                  <input type="checkbox" name="passeios" value={t.id} /> {t.name}
                </label>
              ))
            )}
            <div className={s.field}>
              <label className={s.label} htmlFor={f("passeios_outros")}>
                {cityTours.length ? "Outros passeios" : "Quais passeios"} <span className={s.muted}>(um por linha ou separados por vírgula)</span>
              </label>
              <textarea className={`${s.input} ${s.bizText}`} id={f("passeios_outros")} name="passeios_outros" maxLength={300} rows={3} aria-invalid={errors.includes("passeios") || undefined} placeholder="Ex.: catamarã saindo da Beira-Mar, Ilha do Francês, escuna em Canasvieiras" />
            </div>
          </fieldset>
        )}

      </fieldset>

      {rental && (
        <fieldset className={s.bizSet}>
          <Legend icon="bedDouble">Como é a casa</Legend>
          <div className={`${s.bizSteps} ${s.bizWide}`}>
            {(
              [
                ["capacidade", "Pessoas", "users", 1, 40, false, "quantas cabem"],
                ["quartos", "Quartos", "bedDouble", 0, 20, false, "0 se for estúdio"],
                ["banheiros", "Banheiros", "bath", 1, 20, false, undefined],
                ["vagas", "Garagem", "car", 0, 10, true, "quantas vagas"],
                ["estadia_min", "Mínimo de noites", "moon", 1, 60, true, "na alta temporada"],
              ] as const
            ).map(([k, label, icon, min, max, optional, note]) => (
              <Stepper
                key={k}
                id={f(k)}
                name={k}
                label={label}
                icon={icon}
                min={min}
                max={max}
                optional={optional}
                note={note}
                error={!optional && invalid(k as Field) ? ERROR[k as Field] : undefined}
                onValue={() => setErrors((e) => (e.includes(k as Field) ? e.filter((x) => x !== k) : e))}
              />
            ))}
          </div>
          <Choice
            name="praia"
            legend="Distância a pé até a praia"
            options={BEACH_DISTANCE.map((v) => ({ value: v, label: BEACH_SHORT[v], note: BEACH_NOTE[v] || undefined, }))}
          />
          <Choice name="acesso" legend="Como se chega à casa" options={ACCESS.map((v) => ({ value: v, label: ACCESS_SHORT[v], icon: ACCESS_ICON[v] }))} />
        </fieldset>
      )}

      <fieldset className={s.bizSet}>
        <Legend icon="sparkles">{rental ? "Detalhes do imóvel" : "Detalhes do negócio"}</Legend>
        <p className={`${s.small} ${s.muted}`}>Quanto mais completo, melhor {rental ? "o imóvel aparece" : "o negócio aparece"} no roteiro de quem vem para cá.</p>
        {needsRoutes && (
          <div className={`${s.field} ${s.bizWide}`}>
            <label className={s.label} htmlFor={f("rotas")}>Rotas e áreas atendidas</label>
            <input className={s.input} id={f("rotas")} name="rotas" maxLength={300} placeholder="Ex.: aeroporto de Florianópolis → toda a Ilha, Garopaba e Urubici" {...aria("rotas")} />
            {hint("rotas")}
          </div>
        )}
        {lodging && (
          <>
            <div className={s.field}>
              <label className={s.label} htmlFor={f("airbnb")}>Link do anúncio no Airbnb <span className={s.muted}>(opcional)</span></label>
              <input className={s.input} id={f("airbnb")} name="airbnb" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={1000} placeholder="https://www.airbnb.com.br/rooms/..." {...aria("airbnb")} />
              {hint("airbnb")}
            </div>
            <div className={s.field}>
              <label className={s.label} htmlFor={f("booking")}>Link do anúncio no Booking <span className={s.muted}>(opcional)</span></label>
              <input className={s.input} id={f("booking")} name="booking" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={1000} placeholder="https://www.booking.com/hotel/br/..." {...aria("booking")} />
              {hint("booking")}
            </div>
          </>
        )}
        <div className={s.field}>
          <label className={s.label} htmlFor={f("site")}>Site ou Instagram <span className={s.muted}>(opcional)</span></label>
          <input className={s.input} id={f("site")} name="site" maxLength={200} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="@seunegocio ou seunegocio.com.br" onBlur={(e) => checkOnBlur("site", e.currentTarget.value)} {...aria("site")} />
          {hint("site")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("horarios")}>
            {(HOURS[tipo] ?? HOURS.outro!)[0]} <span className={s.muted}>(opcional)</span>
          </label>
          <input className={s.input} id={f("horarios")} name="horarios" maxLength={300} placeholder={(HOURS[tipo] ?? HOURS.outro!)[1]} onBlur={(e) => checkOnBlur("horarios", e.currentTarget.value)} {...aria("horarios")} />
          {hint("horarios")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("faixa")}>Faixa de preço <span className={s.muted}>(opcional)</span></label>
          <select className={s.select} id={f("faixa")} name="faixa" defaultValue="">
            <option value="">Prefiro não dizer</option>
            {PRICES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <fieldset className={`${s.bizChoice} ${s.bizWide}`}>
          <legend className={s.label}>
            {rental ? "O que a casa tem" : "O que oferece"} <span className={s.muted}>(toque no que valer)</span>
          </legend>
          <div className={s.bizTiles}>
            {offers.map((v) => (
              <label key={v} className={s.bizTile}>
                <input
                  type="checkbox"
                  name="oferece"
                  value={v}
                  onChange={v === "tambem_transfer" ? (e) => setAlsoTransfer(e.currentTarget.checked) : v === "tambem_passeio" ? (e) => setAlsoTours(e.currentTarget.checked) : undefined}
                />
                <FormIcon name={OFFER_ICON[v]} size={22} />
                <span>{OFFER_LABEL_BY_TYPE[tipo]?.[v] ?? OFFER_LABEL[v]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {lodging && (
          <fieldset className={`${s.bizChoice} ${s.bizWide}`}>
            <legend className={s.label}>
              Fotos <span className={s.muted}>(opcional, até {PHOTO_MAX})</span>
            </legend>
            <p className={`${s.small} ${s.muted}`}>
              {rental ? "Fachada, sala, quartos, cozinha e a vista." : "Fachada, quartos, áreas comuns e a vista."} Sem pessoas nas fotos. As fotos ficam menores antes de
              enviar, para gastar pouco da sua internet.
            </p>
            {photos.length > 0 && (
              <ul className={s.bizPhotos} aria-label={`${photos.length} de ${PHOTO_MAX} fotos`}>
                {photos.map((p, i) => (
                  <li key={p.key}>
                    {/* A local preview (object URL): next/image does not apply. */}
                    <img src={p.url} alt={`Foto ${i + 1}`} width={96} height={72} />
                    <button type="button" className={s.bizPhotoOff} onClick={() => removePhoto(p.key)} aria-label={`Tirar a foto ${i + 1}`}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {photos.length < PHOTO_MAX && (
              <label className={s.bizPhotoAdd} aria-disabled={photoBusy || undefined}>
                <input type="file" accept="image/*" multiple className={s.bizFile} disabled={photoBusy} onChange={(e) => void addPhotos(e.currentTarget)} />
                <FormIcon name="camera" size={26} />
                <strong>{photoBusy ? "Preparando as fotos…" : photos.length ? "Adicionar mais fotos" : "Escolher fotos"}</strong>
                <span className={`${s.small} ${s.muted}`}>{photos.length ? `${photos.length} de ${PHOTO_MAX}` : `Até ${PHOTO_MAX} fotos, do celular ou do computador`}</span>
              </label>
            )}
            {/* Always in the page, so a screen reader hears a photo that would not open. */}
            <span className={`${s.small} ${photoNote?.bad ? s.warnText : ""}`} role="status" aria-live="polite">
              {photoNote?.text}
            </span>
            {photos.length > 0 && (
              <>
                <label className={`${s.bizCheck} ${s.bizFull} ${invalid("fotos_direitos") ? s.bizCheckBad : ""}`}>
                  <input type="checkbox" name="fotos_direitos" {...aria("fotos_direitos")} onChange={ticked("fotos_direitos")} />
                  <span>As fotos são minhas ou tenho direito de usá-las, e autorizo o Roteiro SC a publicá-las junto com este cadastro.</span>
                </label>
                {bubble("fotos_direitos")}
              </>
            )}
          </fieldset>
        )}
        <div className={`${s.field} ${s.bizWide}`}>
          <label className={s.label} htmlFor={f("descricao")}>Conte em poucas linhas <span className={s.muted}>(opcional)</span></label>
          <textarea className={`${s.input} ${s.bizText}`} id={f("descricao")} name="descricao" maxLength={600} rows={4} placeholder={needsRoutes && tipo !== "transfer" ? `${ABOUT.passeio}; e, no transfer, se o preço inclui pedágio` : (ABOUT[tipo] ?? ABOUT.outro)} />
        </div>
      </fieldset>

      <fieldset className={s.bizSet}>
        <Legend icon="user">Quem está cadastrando</Legend>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("contato_nome")}>Seu nome</label>
          <input className={s.input} id={f("contato_nome")} name="contato_nome" maxLength={80} autoComplete="name" defaultValue={keep?.contato_nome} {...aria("contato_nome")} />
          {hint("contato_nome")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("contato")}>Seu e-mail</label>
          <input
            className={s.input}
            id={f("contato")}
            name="contato"
            type="email"
            inputMode="email"
            maxLength={120}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="nome@exemplo.com"
            defaultValue={keep?.contato}
            onChange={(e) => onContact(e.currentTarget)}
            onBlur={(e) => checkOnBlur("contato", e.currentTarget.value)}
            {...aria("contato")}
          />
          {hint("contato")}
          {!invalid("contato") && <span className={`${s.small} ${s.muted}`}>Avisamos por e-mail quando o cadastro chegar e quando entrar no app.</span>}
        </div>
        <div className={`${s.field} ${s.bizWide}`}>
          <label className={`${s.bizCheck} ${invalid("consentimento") ? s.bizCheckBad : ""}`}>
            <input type="checkbox" name="consentimento" {...aria("consentimento")} onChange={ticked("consentimento")} />
            <span>
              Autorizo o Roteiro SC a guardar meu nome e contato só para falar sobre este cadastro. Eles nunca aparecem no site e são apagados se o cadastro for recusado ou
              em até 12 meses (<Link href="/privacidade">Privacidade</Link>).
            </span>
          </label>
          {bubble("consentimento")}
        </div>
      </fieldset>

      {/* Invisible to people (and to screen readers); robots fill it. */}
      <input type="text" name="site_url" tabIndex={-1} autoComplete="off" aria-hidden className={s.bizTrap} />

      {state === "invalid" && (
        <p ref={message} className={s.warnText} role="alert">
          {INVALID}
        </p>
      )}
      {state === "failed" && (
        <div ref={message} className={s.bizFail} role="alert" tabIndex={-1}>
          <p className={s.warnText}>
            Não conseguimos receber o seu cadastro agora. Chame a gente no WhatsApp, que a gente cadastra para você, ou mande os dados para{" "}
            <a href={`mailto:${HELP_EMAIL}?subject=Cadastro%20de%20neg%C3%B3cio`}>{HELP_EMAIL}</a>.
          </p>
          <a className={`${s.btn} ${s.bizWa}`} href={HELP_WHATSAPP} target="_blank" rel="noopener noreferrer">
            Chamar no WhatsApp
          </a>
        </div>
      )}
      {state === "robot" && (
        <p ref={message} className={s.warnText} role="alert" tabIndex={-1}>
          Não conseguimos confirmar que quem está enviando é uma pessoa. Toque em &ldquo;Enviar cadastro&rdquo; de novo; se aparecer a caixinha da
          Cloudflare, marque-a.
        </p>
      )}
      {/* One grid item: the Turnstile box (empty and invisible unless Cloudflare asks for a click) sits on the button. */}
      <div>
        <div ref={robotBox} />
        <button className={`${s.btn} ${s.btnBlock}`} type="submit" disabled={state === "sending" || photoBusy}>
          {state === "sending" ? (asking ? "Marque a caixinha acima" : checking ? "Verificando…" : "Enviando…") : "Enviar cadastro"}
        </button>
      </div>
    </form>
  );
}
