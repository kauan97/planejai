import type { Metadata } from "next";
import Link from "next/link";
import { publicRobots, SITE, WHATSAPP_NUMBER } from "@/app/site";
import s from "../../(app)/prototipo.module.css";

const TITLE = "Privacidade no Roteiro SC";
const DESCRIPTION = "Que dados o Roteiro SC usa, onde eles ficam (no seu aparelho), quais serviços de terceiros entram em cada tela e como exercer seus direitos pela LGPD.";
const UPDATED = "31 de dezembro de 2026";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/privacidade" },
  robots: publicRobots,
};

/**
 * Privacy notice (LGPD art. 9: clear information on what is processed, why, by whom, and the rights).
 * It describes what the code does today; update it whenever a screen starts sending or keeping data.
 */
export default function PrivacyPage() {
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <span>Privacidade</span>
      </nav>
      <h1 className={s.contentH1}>Privacidade</h1>
      <p className={`${s.small} ${s.muted}`}>Atualizado em {UPDATED}.</p>
      <p>
        Em resumo: para montar o roteiro, o Roteiro SC não tem cadastro, não pede seu nome e faz tudo <strong>no seu próprio aparelho</strong>. O que você digita fica no navegador, e
        nada é vendido ou compartilhado para publicidade.
      </p>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>O que fica no seu aparelho</h2>
        <ul className={s.contentTips}>
          <li>
            <strong>A viagem que você monta</strong> (origem, datas, quantas pessoas, idades das crianças, preferências) vai no endereço da página, para você poder voltar
            e compartilhar. Idade de criança é só o número, nunca nome. Se você marcar “Gestante”, essa marca fica só no endereço e neste aparelho: não entra na contagem de uso nem no link curto.
          </li>
          <li>
            <strong>Minhas viagens</strong> e reservas que você informar (nome do hotel, número do voo) ficam guardadas só neste navegador. Números de voo e o nome
            digitado do hotel não vão no link compartilhado.
          </li>
          <li>
            <strong>Texto livre e e-mail colado</strong> (“Conte sua viagem” e “Já tenho reserva”) são lidos por regras aqui mesmo, no aparelho, e descartados. Não enviamos
            esse texto para nenhum servidor.
          </li>
          <li>
            <strong>Sua localização</strong>, se você tocar em “usar minha localização”, serve só para achar a sua cidade de origem: o ponto (arredondado) vai ao serviço de endereços do OpenStreetMap (Nominatim), que responde o município. Não guardamos.
          </li>
          <li>
            <strong>Preferências do Personalizar</strong> (comida, horários, o que evitar) ficam neste navegador por 3 horas depois da última mudança, para não se perderem se você voltar às perguntas.
          </li>
          <li>Tema claro ou escuro, o aviso de idioma e o código do aparelho da contagem de uso (veja abaixo) também ficam no navegador.</li>
        </ul>
        <p>Para apagar tudo, use “Remover” em Minhas viagens ou limpe os dados do site no seu navegador.</p>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Contagem anônima de uso</h2>
        <p>
          Para saber se o site ajuda, contamos por dia quantas vezes cada etapa acontece: abrir o formulário, chegar a cada pergunta, ver as sugestões, escolher uma, ver um roteiro, baixar o PDF, compartilhar e abrir um link de
          reserva. Cada contagem guarda só a data, a etapa, o destino e de onde a visita veio (por exemplo, um link de vídeo, do PDF ou de uma busca). Não guardamos IP,
          navegador, cookie nem nada que identifique você; não dá para saber quem fez o quê.
        </p>
        <p>
          <strong>Resumo de cada roteiro:</strong> quando um roteiro aparece na tela, guardamos um resumo dele com um código aleatório que vale só para aquela aba: a data,
          a hora e o minuto, o destino, os dias, o mês, quantos adultos e quantas crianças (sem idades), a categoria, a ocasião, a faixa de orçamento, o estado de origem e
          se o roteiro foi baixado em PDF, compartilhado, salvo, levou a um link de reserva ou recebeu nota. Não guardamos a marca &ldquo;Gestante&rdquo;, idades,
          preferências de comida, IP, navegador nem seu nome. O resumo é apagado depois de 12 meses.
        </p>
        <p>
          <strong>Código do aparelho:</strong> para contar pessoas, e não só roteiros (quem monta três roteiros conta uma vez), o navegador guarda um código aleatório
          que vai junto com o resumo do roteiro e com o aviso de cada etapa até o PDF (formulário aberto, cada pergunta, sugestões, escolha, PDF e compartilhamento:
          só o dia, a etapa, o código e quantos segundos se passaram desde o formulário), e é trocado sozinho a cada 30 dias. Ele não tem seu nome, IP ou contato,
          não é cookie, não vai para nenhum outro serviço e não entra no link curto nem na avaliação. Serve só para
          juntar o que veio do mesmo aparelho nas nossas contas e é apagado em 12 meses. Para apagar antes, limpe os dados do site no navegador. Também somamos por dia quantas vezes cada lugar
          apareceu em roteiros e em PDFs baixados, por até 13 meses, para saber quais lugares mais ajudam. Nos guias, contamos por dia quantas vezes cada guia foi aberto, lido até a metade e até o fim, e quantas vezes levou a montar um roteiro, por até 13 meses (nas páginas de cada cidade, só as aberturas e os cliques para montar um roteiro). Dos ingressos de atrações, somamos por dia os cliques de cada atração e a origem (roteiro, guia, Instagram), também por até 13 meses;
          o resumo do roteiro guarda também o último guia aberto naquela visita.
        </p>
        <p>
          <strong>Caminho no app:</strong> para achar onde a ferramenta confunde ou trava, guardamos com o mesmo código o caminho feito no app: as páginas abertas com as
          respostas do formulário e do quiz (sem a informação de gestante), o nome dos botões tocados, os dias do roteiro que apareceram na tela e os que foram lidos até o fim, se a página
          foi vista até o final, as trocas de lugar, o ingresso de atração tocado, o roteiro mostrado e de onde a visita veio (por exemplo, um link de vídeo ou uma busca). Nunca o que você digita, seu IP ou o modelo do aparelho. Esse caminho é apagado em 12 meses.
        </p>
        <p>
          <strong>Velocidade do site:</strong> para saber se as páginas abrem rápido no seu aparelho, medimos quanto tempo cada uma leva para aparecer e responder ao toque.
          Guardamos só a data, o tipo de página (por exemplo, &ldquo;guia&rdquo; ou &ldquo;roteiro&rdquo;), se é celular ou computador e uma faixa de tempo, somados por dia,
          por até 13 meses. Não guardamos o endereço exato da página nem nada que identifique você.
        </p>
        <p>
          <strong>Erros do site:</strong> quando algo quebra na página, guardamos a mensagem técnica do erro, já sem endereços e dados do seu roteiro, a data, o tipo de página e
          se é celular ou computador, somados por dia, por até 90 dias. Nada que identifique você.
        </p>
        <p>
          <strong>&ldquo;Este lugar fechou?&rdquo;:</strong> quando você avisa que um lugar fechou ou está com informação errada, guardamos só a data e a hora, o destino, o lugar e o
          tipo do aviso, somados por dia, por até 24 meses. Nada sai do roteiro sozinho: conferimos antes.
        </p>
        <p>
          <strong>Link curto do PDF:</strong> ao baixar o PDF ou compartilhar, guardamos o endereço do roteiro (destino, dias, origem, idades das crianças, orçamento, as escolhas e o nome do hotel, se você informou) para o
          QR code e o link curto funcionarem. Ele não tem nome, e-mail, dado de reserva nem a marca “Gestante” (com ela, o PDF usa o endereço completo), e é apagado depois de 12 meses sem uso (se estiver ligado a uma avaliação, fica o mesmo prazo dela, até 24 meses).
        </p>
        <p>
          <strong>&ldquo;Esse roteiro ajudou?&rdquo;:</strong> guardamos a nota, o comentário (se você escrever), a data e a hora, o destino, os dias e o link curto do roteiro avaliado,
          para entender o que funcionou. Não pedimos nome nem e-mail. O comentário só aparece no site se você marcar que pode, sempre sem nome e depois de revisado por nós.
          Tudo é apagado em até 24 meses; para apagar antes, escreva para o e-mail de contato com a data e o texto.
        </p>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Cadastro de negócios</h2>
        <p>
          Quem cadastra um negócio em <Link href="/cadastre-seu-negocio">Cadastre seu negócio</Link> informa o próprio nome e e-mail. É o único dado pessoal
          que guardamos, só com a autorização marcada no formulário, e serve apenas para falarmos sobre aquele cadastro: nunca aparece no site. Quando o contato é um e-mail, ele passa pelo Resend,
          o serviço que envia dois avisos (que o cadastro chegou e que o negócio entrou no app), e não vai para mais ninguém. Para barrar robôs, o envio passa pelo Turnstile, da Cloudflare, que confere sinais do navegador naquele momento; não guardamos nada dessa verificação. O nome e o
          contato são apagados quando o cadastro é recusado e, em qualquer caso, em até 12 meses. Os dados do negócio (nome, endereço, horários, o que oferece) podem ser
          publicados no roteiro depois de conferidos. De uma casa ou apartamento de temporada, o site mostra só o bairro, nunca o endereço completo. As fotos que uma
          hospedagem envia (sem pessoas, com a declaração de que são dela) ficam guardadas sem os dados de localização do celular, podem ser publicadas junto com o cadastro
          e são apagadas quando ele é recusado. Para corrigir ou apagar antes, escreva para <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        </p>
      </section>

      {/* Only once the WhatsApp button exists (WHATSAPP_NUMBER). When it goes live, update REVIEWED.privacidade. */}
      {WHATSAPP_NUMBER && (
        <section className={s.contentText}>
          <h2 className={s.contentH2}>Conversa pelo WhatsApp</h2>
          <p>
            O botão &ldquo;Fale com a gente&rdquo; só abre o WhatsApp com uma mensagem pronta: o site não guarda nem envia nada sobre você. Se você mandar a mensagem, recebemos
            seu número e o que escrever, como em qualquer conversa, e usamos só para responder. Nada disso entra no site ou no banco de dados do Roteiro SC. Para apagar a
            conversa do nosso lado, peça na própria conversa ou pelo e-mail <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
          </p>
        </section>
      )}

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Serviços de terceiros em algumas telas</h2>
        <ul className={s.contentTips}>
          <li>
            <strong>Ditado por voz:</strong> o reconhecimento de fala é do seu navegador. O áudio vai para o serviço dele (Google ou Apple), e a tela avisa antes.
          </li>
          <li>
            <strong>Mapa:</strong> os desenhos do mapa vêm do OpenFreeMap, e as fotos, do Wikimedia Commons. Como em qualquer site, esses serviços recebem o endereço IP
            de quem carrega a imagem.
          </li>
          <li>
            <strong>Previsão do tempo:</strong> nosso servidor consulta o MET Norway e o INMET com a coordenada do destino, não a sua.
          </li>
          <li>
            <strong>Links de busca</strong> (passagens, hospedagem, mapas, avaliações) abrem o site de terceiros, que tem a própria política de privacidade.
          </li>
          <li>
            <strong>Hospedagem do site:</strong> a Cloudflare processa as requisições para entregar as páginas. Se passarmos a medir visitas, será com uma ferramenta sem
            cookies e sem identificar você.
          </li>
        </ul>
      </section>

      <section className={s.contentText}>
        <h2 className={s.contentH2}>Seus direitos</h2>
        <p>
          Pela LGPD, você pode pedir informação sobre seus dados, correção ou exclusão. Como quase tudo fica no seu aparelho, normalmente não há nada nosso a apagar, mas
          responderemos qualquer pedido pelo e-mail <a href={`mailto:${SITE.email}`}>{SITE.email}</a>, que é o canal de contato sobre dados pessoais.
        </p>
        <p className={`${s.small} ${s.muted}`}>
          Veja também os <Link href="/termos">Termos de uso</Link> e a página <Link href="/sobre">Sobre</Link>.
        </p>
      </section>
    </article>
  );
}
