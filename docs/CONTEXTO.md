# Planejaí — contexto vivo do projeto

> **Para que serve:** retomar o trabalho em qualquer sessão do Claude Code (inclusive em outro PC) sem perder nada. É a memória longa do projeto: o que é, o que decidimos e por quê, o que existe no código, como testar e o que vem a seguir.
> **Regra:** toda entrega relevante atualiza este arquivo (seção 4, histórico; e as seções afetadas). Última atualização: **30/11/2026** (fim da sessão, primeiro commit).
>
> Hierarquia de fontes: [especificacao-planejador-viagens.md](../especificacao-planejador-viagens.md) é a fonte de verdade do produto; [CLAUDE.md](../CLAUDE.md) resume a especificação e as regras de trabalho (carregado sozinho em toda sessão); este arquivo detalha estado, histórico e o "porquê". Se um pedido contradisser a especificação, apontar antes de seguir.

---

## 1. Como retomar (outro PC ou sessão nova)

O repositório é **github.com/kauan97/planejai** (privado ou público conforme a configuração do GitHub; primeiro commit em 30/11/2026). Uma sessão do Claude Code carrega o `CLAUDE.md` sozinha; este arquivo traz o resto.

### 1.1 Preparar o PC (uma vez)
1. **Git e SSH com a conta pessoal:**
   - chave SSH cadastrada na conta `kauan97`;
   - no `~/.ssh/config`, um host `github-pessoal` (`HostName github.com`, `User git`, `IdentityFile` da chave pessoal), porque o remote do projeto é `git@github-pessoal:kauan97/planejai.git`;
   - teste: `ssh -T git@github-pessoal` deve responder "Hi kauan97!".
2. **Clonar e configurar a identidade:**
   ```
   git clone git@github-pessoal:kauan97/planejai.git
   cd planejai
   git config user.name "Orlando Kauan"
   git config user.email "orlandokauan.barros@gmail.com"
   ```
3. **Instalar e conferir:**
   - Node ≥ 22 e `npm install`;
   - Google Chrome, para o `qa:journey` (`QA_CHROME=<caminho>` se o binário tiver outro nome);
   - `npm test && npm run typecheck && npm run data:validate`.
4. **Rodar:** `npm run dev` → http://localhost:3000/prototipo (no celular, mesma rede: `http://<IP do PC>:3000/prototipo`).
5. **Claude Code:** instalar e entrar com a conta **orlandokauan.barros@gmail.com** (conferir com `/status`). Abrir o Claude Code dentro da pasta do projeto.
6. **Cloudflare (só para deploy):** `npx wrangler login` com a conta pessoal (orlandokauan.barros@gmail.com). Deploy de teste: `npm run deploy` → https://planejai.orlandokauan-barros.workers.dev/prototipo.
7. **Atenção ao `gh` CLI:** neste PC ele estava logado como `orlandokauan`, e não `kauan97`. Antes de usar `gh`, rode `gh auth status`. Se não for `kauan97`, use `gh auth login` ou só git por SSH.

### 1.2 O que NÃO vai pelo git (e como recuperar)
- `node_modules/` e `.next/`: `npm install` e `npm run dev` recriam.
- `.cache/http/`: respostas gravadas das APIs da importação. Sem ele, `npm run data:import` busca tudo de novo, precisa de rede e pode dar resultado diferente. Os dados já importados estão versionados em `data/`, então só é preciso para reimportar.
- `.cache/overture/`: linhas do Overture por release. `npm run data:overture -- --dest=<id> --release=2026-11-18.0` refaz (precisa de rede).
- `.cache/qa/`: prints do QA; `npm run qa:journey` refaz.
- `.cache/enrich/` e `.cache/review/`: lotes do preenchimento por IA, já aplicados em `data/<destino>/drafts/`.
- Memórias do Claude (`~/.claude/projects/...`) e a transcrição da sessão: ficam na máquina; o conteúdo relevante está na seção 14.

### 1.3 Primeira mensagem sugerida numa sessão nova
> Leia o CLAUDE.md e o docs/CONTEXTO.md inteiros. Confira `git log -5`, rode `npm test`, `npm run typecheck` e `npm run data:validate`, e me diga em poucas linhas o estado atual e os próximos passos da seção 12. Siga as regras de trabalho da seção 14.

## 2. O produto em uma página

**Planejaí** (domínio `planejai.com.br`, comprado em 30/11/2026): planejador de viagens web, gratuito para o viajante. A pessoa diz quem vai, quantos dias, quanto quer gastar e de onde sai; recebe um **roteiro dia a dia** com chegada, hospedagem, locomoção, comida, lazer e orçamento, para ver na tela e baixar em PDF.

- **Proposta:** "Diga quem vai, quantos dias e quanto quer gastar; a gente monta a viagem inteira saindo de onde você está."
- **Público inicial:** famílias e casais brasileiros de classe média, feriados e férias de 3 a 10 dias.
- **Destinos (MVP):** Santa Catarina — Florianópolis, Urubici (serra) e Bombinhas (praia). Origem: qualquer um dos 5.571 municípios do Brasil + 6 cidades do exterior.
- **Diferenciais** (confirmados pela pesquisa de concorrentes de 30/11/2026, seção 9): orçamento **antes** da viagem ("cabe nos meus R$ X?"); ônibus e carro tão importantes quanto voo; família (custo por pessoa, idades, pets); conhecimento local aplicado (vento × praia, temporada, pôr do sol, plano B de chuva); dados com fonte (a IA não inventa preço nem horário); PDF e uso offline grátis e sem cadastro (pago em todos os concorrentes).
- **Objetivos, em ordem:** (1) o "momento mágico" de ver e baixar o roteiro; (2) alcance por SEO; (3) receita para negócios locais pequenos; (4) cobrir os custos.
- **Monetização (decisão de 09–30/11/2026):** gratuito para o viajante, sempre. Receita por afiliados (hospedagem, passeios, passagens) e pousadas parceiras **sem pagar por posição** (selo "Parceiro", ranking sempre do motor). AdSense só nas páginas de conteúdo da Fase 2, se os custos exigirem. Nada de trial pago que renova sozinho, nada de paywall no PDF/offline.

---

## 3. Princípios inegociáveis (resumo; texto completo no CLAUDE.md)

- A IA **nunca** inventa preço, horário, disponibilidade, telefone, endereço ou negócio. Sem fonte → faixa marcada como estimativa.
- **Sem IA em tempo de execução.** O roteiro sai de um motor determinístico; a IA só trabalha offline, no Claude Code, dentro da assinatura Pro (enriquecimento de dados), sempre validado por Zod.
- **Nenhuma ferramenta paga nova.** Só planos gratuitos (Cloudflare Workers, D1, KV) e a assinatura existente.
- Sem conta obrigatória; login sem senha (Google), só quando a pessoa toca numa função de conta.
- Negócio local nunca paga para aparecer; destaque pago, se existir, marcado como anúncio.
- Mobile first, Core Web Vitals no verde, acessível. Toda página pública renderizada no servidor e indexável (o protótipo é `noindex`).

---

## 4. Histórico de decisões (mais recentes primeiro)

### 01/12/2026 — imprescindíveis: interface, revisão e alocação melhor
- **Interface:**
  - card "Algum lugar imperdível para você?" (`planejar/MustSee.tsx`): fechado por padrão, numa linha tracejada abaixo de "Para onde?", que abre a busca. Chips removíveis com toque de 44 px, os lugares do destino carregam em segundo plano e há aviso para leitor de tela ao pôr e tirar;
  - selo "♥ Você pediu" na parada;
  - confirmação na própria tela antes de trocar um pedido: o mesmo botão ⇄ com `aria-expanded`, foco em "Manter", Esc fecha. Trocar, deixar livre ou guardar um pedido também o tira de `quero`;
  - aviso "Não coube…" com link para Ideias, onde o pedido aparece marcado;
  - "Conte sua viagem" lê nomes de lugares e de bairros ("dar uma volta em X") em `src/prototype/understand-places.ts`.
- **Motor (pontos do `travel-critic`):**
  - a alocação (`anchors.ts`) agora tem uma busca local depois da passada gulosa (mover ou trocar pedidos enquanto o total melhora), com penalidade por pedidos distantes no mesmo dia. Exemplo: Armação e Ribeirão da Ilha juntos no dia do Sul;
  - abre uma tarde num dia comum quando o pedido não cabe; os dias de chegada e de volta pesam mais;
  - um pedido que o perfil bloquearia ganha aviso claro ("Atenção (idade mínima 12, a confirmar): mantivemos porque você pediu…") e perde o "fora das nossas sugestões";
  - serra no inverno (junho a agosto): mirante e pico de manhã a partir das 10h (neblina) e jantar por volta das 19h;
  - bairro chamado "Centro" vira "Passeio pelo Centro de <cidade>".
- **Ficou para depois:**
  - fator de trânsito de alta temporada em Bombinhas (×1,5, a confirmar);
  - aviso de trânsito na saída do Centro às 18h;
  - passeio por bairro de praia no fim da tarde junto com o pôr do sol (hoje o passeio só cabe de manhã ou à tarde);
  - linha "Incluímos N pedidos" no topo do roteiro (sugestão do `ux-critic`).
- **Checagens:** testes 278/278, personas 184/184, QA 28/28.

### 30/11/2026 (noite, 4) — estratégia de expansão, prévia na lateral, imprescindíveis (motor)
- **Expansão:** o tech lead propôs ir para as 20 cidades mais turísticas do Brasil. Ouvimos `product-critic`, `marketing-strategist`, `seo-critic` e um agente arquiteto.
  - **Consenso:** profundidade em SC primeiro.
  - **Números do arquiteto para 20 cidades:**
    - ~240 h na camada rasa e ~850 h na profunda;
    - 70–90 h de refatoração;
    - ~400 rodadas de IA (5–10 semanas de cota);
    - depois de refatorar, a 21ª cidade custa 6–8 h (rasa) ou 20–30 h (profunda) e R$ 0.
  - **O que bloqueia hoje fora de SC:** `SC_BOUNDS` em `schemas.ts`, ids de fatos locais sem destino, `LOADERS` escritos à mão e um único aeroporto e um único município por destino.
  - **Growth (estimativas, a validar):**
    - afiliados rendem R$ 0,10–0,60 por roteiro;
    - cobrir uns R$ 50–100/mês pede 300 a 1.000 roteiros/mês;
    - anúncio pago custaria R$ 2–8 por roteiro gerado.
  - **Decisão do tech lead:** ondas em SC (ver CLAUDE.md, "Expansão em SC por ondas"). A aprovação de moradores sai do critério até o lançamento: a curadoria fica por conta da IA e dele.
- **Prévia do destino:**
  - **Desktop (≥ 1024 px):** coluna à direita do formulário, que acompanha a rolagem. O cartão é vertical (6:10), com altura entre 420 e 820 px conforme a tela. A prévia do destino marcado aparece logo; "Me recomende" mostra só o mapa com os 3 pins, sem foto.
  - **Pausa:** a pedido do tech lead, só com o mouse em cima ou com foco do teclado (sem botão).
  - **Celular:** faixa de 88 px recolhida que abre o slide ao toque; sem prévia no quiz.
  - **QA:** 2 checagens novas.
  - **Fica para depois:** a prévia na tela "Montando".
- **Imprescindíveis ("Não quero perder"), motor pronto:**
  - parâmetro `quero` (até 8 ids);
  - `src/prototype/anchors.ts` (alocação gulosa: o mais restrito primeiro; região do dia ou vizinha; espalhar; horário de funcionamento; praia no dia mais seco; dias de chegada e volta mais leves);
  - `buildItinerary` com `anchorAt`, troca da região do dia, `Stop.requested`, motivo "Você pediu…", `Itinerary.requested` e `unplaced`;
  - passeio por bairro como pseudo-lugar `bairro-<id>` (`registry.strolls`, "Passeio por X", grátis);
  - base da versão perto dos pedidos (0,15 ponto por km);
  - linha "Seus pedidos" no custo, só para atração paga;
  - busca extraída para `_ui/PlaceSearch.tsx`;
  - 13 testes em `anchors.test.ts`.
  - **Falta a interface:** card no formulário, selo no roteiro, "Conte sua viagem" e QA.

### 30/11/2026 (noite, 3) — transições: cartão virando, troca em placa de aeroporto, prévia do destino
- **Diretriz do tech lead:** toda jornada precisa ser boa de usar, intuitiva e "quase divertida". Transição e microinteração fazem parte do desenho, não são acabamento, e sempre com `prefers-reduced-motion`.
- **"Personalizar" virou um cartão que vira** (`roteiro/FlipCard.tsx`): a frente é a linha do tempo dos dias e o verso são as preferências (`TuneFace`).
  - Só a face em uso fica na página (a outra tem `hidden`), então nada abaixo pula.
  - Durante a virada, o cartão é recortado na parte visível da tela e as transformações só existem durante a animação, para não quebrar o `sticky`.
  - O foco vai para o título do verso e volta para o botão.
  - O botão alterna entre "Personalizar" e "Ver roteiro". Cada preferência fica num bloco próprio (2 colunas a partir de 720 px), com a linha "Roteiro refeito com suas escolhas".
- **"Trocar":** só a parada trocada vira como uma placa de aeroporto (`vt-flap-*` em `globals.css`) e brilha por um instante (`.justSwapped`).
  - **Bug achado:** a chave do item era o lugar, então a troca virava saída e entrada e a transição nunca rodava. Agora a chave é o slot.
  - As paradas que só mudaram de lugar não animam.
- **Prévia do destino no formulário** (`planejar/DestinationPreview.tsx`): aparece ao tocar num destino.
  - Fotos revisadas do Commons em slide (troca suave com zoom lento, a cada 3,8 s; pausa no toque, no foco e com a aba oculta; pontos para navegar; crédito do autor e da licença em cada foto).
  - Num canto de vidro, o mapa de SC: o contorno se desenha e o pin cai com um pulso. "Me recomende" mostra os 3 pins e uma foto de cada cidade.
  - **Dados:** `data:runtime` gera `src/prototype/runtime/previews.ts` (até 5 fotos de paisagem por destino, alternando mirante e praia ou trilha, miniatura de 960 px, porque o Commons recusa 640). O teste confere se está atualizado.
  - **Mapa:** contorno de SC em `src/prototype/sc-map.ts`, da malha do IBGE (API v3, qualidade intermediária, dado aberto).
  - **Pendência:** Urubici só tem 2 fotos revisadas; vale revisar mais em `photo-overrides.json`.
- **Home:** "Montar minha viagem" funciona com o campo vazio (vai para o formulário). O link "Prefiro responder passo a passo" saiu.

### 30/11/2026 (noite, 2) — revisão da E1 e nova busca de lugares
- **Revisão (`/revisao`):** testes 258/258, typecheck, `data:validate`, QA da jornada 23/23 (`.cache/qa/2026-11-30T21-39-36`). Revisores: `ux-critic` e `travel-critic` sobre as telas em espanhol.
- **Aplicado no espanhol:**
  - "programa" (calco do português) virou "actividad"/"plan";
  - "puesta del sol" virou "atardecer";
  - "Ruta" (rodovia, em AR) virou "Cómo llegar" e "Recorrido del día";
  - "parrilla"/"asado" viraram "churrasquería"/"churrasco": é rodízio, não parrilla argentina;
  - "Uber / 99" virou "Uber o 99 (apps de viaje)";
  - "sillita o alzador" para crianças;
  - "terminal de micros Rita Maria (rodoviária)";
  - o aviso de valores diz "reales brasileños (R$)";
  - férias de julho no Brasil e em boa parte da Argentina;
  - frases do quiz ("Comida casera y mariscos") e da coruja.
- **Seletor PT/ES:** globo + código, alvo de 44 px, nome acessível que começa pelo texto visível ("PT: ver en portugués"). O `href` já leva a query, então "abrir em nova aba" mantém a viagem.
- **"Adicionar um lugar" refeito (pedido do tech lead: a lista de chips parecia não selecionável):**
  - em dois passos: (1) campo de busca com lupa e combobox ARIA (setas + Enter), cada resultado é uma linha inteira tocável com "+";
  - (2) depois de escolher, um cartão com o lugar e "Quando ir a X?", com um botão grande por horário ("no lugar de Y") e "Guardar para depois" tracejado;
  - o campo "Hotel" do "Já tenho reserva" usa o mesmo visual de resultados;
  - a fonte na lista ficou "· Overture" (o crédito completo continua no rodapé);
  - QA: checagem nova "escolher o lugar pergunta quando" e prints `roteiro-adicionar-busca` e `roteiro-adicionar-quando`.
- **Fica para depois (anotado):**
  - aviso para quem vem de carro da Argentina ou do Uruguai (documentos, carta verde, pedágios): entra na E3, com fronteira e origens;
  - nota de câmbio e meios de pagamento: E3, junto com US$/PTAX, porque exige fonte;
  - "micro"/"colectivo" (AR) contra "ómnibus" (UY): mantido o argentino (decidido pelo tech lead).
- **Decisões do tech lead:** o aviso para quem vem de carro da Argentina ou do Uruguai fica para a E3. A sugestão do espanhol entra já:
  - `LanguageHint` em `AppChrome.tsx`: no site em português, se o primeiro idioma do navegador é es, uma linha "¿Preferís verlo en español?" com link para a mesma tela e a mesma viagem;
  - nunca redireciona; depois de fechado ou usado, não volta (`localStorage`);
  - o texto fica no componente, em espanhol, e não no dicionário pt.

### 30/11/2026 (noite) — versão em espanhol, etapa E1
- **Decisões do tech lead:** espanhol rioplatense (*vos*); preços em R$ (o US$ aproximado pela PTAX entra na E3); vídeo sem rosto; domínio `planejai.com.br` comprado.
- **Rotas:** `/es/...` no mesmo domínio. Há dois layouts raiz por *route group*: `src/app/(pt)/` e `src/app/(es)/`. Cada um tem seu `<html lang>` e compartilham o documento em `src/app/_root/RootDocument.tsx`. As telas do protótipo continuam em `src/app/(pt)/prototipo/`, e `src/app/(es)/es/prototipo/` tem só cascas que as reaproveitam. `robots.ts` bloqueia também `/es/prototipo`.
- **Idioma da viagem:** `TripParams.lang`, que vem da rota e nunca entra no `tripQuery`. As telas usam `withLang(decodeTrip(raw), lang)`. O motor lê o idioma junto com o destino (`use(t)`), sem estado global entre páginas.
- **Textos do domínio** (motor, datas, horários, quiz, versões, acesso às praias, regiões e terminais) ficam em `src/prototype/text/{pt,es}.ts`. O `es` é tipado pelo `pt`. As pernas da chegada ganharam `kind`, e ícones e a "perna principal" deixaram de ser lidos do texto.
- **Textos das telas** ficam em `src/i18n/ui/{pt,es}.ts`. Cada idioma tem seu provider (`provider-pt`, `provider-es`), então a página só carrega o próprio dicionário. Nos componentes, `useI18n()` devolve `t`, `T`, `locale` e `path`.
- **Seletor PT/ES** na barra: leva para a mesma tela com a mesma viagem.
- **Rascunhos da IA (motivos e descrições) só em português:** em espanhol, o motor usa só os motivos das regras e não mostra a descrição. Os rascunhos `.es` são a E2.
- **Home em espanhol:** sem "Contá tu viaje" (o leitor de texto livre é a E4); botão direto para o formulário, que parte de Buenos Aires. Os exemplos saem de Buenos Aires, Córdoba e Montevidéu.
- **Testes** (`src/prototype/i18n.test.ts`):
  - o motor em espanhol, em 8 viagens, não deixa escapar português, com um controle que prova que o detector pega o português;
  - fatos iguais nos dois idiomas;
  - horários, datas e quiz em espanhol;
  - o dicionário `es` sem português;
  - o idioma nunca vai para a URL.
  - Resultado: 258 testes; QA da jornada 22/22.
- **Correção de layout no mesmo dia:**
  - com 3 colunas (≥ 1280 px), a barra PDF/Compartilhar tinha 360 px numa lateral de 320 px e invadia os dias. Uma checagem nova no QA cobre isso;
  - o nome da parada passava por baixo de ⇄/Editar: os botões ganharam coluna própria e, no celular, o nome ocupa a largura toda.
- **Fica para as próximas etapas:**
  - E2: rascunhos `.es` de Floripa e Bombinhas;
  - E3:
    - origens AR/UY/PY, também com os nomes em espanhol (hoje aparece "Montevidéu");
    - rotas internacionais e fronteira;
    - feriados argentinos na escolha de datas (hoje são os do Brasil, ditos como "feriado em Brasil");
    - US$ pela PTAX;
  - E4: "Contá tu viaje" e a leitura de e-mails de reserva em espanhol.

### 30/11/2026 (noite, PC novo) — app enxuto, PDF próprio e agente de marketing
- **Problema relatado pelo tech lead:** app poluído de texto na home e no roteiro; "quero algo muito intuitivo, que escale, e não complexo de usar". `ux-critic` e `product-critic` confirmaram no roteiro do celular (antes do Dia 1 passavam ~2 telas; cada parada com 7–9 elementos, ~480 px com foto; barra fixa com 3 ações cobrindo 15–18% da tela). Home: densa, não poluída.
- **Decisão: hierarquia por divulgação progressiva, sem cortar princípio.**
  - Roteiro: aviso em 1 linha ("Valores de exemplo, não cotações"; "em revisão" foi para o rodapé); sem fala da coruja no topo; meta em 1 linha; "Salvar" compacto; "Ajustar" virou botão na barra de "Dia a dia", ao lado de Com horários/Por período.
  - Parada: 1 motivo visível + avisos (fechado no horário, trilha, escolha fora do perfil) + preço. Motivos extras, horário comum e foto com crédito em "Por que aqui?"/"Ver foto". "Rota" foi para o ⋯ ("Rota até aqui"). Dicas do dia na linha de metadados.
  - Barra fixa: só "Baixar PDF" e "Compartilhar" (share nativo; sem ele, menu com Copiar link e WhatsApp). Aviso de edição some em 6 s; depois fica "Você mudou este roteiro · Desfazer alterações".
  - Clima e divisão do orçamento em acordeões; o total e o "cabe/não cabe" continuam visíveis.
  - Home: exemplo mais curto, sem texto de ajuda, aviso da voz só ao ouvir (no momento em que o áudio sai), sem os "3 passos", rodapé de créditos em 1 linha (atribuição do OSM visível) com "Fontes e créditos" expansível.
  - "Antes de ir" não pede mais reservar hotel/passagem quando a pessoa já informou a reserva.
- **Regra da coruja ajustada:** no roteiro ela fala só quando o orçamento não fecha. A frase "Pronto! toque no ⇄" era instrução, não momento-chave.
- **PDF próprio (`PrintView` em `ItineraryView.tsx`):** layout A4 só para impressão, com os mesmos dados da tela: capa com 4 fatos (datas, quem vai, base, custo), chegada/onde ficar/clima, dias em tabela (horário · lugar · até 2 motivos · avisos · preço) com a cor do dia, plano B, volta, orçamento, checklist marcável, link "só ver" para a versão online e créditos. Sem fotos (carregam sob demanda e não ajudam offline). Exemplo de 4 dias: **10 → 3 páginas**, sem parada partida. Continua pela impressão do navegador; `@react-pdf/renderer` (arquivo direto, ~500 KB) segue opcional.
- **Agente novo `marketing-strategist`** (`.claude/agents/`): crescimento com orçamento perto de zero, canais, conteúdo, parcerias e calendário. Primeiro uso: modelo de escala para Floripa, Bombinhas e Urubici.
- **Revisão do `ux-critic` depois da entrega** (intuitivo para família no celular: 5,5 → 7,5). Corrigido na hora:
  - "Rota" voltou visível na linha do preço, sem ocupar linha nova;
  - "Ajustar" virou **"Personalizar"**;
  - "Por que aqui?" e "Desfazer alterações" ganharam alvo de 44 px;
  - "Salvar" voltou a ser botão;
  - metadados do dia no PDF com fonte maior.
  - Ficaram para depois: dica única na 1ª visita para ⇄ e Personalizar, e teste de ordem de foco com leitor de tela.
- **Plano de marketing (`marketing-strategist`, 30/11), aguardando decisão do tech lead:**
  - **Tese:** páginas de destino que funcionam como ferramenta (roteiro pronto com custo, "saindo de", família, mês) mais o loop do PDF/WhatsApp com link de volta, distribuído também por pousadas.
  - **Dados de público (Fecomércio SC):** litoral com 53% de famílias, 32% de casais e 72% chegando de carro; serra com 86% de carro e 60% de SC.
  - **Calendário:** o verão 2026/27 já é tarde para SEO; o tráfego desse verão vem de distribuição. Páginas de Urubici no inverno até março; emendas de 2027 (7/09, 12/10, 2/11 e 15/11) até julho; verão 2027/28 até setembro.
  - **Primeiros passos:** domínio, Search Console e afiliados; `via=pdf`/`via=wa` no link do PDF e do WhatsApp; piloto com 10 pousadas (Bombinhas/Urubici); contador anônimo de eventos (Worker + D1).
  - **Não fazer:** páginas "saindo de" para 5.571 cidades; disputar "o que fazer em Florianópolis" de frente; mídia paga antes de medir.
  - **Respostas do tech lead (30/11):**
    - versão em espanhol: **sim**. O desenho foi proposto e aguarda ok;
    - domínio comprado, com o DNS a configurar;
    - vídeo **sem rosto** por enquanto; formato a definir (tela do app + fotos reais + coruja + voz sintética);
    - horas por semana ainda sem resposta.
- QA: seletores intactos, **21/21**; 239 testes.

### 30/11/2026 (PC novo, Ubuntu 24.04) — ambiente montado a partir do clone
- Node 22 via **nvm** (no usuário, sem sudo); `npm ci`. A chave SSH padrão deste PC já autentica como `kauan97`, então o remote `git@github.com:kauan97/planejai.git` funciona sem o host `github-pessoal`.
- **Clone limpo quebrava o `data:validate`:** `data/urubici/places/` e `data/bombinhas/places/` eram diretórios vazios, que o git não versiona. Correção: `places/beach.json` com `[]`, como já era em Floripa.
- **QA:** o passo "aviso de edição não cobre a lateral" esperava 1,5 s fixos depois do "Trocar" e falhava com o dev server frio; agora espera o aviso aparecer. Resultado: 239 testes, typecheck limpo, dados ok, personas 184/184, QA **21/21**.
- Wrangler ainda sem login neste PC (deploy exige `npx wrangler login` com a conta pessoal).

### 30/11/2026 (noite) — base de lugares ampliada com o Overture Maps
- **Problema relatado pelo tech lead:** ao adicionar um lugar, hotel ou restaurante, o app reconhecia poucos. **Diagnóstico:** não eram os nossos filtros (Floripa: 498 de 533 restaurantes do OSM aparecem), e sim a cobertura do OpenStreetMap.
- **Decisão (aceita: cidades vizinhas, Airbnb e corte 0,7):** somar o **Overture Maps Places** (aberto, CDLA-Permissive-2.0, crédito "© Overture Maps Foundation" no rodapé; atualização mensal; arquivos públicos no S3, sem chave e sem custo).
  - **Importação:** `npm run data:overture -- --dest=<id> [--release=2026-11-18.0] [--refresh]`, em `src/data/import/overture.ts` (funções puras, com testes) e `overture-run.ts` (DuckDB `@duckdb/node-api`, só como dependência de desenvolvimento). O cache das linhas fica em `.cache/overture/<release>/<dest>.json`, e o resultado vai para `data/<dest>/overture.json`.
  - **Slugs:** em `data/<dest>/overture-ids.json`, com referência `overture/<12 primeiros do id>`. Os slugs do OSM contam como reservados, então não há colisão. O `ids.json` do OSM não é tocado: numa primeira versão o script o poluiu, e isso foi corrigido.
  - **Filtros:**
    - categorias mapeadas: restaurante (restaurant, casual_eatery, cafe, coffee_shop, fast_food, smoothie, food_truck, food_court), bar (bar, brewery, nightlife, winery), hospedagem (hotel, lodging, **private_lodging/Airbnb**, B&B, inn, resort, campground);
    - confiança ≥ 0,7 e status aberto ou desconhecido;
    - só as cidades combinadas (`searchTowns` em `destinations.ts`: Floripa + São José + Palhoça; Bombinhas + Porto Belo; Urubici), dentro de `searchBox`;
    - fora o que o OSM já tem (mesmo nome a até 150 m);
    - fora lojas de chocolate (Cacau Show, Kopenhagen).
  - **Resultado (release 2026-11-18.0):**
    - Floripa: +2.999 restaurantes, +465 bares, +1.120 hospedagens;
    - Bombinhas: +303, +36, +376;
    - Urubici: +47, +5, +195.
  - **No app:** os lugares extras vão num arquivo à parte, `public/dados/<dest>-busca-<hash>.json` (Floripa ~104 KB comprimido), baixado só quando a pessoa abre a busca do "＋ Adicionar" ou do "Já tenho reserva", ou quando um link aponta para um deles (`RoteiroClient`). No registro ficam em `extras`.
  - **Regra:** o motor **nunca recomenda** um lugar só do Overture: ele só entra quando a pessoa escolhe (fixado, ideia ou hotel como base). Na busca aparece com a cidade e "fonte: Overture Maps".
  - Validador confere o `overture.json` (schema, slugs únicos, sem colisão com o OSM, regiões). QA ganhou "Adicionar: acha lugar que só o Overture tem": **21/21**. Testes: **237**.
  - **Próximos passos possíveis:** rodar o preenchimento por IA e a revisão do `travel-critic` nos lugares do Overture mais relevantes, para entrarem na recomendação; ampliar a importação do OSM (lanchonete, sorveteria, casa noturna); "Não achou? Marque no mapa".
- **Deploy de teste** feito ao fim, a pedido do tech lead: https://planejai.orlandokauan-barros.workers.dev/prototipo (para ele testar e mandar para validação).

### 30/11/2026 (tarde) — reservas
- **Reservar** (aceito pelo tech lead): links de busca já preenchidos (datas, pessoas, idades, pets) em `src/prototype/booking.ts`.
  - **Hospedagem:** Booking, Hoteis.com, Airbnb; Hostelworld nas viagens econômicas e mochileiro, onde sabemos o id da cidade (Floripa = 2796).
  - **Passagem:** Google Voos e Skyscanner para voo; ClickBus e Buser para ônibus.
  - **Formatos:** conferidos ao vivo para Airbnb, Hostelworld, Google Voos e a rota da ClickBus. Booking, Hoteis.com e Skyscanner foram inferidos de documentação de terceiros, porque esses sites barram robôs. A data na ClickBus não foi confirmada.
  - **Comissão:** por enquanto são links comuns, sem comissão. A tela já avisa "quando as parcerias forem aprovadas, podemos ganhar comissão; o preço não muda".
- **Já tenho reserva** (`MyBookings.tsx`):
  - o hotel informado vira a base do roteiro (`hosp` = id de hospedagem do OSM);
  - a chegada (`chega`) e a partida (`parte`) ajustam o dia 1 (nada antes da chegada + 2 h) e o último dia (sai a tempo; a saída é calculada a partir do voo ou ônibus, não mais "supomos");
  - número do voo e nome digitado ficam só na viagem salva no aparelho, nunca na URL;
  - informar uma reserva salva a viagem automaticamente.
- **Colar o e-mail de confirmação** (`booking-email.ts`): leitura por regras, no aparelho, de hotel (nome, check-in, check-out), voo de ida e volta (número, data, horários, aeroportos) e ônibus. O e-mail não é guardado. Encaminhar e-mail para um endereço nosso (estilo TripIt) ficou fora: exigiria servidor de e-mail, com custo e LGPD. Os testes usam amostras sintéticas; e-mails reais devem virar fixtures.
- QA da jornada ganhou 3 passos (reservar, ler e-mail, aplicar sem vazar o nº do voo): **20/20**.
- Revisão do `ux-critic` aplicada:
  - um único aviso com o estado real ("buscas em sites de terceiros: não reservamos nada por você"); a linha de comissão só aparece quando um link tiver `affiliate: true`;
  - "Reservar em" virou "Buscar hospedagem em";
  - Cancelar descarta o e-mail colado;
  - depois de aplicar aparece "Roteiro ajustado… Salvo em Minhas viagens", com foco;
  - erro de leitura em cor de aviso;
  - campos agrupados em Ida e Volta, com o número do voo em maiúsculas;
  - "Já tenho reserva" fica antes de "Onde ficar".

### 30/11/2026
- **Personas de validação** (5 perfis × 4 estilos de texto, escritos por um agente que não viu as regras): `src/prototype/__fixtures__/personas.json`. Medição do "Conte sua viagem": **57% → 99%** dos campos lidos certo (184/185). A única lacuna aceita ("festa toda noite" ≠ ritmo intenso declarado) está documentada no fixture. Virou teste (`personas.test.ts`).
- **Entrada por voz** no "Conte sua viagem": Web Speech API do navegador (gratuito; o áudio vai ao Google/Apple, e a tela diz isso). Exige HTTPS ou localhost.
- **Mapa da viagem** (escolha do tech lead: lista + mapa lado a lado, estilo Wanderlog): substituiu o mapa por dia. Depois revisado pelo `ux-critic` (20 pontos) e corrigido: chips numa barra acima do mapa, chip ativo na cor do dia, no desktop o chip rola a lista (a lista manda no mapa), casa no lugar do "H", sol no pin do pôr do sol, popup com tipo, região, horário, deslocamento, "Ver no roteiro" e "Rota", linha reta rotulada "não é a rota", mapa escuro no tema escuro, foco e Esc no popup, alvo de toque de 44 px.
- **Pesquisa de concorrentes** (Wanderlog, Mindtrip, Layla, TripIt, Stippl, Polarsteps) + revisão de produto e UX. Aceitas pelo tech lead **todas** as sugestões:
  - **"Minhas viagens" no aparelho, sem login** (feito). Login **só com Google**, depois, para sincronizar entre aparelhos (decidido: dispensa e-mail transacional).
  - **Ideias** (lista de espera), **rota do dia no Google Maps + Waze**, **compartilhar "só ver" + WhatsApp**, **cor do dia repetida na lista** (feitos).
  - **Dividir orçamento entre grupos**, ajustes da home e da voz (uma mensagem por vez, hero mais curto, exemplos tocáveis, sem alça no textarea), **selo de data dos dados** (pendentes, seção 12).
- **Revisão automática** (pedido do tech lead: "não quero testar à mão o que os agentes podem antecipar"): skill `/revisao` (`.claude/skills/revisao/SKILL.md`) + roteiro `npm run qa:journey` (`scripts/qa/journey.mjs`, Chrome headless, 17 checagens com prints). Regra no CLAUDE.md: rodar sem pedir após toda entrega maior.
- **Documentação viva**: este arquivo, atualizado a cada entrega.
- **Pedido novo, aguardando desenho**: botões de reserva (Booking, Hotels.com etc.) e de passagens no roteiro; "já tenho reserva" (colar o e-mail de confirmação ou informar à mão hotel/voo). Ver seção 12.

### 29/11/2026
- **Tripper descartado.** Ideia do tech lead: agente conversacional com IA, mundo inteiro, premium durante a viagem, "aprende com o uso". O `product-critic` mostrou: quebra "sem IA em tempo de execução" e "sem API paga", inventaria preço (Europa sem dados), concorre de frente com ChatGPT/Mindtrip/Layla/Wanderlog sem diferencial, chat não é indexável. O feedback de uma agência ("conversar com cada viajante fez a IA perder sentido") e o "engessado e genérico" não pedem chat: pedem personalização e liberdade de edição.
- **No lugar:** roteiro editável (deixar livre, mover entre dias, adicionar do catálogo, avisos quando a escolha foge do perfil) + "Conte sua viagem" (texto livre lido por regras, só pergunta o que falta) + ocasião "Pedido de casamento".
- Referência citada pelo tech lead: **wanderlog.com** — "muito parecido com o que gostaria". Posicionamento: *o Wanderlog é a planilha de quem já sabe para onde vai; o Planejaí é o amigo local que monta a viagem cabendo no seu bolso, saindo da sua cidade.*

### 09/11/2026
- **Origem: todos os municípios** (IBGE + Wikidata + OurAirports), busca com combobox ARIA, arquivo por estado.
- **Rotas aéreas curadas** (`data/br/airport-routes.json`, 47 aeroportos, fonte e confiança): voo direto só com fonte média/alta; confiança baixa → "conexão a confirmar"; aeroporto grande fora da tabela → "provavelmente com conexão"; ida ao aeroporto ≤ 150 km (400 km quando a viagem por terra passa de 1.200 km).
- Monetização discutida (seção 2). Validação com a dona de uma agência de viagens.
- Correções de UX para teste com pessoas (esqueleto de carregamento, aviso ao "Ajustar", acessibilidade do "Trocar", alvos de 44 px, dica do PDF no celular).
- Antes (mesmo dia): multidestino (Floripa, Urubici, Bombinhas como configuração), orçamento que não fecha, preenchimento por IA com revisão do `travel-critic`, motor no navegador, quiz reduzido a 4 perguntas, SEO desenhado (Fase 2).

### 06–08/11/2026
- Especificação, stack (Next.js + Cloudflare Workers via OpenNext, D1 depois), modelo de dados (Zod), importação OSM/Wikidata/Open-Meteo, nome Planejaí, LLM só offline na assinatura Pro, expansão para SC antecipada.

---

## 5. Arquitetura e código

- **Stack:** Next.js 16 (App Router) + TypeScript estrito, React 19, Cloudflare Workers com `@opennextjs/cloudflare`. Dados em JSON versionado (`data/`), validados por Zod (`src/data/schemas.ts`). D1 entra quando houver escrita (login, painel de negócios).
- **Motor no navegador:** as telas da jornada são cascas estáticas; o roteiro é calculado no aparelho a partir de `public/dados/<destino>-<hash>.json` (cache imutável). O estado inteiro vive na **URL** (seção 11), então compartilhar o link compartilha a viagem.
- **Sem zod no cliente:** `src/prototype/trip.ts` decodifica a URL sem zod; `client-bundle.test.ts` barra zod, `server-only` e `node:` no grafo do cliente.

| Onde | O quê |
|---|---|
| `src/data/schemas.ts`, `validate.ts` | Schemas Zod e validador (`npm run data:validate`) |
| `src/data/destinations.ts` | Destinos como configuração (regiões, hubs, transporte, temporada, vento) |
| `src/data/import/` | Importação OSM/Wikidata/Commons/Open-Meteo/IBGE/OurAirports com cache HTTP; Overture Maps (`overture.ts`, `overture-run.ts`) |
| `src/data/enrich/` | Preenchimento por IA offline (lotes, check, apply, revisão) |
| `src/prototype/engine.ts` | O motor: versões, chegada, custos, roteiro, trocas, edição (`pinsOf`, `movePins`, `addPins`, `setSlotPins`, `roleFor`, `catalogOf`), links (`dayRouteUrl`, `wazeUrl`), `proposalDay`, `flightFrom` |
| `src/prototype/affinity.ts` | Perfil de 18 dimensões a partir do quiz; filtros e bônus dos rascunhos |
| `src/prototype/understand.ts` | "Conte sua viagem": texto livre → parâmetros, por regras |
| `src/prototype/saved-trips.ts` | "Minhas viagens" no aparelho (localStorage), com as reservas (`booking`) |
| `src/prototype/booking.ts` | Links de reserva já preenchidos (hospedagem, voo, ônibus) |
| `src/prototype/booking-email.ts` | Leitor de e-mail de confirmação, por regras |
| `src/prototype/quiz.ts` | Perguntas; `coreQuiz`, `tuneQuiz`, `pendingQuiz`, `parseAnswered` |
| `src/prototype/origins.ts`, `load-client.ts` | Origens e carregamento no navegador |
| `src/app/(pt)/prototipo/` | Telas: home (`page.tsx`, `_ui/TellTrip.tsx`), `planejar/`, `montando/`, `sugestoes/`, `roteiro/` (`ItineraryView`, `TripMap`, `AddPlace`, `SaveTrip`, `Actions`, `DayNav`), `viagens/` |
| `scripts/qa/journey.mjs` | QA automático da jornada (Chrome headless) |
| `.claude/agents/` | Revisores: product-critic, ux-critic, travel-critic, seo-critic |
| `.claude/skills/revisao/` | Rotina de revisão completa |

- **Dependências de runtime:** next, react, `maplibre-gl` 5 (BSD, mapa; carregado por `import()`), `@opennextjs/cloudflare`. Tiles do mapa: **OpenFreeMap** (gratuito, sem chave; estilos `liberty` e `dark`).
- **Peso:** JS inicial do roteiro ~213 KB gzip (acima da meta de 100 KB, que vale para as páginas de SEO da Fase 2). MapLibre: pedaço separado de ~267 KB.

---

## 6. Dados

- **Lugares:** OSM (Overpass) + Wikidata/Commons → `data/<destino>/candidates/*.json`; rascunhos editoriais da IA em `data/<destino>/drafts/` (afinidade, restrições, motivos, nome limpo; nunca preço/horário/telefone) revisados pelo `travel-critic`; fotos em `photo-overrides.json`.
- **Origens:** `data/br/origins.json` (5.571 municípios + 6 do exterior, até 4 aeroportos candidatos cada), `airports.json`, `airport-routes.json` (curado, a reconferir: regionais quase todos com confiança baixa).
- **Clima:** Open-Meteo (histórico e previsão). **Pendência legal:** o plano gratuito é só para uso não comercial.
- **Runtime:** `npm run data:runtime` gera `src/prototype/runtime/*.json`, `public/dados/*` e o manifesto. Rodar depois de qualquer mudança de dados (um teste falha se estiver desatualizado).
- **IDs/slugs estáveis** (`ids.json` nunca à mão; renomear com `npm run data:rename`).
- **Créditos obrigatórios:** © colaboradores do OpenStreetMap (ODbL), Open-Meteo (CC BY 4.0), cada foto do Commons.

---

## 7. O motor (regras principais)

- 3 versões por destino (`archetypes.ts`), escolhidas pelo perfil; base em bairro ou região rural.
- Por dia: slots (manhã, almoço, tarde, pôr do sol, jantar, noite) conforme ritmo; ranking por regras (vento × lado da ilha, surfe com criança, horário de funcionamento, distância do programa anterior, temporada) + bônus de afinidade dos rascunhos; filtros duros (idade mínima, carrinho, cadeira de rodas, trilha/barco, carro, estrada de terra, categoria).
- Chegada: voo/ônibus/carro, com pernas detalhadas; volta espelhada; datas escolhidas com motivo quando só há o mês.
- **Edição:** `fixo` na URL fixa cada slot (`_` motor escolhe, `-` livre, slug = fixado). Lugar escolhido pela pessoa ganha aviso (`Stop.notes`) se o motor não o indicaria ou se está a mais de 45 min do anterior.
- **Pedido de casamento:** dia do meio da viagem (`proposalDay`), mirante no pôr do sol, motivo "Bom lugar para o pedido", dica de reservar o jantar.
- Orçamento: separa 10% de imprevistos; quando não fecha, mostra quanto falta e saídas reais (`budgetPlan`). Preços são **faixas de exemplo** (`prices.ts`) até entrarem afiliados.

---

## 8. Jornada e telas (estado em 30/11/2026)

1. **Home:** "Conte sua viagem" (texto livre ou voz) + "Prefiro responder passo a passo" + roteiros de exemplo.
2. **Entendi / formulário:** cartão com o que foi entendido (avisos: destino fora da cobertura, cidade não encontrada, criança sem idade). Se o texto trouxe origem + quem vai + dias, pula direto para as perguntas que faltam, com "Corrigir algo".
3. **Quiz:** só as perguntas que o texto não respondeu (lugares, ritmo, noite, ocasião).
4. **Montando → 3 sugestões → roteiro.**
5. **Roteiro (enxuto desde 30/11):** resumo compacto no topo; barra "Dia a dia" com Com horários/Por período e **Personalizar** (6 preferências); cada parada mostra horário, nome, 1 motivo, avisos, preço e Rota, com [⇄ Trocar] e "⋯ Editar" (Avaliações, Site, Google Maps, Waze, Deixar livre, Guardar nas ideias, Mover para…) e "Por que aqui?" (motivos extras, horário, foto com crédito); por dia: Ver no mapa, Rota do dia no Google Maps, Adicionar um lugar (ou "Guardar para depois"); seção **Ideias**; Resumo (clima em acordeão), Orçamento (divisão em acordeão), plano B de chuva; aviso de edição que some sozinho + "Desfazer alterações".
6. **Mapa:** desktop ≥ 1280 px em três colunas (resumo | dias | mapa fixo); celular "Lista | Mapa".
7. **Salvar / Minhas viagens** (`/prototipo/viagens`): lista no aparelho (próximas primeiro; mês em destaque), abrir, renomear, duplicar, apagar; atalho no cabeçalho; a viagem salva acompanha cada edição.
8. **Compartilhar:** link "só ver" (`ver=1`, sem o id salvo) por compartilhamento nativo ou WhatsApp; quem abre vê sem controles de edição e tem "Editar uma cópia".
9. **PDF:** layout A4 próprio (`PrintView`), pela impressão do navegador (dica para "Salvar como PDF" no celular). Gerar o arquivo direto com `@react-pdf/renderer` continua opcional.

---

## 9. Pesquisa de concorrentes (30/11/2026, resumo)

- **Wanderlog:** lista + mapa, cor por dia, colaboração ao vivo grátis; Pro (~US$ 40/ano) cobra offline, rota otimizada, Gmail, PDF. Reclamação nº 1: trial que cobra e reembolso negado; guias com dados errados.
- **Mindtrip:** perguntas de estilo + chat (texto/voz) + mapa; exige login antes de mostrar valor (segundo concorrente); IA erra datas.
- **Layla:** chat com vídeos e preços; editado só pelo chat; comprada pela Expedia (31/07/2026).
- **TripIt:** linha do tempo das reservas por e-mail encaminhado; Pro com alertas.
- **Stippl:** linha do tempo por hora e melhor orçamento grátis (divisão por pessoa). **Polarsteps:** diário de viagem, receita do livro impresso.
- **Oportunidade:** nenhum faz orçamento antes da viagem; PDF/offline grátis; dados com fonte; ônibus/carro; família; conhecimento local em português.

---

## 10. Qualidade e revisão

- **Checagens:** `npm test` (237 testes em 30/11), `npm run typecheck`, `npm run data:validate`.
- **Personas:** `npm run -s eval:personas` (relatório campo a campo) e `personas.test.ts` (exige zero erros fora das lacunas aceitas).
- **QA da jornada:** `npm run qa:journey` (precisa do `npm run dev` rodando; `QA_URL` para outro endereço). 21 checagens com prints em `.cache/qa/<data>/report.md`. Último resultado: **21/21**.
- **Revisores** (`.claude/agents/`): `product-critic`, `ux-critic` (sem web), `travel-critic`, `seo-critic` (com web), `marketing-strategist` (com web; crescimento e aquisição, criado em 30/11). Só revisam; o resultado chega ao tech lead filtrado, com opinião.
- **Rotina `/revisao`:** roda tudo isso sem pedido após toda entrega maior (não em mudanças pequenas, por causa da cota).

---

## 11. Estado na URL (referência)

- **Viagem:** `destino` (florianopolis | urubici | bombinhas | auto), `de` (código IBGE ou `ext-<slug>`), `adultos`, `criancas` (idades), `idosos`, `pet`, `mobilidade`, `dias`, `mes`, `inicio`, `orcamento`, `categoria`, `chegada`, `lugares`, `ritmo`, `horario`, `comida`, `restricoes`, `noite`, `locomocao`, `badalado`, `conhece`, `ocasiao` (inclui `proposal`), `evitar`.
- **Roteiro:** `versao`, `horarios=periodos`, `pular`, `fixo` (gramática acima), `ideias` (slugs), `salva` (id da viagem salva neste aparelho), `ver=1` (só ver).
- **Reservas:** `hosp` (id da hospedagem do OSM que a pessoa reservou; vira a base), `chega` e `parte` (HH:MM do voo ou ônibus). Dados pessoais (nº do voo, nome digitado) nunca vão na URL.
- **Jornada:** `passo` (quiz), `ja` (perguntas já respondidas pelo texto), `via=texto`.

---

## 12. Pendências e próximos passos

**Reservas (feitas em 30/11, a completar):**
- Conferir num navegador real os links inferidos (Booking com idades, Hoteis.com com crianças, Skyscanner `childrenv2`, data na ClickBus) e criar uma checagem periódica dos links.
- Buscar o id do Hostelworld para Urubici e Bombinhas.
- Trocar por links de afiliado quando os programas aprovarem (Booking/Travelpayouts, Skyscanner, ClickBus).
- E-mails reais de confirmação como fixtures do leitor (Booking, Airbnb, Azul, Gol, LATAM, ClickBus).
- Hotel fora do nosso mapa: hoje fica só anotado (não vira base). Futuro: geocodificar o endereço (atenção à política do Nominatim).

**Aceitos em 30/11, a fazer:**
- Dividir o orçamento entre N famílias/casais.
- Home e voz: uma mensagem por vez, hero mais curto no celular, exemplos tocáveis, textarea sem alça.
- Selo "dados conferidos em dd/mm" (só com uma data real dos dados).
- Login com Google + sincronização de "Minhas viagens" (exige primeira escrita no D1, sessão, política de privacidade).

**Do MVP (critério de pronto):**
- Afiliados reais (Travelpayouts, Booking, ClickBus, GetYourGuide/Civitatis) — inscrição exige domínio e site no ar.
- PDF: layout próprio feito em 30/11. Falta QR code nos links de reserva (pede biblioteca pequena ou gerador próprio) e, se quisermos arquivo direto sem a janela de impressão, `@react-pdf/renderer` por `import()` no clique.
- Revisão de moradores (local-facts, tabela bairro → região, Urubici e Bombinhas).
- Open-Meteo comercial ou troca de fonte; domínio e INPI.
- Teste com 20 pessoas reais (nota ≥ 4,5). Antes: 5–8 pessoas no celular.
- Reconferir `airport-routes.json`.
- Lacuna de dados: em Urubici (base rural) os jantares ficam vazios (sem restaurante mapeado a até 8 km).

---

## 13. Perguntas em aberto

- Pousadas parceiras: comissão por hóspede encaminhado ou só divulgação do link? (Pagamento por posição está fora em qualquer caso.)
- Formato do teste com pessoas: presencial ou remoto?
- Viagem salva quando os dados mudam: recalcular em silêncio ou avisar "calculada em dd/mm"?

---

## 14. Como o tech lead trabalha (regras e preferências acumuladas)

**Sobre ele e a conversa**
- Tech lead, 10 anos de programação, mora em Florianópolis. Quer conversa de par técnico: direta, sem explicar o básico, questionando o que não faz sentido.
- Conversa e textos de interface em **português**; código e nomes técnicos em **inglês**.
- No máximo **3 perguntas** por vez. Com mais de um caminho, mostrar opções com trade-offs curtos e **recomendar um**.

**Antes de agir**
- Antes de um módulo novo, **propor o desenho** (dados, contratos, arquivos) e esperar o ok. Pedidos que contradizem a especificação: apontar antes.
- Decisões de produto e escopo são dele. Quando ele diz "sim para todas", seguir as recomendações apresentadas.

**Como entregar**
- Código completo, testado, com tipagem estrita, sem TODO escondido.
- Toda entrega relevante: testes, typecheck, validação de dados e, se for visual ou de fluxo, a rotina `/revisao`: QA no navegador com prints e os revisores pertinentes. A rotina roda sem ele pedir, porque ele não quer testar à mão o que os agentes podem antecipar.
- Os revisores (`product-critic`, `ux-critic`, `travel-critic`, `seo-critic`) só revisam. O resultado chega a ele filtrado, com opinião, nunca o relatório bruto.
- Atualizar este arquivo (histórico datado) e o CLAUDE.md a cada entrega.

**Permissões**
- **Commit, push e deploy só quando ele pedir.**
  - Deploy de teste feito a pedido em 09/11 e 30/11/2026.
  - Primeiro commit e push a pedido em 30/11/2026.
- Contas **só pessoais**: Claude `orlandokauan.barros@gmail.com`, GitHub `kauan97` pelo host `github-pessoal`, Cloudflare pessoal. **Nunca** usar contas do trabalho nem mencionar o empregador em código, commits ou textos.
- **Nenhuma ferramenta paga nova.** IA só offline, no Claude Code e na assinatura Pro; nada de API paga do Claude.
  - Antes de qualquer custo, avisar.
  - Bibliotecas gratuitas e dados abertos são ok: MapLibre, OpenFreeMap, Overture, DuckDB como dependência de desenvolvimento.
- Revisores consomem a cota do Pro: usar em entrega maior, não em mudança pequena.

**Como ele testa**
- No celular pelo IP da rede local (`allowedDevOrigins` libera 192.168.* e 10.*). A voz exige HTTPS, então só funciona no link de teste (`workers.dev`).
- Ele valida ideias com pessoas reais (uma agência de viagens deu feedback) e pediu personas para simular usuários.

## 15. Estado ao fim da sessão de 30/11/2026

- **Tudo commitado** no primeiro commit (branch `main`) e **publicado** no link de teste.
- **Checagens:** 237 testes, typecheck limpo, `data:validate` ok, QA da jornada 21/21, personas 184/185 (1 lacuna aceita).
- **Servidor dev** desta máquina: `npm run dev` na porta 3000 (não vai pelo git; é só subir de novo).
- **Perguntas em aberto e próximos passos:** seções 12 e 13. Sugestão de ordem:
  1. "Não achou? Marque no mapa";
  2. preenchimento e revisão dos lugares do Overture mais relevantes, para entrarem na recomendação;
  3. ampliar a importação do OSM (lanchonete, sorveteria, casa noturna);
  4. conferir num navegador real os links de reserva inferidos;
  5. dividir o orçamento entre grupos, e os ajustes da home e da voz;
  6. PDF de verdade e afiliados;
  7. teste com pessoas.

