# Bugs do celular (09/12/2026), culinária e QA de layout que barra quebras

> **Executado em 10/12/2026** (ver `docs/CONTEXTO.md`, entrada de 10/12). Fica para depois: preencher a tag `cuisine` (derivar pelo nome ou nos rascunhos) e os pontos que os revisores deixaram em aberto.

## Como retomar em outra sessão
Abra o Claude Code na pasta do projeto e diga: "Leia docs/plano-bugs-celular-2026-12-09.md e execute o plano".

**Estado em 09/12/2026, tudo local, sem commit:**
- **Fila de guias:** um por dia útil, cidades novas primeiro. As datas já estão gravadas no `publicadoEm` dos JSON.
  - Garopaba de 10 a 16/12, com o hub em 16/12;
  - BC verão com crianças 17/12 e Bombinhas 3 dias 18/12;
  - Blumenau de 21 a 25/12, com o hub em 25/12;
  - Urubici 28/12, Floripa saindo de POA 29/12 e de SP 30/12.
- **Cadência** (`src/app/seo.test.ts`): 3 por semana, salvo o lote de lançamento de até 5 guias de uma cidade nova.
- **Hubs:** entram sozinhos (`ALL_CITY_HUBS`/`CITY_HUBS`).
- **Teste novo** (`content.test.ts`): um guia não pode linkar guia futuro.
- **Deploy diário:** `.github/workflows/publicar-guias.yml` foi criado. Para ligar, falta o push para a `main` (só com pedido do tech lead) e os secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`. Sem isso, os guias de 10/12 dependem de um `npm run deploy` manual nesse dia, seguido de `npm run seo:snapshot`.
- **Dados de Blumenau já corrigidos:**
  - `experiences.json`: Bierland removida; Alles Blau e Eisenbahn com `visit: null` e fontes novas;
  - aviso `museu-da-agua-confirmar` em `notices.ts`;
  - `data:runtime` regerado;
  - teste da cervejaria passou a usar Floripa (`experiences.test.ts`).
- **Documentação já atualizada:** CLAUDE.md, `docs/CONTEXTO.md` (entrada de 09/12) e `docs/licoes-por-cidade.md`.
- **Guias de Garopaba:** os links para guias futuros já saíram.
- **Guias de Blumenau:** faltam os 4 links futuros e os fatos (item 0 abaixo). O plano detalhado do copywriter está em `docs/plano-copywriter-blumenau-2026-12-09.md`.
- **Último estado dos testes:** passando, exceto o teste "links follow" (só os links de Blumenau). Rodar `npm test` ao retomar.
- **Decisões do tech lead nesta sessão:**
  - culinária entra agora e o preenchimento offline vem em seguida;
  - "evitar" entra com o aviso "confira o cardápio";
  - "Por que aqui?" em texto corrido.

## Contexto
O tech lead testou no iPhone (modo escuro) e trouxe 7 pontos. Pediu que os agentes revisassem e que a QA automática passe a barrar esse tipo de quebra. `ux-critic` e `product-critic` concordam com todos os pontos. Divergem só em "Por que aqui?": UX quer texto corrido, como o tech lead sugeriu; produto quer manter a lista. Sigo o tech lead. O mapeamento do código achou a causa de cada ponto.

Também pendente desta sessão: o copywriter parou no meio, travado pelo modo de plano. Os links de Garopaba já saíram; faltam os links e os fatos de Blumenau.

## 0. Retomar o copywriter (guias de Blumenau)
- Pedir que aplique o plano dele (`docs/plano-copywriter-blumenau-2026-12-09.md`):
  - tirar os 4 links que apontam para guias de datas futuras;
  - aplicar as correções de fatos.
- Com as fontes que ele achou, **manter**, citando a fonte:
  - Museu da Cerveja na praça Hercílio Luz, com vista do rio (NSC ?p=7886261);
  - desfile gratuito da Oktoberfest na Rua XV (NSC ?p=8005974).
- Tirar a fonte com rótulo errado (?p=7861162) de o-que-fazer.
- Depois, `travel-critic` só nos trechos alterados. Rodar `npx vitest run src/content src/app/seo.test.ts`.

## 1. Rodapé "Montar meu roteiro" (bug)
- **Causa:**
  - `/planejar` sem query cai no padrão `destino: "florianopolis"` (`params.ts:29`, `query.ts:8`);
  - a rolagem da página de origem é mantida (o rodapé é clicado no fim da página e o card "Quando" fica no meio).
- **Correção:**
  - o link do rodapé (pt e es) vai para `/planejar?destino=auto` ("Me recomende", que os dois revisores recomendaram);
  - `PlanejarClient` faz `scrollTo(0,0)` ao montar, quando não há `passo` nem hash.
- O CTA da home com texto vazio (`TellTrip.tsx:66`) fica igual: a home já mostra o planejador.

## 2. Rodapé "Conte sua viagem" (bug)
- **Causa:** o `HashGlide` só está montado em `(conteudo)/layout.tsx`, e o `TellTrip` não trata hash.
- **Correção em `TellTrip.tsx`:**
  - no mount e no `hashchange`, com `#conte`: `scrollIntoView({block:"start", behavior: reduced ? "auto" : "smooth"})` e depois `textarea.focus({preventScroll:true})`. Seguir o padrão de `Planner.tsx:261-287` (`DATES_ANCHOR`).
- **Correção no link do rodapé:** `onClick`. Se já estiver em `/`, rola e foca no próprio clique; é o gesto do usuário que deixa o iOS abrir o teclado.
- **Margem:** `scroll-margin-top` já existe (`.tell`, 96px).

## 3. Prévia dos dias recolhidos no celular
- **Hoje:** `.dayCollapsed` esconde a `.timeline` e mostra `.dayPreview`, só com os nomes das paradas (`ItineraryView.tsx:1834-1856`, `prototipo.module.css:8007-8077`).
- **Novo:** a timeline fica visível, cortada depois da 1ª parada mais o começo da 2ª.
  - Degradê com o token da superfície do card (claro e escuro) e o botão "Ver dia completo", com `aria-expanded`/`aria-controls` e 44px.
  - Tocar no degradê também abre.
  - Paradas cortadas ficam com `inert` enquanto o dia está recolhido.
  - Ao recolher, rola para o topo do dia.
  - Tudo dentro de `@media screen and (max-width:759px)`, então o PDF continua completo.
- O botão global "Abrir todos os dias" fica, mais discreto. A troca e o "Ver no roteiro" já abrem o dia (`:1075-1112`), e isso se mantém.
- **Textos novos** nos dois dicionários (`src/i18n/ui/pt.ts` e `es.ts`).

## 4. Conector entre paradas ("~3 h livres · ~5 min · 4,3 km")
- **Causa:**
  - `margin:-12px` puxa a linha para dentro da parada de cima, e o texto fica na coluna do conteúdo da parada de baixo;
  - abaixo de 600px, a coluna de horário da parada passa a ter 44px e o conector continua com 64px, então o trilho fica desalinhado (`prototipo.module.css:1436-1483`, `:3235-3254`).
- **Correção:**
  - conector com altura própria e espaço simétrico, sem margem negativa;
  - mesma grade da parada no celular, com o trilho pontilhado alinhado aos pontos;
  - texto em pílulas pequenas no trilho, separadas: "⌛ ~3 h livres" e "🚗 ~5 min · 4,3 km";
  - contraste ≥ 4,5:1 no escuro.

## 5. "Por que aqui?" em texto corrido
- Em `StopView` (`ItineraryView.tsx:3926-3938`), os motivos de `moreWhy` viram um parágrafo, unidos por ". ", sem ponto duplo.
- Avisos (`notes`, horário) continuam em lista com ícone.
- "Cozinha: regional" vira "Cozinha regional" (template em `text/pt.ts` e `text/es.ts`, chave do motivo de cozinha).

## 6. Barra do roteiro: "Ajuda" quebrando sozinho
- **Causa:** Personalizar (com o número 10) + Desfazer + Ajuda dá ~369px, para 358px úteis num celular de 390px. Com `flex-wrap: wrap` e `margin-left: auto`, o "Ajuda" cai sozinho.
- **Correção:**
  - `.tripToolbar` com `flex-wrap: nowrap`;
  - abaixo de 480px, "Ajuda" vira só ícone (44×44, com o `aria-label` que já existe) e o espaço entre itens diminui;
  - `aria-label` no número do Personalizar ("10 ajustes escolhidos").

## 7. Preferência de culinária (decidido: lançar e preencher, com "evitar")
- **URL:** `cozinha` (gosta) e `semcozinha` (evitar), em csv com valores fixos:
  - `japanese`, `pizza_pasta`, `steak_house`, `burger`, `seafood` (vegetariano continua em `restricoes`);
  - schema em `params.ts` e `trip.ts`, com teste de paridade e codificação em `query.ts`;
  - não é dado sensível: vai normalmente no link curto e no evento.
- **Motor** (`restaurantScore`, `engine.ts:921-944`):
  - +5 quando a cozinha bate, usando `CUISINE_ALIAS`/`cuisineFamily`, no máximo 1 refeição por dia e no máximo metade das refeições da viagem (o jantar primeiro);
  - −6 para a cozinha evitada;
  - nunca puxa restaurante além dos raios de hoje (6 km e 15 km);
  - a cozinha pedida explicitamente ganha do `signatureCuisine` naquela refeição.
- **Motivos e avisos:**
  - "Vocês pediram japonês" no "Por que aqui?";
  - sem a cozinha perto: nota "Não achamos japonês perto daqui; escolhemos o melhor próximo";
  - com "evitar": aviso fixo "Confira o cardápio: nem todo restaurante informa o que serve" (nunca garantia).
- **Personalizar** (`tuneQuiz`, `quiz.ts:423`): pergunta nova "O que vocês gostam de comer?".
  - Chips de seleção múltipla, até 3, e uma linha "Evitar".
  - Só aparecem cozinhas com pelo menos 3 restaurantes na cidade (contagem no `data:runtime`, publicada no manifesto como `RUNTIME_CUISINES`).
- **"Conte sua viagem"** (`understand.ts`):
  - entende "amamos sushi/japonês", "pizza", "churrascaria", "hambúrguer" e "sem frutos do mar" / "não comemos camarão";
  - mostra o resultado no cartão "Entendi";
  - novas frases nas personas (`__fixtures__/personas.json` não muda; casos novos em `understand.test.ts`).
- **Preenchimento offline** (depois do código, em lotes):
  - agentes preenchem `cuisine` nos rascunhos (`PlaceDraft`) dos restaurantes mais usados pelo motor em cada cidade, só com fonte (nome, site, Foursquare ou Overture);
  - `travel-critic` revisa, `data:enrich:apply`, `data:runtime`;
  - medir a cobertura antes e depois.
- **Textos novos** em pt e es; `i18n.test.ts` garante.

## 8. QA de layout que barra essas quebras (`scripts/qa/layout.mjs`)
- **Checagem nova "controle órfão":**
  - em contêiner flex com wrap e 2+ controles, agrupar os filhos por linha;
  - falha se a última linha tem 1 controle e a anterior 2+;
  - exceção só com `data-qa-wrap="ok"`.
- **Checagem nova "rótulo quebrado":** botão, link-botão ou chip com altura maior que 1,6× o `line-height` e texto em 2+ linhas.
- **Checagem nova "conector":** em elementos com `data-qa-link` (o conector entre paradas), o espaço acima e o espaço abaixo diferem no máximo 4px, e o trilho está alinhado (±2px) aos pontos das paradas.
- **Estados novos na matriz:**
  - roteiro depois de uma troca (com "Desfazer" e Personalizar com 2 dígitos);
  - Dia 2 recolhido com prévia e depois expandido;
  - tudo também em `colorScheme: "dark"`;
  - viewport 375×660 (Safari com a barra aberta).
- **Prévia:** nenhum focável visível dentro da parte cortada (`inert`), e o botão "Ver dia completo" dentro da tela.
- **`journey.mjs`:**
  - "Montar meu roteiro" do rodapé abre o formulário no topo com "Me recomende";
  - "Conte sua viagem" do rodapé foca o textarea (`document.activeElement`), da home e de um guia;
  - culinária: escolher "Japonês" no Personalizar muda um jantar ou mostra o aviso.
- **Prova:** as checagens novas precisam falhar no código de hoje (rodar antes da correção) e passar depois.
- Registrar na regra do CLAUDE.md (`qa:layout`) que as checagens incluem controle órfão, rótulo quebrado, conector e modo escuro.

## Ordem
0 (em paralelo, pelo copywriter) → 8 (checagens novas, vendo falhar) → 6 → 4 → 1 → 2 → 3 → 5 → 7 (código) → 7 (preenchimento offline) → revisão.

## Verificação
- `npm test`, `npm run typecheck`, `npm run data:validate`, `npm run -s eval:personas` (zero erros).
- `npm run qa:layout` com zero problemas, incluindo as checagens e os estados novos. `npm run qa:journey` com o dev rodando.
- Testes novos:
  - motor: cozinha preferida em no máximo 1 refeição por dia; cozinha evitada nunca escolhida quando há alternativa no raio; aviso quando não há perto;
  - `understand.test.ts`: frases de culinária;
  - paridade `parseTrip`/`decodeTrip` com `cozinha`/`semcozinha`.
- `ux-critic` e `product-critic` sobre os prints do celular (claro e escuro), com iteração no que levantarem; `travel-critic` no lote de `cuisine`.
- Atualizar `docs/CONTEXTO.md` e `CLAUDE.md` (culinária, regras da QA) e `docs/licoes-por-cidade.md` (cobertura de cozinha por cidade).
- Sem commit nem deploy sem pedido. O deploy diário dos guias só liga depois do push da fila e dos secrets.
