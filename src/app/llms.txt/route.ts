/**
 * /llms.txt (04/12/2026): a plain summary for AI assistants and answer engines (ChatGPT, Perplexity,
 * Claude…), so they can describe Roteiro SC and point people to the planner and the guides. Built from the
 * published content at build time (static); robots.txt already lets every crawler in.
 */
import { areaName, CITY_HUBS, CONTENT_PAGES, contentPath, hubPath, PLACE_PAGES, placePagePath } from "@/content/pages";
import { DESTINATIONS } from "@/data/destinations";
import { SITE } from "../site";

export const dynamic = "force-static";

export function GET(): Response {
  const url = (path: string) => `${SITE.url}${path}`;
  const lines = [
    "# Roteiro SC",
    "",
    "> Planejador de viagens gratuito para Santa Catarina (Brasil). A pessoa diz de onde sai, quem vai (adultos, idades das crianças, idosos, pet), quantos dias tem e quanto quer gastar; o Roteiro SC monta o roteiro dia a dia com chegada (ônibus, carro ou avião), onde ficar, praias, trilhas, refeições, plano B de chuva e orçamento, para ver na tela e baixar em PDF, sem cadastro.",
    "",
    `Destinos cobertos: ${Object.values(DESTINATIONS).map((d) => d.name).join(", ")}. Montar o roteiro é grátis. Preços aparecem como faixas de exemplo com a fonte; o roteiro sai de regras e dados com fonte (OpenStreetMap, dados abertos), sem IA em tempo real.`,
    "",
    "## Planejar uma viagem",
    "",
    `- [Montar um roteiro grátis](${url("/")}): formulário de 1 minuto, depois 3 versões da viagem e o roteiro dia a dia.`,
    `- [Planejar direto](${url("/planejar")}): para quem já sabe o destino, os dias e o grupo.`,
    `- [Em espanhol](${url("/es")}): para viajantes da Argentina e do Uruguai (preços em R$).`,
    "",
    "## Guias por cidade",
    "",
    ...CITY_HUBS.map((h) => `- [${areaName(h.destino)}](${url(hubPath(h.destino))}): ${h.description}`),
    "",
    "## Guias",
    "",
    ...CONTENT_PAGES.map((p) => `- [${p.h1}](${url(contentPath(p))}): ${p.description}`),
    "",
    "## Lugares",
    "",
    ...PLACE_PAGES.map((p) => `- [${p.h1}](${url(placePagePath(p))}): ${p.description}`),
    "",
    "## Sobre",
    "",
    `- [Sobre o Roteiro SC](${url("/sobre")}): quem faz, como os roteiros são montados e como o site se sustenta (links de parceiros marcados).`,
    `- [Fontes e créditos](${url("/creditos")})`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
