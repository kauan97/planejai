# Roteiro SC: contexto do projeto

O Claude Code carrega este arquivo sozinho em toda sessão aberta nesta pasta. Atualizado em 08/12/2026.

**Fonte de verdade:** [especificacao-planejador-viagens.md](especificacao-planejador-viagens.md). Este arquivo resume a especificação e registra o que mudou depois dela. Se um pedido contradisser a especificação, aponte a contradição antes de seguir.

## Como trabalhar comigo

Vem do [prompt-mestre.md](prompt-mestre.md).

- Sou tech lead, programo há 10 anos e moro em Florianópolis. Fale como par técnico: direto, sem explicar o básico, questionando decisões que não fizerem sentido.
- Antes de escrever código de um módulo novo, proponha o desenho (modelo de dados, contratos, arquivos) e espere meu ok.
- Entregue código completo e testável, com testes, tipagem estrita e sem TODOs escondidos.
- Com mais de um caminho razoável, mostre as opções com trade-offs em poucas linhas e recomende uma.
- Se faltar informação, pergunte, no máximo 3 perguntas por vez.
- Código e nomes técnicos em inglês. Textos de interface e conversa em português.
- **Documentação viva:** [docs/CONTEXTO.md](docs/CONTEXTO.md) guarda o histórico de decisões, o estado atual e as pendências, com detalhe suficiente para retomar em outra sessão ou em outro PC. Atualize-o a cada entrega relevante (histórico datado e seções afetadas).
- **Progresso por segmento (13/12/2026):** [docs/progresso.md](docs/progresso.md) guarda a porcentagem de cada segmento, com critérios e histórico. A cada entrega relevante, atualize os critérios que mudaram, com a evidência, e diga ao tech lead o que subiu ou desceu.
- **Custo do roteiro (04/12/2026):** `itineraryCosts` (engine.ts) soma as paradas do roteiro na tela (passeios pela faixa de cada parada, refeições pelo restaurante, "a confirmar" sem valor); chegada, hospedagem e locomoção vêm da versão. Cartões das sugestões usam o mesmo cálculo. `costsFor` segue só para categoria, piso e `budgetPlan`.
- **Reputação (13/12/2026):** o motor dá preferência a lugar conferido (`reputation.json`: `ok` soma pontos, `avoid` só à mão, sem evidência continua com pontuação menor). Nunca guardar nem mostrar nota de terceiros (Google, Tripadvisor), só a nossa decisão com fonte e data. Cidade nova passa pela mesma conferência. Números em [docs/desenho-reputacao.md](docs/desenho-reputacao.md).
- **Na dúvida, remover (14/12/2026):** lugar com fontes divergentes (horário, qualidade, aberto ou fechado) vira `avoid` na reputação, sem pesquisa a fundo; um restaurante a menos não estraga a reputação.
- **Passeios pagos (14/12/2026):** `data/<destino>/tours.json`; só entram por "Incluir" ou pela oferta do Resumo. Entre dois à mesma distância, vence o que dá para reservar online; o motor nunca sabe da comissão. Ver [docs/desenho-passeios-pagos.md](docs/desenho-passeios-pagos.md). Desde 14/12/2026, programa com mais de 4 h ocupa um dia inteiro do meio da viagem (caminho do dia de parque), e `covers` tira dos outros dias o que ele visita.
- **Revisão automática (30/11/2026):** depois de toda entrega maior (tela ou fluxo novo, mudança visual relevante, regra nova no motor, dados novos), rode a skill `/revisao` sem esperar pedido: testes, typecheck, dados, `eval:personas`, `qa:journey` (jornada no Chrome headless, com prints) e os revisores pertinentes. Corrija o que for claro e traga o resto filtrado. Em mudança pequena, só testes e typecheck. **Desde 07/12/2026 (pedido do tech lead):** toda feature ou ajuste, inclusive os futuros, passa pela revisão dos agentes pertinentes **sobre o resultado implementado** (prints, PDF, jornada real), não só sobre o plano; itere no que levantarem antes de entregar.
- **Revisores:** `product-critic` (produto), `ux-critic` (UX/UI), `travel-critic` (viagens em SC: logística, temporada, horários, perfil), `seo-critic` (SEO técnico, conteúdo e busca de viagem no Brasil, criado em 09/11/2026) `marketing-strategist` (crescimento com orçamento perto de zero, canais e calendário, criado em 30/11/2026) e `social-strategist` (alcance e seguidores no Instagram, TikTok e Shorts para a conta sem rosto: pilares, ganchos, calendário, perfil, colabs, Insights e o giro Instagram ↔ guias e ferramenta; criado em 15/12/2026), em `.claude/agents/`.
- **Comercial (03/12/2026):** `revenue-strategist` pesquisa e sequencia formas de receita (afiliados de viagem no Brasil, pousadas parceiras, anúncios), conferindo termos reais. Só pesquisa e planeja. O plano vigente está em [docs/plano-monetizacao.md](docs/plano-monetizacao.md).
- **Copywriter (01/12/2026):** `copywriter` escreve e revisa os guias (SEO, tráfego orgânico, cidades de SC). É o único agente que edita, e só `content/**/*.json`; fato alterado por ele passa pelo `travel-critic`. Usar em guia novo e revisão de títulos e textos.
- **Cidade nova (04/12/2026):** sempre que uma cidade entrar (ou o tech lead falar em escalar), lembre e siga [docs/checklist-nova-cidade.md](docs/checklist-nova-cidade.md): configuração, dados, aluguel de carro (QEEQ/Rentcars por aeroporto), guias, espanhol e validação.
- **Lições por cidade (05/12/2026):** todo bug ou aprendizado achado numa cidade vira linha em [docs/licoes-por-cidade.md](docs/licoes-por-cidade.md) e é conferido nas outras cidades e em toda cidade nova.
- **Baladas e vinícolas (06/12/2026):** curadas em `experiences.json` (`nightclub`, `winery`, `months` para casa de temporada, `fsq_id` para casa só no Foursquare). Balada só para quem pediu "Balada", uma por viagem, à noite; vinícola é a degustação da viagem para adultos na serra e em viagem romântica. Nota de balada nunca afirma idade mínima sem fonte.
- **Ajuste fino pelo uso (06/12/2026):** com o feedback e os reportes de erro no ar, as lacunas de dados e curadoria são resolvidas pelo Claude e depois ajustadas pelo que os usuários reportarem, sem esperar revisão do tech lead.
- **Dia mais leve (06/12/2026):** quase toda viagem longa ganha um dia mais calmo no meio já na primeira montagem (`lightDays` em `engine.ts`), com selo e "Prefiro um dia cheio" num toque.
- **Cervejaria e vinícola (13/12/2026):** cervejaria só entra quando pedida em "Incluir"; vinícola também em viagem romântica e, na serra, para quem gosta de gastronomia. "Trocar" numa degustação oferece sorveteria, café ou passeio antes de outra igual; `evitar=alcohol` tira as duas da viagem.
- **Último dia de carro (13/12/2026):** volta de 5 h ou mais pede um programa curto a até 4 km da hospedagem e almoço cedo.
- **D1 (06/12/2026):** o tech lead liberou usar o D1 para o que fizer sentido (link curto, reportes, avaliações), sem dado pessoal e com prazo de validade; desenho em `docs/desenho-d1-gravacao.md`.
- **Entrevista de 07/12/2026 (plano aplicado; ver `docs/CONTEXTO.md`):**
  - **Estado novo na URL:** `meses` (janela de meses), `feriado`, `sol`, `gest` e `inclui`; desde 08/12/2026 também `ida` e `volta` (período de saída e volta, "unknown" = Me recomende; `chega`/`parte` da reserva sempre ganham).
  - **Culinária (10/12/2026):** `cozinha` e `semcozinha` na URL, perguntadas no Personalizar (só cozinhas com 3+ lugares) e lidas no "Conte sua viagem"; no motor, um jantar por dia no máximo e metade das noites; o evitar sempre com "confira o cardápio" (a tag `cuisine` cobre 8–21% dos restaurantes, então nunca é garantia). Desde 10/12/2026 (3), a cozinha também é deduzida pelo nome no `data:runtime` (`cuisine-name.ts`, só palavras explícitas), e a cobertura foi para 23–38%.
  - **Gestante (`gest=1`):** é dado sensível. Nunca vai para o D1, `/api/evento` ou link curto. No motor, segue as regras de criança pequena, sem trilha nem degustação.
  - **Caixa de datas:** "janela + feriadão", com `candidatePeriods` em `dates.ts` e o clima mensal em `RUNTIME_CLIMATE`.
  - **"Incluir" no Personalizar:** só tipos com pelo menos 1 item curado em `experiences.json`.
  - **Feito também:** o orçamento no Personalizar, os dias 2+ recolhidos no celular (só CSS, o PDF sai completo), o tour de 1º acesso (`RoteiroTour.tsx`) e o checklist "Reservar sua viagem" (status no `localStorage`).
- **Simplicidade (30/11/2026):** o app tem que ser intuitivo para uma família no celular. Função nova entra escondida no toque (⋯, "Por que aqui?", acordeão), não como mais um bloco fixo na tela; o 1º dia do roteiro aparece na primeira tela do celular.
  - Quando usar: ao desenhar uma jornada ou um componente novo e depois de uma entrega visual relevante.
  - Quando não usar: em mudança pequena, porque cada revisão consome a cota do Claude Pro.
  - Eles só revisam e questionam, nunca editam. O que eles levantam chega para você filtrado, com minha opinião.

## O produto

Planejador de viagens web. O usuário informa quem vai (adultos, crianças com idade), quantos dias tem e, se quiser, destino, orçamento, tipo de viagem e categoria (Econômico, Conforto ou Luxo). Recebe um **roteiro dia a dia pronto para baixar em PDF**, saindo da localização atual dele, com transporte, hospedagem, locomoção, comida, lazer e orçamento.

- **Proposta:** "Diga quem vai, quantos dias e quanto quer gastar; a gente monta a viagem inteira saindo de onde você está."
- **Público inicial:** famílias e casais brasileiros de classe média, em feriados prolongados e férias de 3 a 10 dias.
- **Diferenciais:** começa pelo orçamento e pela origem; ônibus e carro valem tanto quanto voo; foco em famílias (custo por pessoa, crianças, pets); negócios locais pequenos; PDF bonito e offline sem cadastro; conhecimento local aplicado (vento × praia, trânsito da SC-401, temporada, balneabilidade do IMA, pôr do sol, plano B de chuva).
- **Objetivos, em ordem:** (1) o "momento mágico" de ver e baixar o roteiro; (2) alcance via SEO orgânico; (3) receita para negócios locais pequenos; (4) cobrir os próprios custos, sem precisar de lucro.

## Princípios inegociáveis

- **A IA nunca inventa preço, horário, disponibilidade, telefone, endereço ou negócio.** Esses dados vêm de APIs ou do nosso banco; a IA só organiza e redige. Sem fonte, mostre uma faixa marcada como estimativa.
- Todo preço mostra a fonte e a data da consulta.
- Sem conta obrigatória. Login sem senha (link mágico ou Google), oferecido só quando o usuário clica numa função de conta.
- Toda página pública é renderizada no servidor e indexável.
- Negócio local nunca paga para aparecer. Destaque pago, se existir, é marcado como anúncio.
- Mobile first, Core Web Vitals no verde, acessível.
- **Sem IA em tempo de execução.**
  - O roteiro sai do motor determinístico e do nosso banco.
  - A IA trabalha só offline, aqui no Claude Code e dentro da assinatura Claude Pro: afinidade, descrições, motivos e regras locais.
  - O que ela gera é revisado e validado pelo Zod antes de entrar no repo.
  - Custo por roteiro: zero.
- **Nenhuma ferramenta paga nova por enquanto.** Só planos gratuitos (Workers, D1, KV) e a assinatura que já existe. Sem API paga do Claude. Se algo exigir pagamento, avise antes.
- Ordem de preferência para qualquer dado: API gratuita ou dado aberto → afiliado com deep link → IA, só como último recurso.

## Stack

- Next.js (App Router) + TypeScript estrito, em **Cloudflare Workers com `@opennextjs/cloudflare`**. Não usar Pages nem `next-on-pages`, que está descontinuado.
- Fase 0: dados em JSON versionado no repo (`data/floripa/`), validados no CI. Até a Fase 3, esse JSON é a fonte da curadoria (revisão por diff).
- Fase 1:
  - **Cloudflare D1** (plano gratuito) como banco próprio de leitura do motor e das páginas, alimentado por seed a partir do JSON;
  - cache do Next (ISR), e KV só se precisar (Upstash saiu);
  - PDF gerado no navegador (`@react-pdf/renderer`).
- Fase 3: o D1 vira a fonte da verdade, quando o painel de negócios precisar gravar dados. Fase 4: Cron Triggers + Queues.
- **Zod é a fonte única da verdade:** os schemas geram os tipos, validam os JSON no CI e depois viram as tabelas do D1.
- Analytics: Cloudflare Web Analytics + Search Console.
- **Metas de performance:** LCP < 2,0 s em 4G, INP < 200 ms, CLS < 0,05, JS inicial < 100 KB nas páginas de SEO como objetivo (desde 02/12/2026, o critério que bloqueia é Core Web Vitals em campo), Lighthouse SEO = 100. O CI e o Lighthouse CI ficam para depois, mas as metas já valem.
- **SEO pesa em toda escolha técnica:** biblioteca, formato de dado, estrutura de rota e prática de código. Exemplos: slugs estáveis (renomear um lugar não muda a URL), HTML do servidor, pouco JS no cliente, imagens com dimensões fixas, dados únicos por página. Quando uma opção for pior para SEO, diga.

## Guardrail de SEO (03/12/2026, site indexado)

Pedido do tech lead: **antes de fazer algo que prejudique o SEO, pare, explique o risco e proponha o jeito seguro**. Só siga depois do ok, mesmo que o pedido seja direto. Isso vale para:
- **URL:** mudar ou remover a URL de uma página publicada. Exige 301 (`next.config.ts` ou `npm run data:rename`).
- **Title, H1 ou assunto:** mudar o de um guia ou hub já no ar. Só com motivo vindo do Search Console, uma vez a cada ~4 semanas por página.
- **Publicação:** passar do ritmo da fila. Desde 09/12/2026 (revisão do `seo-critic`): no máximo 3 guias por semana ISO, salvo o lote de lançamento de uma cidade sem guia (os 5 primeiros dela, uma cidade por semana, teto de 5 por semana). Os guias entram numa fila pela data `publicadoEm` em `src/content/pages.ts`, **um por dia útil, cidades novas primeiro** (pedido do tech lead em 09/12/2026). O hub entra sozinho no dia do 5º guia (`CITY_HUBS` segue a fila), e um guia só linka guias e hubs que já estarão no ar na data dele (teste em `content.test.ts`).
- **Desindexar sem querer:** desligar `SITE.indexable`, pôr `noindex` ou `Disallow` numa página pública, ou linkar `/r` ou telas da ferramenta a partir de páginas indexáveis.
- **Página rasa ou duplicada:** combinação sem conteúdo próprio, ou texto trocando só o nome da cidade.
- **Peso e Core Web Vitals:** subir muito o JS, o LCP ou o CLS das páginas públicas (fonte nova, imagem sem dimensão, script de terceiro no `<head>`).
- **Dados estruturados que não refletem a página:** `FAQPage` ou `Offer` com preço estimado.

**Testes que barram** (`src/app/seo.test.ts`):
- URL publicada que some;
- title que muda;
- semana fora da regra de cadência (3 por semana, ou o lote de lançamento de até 5);
- sitemap e robots fora da regra.

O registro do que está no ar fica em `src/app/seo-published.json`. **Depois de cada deploy, rode `npm run seo:snapshot`.**

**Deploy diário dos guias (09/12/2026, autorização permanente do tech lead só para isso):** `.github/workflows/publicar-guias.yml` roda de segunda a sexta, três vezes por manhã (4h17, 6h47 e 10h23, porque o GitHub atrasa). Só publica se houver guia vencido que ainda não está no ar (`scripts/guides-due.mjs`), depois de testes, typecheck e `data:validate`; confere as URLs novas e faz o commit do `seo:snapshot`. Precisa dos secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` e de a fila estar na `main`. Qualquer outro deploy continua manual e só com pedido.

## Escopo do MVP (Fase 1, prioridade máxima)

Destino: **Santa Catarina, começando por Florianópolis, Urubici (serra), Bombinhas (praia) e Balneário Camboriú com Itapema e Penha (liberado em 02/12/2026)**; **Blumenau + Pomerode e Garopaba + Imbituba** (listadas desde o deploy de 06/12/2026; guias na fila de 10 a 25/12/2026), para turistas de qualquer origem (decisão de 08/11/2026, que antecipou a expansão prevista para a Fase 2). **Cidades combinadas (05/12/2026):** qualquer par de cidades listadas combina (pedido do tech lead), com dias mínimos e carro por par em `src/prototype/combo-pairs.ts` e rotas OSRM em `data/br/combo-routes.json`; motor em `src/prototype/combo.ts`, desenho em `docs/desenho-cidades-combinadas.md`. 3 e 4 cidades ficam para a etapa C.

- **Fluxo:** formulário (3 campos obrigatórios: origem, viajantes, dias), depois quiz visual de um toque por tela, depois 3 sugestões, escolha e ajuste, roteiro na tela com "Baixar PDF". No máximo três telas e menos de dois minutos até o roteiro.
- **"Tanto faz" ≠ "Não sei":** "tanto faz" deixa o peso neutro; "não sei" significa "me recomende", e o sistema decide e explica a decisão.
- **Orçamento:** separa 10% para imprevistos, testa combinações (chegada × hospedagem × locomoção) e mostra "Como distribuímos seus R$ X" com uma alternativa. Quando o orçamento não fecha, diz quanto falta e as saídas.
- **Componentes obrigatórios do roteiro:** chegada (voo, ônibus, carro), hospedagem, aluguel de carro, transporte público, Uber/99/táxi, alimentação, lazer, eventos e orçamento. Cada um com recomendação, motivo, custo e link ou contato.
- **Motor:** filtro duro, afinidade (16 dimensões), contexto (`LocalRule` + clima), logística e variedade, gerando um ranking por slot do dia. O motor escolhe sozinho, os 3 primeiros de cada slot viram o "Trocar" e os motivos saem de templates. Não há IA nessa etapa.
- **Critério de pronto:** roteiros de teste das combinações principais com todos os componentes preenchidos, nenhum dado inventado e nota ≥ 4,5/5 de 20 pessoas reais. *Revisto em 30/11/2026:* a aprovação de moradores saiu do critério até o lançamento; a curadoria é por IA (`travel-critic`) e pelo conhecimento do tech lead.

**Fora do MVP:** otimizador de férias/CLT, roteiro vivo (PWA), modo anfitrião e SEO v1 (Fase 2); negócios locais com reivindicação (Fase 3); preço em tempo real e alertas (Fase 4).

## Decisões de 06/11/2026

Tomadas depois da especificação. Já foram aplicadas nela.

- **Projeto solo:** eu faço tudo, inclusive o contato com os negócios do piloto.
- **URLs:** `/destinos/<cidade>/...` para as páginas de destino (ex.: `/destinos/florianopolis/3-dias`) e `/roteiro/...` para roteiros prontos e compartilhados.
- **Fase 0 só com Florianópolis.** Destinos de SC entram na Fase 2, com os templates de origem.
  - Entra um grupo de cerca de 8 cidades, nunca o estado inteiro: Balneário Camboriú, Bombinhas/Porto Belo, Garopaba/Rosa, Penha, Urubici, Blumenau/Pomerode e São Francisco do Sul.
  - Uma cidade só entra com regras locais revisadas (pela IA e pelo tech lead; moradores, só depois do lançamento).
  - Em dinheiro, expandir é barato: a IA está na assinatura, e o D1 já é o banco. O caro é a curadoria. A estimativa está na especificação, em "Expansão para Santa Catarina" (08/11/2026).
  - Quando o motor real começar, regiões e pontos de chegada vêm da configuração do destino, e não de enum ou de constantes.
- **Quiz com 11 telas**, todas de um toque. *Revisto em 09/11/2026:* o quiz pergunta só 4 (lugares, ritmo, noite, ocasião, em `CORE_KEYS`); as outras 6 viram o painel "Ajustar o roteiro".
- **`schemas.ts` vale mais que o exemplo de `Place` da especificação** (`best_slots`, `trail`, `requires_car`, `dirt_road`).
- **LLM (revisto em 08/11/2026):** Claude, só offline, pelo Claude Code dentro da assinatura Pro. Não há API paga, nem Haiku ou Sonnet em produção. A cota da assinatura limita o tamanho dos lotes, então o preenchimento é feito em partes ao longo de várias sessões.

## Multidestino (etapa B, 09/11/2026)

- **Destino como configuração** em [src/data/destinations.ts](src/data/destinations.ts):
  - regiões com vizinhas e um centro;
  - aeroporto e chegada de ônibus;
  - perfil de locomoção (`car`, `rideHailing`, `transit`, `walkable`);
  - alta temporada;
  - fator de estrada;
  - regra de vento por lado (só Floripa);
  - seletores extras do OSM (cachoeiras e picos na serra).
- **Região é um slug do destino**, não mais uma lista fixa. Lugar fora de qualquer bairro (zona rural) cai na região de centro mais próximo. O validador confere tudo por destino (`npm run data:validate` sem argumentos valida todos os destinos de `destinations.ts` e `data/br`).
- **As 3 versões de cada destino** ficam em [src/prototype/archetypes.ts](src/prototype/archetypes.ts). A base pode ser um bairro ou `region:<id>` (pousada rural).
- **Motor:** recebe o destino pelo parâmetro `destino` da URL. Internamente usa um contexto que cada função pública define a partir da viagem (o motor é síncrono); as páginas usam `regionLabelOf`, `destinationOf` e `photoOf`, nunca esse contexto.
- **Afinidade:** 18 dimensões. `azorean` virou `heritage`, e entraram `cold_climate` e `rural`. A opção do quiz "Comida da região" agora é `local`.
- **Importação:** `OVERPASS_URL` troca o servidor quando o público está sobrecarregado. O espelho `maps.mail.ru` funcionou em 09/11/2026.
- **Fotos:** `npm run data:photos -- --dest=<id>`, em [src/data/import/photos.ts](src/data/import/photos.ts).
  - Busca no Commons a imagem do Wikidata e as fotos geolocalizadas perto do lugar.
  - Dá nota por selo de qualidade do Commons, nome do lugar no arquivo, resolução e formato paisagem.
  - Abaixo da nota mínima, o lugar fica sem foto.
  - `photo-overrides.json` guarda a escolha manual: nome do arquivo, ou `null` para não mostrar foto.
- **Conhecimento local a revisar:** o campo `review` de Urubici e Bombinhas em `destinations.ts` (regiões, Uber, alta temporada) e as versões em `archetypes.ts`.

## Orçamento que não fecha (09/11/2026)

- `budgetPlan` em `engine.ts` calcula:
  - o piso da viagem (ônibus ou carro, Mochileiro, a pé ou ônibus urbano);
  - quanto falta e quantos dias cabem;
  - as saídas que realmente reduzem o custo (menos dias, Mochileiro, ônibus, outro destino, subir o orçamento).
- **Níveis:**
  - `fits`: tela normal;
  - `tight` (até 15% acima): aviso com a saída mais barata;
  - `over`: tela de decisão antes dos cards, que viram "Ver mesmo assim".
- O veredito firme ("não fecha") só aparece quando o piso passa de 1,5 vez o orçamento.
- Nova faixa **Mochileiro** (hostel, cozinha própria) nos preços de exemplo e na categoria do formulário.

## Preenchimento por IA (etapa D, 09/11/2026)

- Rascunhos editoriais em `data/<destino>/drafts/<tipo>.json`, no formato `PlaceDraft` de `schemas.ts`:
  - campos: afinidade, categorias, duração, horários, restrições, clima, motivos, nome limpo;
  - fatos só com tag de fonte;
  - nunca preço, horário, telefone ou endereço;
  - todo item é marcado `ai_extracted`.
- **Fluxo:**
  - `npm run data:enrich:prepare -- --dest=<id>` divide os candidatos em lotes em `.cache/enrich/<id>/in/`;
  - agentes do Claude Code escrevem `out/` seguindo [src/data/enrich/instructions.md](src/data/enrich/instructions.md);
  - `npm run -s data:enrich:check -- <arquivo>` valida um lote;
  - `npm run data:enrich:apply -- --dest=<id>` junta os lotes válidos.
- **Revisão pelo `travel-critic` (09/11/2026), no lugar da revisão do tech lead:**
  - um veredito por rascunho (`approve`, `fix` com `patch` ou `reject`) em `.cache/review/<destino>/<kind>.json`, seguindo [src/data/enrich/review-instructions.md](src/data/enrich/review-instructions.md);
  - `npm run -s data:review:check -- <arquivo>` valida um arquivo e `npm run data:review:apply -- --dest=<id>` aplica, gravando `ai_review` no rascunho;
  - é uma segunda passada de IA, não revisão humana. Até o lançamento, é ela mais o conhecimento do tech lead (moradores ficam para depois).
- **O motor usa todos os rascunhos desde 09/11/2026** ([src/prototype/affinity.ts](src/prototype/affinity.ts)):
  - `skip` (ou `reject`) tira o lugar; `display_name` vira o nome;
  - `profileOf` transforma o quiz no perfil de 18 dimensões ("tanto faz" = 0,5); `crowd` e `effort` funcionam como teto;
  - a afinidade e o slot entram como bônus (peso 2,5) sobre a nota das regras, que continuam valendo mais (vento, surfe com criança, pôr do sol, horário, distância);
  - restrições viram filtro duro: idade mínima, carrinho, cadeira de rodas, acesso por trilha ou barco, carro, estrada de terra, categoria;
  - `rain_ok` amplia o plano B, a duração ajusta o horário (dentro de uma faixa), o primeiro motivo do rascunho abre a lista de motivos e a `description` aparece no menu ⋯;
  - lugares sem rascunho continuam elegíveis, com afinidade neutra;
  - todo dia começa a partir da hospedagem, então a distância conta também no primeiro programa.

## Origem: todos os municípios (etapa C, 09/11/2026)

- **Dados:** `npm run data:origins` grava `data/br/origins.json` e `data/br/airports.json`, validados por `data:validate`.
  - Fontes: IBGE (nome, UF, população 2026, que só ordena a busca), Wikidata P1585 → P625 (coordenada da sede) e OurAirports (domínio público; aeroportos com `scheduled_service=yes` e IATA).
  - São 5.571 municípios, mais 6 cidades do exterior (Buenos Aires, Córdoba, Rosario, Montevidéu, Assunção, Santiago).
  - Município sem coordenada no Wikidata faz a importação falhar; a correção vai em `data/br/origin-overrides.json`.
- **Aeroporto da origem (revisto em 09/11/2026):**
  - Cada origem guarda até 4 aeroportos do mesmo país a até 300 km em linha reta. O motor (`flightFrom`) escolhe o de menor porta a porta usando a tabela curada [data/br/airport-routes.json](data/br/airport-routes.json), com 47 aeroportos, fonte, data e confiança.
  - **Voo direto:** só com fonte de confiança média ou alta. Um voo sazonal só conta como direto de dezembro a fevereiro.
  - **Confiança baixa:** vira "conexão em X (a confirmar)".
  - **Sem serviço:** o aeroporto não tem voo.
  - **Aeroporto fora da tabela:** se for grande, aparece como "provavelmente com conexão, a confirmar" (+2,5 h); se for médio ou pequeno, não há voo.
  - **Ida ao aeroporto:** no máximo 150 km de estrada, ou 400 km quando a viagem por terra passa de 1.200 km. A estrada é a linha reta × 1,3, ou × 1,5 acima de 80 km.
  - **Distância mínima:** voo a partir de 300 km entre aeroportos; com conexão, a partir de 500 km.
  - **Pendência:** a primeira tabela foi montada pelo `travel-critic` com poucas fontes. Os regionais estão quase todos em `low`, com fontes de 2021/22 a 2025, e os `service: false` querem dizer só "não achei evidência". Conferir antes de lançar e de tempos em tempos, porque as rotas mudam.
- **No navegador:**
  - `data:runtime` publica o índice de busca (`/dados/origens-<hash>.json`, ~55 KB comprimido), que só o formulário carrega;
  - publica também um arquivo por estado em `/dados/origens/<prefixo IBGE>-<hash>.json` (3–17 KB), e o roteiro baixa só o da origem;
  - a geolocalização carrega só os estados em volta do ponto.
- **URL:** `de=<código IBGE>` ou `ext-<slug>`. Os slugs antigos (`curitiba` etc.) viram código por `LEGACY_ORIGINS` em [src/prototype/origins.ts](src/prototype/origins.ts), e um id inexistente cai em São Paulo.
- **Motor:**
  - `flightFrom` não oferece voo quando o aeroporto da origem fica a menos de 300 km do aeroporto do destino. Quem escolheu voo vê o motivo.
  - Acima de 30 km até o aeroporto, entra a perna "carro ou ônibus até o aeroporto de X", na ida e na volta, com o custo somado.
- **Campo "Saindo de"** ([OriginField.tsx](src/app/(pt)/prototipo/planejar/OriginField.tsx)): combobox ARIA sem biblioteca.
  - Busca sem acento por início de palavra, com "sao jose sc" filtrando pela UF.
  - Ordem dos resultados: nome exato, depois começa com o texto, depois por palavra, sempre por população.

## SEO: desenho das páginas públicas (revisão do `seo-critic`, 09/11/2026)

Meta: volume muito grande de tráfego orgânico, mais tráfego pago no futuro. Vale para a Fase 2; nada disso existe ainda.

- **Decidido em 09/11/2026:**
  - páginas públicas estáticas ou ISR com cache de borda, para crescer sem plano pago;
  - domínio `roteirosc.com.br` (decidido em 01/12/2026): usar em canonical, sitemap e `metadataBase` (já aplicado no código).

- **Duas camadas.** Páginas de conteúdo indexáveis com URL limpa (`/destinos/<cidade>`, `/destinos/<cidade>/<N>-dias`, `/destinos/<cidade>/<perfil>`), estáticas ou ISR. A ferramenta (formulário, quiz, roteiro personalizado) é `noindex`, com estado na query string. Parâmetro inválido numa página pública vira 404 ou 301, nunca 200 com fallback.
- **Escala sem conteúdo raso.** Uma combinação cidade × duração × perfil só vira página se tiver conteúdo próprio (roteiro diferente do vizinho, clima do mês, bloco exclusivo). O gate de qualidade fica no build, e a prioridade vem do volume de busca real.
- **Página própria** só para destino, região, praia, trilha, atração forte e cachoeira. Restaurante, bar e hospedagem aparecem dentro das páginas até a Fase 3 (reivindicação).
- **Links internos** em hub-and-spoke (home → destinos → cidade → duração/perfil → lugar), gerados de `destinations.ts`, com `BreadcrumbList`.
- **Pago:** a landing é a própria página com `utm_*` fora do canonical e fora da chave de cache, ou `/lp/...` com `noindex`.
- **Cache:** o motor não roda por requisição nas páginas públicas. Exige `incrementalCache` no OpenNext (hoje vazio em `open-next.config.ts`) e cache de borda. Na escala desejada, o limite de 100 mil requisições/dia do Workers gratuito pesa mais que a CPU; servir o máximo como asset estático.
- **Imagens:** sair do hotlink do Commons (fotos como assets próprios em 640/960/1280 px, `srcset`, a primeira com `fetchpriority="high"`).
- **JS < 100 KB:** Server Components, ilhas pequenas, sem `ViewTransition` nas páginas de SEO, PDF por `import()` só no clique.
- **Dados estruturados** só onde é real: `TouristDestination`, `ItemList` de `TouristAttraction`, `BreadcrumbList`. Nunca `Offer` para preço estimado.
- **Títulos** com as palavras da busca: "Roteiro de {N} dias em {Cidade}: o que fazer, onde ficar e quanto custa".
- **Rotas e indexação (01/12/2026):** a ferramenta saiu de `/prototipo` e foi para `/`, `/planejar` (com `montando` e `sugestoes`), `/roteiro`, `/viagens` e `/creditos`, com 308 dos endereços antigos. `SITE.indexable` em `src/app/site.ts` foi ligado em 03/12/2026 (vale a partir do deploy). As telas da ferramenta têm sempre `noindex, follow`, o hreflang só aparece onde há tradução real (`LANG_PAIRS`), as datas do sitemap vêm de `REVIEWED` e `src/app/seo.test.ts` confere tudo isso.
- **Páginas de conteúdo (01/12/2026):**
  - formato: `content/<cidade>/<pagina>.json`, com schema em `src/content/schema.ts`, filtro de qualidade em `src/content/content.test.ts` e rota SSG `/destinos/[cidade]/[pagina]`;
  - assinatura de pessoa: "Conteúdo revisado por Kauan Barros, morador de Florianópolis" (02/12/2026; desde 01/12, sem citar IA nem dados abertos na página: `apoioIA` fica só como registro interno), com `author` do tipo `Person` no JSON-LD;
  - layout (01/12/2026): texto em 44rem e, a partir de 1100 px, lateral fixa com "Nesta página" e o cartão do planejador; no celular, uma coluna com chips;
  - página nova entra em `src/content/pages.ts`;
  - publicadas (02/12/2026): 31 guias, com Floripa (11, inclusive 3 e 5 dias), Urubici (5), Bombinhas (5), Balneário Camboriú (6, com Beto Carrero e 3 dias em família) e SC (feriados 2027); o hub `/destinos/<cidade>` entra sozinho com 5 guias ou mais (`HUB_MIN_PAGES`). Páginas "N dias" usam o bloco `roteiro` (motor no build) e páginas de estado ficam em `content/santa-catarina/` (desenho em `docs/desenho-paginas-publicas.md`).
  - **Navegação dos guias (01/12/2026, revista em 02/12/2026 com UX, produto e SEO):** sem menu; rodapé com a linha "Guias:" só com os hubs das cidades (`footerAreas`), atalhos por cidade em `/destinos` e "Mais guias de {cidade}" (até 6 + 2 de outras cidades, `relatedPages`) no fim de cada guia, em cards num slider (`CardSlider`/`GuideSlider`, 06/12/2026: usar no lugar de toda lista de links crus); reabrir com 6+ cidades com hub ou 40–60 guias. Antes: (nem hambúrguer, nem submenu). "Guias" no cabeçalho do app, no lugar do selo "Protótipo", que saiu; `/destinos` lista todas as cidades e guias (cidade sem hub aparece só ali); faixa "Guias para a viagem" na home, logo depois do planejador, em cards num slider com atalhos das cidades (só em pt; 8 guias fixos em `HOME_GUIDES`, revisar pelo Search Console; "Ou abra um roteiro pronto" saiu em 06/12/2026); no roteiro, o guia da cidade no Resumo e o guia de trilhas no ⋯ das trilhas, em nova aba (`guideLinks` em `src/content/pages.ts`, passados por props). Nada nas sugestões nem no quiz. Breadcrumb: Início › Guias › cidade › guia.
- **Já aplicado:** `robots.ts` (sem bloqueios; vale o `noindex`), `sitemap.ts` (gerado das páginas de conteúdo), metadados e h1 da home, Open Graph, link de avaliações com a cidade certa, `alt` com a cidade, `noreferrer` nos links externos, título do roteiro com cidade e duração, e o validador barra dois lugares visíveis com o mesmo nome no mesmo tipo.

## Expansão em SC por ondas (30/11/2026)

Decidida depois de ouvir `product-critic`, `marketing-strategist`, `seo-critic` e um agente arquiteto sobre ir para as 20 cidades mais turísticas do Brasil. Os quatro foram contra: cidade rasa perde o diferencial, domínio novo é punido por conteúdo em escala, e a curadoria custa ~35–45 h por cidade média.

- **Profundidade em SC primeiro**, com a mesma qualidade de Floripa:
  - Onda 1: Balneário Camboriú (com Itapema), Penha (Beto Carrero) e Garopaba/Praia do Rosa;
  - Onda 2: Blumenau/Pomerode, São Joaquim junto com Urubici, São Francisco do Sul.
- **Antes da Onda 1:** preparo para várias cidades (listas geradas da configuração, textos das versões na configuração, fatos locais por destino, vários municípios por destino), com desenho aprovado antes.
- **Fora de SC:** só depois de provar Floripa (nota ≥ 4,5, ≥ 40% de quem começa chega ao roteiro, ≥ 15–25% baixa ou compartilha o PDF) e com sinal do Search Console.
- **Marketing:**
  - vídeo orgânico sem rosto no TikTok e no Instagram primeiro;
  - anúncio pago só com a conversão medida, afiliados funcionando e o plano comercial do Open-Meteo resolvido;
  - páginas públicas mirando a cauda longa ("com criança", "saindo de X", "em julho"), não só "roteiro <cidade>".

## Versão em espanhol (30/11/2026)

Público: argentinos e uruguaios em Floripa e Bombinhas. Espanhol rioplatense (*vos*); preços sempre em R$. Detalhes em [docs/CONTEXTO.md](docs/CONTEXTO.md).

- **E4 (feita em 14/12/2026):** "Contá tu viaje" na home em espanhol; `understand(..., "es")` traduz o texto para as palavras que as regras já leem (`ES_TO_PT`) e devolve os chips em espanhol. Valor em dólar ou peso nunca vira orçamento.
- **E1 (feita):** rotas `/es/...` com layout raiz próprio (`src/app/(es)/`); idioma em `TripParams.lang`, vindo da rota e nunca da URL; textos do motor em `src/prototype/text/`, textos das telas em `src/i18n/ui/`. **Todo texto novo entra nos dois dicionários** (o TypeScript exige), e `i18n.test.ts` barra português na tela em espanhol.
- **Próximas:** E2, rascunhos `.es` (inclusive nome e motivo dos passeios pagos); E3, origens AR/UY/PY, rotas internacionais, fronteira, feriados argentinos e US$ pela PTAX.

## Modelo de dados (Fase 0, aprovado em 06/11/2026)

Schemas em [src/data/schemas.ts](src/data/schemas.ts) e validador em [src/data/validate.ts](src/data/validate.ts) (`npm run data:validate`).

- Um único tipo `Place`, com união discriminada por `kind`: beach, trail, restaurant, bar, attraction, boat_tour, lodging, car_rental, transit_hub. Um arquivo por tipo em `data/floripa/places/<kind>.json`.
- Regiões por destino (Floripa: norte, leste, lagoa, sul, centro, continente), declaradas em `destinations.ts`.
- 18 dimensões de afinidade (eram 16 até 09/11/2026), de 0 a 1, iguais no perfil e no `Place`. A afinidade é preenchida pela IA em lote e marcada com `verification`.
- IDs são slugs estáveis, usados também como URL. Horários no formato `opening_hours` do OSM. Distâncias: haversine dentro da região e matriz OSRM entre regiões.
- Toda entidade de dado tem `sources` com `fetched_at`.
- Meta do MVP: cerca de 300 itens.

## Importação de dados (Fase 0, pronta)

Código em [src/data/import/](src/data/import/); o desenho está na especificação, em "Modelo de dados". Resumo:

- `npm run data:import` busca OSM (Overpass), Wikidata/Commons e Open-Meteo e grava `data/floripa/candidates/*.json`, `regions.json`, `climate.json` e `ids.json`. No fim, valida tudo.
- Os candidatos têm só fatos com fonte. Afinidade, motivos, restrições e duração vêm no **preenchimento por IA** (próximo módulo, feito offline aqui no Claude Code, sem API paga), que gera `places/` e `neighborhoods.json`.
- As respostas HTTP ficam em cache em `.cache/http/` (fora do git). Rodar de novo com o cache dá exatamente o mesmo resultado, byte a byte. `--refresh` busca tudo de novo; `--only=beach,trail` importa só alguns tipos.
- **Nunca edite `ids.json` à mão.** Ele garante que a URL de um lugar não muda entre importações.
- **Renomear o slug de um lugar:** `npm run data:rename -- --dest=<id> antigo=novo`.
  - Troca o slug em `ids.json`, candidatos, rascunhos, fotos e nos lotes em `.cache/`.
  - Registra a troca em `slug-renames.json`. O slug antigo fica reservado para sempre (a importação nunca o reusa) e vira redirect 301 nas páginas públicas.
  - Feito em 09/11/2026 com 4 slugs opacos: `ponto-de-vista`, `vista-da-barra-da-lagoa`, `ecomuseu` (Floripa) e `mirante-1` (Urubici).
- `neighborhood-regions.json` é a tabela manual bairro → região. Bairro novo no OSM gera um aviso na importação.
- Toda página que usar esses dados precisa do crédito "© colaboradores do OpenStreetMap" (ODbL) e do crédito de cada foto do Commons.
- Os testes usam respostas reais gravadas em [src/data/import/__fixtures__/](src/data/import/__fixtures__/) e não acessam a rede.

## Jornada do app (antes `/prototipo`; desde 01/12/2026 em `/`, `/planejar`, `/roteiro`)

Serve para validar a experiência antes do motor real. Usa lugares e clima reais, **sem IA**, e preços de exemplo marcados como tal. Tem `noindex` até o lançamento (`SITE.indexable`). Código em `src/app/(pt)/(app)/`. Nas notas abaixo, "/prototipo/x" se lê como a rota nova.

- **Telas:** home → formulário → quiz de 4 perguntas (`coreQuiz`), pulável a partir da 2ª → "Montando sua viagem" → 3 versões de Floripa → roteiro (dia a dia, clima, chegada, onde ficar, orçamento, plano B de chuva, PDF pela impressão do navegador, compartilhar).
- **Estado na URL:** [src/prototype/params.ts](src/prototype/params.ts) tem o schema Zod (servidor) e [src/prototype/query.ts](src/prototype/query.ts) a codificação sem Zod (cliente). Um teste garante que os padrões dos dois batem.
- **Motor:** regras em [src/prototype/engine.ts](src/prototype/engine.ts):
  - vento do mês (Open-Meteo) → lado da ilha;
  - perfil → versão e bairro-base;
  - refeições perto do programa anterior;
  - família, idosos e ritmo tranquilo ficam perto da base;
  - sem praia de surfe nem de trilha para criança pequena;
  - pôr do sol calculado (NOAA);
  - datas escolhidas com motivo quando só há o mês ([src/prototype/dates.ts](src/prototype/dates.ts): feriados, dias úteis, chuva histórica, Natal–Réveillon e Carnaval);
  - horários sugeridos e checagem de `opening_hours` ([src/prototype/hours.ts](src/prototype/hours.ts), leitor do subconjunto comum; o resto vira "confira");
  - "Trocar" sem efeito cascata: o parâmetro `fixo` na URL trava os outros itens e o substituto fica perto dos vizinhos;
  - "Trocar" em ciclo (09/11/2026): cada parada tem uma lista fixa das melhores opções (`SWAP_OPTIONS` = 4, a atual incluída) e o botão passa para a próxima, voltando à primeira depois da última. Só a parada trocada anima (`ViewTransition` com o tipo `swap`); a página não pisca;
  - previsão do Open-Meteo quando a viagem está a até 16 dias ([src/prototype/forecast.ts](src/prototype/forecast.ts)); fora disso, só histórico rotulado.
  - volta para casa no último dia: espelha a chegada, com 2 h de antecedência no voo; o horário de saída é uma suposição rotulada;
  - picos de temporada: Natal–Réveillon, Carnaval, Semana Santa e férias escolares de julho (10 a 31/07, aproximado);
  - lugares sem nome, com nome genérico ou institucionais (restaurante universitário) ficam fora ([src/prototype/quality.ts](src/prototype/quality.ts));
  - praias lotadas nunca são chamadas de "menos conhecida" (`CROWDED_BEACHES` em `local-facts.ts`);
  - trilha de manhã no verão começa às 7h30;
  - mar abaixo de 20° vira dica de "praia para caminhar";
  - cadeirinha no checklist quando há criança pequena e carro.
  - datas só com o mês: evita Natal–Réveillon, Carnaval, Semana Santa e férias de julho por padrão, e o aviso de pico vem primeiro;
  - dia 1 diz quando sair de casa; a volta parte do último programa, não da hospedagem;
  - pôr do sol só em mirante ou pico (nunca em cachoeira);
  - serra: jantar perto da hospedagem e primeiro dia perto da base;
  - verão com criança pequena: praia às 8h e às 15h30, pausa no sol forte;
  - versões com raio máximo (`maxKmFromBase`) e diária relativa (`lodgingFactor`) em `archetypes.ts`;
  - refeição com faixa por tipo de cozinha;
  - Bombinhas a pé só no Centro (`walkableRegions`);
  - trecho fixo Navegantes → Bombinhas (`hubs.airport.transfer`, a confirmar);
  - "Me recomende" no destino ([src/prototype/recommend.ts](src/prototype/recommend.ts)): `destino=auto` na URL, resolvido por `destinoOf`.
- **Roteiro (tela):**
  - dias primeiro, depois Resumo (clima, chegada, onde ficar) e Orçamento;
  - navegação de dias com o trecho atual marcado (`DayNav.tsx`);
  - cada item tem uma linha fixa [Rota] [Trocar] [⋯]; o menu ⋯ (`<details>`) guarda Avaliações, Site e Mapa;
  - um único aviso de "faixas de exemplo" no topo; valores aparecem como faixa com "~", nunca como número exato;
  - hospedagem recomenda o bairro, com motivo e link de busca, e não imóveis soltos do OSM.
- **Preços de exemplo:** só em [src/prototype/prices.ts](src/prototype/prices.ts), inclusive as faixas por item (refeição, bar, atração, diária, passagem). Cada item mostra fato quando há fonte (praia pública, `fee=no` do OSM) e, se não houver, faixa marcada "estimativa de exemplo".
- **Interface de app:**
  - tema claro por padrão; escuro opcional pelo botão da barra superior, salvo no aparelho e aplicado antes da primeira pintura, sem piscar;
  - transições entre telas com `<ViewTransition>` do React e a API nativa do navegador (sem biblioteca), com `transitionTypes` "forward"/"back";
  - animações só em CSS e desligadas com `prefers-reduced-motion`;
  - fonte Inter via `next/font`;
  - fundo com desenhos de viagem (ícones Lucide num ladrilho SVG aplicado como `mask`, que segue o tema) e deriva lenta;
  - layout largo no desktop (até 1160 px):
    - home em duas colunas, com a cena ilustrada em [src/app/(pt)/prototipo/_ui/HeroArt.tsx](src/app/(pt)/prototipo/_ui/HeroArt.tsx): avião circulando a ilha e cards flutuando;
    - sugestões em 3 colunas;
    - roteiro com barra lateral fixa;
    - formulário e quiz em coluna estreita;
  - ícones em [src/app/(pt)/prototipo/_ui/Icon.tsx](src/app/(pt)/prototipo/_ui/Icon.tsx): SVG renderizado no servidor, traçados do Lucide (ISC), sem dependência. Componentes de cliente recebem os ícones prontos por props.
- **Mascote (regra de 09/11/2026, revista em 30/11/2026):** fala só nos momentos-chave (escolha do destino, sugestões, orçamento que não fecha; no roteiro saiu do topo para dar lugar ao Dia 1) e anda pela barra do quiz puxando a mala ([src/app/(pt)/prototipo/_ui/PackingTrack.tsx](src/app/(pt)/prototipo/_ui/PackingTrack.tsx)); nas perguntas, a dica vira texto. Ícones sempre ligados ao contexto (nada de brilho genérico).
- **Mascote:** a coruja-buraqueira das dunas da Joaquina e do Campeche ([src/app/(pt)/prototipo/_ui/Mascot.tsx](src/app/(pt)/prototipo/_ui/Mascot.tsx)). Diz uma frase útil por tela. É só SVG + CSS. **08/12/2026:** o redesenho "Duninha" (`docs/marca/duninha-v1.html`) foi recusado pelo tech lead. O desenho continua o mesmo, com os humores novos `happy`, `talk`, `thinking`, `celebrate`, `worried`, `point` e `wave` (no máximo uma animação de evento por tela; poses mantidas aparecem paradas com reduced motion).
- **Conhecimento local manual:** em [src/prototype/local-facts.ts](src/prototype/local-facts.ts) (praias só com acesso por trilha ou barco, naturismo). **Precisa da sua revisão**; os itens com `review: true` são os duvidosos.
- **Termos do Open-Meteo:** a API gratuita é só para uso não comercial. A previsão já saiu dele (01/12/2026: MET Norway + alertas do INMET por `/api/tempo`), e o histórico climático também (NASA POWER e NOAA, conferido nos dados em 13/12/2026).
- **Quiz por destino** (`quizFor` em [src/prototype/quiz.ts](src/prototype/quiz.ts)): as mesmas 10 telas, sem praia nem "mar agitado" na serra, sem Uber ou ônibus onde não existem, e com o nome do destino nos títulos.
- **Dados em tempo de execução** ([src/prototype/runtime.ts](src/prototype/runtime.ts)): o motor lê `src/prototype/runtime/<destino>.json`, gerado por `npm run data:runtime`, com só os lugares visíveis, as tags usadas, os campos editoriais dos rascunhos e as fotos revisadas. Cada página carrega só o destino da viagem (`loadDestination`). **Rode `npm run data:runtime` depois de mudar qualquer dado** (importação, rascunhos, revisão, fotos, renomeação); um teste falha se o arquivo estiver desatualizado.
- **Ícones em sprite** (`IconSprite` no layout): cada ícone é definido uma vez e cada uso é um `<use href>`.
- **Motor no navegador (09/11/2026, etapa 1: roteiro e quiz):**
  - `/prototipo/roteiro` e `/prototipo/planejar` são cascas estáticas; o roteiro é calculado no aparelho (`RoteiroClient` → `ItineraryView`) e o quiz roda inteiro no cliente (`PlanejarClient`).
  - Dados: `npm run data:runtime` publica `public/dados/<destino>-<hash>.json` (cache imutável via `public/_headers`) e gera `src/prototype/runtime/manifest.ts`; o navegador carrega com `loadDestinationClient` e a tela "Montando" já baixa antes. O servidor e os testes usam `loadDestination` (data.ts); os dois registram em `registry.ts`, que é o que o motor lê.
  - "Trocar", "Com horários/Por período" e "Desfazer trocas" mudam a URL com `history.replaceState` (sem entrada no histórico e sem ir ao servidor).
  - Previsão do tempo buscada pelo navegador direto no Open-Meteo.
  - Sem zod no navegador: `trip.ts` tem constantes, helpers e `decodeTrip` (teste de paridade com `parseTrip`); `client-bundle.test.ts` barra zod, `server-only` e `node:` no grafo do cliente. JS do roteiro: 203 KB gzip (era 175 KB com o servidor montando tudo).
  - OpenNext com `staticAssetsIncrementalCache`: páginas prontas saem dos assets, sem renderizar de novo.
  - **CPU medida depois:** páginas estáticas a 5–21 ms aquecidas (o roteiro era 45–110 ms); os dados (`/dados/...`) nem passam pelo Worker. Ainda há picos de 110–250 ms quando um Worker frio sobe o runtime do Next/OpenNext. Acompanhar no painel da Cloudflare com tráfego real.
  - **Etapa 2 (feita em 09/11/2026):** sugestões (`SugestoesClient`) e "Montando" (`MontandoClient`) no mesmo padrão; as quatro telas da jornada saem estáticas. O "Montando" mostra a contagem de lugares de `RUNTIME_PLACE_COUNTS` (manifesto) sem esperar os dados. As saídas "Trocar por <destino>" do orçamento usam só a configuração do outro destino (no navegador só o destino da viagem está carregado; `browser-load.test.ts` cobre isso).
  - **"Ajustar o roteiro"** (`TunePanel` em `ItineraryView.tsx`): as 6 perguntas fora do quiz (`tuneQuiz`), como chips; cada toque reescreve a URL e recalcula o roteiro no aparelho, descartando as trocas manuais.
- **Tripper descartado (29/11/2026):** a ideia de um agente conversacional com IA (mundo inteiro, premium, "aprende com o uso") foi revista com o `product-critic`. Ela quebraria "sem IA em tempo de execução", inventaria preço e competiria com ChatGPT, Mindtrip e Wanderlog sem diferencial. No lugar, entrou a resposta ao feedback "engessado e genérico":
  - **Roteiro editável** (como no Wanderlog, mas o motor continua decidindo):
    - o menu ⋯ ganhou "Deixar livre" e "Mover para…" (troca dois slots, no mesmo dia ou em outro);
    - cada dia tem "＋ Adicionar" (busca em `catalogOf`, só os slots que aceitam o lugar, por `roleFor`) e "Ver no mapa";
    - tudo vive no `fixo` da URL: `_` = o motor escolhe, `-` = livre (`FREE_SLOT`), slug = fixado. Os links antigos continuam valendo;
    - operações em `engine.ts`: `pinsOf`, `setSlotPins`, `movePins`, `addPins`, `moveTargets`;
    - lugar escolhido pela pessoa que o motor não indicaria ganha aviso (`Stop.notes`): motivo do `draftBlocks`, fora das sugestões, ou mais de 45 min desde o programa anterior.
  - **Mapa da viagem** ([TripMap.tsx](src/app/(pt)/prototipo/roteiro/TripMap.tsx), 30/11/2026, no lugar do mapa por dia):
    - MapLibre GL 5 (BSD) com tiles do OpenFreeMap (gratuito, sem chave);
    - pins numerados, uma linha tracejada e uma cor por dia (`DAY_COLORS`), hospedagem como H;
    - no desktop (≥ 1280 px), três colunas: resumo | dias | mapa fixo. O dia em tela fica em destaque e o mapa enquadra nele;
    - no celular, "Lista | Mapa" com chips de dia;
    - o pin abre o nome e "Ver no roteiro", que rola até a parada (`parada-<dia>-<slot>`);
    - o MapLibre é um pedaço à parte (~267 KB comprimido): no desktop ele carrega com o roteiro, e no celular só ao abrir o mapa.
  - **"Conte sua viagem"** na home ([TellTrip.tsx](src/app/(pt)/prototipo/_ui/TellTrip.tsx)):
    - texto livre lido por regras em [understand.ts](src/prototype/understand.ts): dias, mês, quem vai, idades, orçamento (inclusive por pessoa), origem pelo índice de municípios, destino, interesses, ritmo, noite, ocasião, o que evitar, categoria e transporte;
    - sem IA e sem envio: o texto não sai do aparelho, só o resumo vai para o `sessionStorage` (cartão "Entendi");
    - o formulário confirma e o quiz só pergunta o que falta (`ja` na URL, `pendingQuiz`);
    - destino fora da cobertura (dicionário curto: Europa, Gramado, Noronha…) é dito com honestidade, e a viagem cai em "Me recomende";
    - criança sem idade nunca ganha uma idade inventada: o cartão pede.
  - **Voz** ([useDictation.ts](src/app/(pt)/prototipo/_ui/useDictation.ts)):
    - usa o reconhecimento de fala do navegador (Web Speech API, `pt-BR`) e é gratuito;
    - o áudio vai para o serviço do navegador (Google ou Apple), e a tela diz isso;
    - o botão só aparece onde há suporte, e o microfone exige HTTPS ou `localhost`.
  - **Personas de validação** ([__fixtures__/personas.json](src/prototype/__fixtures__/personas.json)):
    - 5 personas (casal jovem, família com bebê, idosos com filho, 4 amigos, dois casais), com 4 textos cada (curto, detalhado, informal, áudio);
    - os textos foram escritos por um agente que não viu as regras;
    - `npx tsx src/prototype/personas.eval.ts` mede campo a campo, e `personas.test.ts` exige zero erros. Lacunas aceitas ficam no fixture, com o motivo;
    - acerto: de 57% para 99% (184 de 185 campos) em 30/11/2026.
  - **Ocasião "Pedido de casamento"** (`proposal`): pôr do sol num mirante no dia do meio (`proposalDay`), com o motivo "Bom lugar para o pedido" e a dica de reservar o jantar.
  - **Lacuna vista no teste:** na versão de Urubici com base rural, os jantares ficam vazios, porque não há restaurante mapeado a até 8 km. Isso vem da curadoria, não do motor.
  - **Reservar e "Já tenho reserva"** (30/11/2026):
    - links de busca preenchidos em [booking.ts](src/prototype/booking.ts);
    - o hotel informado vira a base (`hosp`), e os horários do voo ou ônibus ajustam o primeiro e o último dia (`chega`, `parte`);
    - colar o e-mail de confirmação é lido por regras em [booking-email.ts](src/prototype/booking-email.ts);
    - dados pessoais ficam só na viagem salva, nunca na URL;
    - detalhes e pendências em [docs/CONTEXTO.md](docs/CONTEXTO.md).
  - **Overture Maps Places** (30/11/2026):
    - segunda fonte de restaurantes, bares e hospedagens (CDLA-Permissive-2.0), com milhares de lugares que o OSM não tem, inclusive nas cidades vizinhas e em aluguéis tipo Airbnb;
    - importação offline com `npm run data:overture -- --dest=<id>` e arquivo de busca baixado sob demanda;
    - o motor nunca recomenda esses lugares sozinho, só os usa quando a pessoa escolhe;
    - detalhes em [docs/CONTEXTO.md](docs/CONTEXTO.md).
  - **Fica para depois:** registro anônimo de lacunas (rota no Worker + D1, com cuidado de LGPD), conta e histórico, assistente durante a viagem, escopo internacional e adicionar endereço fora do catálogo.
- **Deploy:** https://roteirosc.com.br (custom domain do Worker `roteirosc`, renomeado de `planejai` em 02/12/2026; conta pessoal, `noindex` até `SITE.indexable`).
- **JS no cliente:** cerca de 175 KB gzip por rota, quase tudo React + runtime do Next. Está acima da meta de 100 KB das páginas de SEO; isso tem que ser resolvido no desenho das páginas públicas.

## Comandos

- `npm run dev`: Next em modo dev, com os bindings da Cloudflare.
- `npm run preview`: build com OpenNext e roda local no runtime do Workers.
- `npm run deploy`: build e deploy no Workers. O build passa por `scripts/build-worker.mjs`, que tira do pacote as variáveis do `.env.local` e barra o deploy se algum valor sobrar (13/12/2026); não chame `opennextjs-cloudflare build` direto para publicar. Exige `wrangler login` na conta pessoal da Cloudflare.
- `npm test`, `npm run typecheck`, `npm run data:validate`: rode os três antes de considerar uma entrega pronta.
- `npm run qa:layout`: as duas jornadas (roteiro e artigos) em WebKit, Chromium e Firefox, de 320 a 1440 px (iPhone SE/12/Pro Max, iPad, Androids, desktop, iPhone 375×660), procurando rolagem lateral, sobreposição, controle cortado, texto vazando e, desde 10/12/2026, controle sozinho na linha, rótulo curto quebrado, conector entre paradas fora do meio e focável escondido na prévia. Inclui estados (depois de uma troca, dia recolhido e aberto) e o tema escuro; `QA_ONLY` e `QA_DEVICE` filtram. Obrigatório em toda mudança visual, com zero problemas (02/12/2026). O WebKit no Linux precisa, uma vez, de `sudo apt-get install -y libevent-2.1-7t64 libavif16`; o script limpa as variáveis do VS Code em snap, que quebravam o WebKit.
- `npm run qa:journey`: percorre a jornada no Chrome headless (precisa do `npm run dev` rodando) e grava relatório e prints em `.cache/qa/<data>/`.
- `npm run -s eval:personas`: mede o "Conte sua viagem" contra os textos das 5 personas.
- `npm run data:overture -- --dest=<id>`: importa lugares do Overture Maps (depois, `npm run data:runtime`).
- `npm run metrics` (ou `-- --local`): funil anônimo por semana e por origem (`via`), lido do D1 (`/api/evento`, desde 03/12/2026).

**Por enquanto, tudo fica local:** não faça commit, push nem deploy até eu pedir.

## Nome e marca

- **Receita (02/12/2026):** montar o roteiro deve continuar sempre grátis; a receita vem das reservas (links de afiliado de hospedagem, passagem e passeios) e de parcerias com negócios locais, sempre identificadas. Anúncio só pelo gatilho das Pendências.
- **Afiliados (03/12/2026):** pessoa física nesta fase; **mesmos botões com ou sem parceiro** (decidido em 04/12/2026 com produto e UX: hospedagem Booking + Airbnb, ônibus ClickBus + Buser, voo Google Voos + Skyscanner; no máximo 2, ordem fixa; o programa aprovado em `src/prototype/affiliates.ts` só troca o link); busca de hospedagem já filtrada (quartos pelo grupo, nota 7+); **identificação revista em 04/12/2026 pelo tech lead:** sem aviso por botão; **desde 05/12/2026, ★ nos botões de reserva com link de afiliado** (só nos botões dos blocos, não nos links "Reservar no X"), com texto "parceiro do Roteiro SC" para leitor de tela; blocos de reserva numa faixa branca com moldura e barra azul e ícone do serviço (botões em contorno, iguais) e, em "Antes de ir", um link discreto "Reservar no X" em cada item (o parceiro quando houver) e uma linha única "Reserve pelos links do Roteiro SC: você paga o mesmo preço e ajuda a manter o app grátis", que só aparece se houver parceiro no roteiro (é a identificação exigida pelo CDC/CONAR; não remover sem nova decisão); `rel="sponsored"` continua nos links pagos; nada de afiliado no PDF, nos guias e nas páginas de lugar por enquanto; o motor nunca importa `booking.ts`/`affiliates.ts` (teste). Plano em [docs/plano-monetizacao.md](docs/plano-monetizacao.md).
- **"Grátis" (02/12/2026):** "montar o roteiro é grátis" no selo da home, no title/description da home e no cartão dos guias; nunca nos títulos dos guias nem no H1; nunca prometer "sem anúncios".
- **Cor (02/12/2026):** azul-mar `#0b6fa4` (antes teal `#0a7d87`), neutros cinza-azulados e acento laranja; tokens em `prototipo.module.css`.
- **Logo (06/12/2026):** opção 7d de `docs/marca/logo-v5.html`, escolhida pelo tech lead depois de 5 rodadas (v1 a v5 guardadas em `docs/marca/`): mapa de SC simplificado em azul-mar com a ilha à parte, rota tracejada do oeste até Florianópolis e pin laranja próprio no meio; "Roteiro SC" em Sora (OFL) desenhada como path, sem fonte carregada. Componente `Logo` em `src/app/(pt)/(app)/_ui/Logo.tsx` (rota só do footer para cima); favicon e ícone do iPhone só com o pin; `node scripts/brand-assets.mjs` regera favicon, `apple-icon.png`, `og.png` e `docs/marca/perfil-1080.png`. Evitar: paisagem dentro de letra, contorno grosso, sol/onda, avião (o produto promete que ônibus e carro valem tanto quanto voo), bandeira e brasão.

- **Nome (01/12/2026): Roteiro SC**, no domínio `roteirosc.com.br`. Escolhido pelos domínios livres, pela proposta (roteiro pronto) e pela área de atuação (só SC por enquanto). Logo e títulos escrevem "Roteiro **SC**", nunca "roteirosc".
- **Antes:** "Planejador de Viagens" (documentos antigos) e "Planejaí" (só o primeiro nome pensado; o domínio e um produto com esse nome são de outra pessoa). É o mesmo projeto. **Não temos `planejai.com.br`**: nada de redirect nem menção a ele (corrigido pelo tech lead em 03/12/2026).
- **Identificadores internos continuam `planejai`:** pasta e repo, `package.json`, chaves do `localStorage` (`planejai:viagens:v1`, `planejai-theme`…, trocar apagaria as viagens salvas) e a tag interna `planejai=stroll`. Não aparecem para o usuário.
- **Slogan da home:** "Diz quem vai e quanto quer gastar. A gente monta o roteiro."
- **Cuidado de marca:** não imitar a identidade oficial do governo de SC nem da Santur (brasão, placas). Somos um produto independente.
- **Descartados:** Planejaí, Tripper, Zarpar, NexTrip, CustomTrip. "Roteiro Floripa, by Roteiro SC" pode ser campanha de lançamento.
- **Pendente:** registro da marca "Roteiro SC" no INPI, nas classes 39 e 42, adiado com vigilância mensal (ver Pendências, 06/12/2026).

## Contas

Use só as contas pessoais abaixo. Nunca use as contas do trabalho nem mencione o empregador no repo, em commits ou em textos do projeto.
- Claude: orlandokauan.barros@gmail.com
  - **Trava (09/12/2026):** `.claude/hooks/require-personal-account.sh`, ligado em `.claude/settings.json` (SessionStart, UserPromptSubmit e PreToolUse), bloqueia mensagens e ferramentas de qualquer outra conta. Também bloqueia chave de API e sessão sem login. Para trocar de conta: `claude auth logout` e depois `claude auth login`, ou um perfil próprio com `CLAUDE_CONFIG_DIR`. Não remover sem pedido do tech lead.
- GitHub: `kauan97`, pelo host SSH `github-pessoal` (o remote já está configurado). Commits com `orlandokauan.barros@gmail.com`.
- `gh` CLI: confira com `gh auth status` se a conta ativa é `kauan97` antes de usar.

## Roadmap

| Fase | Escopo | Critério para avançar |
| --- | --- | --- |
| 0. Fundação | Repo, CI com Lighthouse, deploy em Workers, dados em JSON | Site no ar com Lighthouse 95+ |
| 1. MVP | Formulário, quiz, roteiro completo, tela e PDF, afiliados | Critério de pronto acima |
| 2. SEO v1 | Templates de SEO, feriados e otimizador de férias, roteiro vivo, modo anfitrião | 200 páginas indexadas |
| 3. Piloto de negócios | Páginas, reivindicação, painel; Lagoa, Santo Antônio e Ribeirão | 50 negócios ativos |
| 4. Transporte e alertas | Voo e ônibus em tempo real, conta, alertas de preço | Alertas com abertura medida |
| 5. Expansão | Brasil, exterior, novas regiões | Custos cobertos por comissões |

## Pendências

- **Anúncios (AdSense), decidido em 01/12/2026 ouvindo growth, produto, SEO e UX: não ligar agora.** Gatilho: `SITE.indexable` ativo, 20+ guias bons, 30 mil+ pageviews/mês orgânicos, CWV verde em campo e afiliados ligados sem cobrir os custos. Antes: consentimento de cookies (CMP certificada), `ads.txt`, páginas de privacidade, contato e sobre, CSP. Forma: slots manuais (Auto ads desligado), rótulo "Publicidade", altura reservada, script só ao rolar; 300×250 na lateral abaixo do cartão do planejador e, no celular, um slot entre seções depois do 2º bloco; nunca acima da dobra, perto do CTA ou no app; concorrentes bloqueados. Até lá a lateral fica com o planejador e, depois, afiliado marcado.

- **Marca "Roteiro SC" no INPI (decisão de 06/12/2026): esperar, com vigilância mensal.** O tech lead registra quando acontecer o primeiro destes gatilhos: marketing pago, receita relevante, sócio ou investidor, app nas lojas, ou um pedido parecido aparecer no INPI. Até junho de 2027 o nome tem menos de 6 meses de uso (desde 01/12/2026), então ainda não há direito de precedência: a busca no INPI ("roteiro" e "rota sc", classes 39 e 42) é **mensal** e, se surgir um pedido parecido na RPI, a oposição tem 60 dias. O Rota SC (rotasc.com.br, mesma proposta) aparecia junto na busca da marca, mas o domínio venceu em 17/11/2026 e está `inactive` no Registro.br (RDAP, 05/12/2026; o site não abre): projeto provavelmente abandonado. Continuar vigiando no INPI; se o domínio for liberado, considerar registrá-lo (evita confusão com a marca).
- **Personalizar, segundo lote (04/12/2026), dependem de curadoria antes de virar opção:**
  - **praia com estrutura** (banheiro, guarda-vidas, quiosque) para criança pequena e idoso: curar `lifeguard`/estrutura nas ~30 praias principais por destino, com fonte (Bombeiros, prefeitura);
  - **passeio de barco** (Bombinhas/Porto Belo, BC/Penha, Floripa: Campeche e Santo Antônio): lista curada de saídas, dias e restrições, num dia de mar calmo;
  - **nascer do sol** num mirante voltado a leste, mais forte na serra de maio a setembro (horário pelo NOAA);
  - **troca automática do dia por chuva** (usar a previsão MET Norway para levar praia/trilha ao dia seco e cair no plano B), junto com o pedido de "previsão mudando o roteiro";
  - **pet com regra de praia por município** (só como aviso até haver fonte da legislação municipal).
- **Avaliação de 50 perfis (04/12/2026, `npm run eval:trips`, relatório em `.cache/eval/trip-personas.md`), o que falta e depende de curadoria:**
  - **noite de verdade:** baladas curadas desde 06/12/2026 (o Warung fechou em 06/2026); faltam blocos de Carnaval;
  - **serra:** vinícolas (São Joaquim), cafés coloniais, hospedagem com lareira/hidromassagem/pet, Avencal e Véu de Noiva mais visíveis; Corvo Branco aparece em quase todo roteiro de Urubici (variar e avisar estrada de terra/gelo); Urubici sem carro ganhou aviso (06/12/2026);
  - **avisos de época:** Réveillon, Carnaval, feriados, TPA de Bombinhas, fila de carro, água fria fora do verão, restaurantes fechados na baixa;
  - **acessibilidade e pet:** praia com calçadão/acesso para cadeirante; Beto Carrero não aceita cães (avisar);
  - **passeios pagos de conforto/luxo:** barco, mergulho (Bombinhas), vinícola;
  - **"Me recomende":** descartar destino cujo piso não cabe no orçamento e explicar a escolha (`recommend.ts`);
  - **início do dia por perfil:** nascer do sol para fotógrafo, trilha longa cedo; limitar pôr do sol a 2–3 por viagem com criança pequena.
- **Pedidos da entrevista com a agência (03/12/2026), adiados:** número do voo → horário (API de voos), datas digitadas no "Conte sua viagem", previsão do tempo mudando atrações, quartos/quarto família e comodidades nos filtros de hotel (o filtro de quartos e nota 7+ já entrou), estacionamento perto da atração.
- **Plano de dados (04/12/2026), andamento em [docs/plano-dados.md](docs/plano-dados.md):**
  - **Foursquare OS Places:** importado (`npm run data:foursquare`, `HF_TOKEN` no `.env.local`). Ele dá a segunda fonte para o motor escolher restaurante e bar do Overture. Rodar de novo por trimestre, com `--release=<data>`.
  - **Curadoria por cidade:** aguarda a revisão dele.
  - **Avisos de época:** ficam em `src/prototype/notices.ts`, com `validUntil`. Conferir a TPA de Bombinhas antes de 15/11/2027.
- **Awin (12/12/2026):** publisher 3177575; DeÔnibus no lugar da ClickBus onde a origem tem endereço conferido (`npm run data:deonibus`, trimestral) e Melhor Seguro numa linha do "Antes de ir" (só origem no Brasil, fora do PDF); Quero Passagem aprovado e desligado. Aviasales descartada (só inglês e USD).
- **Afiliados (04/12/2026):** Travelpayouts ativa (marker 816518): **QEEQ ligada** no bloco "Alugar carro no aeroporto" (Rentcars + QEEQ, só quando a versão prevê carro alugado; links curtos por aeroporto em `QEEQ_LINKS`); **eSIM (Airalo + Saily) ligado** só para origem no exterior (`ext-*`), no card de chegada; **os programas premium (Booking, Trip.com, Viator, Agoda e os outros 20 bloqueados) foram recusados em 05/12/2026 por falta de tráfego**: reenviar quando houver 3 meses seguidos de tráfego estável (no mínimo março de 2027); até lá os botões de Booking e Airbnb seguem como links simples (mesma regra de "o afiliado só troca o link"). Awin e Civitatis cadastradas, aguardando. Ao aprovar, pôr o link em `src/prototype/affiliates.ts` (`PAGE_LINKS` para programas de link curto por página) e testar num celular. URLs da Rentcars conferidas pelo tech lead em 04/12/2026. **Pedidos pendentes (04/12/2026):**
  - **Awin:** Rentcars, Buser, DeÔnibus, FlixBus, Quero Passagem (não usar mesmo se aprovar, pelas métricas), Outlet de Passagens (só entra com Reclame Aqui > 7 e passagem comum), Expedia, Allianz Travel, Melhor Seguro e Viator (2ª opção de passeios).
  - **Seguro:** quando aprovar, conferir se a seguradora vende para quem não mora no Brasil antes de propor o lugar.
  - **Travelpayouts:** premium recusado em 05/12/2026 (tráfego insuficiente; reenvio após 3 meses estáveis). Hospedagem com comissão depende da Awin (Booking/Expedia) ou de um parceiro sem mínimo de tráfego (Stay22, plano B do plano de monetização).
- Revisar a tabela bairro → região em `data/floripa/neighborhood-regions.json`, porque a divisão foi um palpite.
- Lacunas no OSM: Açores e Solidão só existem como localidade sem "Praia" no nome, por isso ficaram de fora. Melhor corrigir no próprio OSM (`natural=beach` + `name`). A Fortaleza de Ratones (na ilha) e a Draga ficaram sem bairro.
- Validar as regras de CLT com um advogado trabalhista antes de lançar o otimizador de férias.
- Validar acesso, custo e termos de cada API e afiliado (Travelpayouts, ClickBus, Booking etc.).
- LGPD: geolocalização, WhatsApp, dados de crianças (só idade, nunca nome).
- Páginas de conteúdo: plano em [docs/conteudo-plano.md](docs/conteudo-plano.md) e desenho em [docs/desenho-paginas-publicas.md](docs/desenho-paginas-publicas.md) (aprovado). O piloto de 3 páginas aguarda a validação do tech lead. **JS (02/12/2026):** os cerca de 173 KB gzip das páginas de conteúdo (≈150 KB de React + Next) ficam aceitos; a meta passa a ser LCP, INP e CLS no verde com tráfego real, e menos de 100 KB vira objetivo, não bloqueio. HTML puro fora do Next só se o campo mostrar problema.
- **Créditos (01/12/2026):** rodapé de uma linha mais a página `/creditos`; o crédito de foto é um "i" na foto. Não voltar a créditos longos na tela (pedido do tech lead).
- **Próximas fases:** medir o tempo do motor em celular fraco (Chrome headless com a CPU 4 a 6 vezes mais lenta; o alvo é menos de 300 ms); se passar disso, dividir o destino por região antes de pensar em backend. Backend (Worker + D1) só entra para gravar dados (conta, viagens entre aparelhos, painel de negócios) ou para usar chaves secretas (afiliados, preço em tempo real).
- `data:enrich:apply` preserva rascunhos já revisados desde 02/12/2026; use `--force` só para substituir de propósito.
- Roteiros públicos de usuários (bom para SEO, exige moderação) e reserva direta na plataforma: ainda sem decisão.
