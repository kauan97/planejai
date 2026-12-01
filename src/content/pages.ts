import "server-only";
/**
 * Published content pages. Static imports (not fs): pages are prerendered at build and the Worker never
 * reads the file system. content.test.ts checks every file in content/ is listed here and passes the gate.
 */
import { ContentPage } from "./schema";
import { DESTINATIONS } from "@/data/destinations";
import floripaOQueFazer from "../../content/florianopolis/o-que-fazer.json";
import floripaDicas from "../../content/florianopolis/dicas.json";
import floripaOndeFicar from "../../content/florianopolis/onde-ficar.json";
import floripaComCriancas from "../../content/florianopolis/com-criancas.json";
import floripaTrilhas from "../../content/florianopolis/trilhas.json";
import floripaLadoVento from "../../content/florianopolis/lado-da-ilha-vento.json";
import floripaSemCarro from "../../content/florianopolis/sem-carro.json";
import floripaChuva from "../../content/florianopolis/chuva.json";
import floripaQuandoIr from "../../content/florianopolis/quando-ir.json";
import urubiciInverno from "../../content/urubici/inverno.json";
import urubiciOQueFazer from "../../content/urubici/o-que-fazer.json";
import urubiciCachoeiras from "../../content/urubici/cachoeiras.json";
import urubiciOndeFicar from "../../content/urubici/onde-ficar.json";
import urubiciComCriancas from "../../content/urubici/com-criancas.json";

export const CONTENT_PAGES: ContentPage[] = [floripaOQueFazer, floripaOndeFicar, floripaComCriancas, floripaTrilhas, floripaLadoVento, floripaSemCarro, floripaChuva, floripaQuandoIr, floripaDicas, urubiciOQueFazer, urubiciCachoeiras, urubiciOndeFicar, urubiciComCriancas, urubiciInverno].map((p) => ContentPage.parse(p));

export const contentPath = (p: Pick<ContentPage, "destino" | "pagina">) => `/destinos/${p.destino}/${p.pagina}`;

export const findContent = (destino: string, pagina: string) => CONTENT_PAGES.find((p) => p.destino === destino && p.pagina === pagina);

/** A city hub (/destinos/<cidade>) is published only with at least this many guides (no thin hub). */
export const HUB_MIN_PAGES = 5;

/** Cities with a published hub, and the guides of each. */
export function hubCities(): { destino: ContentPage["destino"]; pages: ContentPage[] }[] {
  const byCity = new Map<ContentPage["destino"], ContentPage[]>();
  for (const p of CONTENT_PAGES) byCity.set(p.destino, [...(byCity.get(p.destino) ?? []), p]);
  return [...byCity.entries()].filter(([, pages]) => pages.length >= HUB_MIN_PAGES).map(([destino, pages]) => ({ destino, pages }));
}

export const hubPath = (destino: string) => `/destinos/${destino}`;
export const hasHub = (destino: string) => hubCities().some((h) => h.destino === destino);

/** Every city with at least one guide (the /destinos index lists them all; a hub needs HUB_MIN_PAGES). */
export function guideCities(): { destino: ContentPage["destino"]; pages: ContentPage[]; hub: boolean }[] {
  const byCity = new Map<ContentPage["destino"], ContentPage[]>();
  for (const p of CONTENT_PAGES) byCity.set(p.destino, [...(byCity.get(p.destino) ?? []), p]);
  return [...byCity.entries()].map(([destino, pages]) => ({ destino, pages, hub: pages.length >= HUB_MIN_PAGES }));
}

export const GUIDES_PATH = "/destinos";

/**
 * Guide links the itinerary shows, per destination (built on the server, passed as props: the client never
 * bundles the guides' text). `city`: the hub, or the only guide of a city without one. `byKind`: the guide
 * about one kind of place, linked from that place's "⋯" menu.
 */
export type GuideLinks = Record<string, { city: { href: string; label: string }; byKind: Partial<Record<string, { href: string; label: string }>> }>;

const KIND_GUIDES: Record<string, { pagina: string; label: (city: string) => string }> = { trail: { pagina: "trilhas", label: (city) => `Guia de trilhas de ${city}` } };

export function guideLinks(): GuideLinks {
  const out: GuideLinks = {};
  for (const c of guideCities()) {
    const first = c.pages[0]!;
    const city = c.hub ? { href: hubPath(c.destino), label: `Guia de ${DESTINATIONS[c.destino].shortName}` } : { href: contentPath(first), label: first.h1 };
    const byKind: GuideLinks[string]["byKind"] = {};
    for (const [kind, g] of Object.entries(KIND_GUIDES)) {
      const p = c.pages.find((x) => x.pagina === g.pagina);
      if (p) byKind[kind] = { href: contentPath(p), label: g.label(DESTINATIONS[c.destino].shortName) };
    }
    out[c.destino] = { city, byKind };
  }
  return out;
}
