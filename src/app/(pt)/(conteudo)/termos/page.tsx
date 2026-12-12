import type { Metadata } from "next";
import Link from "next/link";
import { publicRobots, SITE } from "@/app/site";
import s from "../../(app)/prototipo.module.css";

const TITLE = "Termos de uso do Roteiro SC";
const DESCRIPTION = "Como usar os roteiros e guias do Roteiro SC: estimativas, segurança no mar e na trilha, links de terceiros, licenças dos dados e contato.";
const UPDATED = "1º de dezembro de 2026";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/termos" },
  robots: publicRobots,
};

/**
 * Terms of use, plain language. A first version written from the legal research of 01/12/2026: to be
 * reviewed by a lawyer before monetizing (affiliates) or opening a company (docs/CONTEXTO.md).
 */
export default function TermsPage() {
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <span>Termos de uso</span>
      </nav>
      <h1 className={s.contentH1}>Termos de uso</h1>
      <p className={`${s.small} ${s.muted}`}>Atualizado em {UPDATED}.</p>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>O que o Roteiro SC oferece</h2>
        <p>
          Sugestões de roteiro e guias de viagem por Santa Catarina, gratuitos. Não vendemos passagens, hospedagens nem passeios, e não fazemos reservas: os links de
          busca levam a sites de terceiros, com as condições deles.
        </p>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Estimativas, não cotações</h2>
        <p>
          Preços aparecem como faixas estimadas, marcadas como tal, com fonte e data quando existem. Horários de funcionamento, disponibilidade, previsão do tempo e
          condições de estradas mudam: confira no site oficial ou com o estabelecimento antes de ir.
        </p>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Segurança no mar, na trilha e na estrada</h2>
        <ul className={s.contentTips}>
          <li>
            Indicamos praias que <em>costumam</em> ter mar calmo, mas o mar muda no mesmo dia. Entre na água perto do guarda-vidas, respeite a bandeira e confira a
            balneabilidade no boletim do IMA.
          </li>
          <li>Trilhas pedem calçado adequado, água, luz do dia e atenção ao tempo. Avalie o esforço para quem vai, principalmente crianças e idosos.</li>
          <li>Em alerta de chuva forte, vento ou frio, siga a Defesa Civil (199) e os avisos oficiais do INMET.</li>
          <li>A decisão final sobre cada atividade é de quem viaja, que conhece as condições do grupo e as do dia.</li>
        </ul>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Conteúdo e dados</h2>
        <p>
          Textos e roteiros podem ser usados para planejar a sua viagem e compartilhados com o link. Os dados de lugares vêm do OpenStreetMap (ODbL) e de outras bases
          abertas, e as fotos têm a licença indicada em cada uma; veja <Link href="/creditos">Fontes e créditos</Link>. Os fatos que vêm do OpenStreetMap (nome, posição e
          atributos de cada lugar) continuam sob a licença ODbL 1.0.
        </p>
        <p>
          O restante é do Roteiro SC, com todos os direitos reservados: os textos dos guias, as regras que montam os roteiros e a curadoria própria de cada lugar (perfil,
          melhores horários, restrições, motivos e descrições), que é uma base separada da do OpenStreetMap: nos arquivos de dados do site, a parte que vem do OpenStreetMap segue a ODbL e a curadoria sobreposta não. Não é permitido copiar, extrair de forma automatizada ou
          republicar esse conteúdo, no todo ou em parte, sem autorização por escrito. Citar um trecho com link para a página é bem-vindo.
        </p>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Erros e contato</h2>
        <p>
          Fazemos o possível para manter tudo correto, e corrigimos rápido o que nos avisarem: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. Sobre dados pessoais,
          veja a página de <Link href="/privacidade">Privacidade</Link>.
        </p>
      </section>
    </article>
  );
}
