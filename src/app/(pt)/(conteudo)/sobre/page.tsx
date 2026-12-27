import type { Metadata } from "next";
import Link from "next/link";
import { OG_IMAGE, ORGANIZATION, PERSON, publicRobots, SITE, SOCIAL } from "@/app/site";
import { CONTENT_PAGES, GUIDES_PATH, hasHub, hubPath } from "@/content/pages";
import { DESTINATIONS } from "@/data/destinations";
import { RUNTIME_PLACE_COUNTS } from "@/prototype/runtime/manifest";
import s from "../../(app)/prototipo.module.css";

const TITLE = "Sobre o Roteiro SC: quem faz e como montamos os roteiros";
const DESCRIPTION = "Quem faz o Roteiro SC, como os roteiros e guias são montados e revisados, o que a gente não faz, como o site se sustenta e como falar com a gente.";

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
 *
 * 12/12/2026: opens with the person (photo, first person), numbers computed at build (never stale), how an
 * itinerary is made by example instead of a list of sources (the sources stay credited in /creditos), and a
 * shorter "how we make money". Title and H1 unchanged (SEO guardrail).
 */
const PLACES = Object.values(RUNTIME_PLACE_COUNTS).reduce((a, n) => a + n, 0);
/** "2.900+": rounded down to the hundred, so the claim stays true until the next build. */
const placesLabel = `${(Math.floor(PLACES / 100) * 100).toLocaleString("pt-BR")}+`;
export default function AboutPage() {
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "AboutPage", name: TITLE, url: `${SITE.url}/sobre`, mainEntity: { "@id": ORGANIZATION["@id"] } },
    { "@context": "https://schema.org", ...ORGANIZATION },
    { "@context": "https://schema.org", ...PERSON },
  ];
  // Every destination the planner covers (not only the ones with guides), linked to its hub when it has one.
  const cities = (Object.keys(RUNTIME_PLACE_COUNTS) as (keyof typeof RUNTIME_PLACE_COUNTS)[]).map((id) => ({ id, name: DESTINATIONS[id].name }));
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <span>Sobre</span>
      </nav>
      <h1 className={s.contentH1}>Sobre o Roteiro SC</h1>
      <p>
        O Roteiro SC monta roteiros de viagem dia a dia por Santa Catarina a partir de quem vai, de quantos dias você tem e de quanto quer gastar, saindo da sua cidade. É
        grátis, não pede cadastro e funciona no celular, com PDF para levar.
      </p>

      <section className={s.contentText} aria-labelledby="quem-faz">
        <h2 id="quem-faz" className={s.contentH2}>
          Quem faz
        </h2>
        <div className={s.aboutPerson}>
          <picture>
            <source srcSet="/sobre/kauan-barros.webp" type="image/webp" />
            <img src="/sobre/kauan-barros.jpg" width={288} height={288} alt={`${PERSON.name}, autor do Roteiro SC`} decoding="async" className={s.aboutPhoto} />
          </picture>
          <p>
            Sou o <strong>{PERSON.name}</strong>, moro em Florianópolis e trabalho com desenvolvimento de software há 10 anos. Criei o Roteiro SC para que você gaste
            menos tempo planejando e mais tempo viajando. Em vez de abrir dezenas de abas atrás de hospedagem, restaurante e passeio, você recebe o roteiro pronto, com a
            logística resolvida: o bairro certo para ficar e os programas perto um do outro, na ordem que faz sentido.
          </p>
          <p>Eu reviso os roteiros e assino os guias. É um projeto independente, sem vínculo com o Governo de Santa Catarina, com a Santur ou com prefeituras.</p>
          <p className={`${s.small} ${s.muted}`}>
            Me encontre no{" "}
            <a href={PERSON.sameAs[0]} target="_blank" rel="me noopener">
              LinkedIn
            </a>{" "}
            e no{" "}
            <a href={PERSON.sameAs[1]} target="_blank" rel="me noopener">
              Instagram
            </a>
            .
          </p>
        </div>
      </section>

      <section className={s.contentText} aria-labelledby="em-numeros">
        <h2 id="em-numeros" className={s.contentH2}>
          Em números
        </h2>
        <dl className={s.aboutStats}>
          <div>
            <dt>destinos em SC</dt>
            <dd>{cities.length}</dd>
          </div>
          <div>
            <dt>lugares no mapa</dt>
            <dd>{placesLabel}</dd>
          </div>
          <div>
            <dt>guias publicados</dt>
            <dd>{CONTENT_PAGES.length}</dd>
          </div>
        </dl>
        <p>
          Cobrimos{" "}
          {cities.map((c, i) => (
            <span key={c.id}>
              {i > 0 && (i === cities.length - 1 ? " e " : ", ")}
              {hasHub(c.id) ? <Link href={hubPath(c.id)}>{c.name}</Link> : c.name}
            </span>
          ))}
          , com as cidades vizinhas. Todos os guias estão em <Link href={GUIDES_PATH}>Guias</Link>.
        </p>
      </section>

      <section className={s.contentText} aria-labelledby="como-fazemos">
        <h2 id="como-fazemos" className={s.contentH2}>
          Como um roteiro nasce
        </h2>
        <ol className={s.contentTips}>
          <li>Você diz quem vai, de onde sai, quantos dias tem e quanto quer gastar.</li>
          <li>
            <strong>Regras de quem conhece o lugar</strong> montam cada dia: num mês de vento sul, a praia vai para o lado da ilha onde o mar fica mais calmo; com criança
            pequena, praia cedo e pausa no sol forte; no verão, trilha logo de manhã; e sempre um plano B para chuva.
          </li>
          <li>O orçamento separa 10% para imprevistos e, quando o valor não fecha, mostra quanto falta e as saídas.</li>
          <li>Você troca o que quiser, move programas entre os dias e baixa o PDF.</li>
        </ol>
        <p>
          Nada disso é sorteado nem inventado: o roteiro sai de regras e de dados com fonte. Lugares, mapas e clima vêm de bases abertas e de serviços públicos, com o crédito
          em <Link href="/creditos">Fontes e créditos</Link>. Usamos ferramentas de apoio na pesquisa e na redação, e cada texto é revisado antes de ser publicado.
        </p>
      </section>

      <section className={s.contentText} aria-labelledby="politica">
        <h2 id="politica" className={s.contentH2}>
          O que a gente não faz
        </h2>
        <ul className={s.contentTips}>
          <li>Não inventa preço, horário, telefone ou endereço. Sem fonte, o valor aparece como faixa estimada, marcada como tal.</li>
          <li>Não cobra para um negócio aparecer num roteiro ou num guia, nem para subir de posição. Anúncio, se um dia houver, terá o rótulo “Anúncio”.</li>
          <li>Não pede cadastro para montar, salvar ou baixar o roteiro.</li>
          <li>Não chama mar, trilha ou estrada de “seguros”: dizemos as condições que costumam acontecer e pedimos para conferir no dia (guarda-vidas, IMA, Defesa Civil).</li>
        </ul>
        <p>Cada guia mostra quando foi revisado e as fontes usadas.</p>
      </section>

      <section className={s.contentText} aria-labelledby="sustento">
        <h2 id="sustento" className={s.contentH2}>
          Como o Roteiro SC se sustenta
        </h2>
        <ul className={s.contentTips}>
          <li>Montar o roteiro é grátis e vai continuar sendo.</li>
          <li>
            No roteiro há botões de busca de hospedagem, passagem e carro. Alguns sites são parceiros: se você reservar por eles, ganhamos uma pequena comissão e o preço para
            você é o mesmo. O roteiro avisa quais são.
          </li>
          <li>A comissão não muda o que recomendamos: o bairro, a chegada e os lugares saem das mesmas regras, com ou sem parceiro.</li>
        </ul>
      </section>

      <section className={s.contentText} aria-labelledby="contato">
        <h2 id="contato" className={s.contentH2}>
          Contato e correções
        </h2>
        <p>
          Achou um erro, um lugar fechado ou uma informação desatualizada? Escreva para <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. Corrigimos e atualizamos a data de
          revisão da página. Se o seu restaurante, pousada ou passeio aparece com dados errados, mande a correção pelo mesmo e-mail: a inclusão nos roteiros não depende de
          pagamento.
        </p>
        <p>
          Também estamos no{" "}
          {SOCIAL.map((n, i) => (
            <span key={n.url}>
              {i > 0 && (i === SOCIAL.length - 1 ? " e no " : ", no ")}
              <a href={n.url} target="_blank" rel="me noopener">
                {n.name}
              </a>
            </span>
          ))}
          .
        </p>
      </section>

      <div className={s.guideAsideCta}>
        <strong>Monte o seu roteiro</strong>
        <p>Diga quem vai, quantos dias e quanto quer gastar. O roteiro sai dia a dia, grátis e sem cadastro.</p>
        <Link className={s.btn} href="/planejar">
          Montar meu roteiro
        </Link>
      </div>

      <p className={`${s.small} ${s.muted}`}>
        Veja também: <Link href={GUIDES_PATH}>Guias</Link> · <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos de uso</Link> ·{" "}
        <Link href="/creditos">Fontes e créditos</Link>
      </p>
    </article>
  );
}
