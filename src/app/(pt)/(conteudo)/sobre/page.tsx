import type { Metadata } from "next";
import Link from "next/link";
import { OG_IMAGE, ORGANIZATION, PERSON, publicRobots, SITE, SOCIAL } from "@/app/site";
import { GUIDES_PATH } from "@/content/pages";
import s from "../../(app)/prototipo.module.css";

const TITLE = "Sobre o Roteiro SC: quem faz e como montamos os roteiros";
const DESCRIPTION = "Quem faz o Roteiro SC, de onde vêm os dados, como os roteiros e guias são montados e revisados, nossa política editorial e como falar com a gente.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/sobre" },
  robots: publicRobots,
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/sobre", siteName: "Roteiro SC", locale: "pt_BR", images: OG_IMAGE },
};

/**
 * Who makes the site and how (E-E-A-T: who, how, how to reach us). The author of the guides is linked
 * here (#quem-faz) and the Organization defined here is the publisher of every Article.
 * Contact is a plain e-mail: no form, no backend.
 */
export default function AboutPage() {
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "AboutPage", name: TITLE, url: `${SITE.url}/sobre`, mainEntity: { "@id": ORGANIZATION["@id"] } },
    { "@context": "https://schema.org", ...ORGANIZATION },
    { "@context": "https://schema.org", ...PERSON },
  ];
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <span>Sobre</span>
      </nav>
      <h1 className={s.contentH1}>Sobre o Roteiro SC</h1>
      <p>
        O Roteiro SC monta roteiros de viagem dia a dia por Santa Catarina, a partir de quem vai, de quantos dias você tem e de quanto quer gastar, saindo da sua cidade. É
        gratuito, não pede cadastro e funciona no celular, com PDF para levar.
      </p>

      <section className={s.contentText} aria-labelledby="quem-faz">
        <h2 id="quem-faz" className={s.contentH2}>
          Quem faz
        </h2>
        <p>
          O Roteiro SC é feito por <strong>{PERSON.name}</strong>, morador de Florianópolis, que revisa os roteiros e assina os guias. A ideia é colocar o
          conhecimento de quem vive aqui (o vento que escolhe a praia, o trânsito da temporada, o que funciona com criança) num roteiro pronto, que respeite quem vai,
          o tempo e o orçamento.
        </p>
        <p>
          É um projeto independente. Não temos vínculo com o Governo de Santa Catarina, com a Santur nem com prefeituras.
        </p>
      </section>

      <section className={s.contentText} aria-labelledby="como-fazemos">
        <h2 id="como-fazemos" className={s.contentH2}>
          Como os roteiros e os guias são montados
        </h2>
        <ul className={s.contentTips}>
          <li>
            <strong>Lugares e mapas</strong> vêm de bases abertas, como o OpenStreetMap, e fotos de bancos com licença livre. Cada fonte está em{" "}
            <Link href="/creditos">Fontes e créditos</Link>.
          </li>
          <li>
            <strong>O roteiro é calculado por regras</strong>, não inventado: vento do mês e lado da ilha, distância entre os programas, horário do pôr do sol, mar calmo para
            criança pequena, plano B para chuva e a temporada.
          </li>
          <li>
            <strong>Previsão do tempo e alertas</strong> vêm do MET Norway e do INMET, com a data da consulta.
          </li>
          <li>
            <strong>Preços são estimativas</strong> em faixas, marcadas como tal, com fonte e data quando existem. Não vendemos nada e não fazemos reservas.
          </li>
          <li>
            <strong>Os guias</strong> partem dos mesmos dados e são conferidos em fontes oficiais quando o assunto pede (balneabilidade do IMA, regras de trânsito, alertas). Usamos
            ferramentas de apoio na pesquisa e na redação, e cada texto é revisado antes de ser publicado.
          </li>
        </ul>
      </section>

      <section className={s.contentText} aria-labelledby="politica">
        <h2 id="politica" className={s.contentH2}>
          Política editorial
        </h2>
        <ul className={s.contentTips}>
          <li>Nenhum negócio paga para aparecer num roteiro ou num guia, nem para subir de posição.</li>
          <li>Se um dia houver anúncio ou destaque pago, ele será marcado como “Anúncio”. Links de parceiros, quando existirem, serão identificados.</li>
          <li>Não escrevemos “seguro” sobre mar, trilha ou estrada: indicamos as condições que costumam acontecer e pedimos para conferir no dia (guarda-vidas, IMA, Defesa Civil).</li>
          <li>Cada guia mostra quando foi revisado e as fontes usadas.</li>
        </ul>
      </section>

      <section className={s.contentText} aria-labelledby="sustento">
        <h2 id="sustento" className={s.contentH2}>
          Como o Roteiro SC se sustenta
        </h2>
        <p>
          Montar o roteiro é grátis e vai continuar sendo. No roteiro aparecem botões de busca de hospedagem, passagem, carro e, para quem vem do exterior, chip de
          internet, já preenchidos. Alguns desses sites são nossos parceiros: se você reservar por eles, ganhamos uma pequena comissão, e o preço para você é o mesmo.
          O roteiro avisa isso em “Antes de ir”.
        </p>
        <ul className={s.contentTips}>
          <li>Os botões são os mesmos com ou sem parceiro, sempre na mesma ordem e no Resumo, depois dos dias; o parceiro só troca o link e o botão dele ganha uma ★.</li>
          <li>A comissão não muda o que recomendamos: o bairro, a chegada e os lugares saem das mesmas regras com ou sem parceiro.</li>
          <li>As buscas já vêm preenchidas com as datas, o grupo e o número de quartos e, quando o site parceiro permite, com o filtro de nota 7 ou mais; a reserva é feita no site do parceiro.</li>
          <li>Não há botão de parceiro no PDF, nos guias nem nas páginas de lugar.</li>
        </ul>
      </section>

      <section className={s.contentText} aria-labelledby="contato">
        <h2 id="contato" className={s.contentH2}>
          Contato e correções
        </h2>
        <p>
          Achou um erro, um lugar fechado ou uma informação desatualizada? Escreva para <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. Corrigimos e atualizamos a data de
          revisão da página.
        </p>
        <p>
          Também estamos no{" "}
          {SOCIAL.map((n, i) => (
            <span key={n.url}>
              {i > 0 && " e no "}
              <a href={n.url} target="_blank" rel="me noopener">
                {n.name}
              </a>
            </span>
          ))}
          .
        </p>
      </section>

      <section className={s.contentText} aria-labelledby="parcerias">
        <h2 id="parcerias" className={s.contentH2}>
          Para negócios locais
        </h2>
        <p>
          Seu restaurante, pousada ou passeio aparece com dados errados, ou fechou? Mande a correção pelo mesmo e-mail. A inclusão nos roteiros segue as regras acima e não
          depende de pagamento.
        </p>
      </section>

      <p className={`${s.small} ${s.muted}`}>
        Veja também: <Link href={GUIDES_PATH}>Guias</Link> · <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos de uso</Link> ·{" "}
        <Link href="/creditos">Fontes e créditos</Link>
      </p>
    </article>
  );
}
