import type { Metadata } from "next";
import Link from "next/link";
import { toolRobots } from "@/app/site";
import { DESTINATIONS, DESTINATION_IDS } from "@/data/destinations";
import s from "../../(app)/prototipo.module.css";
import { tourOptions } from "@/app/api/negocio/tours";
import { BusinessForm } from "./BusinessForm";
import { WHATSAPP_NUMBER } from "@/app/site";
import { ui } from "@/i18n/ui/pt";
import { WhatsAppButton } from "../../(app)/_ui/WhatsAppButton";
import { validNumber } from "../../(app)/_ui/whatsapp";

// noindex, follow and out of the sitemap (SEO guardrail: a form with no search of its own). 21/12/2026.
export const metadata: Metadata = {
  title: "Cadastre seu negócio",
  description: "Pousada, restaurante, bar, passeio ou transfer em Santa Catarina? Conte ao Roteiro SC o que os viajantes precisam saber. É grátis e ninguém paga para aparecer.",
  alternates: { canonical: "/cadastre-seu-negocio" },
  robots: toolRobots,
};

export default function BusinessPage() {
  const cities = DESTINATION_IDS.map((id) => ({ id, name: DESTINATIONS[id].name, ibge: [...DESTINATIONS[id].ibge] }));
  const tours = Object.fromEntries(DESTINATION_IDS.map((id) => [id, tourOptions(id)]));
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <span>Cadastre seu negócio</span>
      </nav>
      <h1 className={s.contentH1}>Cadastre seu negócio</h1>
      <p className={s.lead}>
        Pousada, restaurante, bar, passeio ou transfer numa das cidades do Roteiro SC? Conte o que os viajantes precisam saber. É grátis, ninguém paga para aparecer e uma pessoa
        confere cada cadastro antes de entrar no app, com o selo &ldquo;Informações do estabelecimento&rdquo;.
      </p>
      <p>
        <strong>Hospedagem cadastrada aparece primeiro</strong> entre as sugestões de onde ficar do roteiro, no bairro e na região dela, com a
        etiqueta &ldquo;cadastrada no Roteiro SC&rdquo;. Não é anúncio: o cadastro é grátis e o lugar só fica fora para quem ele não atende (grupo
        maior que a capacidade, por exemplo).
      </p>
      {/* The floating button covered the fields on a phone: here the contact sits in the intro (23/12/2026). */}
      {validNumber(WHATSAPP_NUMBER) && (
        <p>
          <WhatsAppButton number={WHATSAPP_NUMBER} text={ui.contact} variant="inline" />
        </p>
      )}
      <BusinessForm cities={cities} tours={tours} />
    </article>
  );
}
