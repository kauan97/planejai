# Desenho: gravar dados no D1 (link curto, "fechou?", "ajudou?")

Proposta de 06/12/2026, depois de o tech lead pedir QR code com link curto no PDF e de perguntar se vale usar o D1 para tudo o que fizer sentido. **Aprovado em 06/12/2026.** Itens 1 ("fechou?") e 2 (link curto + QR + Maps no PDF) feitos em 06/12/2026; o item 3 é o próximo.

## Princípios

- **D1 grátis** (5 GB, 100 mil gravações por dia), no mesmo banco `roteirosc` do funil. Sem serviço novo e sem custo.
- **Nada de dado pessoal.** Não há nome, e-mail, IP nem identificador do aparelho. O que a pessoa digitou no "Conte sua viagem" e os dados de reserva ("Já tenho reserva") nunca vão para o servidor.
- **Cada tabela tem prazo de validade** e uma linha na página de privacidade.
- **O site nunca quebra por causa do D1.** Se a gravação falhar, a tela segue com o que já tem (link longo, sem confirmação).
- **Rotas de API** no padrão de `/api/evento`: aceitam só o nosso domínio, têm limite por origem e usam Zod no servidor.

## 1. Link curto do roteiro (`/r/<código>`)

- **Uso:** QR code no PDF e o botão "Compartilhar". Antes de imprimir ou compartilhar, a tela pede um código curto.
- **Tabela `short_links`:**
  - `code`: 7 caracteres base62, aleatório;
  - `query`: a query do roteiro, a mesma do link longo (`destino`, `dias`, `fixo`…), até 2 KB;
  - `created_at`;
  - `last_used_at`;
  - `hits`.
- **Rotas:**
  - `POST /api/link` recebe a query, valida com o schema da viagem (`parseTrip`) e devolve o código. A mesma query devolve o mesmo código (hash como chave), o que evita duplicar.
  - `GET /r/<código>` faz 302 para `/roteiro?<query>&via=qr` e soma 1 em `hits`.
- **Prazo:** apagar o que não foi usado há 12 meses (Cron Trigger mensal, grátis).
- **SEO:** `/r/*` fica fora do sitemap e redireciona com `noindex`. Nenhuma página indexável aponta para ele.
- **LGPD:** a query tem origem (município), idades das crianças, orçamento e mês, mas nada que identifique a pessoa. Mesmo assim, entra na página de privacidade: "guardamos o link do roteiro compartilhado por 12 meses".
- **PDF:**
  - o QR é gerado no navegador por um gerador próprio pequeno ou por uma biblioteca de ~5 KB, carregada só ao clicar em "Baixar PDF";
  - ao lado do QR, o texto `roteirosc.com.br/r/abc1234`;
  - sem rede, o PDF sai com o link longo clicável e sem QR.

## 2. "Este lugar fechou?" (reporte anônimo)

- **Uso:** item no menu ⋯ de cada parada, "Este lugar fechou ou está errado?". Abre duas opções de um toque: "Fechou" e "Informação errada".
- **Tabela `place_reports`:**
  - `day`, `destino`, `place_id`, `kind` (`closed` ou `wrong`), `count`;
  - é um upsert por dia, igual ao funil, sem texto livre;
  - `last_at` (migração 0033, 27/12/2026): instante UTC do último aviso do dia, só para o `/admin` mostrar hora e minuto. Vazio nos avisos antigos.
- **Uso interno:**
  - `npm run metrics -- --reports` lista os lugares com 3 ou mais reportes;
  - quem decide é o tech lead, que grava em `closed-overrides.json` com a fonte;
  - nada sai do roteiro sozinho.
- **Prazo:** 24 meses.

## 3. "Esse roteiro ajudou?" (nota + depoimento opcional)

- **Uso:** no fim do roteiro e por um link no PDF (`/avaliar?via=pdf`). A pessoa dá uma nota de 1 a 5 e pode escrever um texto curto opcional, de até 280 caracteres.
- **Tabela `feedback`:**
  - `id`, `created_at` (instante UTC desde 27/12/2026; antes, só o dia), `destino`, `dias`, `nota`;
  - `texto` (nulo se a pessoa não escrever);
  - `publicavel` (caixa marcada pela pessoa: "pode mostrar meu comentário, sem meu nome");
  - `aprovado` (moderação manual);
  - `link_code`: o código do link curto do roteiro avaliado (pedido do tech lead em 06/12/2026, para associar o feedback ao que a pessoa viu). Ao enviar a nota, a tela pede o código em `/api/link` (o mesmo do PDF; quem chega por `/avaliar?via=pdf&r=<código>` já traz o código do QR). Link citado por um feedback não é apagado pela limpeza de 12 meses: segue o prazo do feedback (24 meses).
- **Depoimentos na home:** só os textos com `publicavel` e `aprovado`, com cidade e dias da viagem, sem nome.
  - Nunca entram nos dados estruturados de avaliação (`Review`/`AggregateRating`), porque o Google não aceita avaliação que o site faz de si mesmo.
  - Só entram depois de haver 5 ou mais depoimentos aprovados.
- **Proteção:** limite por origem e um campo invisível contra robôs.
- **Prazo:** 24 meses. O texto pode ser apagado a pedido pelo e-mail de contato.

## 4. Core Web Vitals em campo (`/api/vitais`)

Feito em 16/12/2026 (desenho pré-aprovado pelo tech lead). Ainda local: a migration remota sai junto com o deploy.

- **Uso:** saber o LCP, o INP, o CLS e o TTFB no aparelho de quem usa, e não só no laboratório. O Google classifica pelos dados de campo, e o CrUX ainda não tem tráfego nosso.
- **No navegador:** `src/app/_root/Vitals.tsx`, no `RootDocument`, usa o `useReportWebVitals` do Next (o `web-vitals` que já vem nele, sem dependência nova; chunk de 4,3 KB gzip). Manda um beacon por métrica, sem navegação suave e sem aparelho interno. `VITALS_SAMPLE` reduz a amostra se a cota grátis apertar.
- **Tabela `vitals`:** `day`, `metric`, `page` (tipo: home, planejar, roteiro, destinos, hub, guia, outra), `device` (celular ou computador), `upto` (limite superior da faixa; 1e9 = acima da última) e `n`. O valor vira faixa e o caminho vira tipo no servidor (`vitals.ts`): não fica valor exato, URL nem nada da pessoa.
- **Leitura:** `npm run metrics` mostra o p75 e a % no "bom" do Google por tipo de página e aparelho, em 28 dias. As faixas incluem os limites do Google e as nossas metas (LCP 2000, CLS 0,05).
- **Prazo:** 13 meses.

## 5. Jornada por pessoa (`/api/jornada`, 24/12/2026)

- **Pedido do tech lead:** ver no `/admin/jornada` o passo a passo de cada pessoa (respostas, toques, dias vistos, PDF, mapa, trocas "X por Y", roteiro inicial e final).
- **Tabela `journey_events`** (migração 0024): código do aparelho (30 dias), aba, id do evento, roteiro, hora, tipo (`pagina`, `clique`, `dia`, `troca`, `edicao`, `roteiro`, `marco` e, desde 31/12/2026, `leu`, `fim` e `ingresso`), página, detalhe, a query da URL e, no `roteiro`, os dias com os nomes dos lugares. Apagada em **12 meses** (31/12/2026, decisão do tech lead; antes, 30 dias; `JOURNEY_PRUNE`, 2% dos envios).
- **Nunca:** `gest` (tirado no navegador e de novo no servidor), texto digitado (o clique guarda só o rótulo visível de botão, link ou summary; campo de texto nunca), IP, user-agent. `?interno=1` e `via=negocio` não gravam.
- **Envio:** fila no navegador espelhada no `sessionStorage`, um beacon a cada 8 s e ao esconder a página. Na saída o lote também fica na aba e a página seguinte reenvia; o índice único `(tab, eid)` ignora a cópia. Teto de 400 eventos por aba e 60 por beacon.
- **Leitura do roteiro** (`_ui/day-read.ts`, 31/12/2026): `dia` quando o dia cruza o meio da tela; `leu` quando o fim do dia fica 1 s visível e já se passaram 3 s desde que o dia apareceu; `fim` com 1 s no fim da página; `ingresso` com o nome da atração no toque do botão. Cada um uma vez por roteiro.
- **Origem** (`withChannel` em `_ui/journey.ts`, 31/12/2026): a query gravada leva o `via` da aba (instagram, google...), só o nome do canal. Serve para saber de onde veio quem não chegou ao roteiro.
- **Admin:** a tela está em [desenho-painel-admin.md](desenho-painel-admin.md), "Tela de Jornadas refeita".

## 6. Erros no navegador (`/api/erro`, 31/12/2026)

- **Para quê:** saber que algo quebrou na tela de quem visita. O Worker não vê: o roteiro é montado no navegador.
- **De onde vem:** script inline (`src/app/_root/error-script.ts`), antes do React, para pegar também o arquivo que não carregou; e as telas de erro (`ErrorScreen.tsx`, `global-error.tsx`), porque o React não repassa ao navegador o que elas seguram. No máximo 5 por página, cada um uma vez. Aparelho interno e extensões não contam.
- **O que grava:** `site_errors` (migração 0035): dia, tipo de tela, celular ou computador, tipo do erro, mensagem limpa e contagem.
- **Limpeza da mensagem** (`cleanMessage`): saem endereços, e-mails, números longos, trechos de JSON e texto entre aspas que não seja nome de código. Qualquer menção a gestação apaga a mensagem inteira, no navegador e de novo no servidor.
- **Teto e prazo:** 1.000 erros por dia somados (na própria instrução SQL), mais o limite por conexão; apagado em 90 dias.
- **Leitura:** Métricas, cartão "Erros no navegador" (`src/admin/site-errors.ts`).

## Ordem sugerida

1. **"Fechou?"**: o menor esforço, e fecha o ciclo do feedback sobre atrações fechadas.
2. **Link curto + QR no PDF**, junto com o link do Maps em cada parada.
3. **"Ajudou?"**, com a página de privacidade atualizada antes de ir ao ar.

## Arquivos

- `migrations/0003_short_links.sql`, `0004_place_reports.sql`, `0005_feedback.sql`.
- `src/app/api/link/route.ts`, `src/app/r/[code]/route.ts`, `src/app/api/reporte/route.ts`, `src/app/api/avaliacao/route.ts`, cada um com a lógica pura num arquivo `.ts` testável, como em `event.ts`.
- `ItineraryView.tsx`: no menu ⋯, o item "fechou?"; no fim do roteiro, o "ajudou?"; e o QR no layout do PDF.
- `privacidade/page.tsx`: as três linhas.
- `scripts/metrics`: reportes e notas.
