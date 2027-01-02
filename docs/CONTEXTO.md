# Roteiro SC — contexto vivo do projeto

> **Para que serve:** retomar o trabalho em qualquer sessão do Claude Code (inclusive em outro PC) sem perder nada. É a memória longa do projeto: o que é, o que decidimos e por quê, o que existe no código, como testar e o que vem a seguir.
> **Regra:** toda entrega relevante atualiza este arquivo (seção 4, histórico; e as seções afetadas). Última atualização: **23/12/2026** (ver "23/12/2026" na seção 4).
>
> Hierarquia de fontes: [especificacao-planejador-viagens.md](../especificacao-planejador-viagens.md) é a fonte de verdade do produto; [CLAUDE.md](../CLAUDE.md) resume a especificação e as regras de trabalho (carregado sozinho em toda sessão); este arquivo detalha estado, histórico e o "porquê". Se um pedido contradisser a especificação, apontar antes de seguir.

---

## 1. Como retomar (outro PC ou sessão nova)

O repositório é **github.com/kauan97/planejai** (privado ou público conforme a configuração do GitHub; primeiro commit em 30/11/2026). Uma sessão do Claude Code carrega o `CLAUDE.md` sozinha; este arquivo traz o resto.

### 02/01/2027 (5): arte nova do story do Beto Carrero (no ar)

- A arte antiga parecia anúncio forçado (tech lead). A nova traz a dica da fila virtual em cima da foto limpa, uma linha com o cupom e "parceria" uma vez, pequena.
- No `story-art.mjs`, a entrada de `ticket-stories.json` com `headline`, `detail` e `ask` usa esse layout; as outras artes seguem iguais. Se funcionar, dá para levar às demais.

### 02/01/2027 (4): Personalizar que voltava sozinho, quiz lento no celular e pergunta de uma opção só

- **Quiz:** cada pergunta fazia um pedido ao servidor (`router.push` na mesma tela) e só trocava depois: ~1 s em 4G, ~7 s com sinal ruim, com o botão parecendo morto. Agora a troca é no aparelho (`goToStep` em `Planner.tsx`, histórico nativo) e funciona até sem rede. Toque repetido na pergunta que já está saindo não duplica o histórico. Só a passagem para "Montando" usa a rede.
- **Personalizar:** o card abria e voltava ao roteiro. Não foi reproduzido; a causa mais provável é o segundo toque num celular lento, que fechava o card. Agora o toque durante a virada (e até 300 ms depois) é ignorado, com limite de 2 s. Também foram cobertos: recarga da página com ele aberto (volta aberto), evento de histórico sem estado e o tour da 1ª visita abrindo por cima.
- **Pergunta com menos de 2 opções não aparece** (`coreQuiz`), em qualquer cidade, par ou idioma. Ex.: Urubici de ônibus só oferecia carro alugado na locomoção. Nada é presumido na resposta: o motor decide como em "Tanto faz".
- **Testes:** um teste percorre todas as cidades e pares; a jornada ganhou "Quiz sem rede" (Florianópolis e Urubici de ônibus) e "Personalizar: toque duplo abre e fica aberto".
- **Lição:** navegação entre estados da mesma tela não pode depender de rede; testar com a rede cortada.

### 02/01/2027: ingressos, 2º lote (no ar)

- **Motivo:** primeira venda pelo nosso link em 01/01, depois de uma pessoa tocar várias vezes no mesmo botão.
- **"Abrindo…"** no toque, na home, nos guias e no roteiro, e toque repetido conta uma vez só em `ticket_clicks` (`_ui/ticket-tap.ts`). Comparar com antes de 02/01 exige esse desconto.
- **Beto Carrero World** em destaque acima das abas da home e com botão em mais três guias de BC (texto, título e URL dos guias sem mudança).
- **"Algum lugar imperdível":** até 3 parques como sugestão de um toque, e a busca por "parque", "zoológico" ou "aquário" acha o lugar pelo tipo (`park-search.ts`). A ordem é notoriedade, nunca comissão.
- **QR de ingresso no PDF** (decisão do tech lead, muda a regra "nada de afiliado no PDF"): só das atrações do roteiro, por `/i/<id>?de=pdf`.
- **Validade:** as ofertas somem sozinhas por volta de 27/01/2027 se ninguém conferir de novo.

### 01/01/2027: reels sem contador de dicas e sem "a mais importante" de fórmula (pedido #14)
- **Decisão do tech lead:** o contador de dicas ("1/4", "N/5", número na pílula, "5 praias" no título) faz a pessoa sair antes; sai de todos os reels novos. "A dica mais importante tá no final" e "Agora, a mais importante:" só quando a última dica for de fato bem mais importante (segurança, multa, algo que estraga a viagem).
- **Onde ficou:** CLAUDE.md (regra "Final cheio"), [padrao-reels.md](marketing/padrao-reels.md), a pauta de reels e a skill `reel-mapa`. A sessão de vídeos foi avisada. Reels já publicados ou aprovados não mudam.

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
6. **Cloudflare (só para deploy):** `npx wrangler login` com a conta pessoal (orlandokauan.barros@gmail.com). Deploy de teste: `npm run deploy` → https://roteirosc.com.br (o `workers.dev` fica desligado desde que o Worker tem domínio próprio).
7. **Atenção ao `gh` CLI:** neste PC ele estava logado como `orlandokauan`, e não `kauan97`. Antes de usar `gh`, rode `gh auth status`. Se não for `kauan97`, use `gh auth login` ou só git por SSH.

### 1.2 O que NÃO vai pelo git (e como recuperar)
- `node_modules/` e `.next/`: `npm install` e `npm run dev` recriam.
- `.cache/http/`: respostas gravadas das APIs da importação. Sem ele, `npm run data:import` busca tudo de novo, precisa de rede e pode dar resultado diferente. Os dados já importados estão versionados em `data/`, então só é preciso para reimportar.
- `.cache/overture/`: linhas do Overture por release. `npm run data:overture -- --dest=<id> --release=2026-11-18.0` refaz (precisa de rede).
- `.cache/qa/`: prints do QA; `npm run qa:journey` refaz.
- `.cache/enrich/` e `.cache/review/`: lotes do preenchimento por IA, já aplicados em `data/<destino>/drafts/`.
- `.cache/video/`: os scripts dos reels e carrosséis (`anim/*.mjs`, `engine.mjs`, `gemini-tts.mjs`), o cache de voz da Gemini (`voice-cache/`, evita gastar a cota de 10 falas/dia), os clipes baixados e os MP4 (os `docs/marketing/posts/reels/*/*.mp4` também ficam fora). **Para produzir reel em outro PC, copie a pasta à mão** (sem `tmp*/`, `out/` e `node_modules/`; `cd .cache/video && npm install` recria). `keys.mjs` tem as chaves da Gemini e do Pixabay: copie por canal privado, nunca pelo git.
- Memórias do Claude (`~/.claude/projects/...`) e a transcrição da sessão: ficam na máquina; o conteúdo relevante está na seção 14.

### 1.3 Primeira mensagem sugerida numa sessão nova
> Leia o CLAUDE.md e o docs/CONTEXTO.md inteiros. Confira `git log -5`, rode `npm test`, `npm run typecheck` e `npm run data:validate`, e me diga em poucas linhas o estado atual e os próximos passos da seção 12. Siga as regras de trabalho da seção 14.

## 2. O produto em uma página

**Roteiro SC** (domínio `roteirosc.com.br`, desde 01/12/2026; antes Planejaí, só um nome provisório: `planejai.com.br` é de outra pessoa): planejador de viagens web, gratuito para o viajante. A pessoa diz quem vai, quantos dias, quanto quer gastar e de onde sai; recebe um **roteiro dia a dia** com chegada, hospedagem, locomoção, comida, lazer e orçamento, para ver na tela e baixar em PDF.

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

### 31/12/2026: recorte do site no fim e voz sem acelerar

- **Recorte do site no fim (tech lead, reel 34 em diante):** vai depois de "Agora, a mais importante:" e antes de "Compartilhe", nascido da última dica, para segurar mais gente até o final. O reel 33 (Beto Carrero) também passou o cupom ROTEIROSC para o fim, junto do site (pedido do painel).
- **Voz no ritmo natural (tech lead, reel 34: "voz muito acelerada e o tom de várias frases soa meio estranho"):** o 34 saiu da fila às 17h22, foi refeito com a Gemini em `TEMPO=1.0`, com frases faladas e uma fala cortada para caber em 58,7 s, e publicado às 18h29 nas 4 redes. Regra em [padrao-reels.md](marketing/padrao-reels.md).
- **Relevo do mapa 3D:** o AWS Terrain Tiles tinha buracos falsos (−1.800 a −4.700 m) em volta da Ilha de Porto Belo, que viravam blocos cinza no mapa. Os 75 tiles afetados de `.cache/video/broll/reveillon-bc3/dem` foram preenchidos com a mediana dos vizinhos (originais em `dem-orig-backup`).

### 31/12/2026: reels com tema de alta validade, para poder impulsionar

- **Decisão do tech lead:** os próximos reels priorizam tema de alta validade. Se um deles viralizar, ele impulsiona para atrair audiência e seguidores. Ele acompanha os números e escolhe o reel à mão: nenhuma sessão impulsiona nem precisa avisar.
- **Por quê:** o impulsionamento do reel 06 (R$ 203 em 7 dias, visitas ao perfil) coincidiu com ~327 seguidores por dia (24 a 28/12); depois que acabou, ~93 por dia (28 a 31/12). São cerca de R$ 0,12 por seguidor acima do ritmo atual, com a ressalva de que o reel já tinha viralizado sozinho. Os reels 29 (réveillon) e 30 (BR-101 no Ano Novo) alcançaram mais de 8 mil contas cada, mas o tema venceu na virada.
- **Regra de trabalho:** em [padrao-reels.md](marketing/padrao-reels.md) e [desenho-reels-automaticos.md](desenho-reels-automaticos.md).

### 31/12/2026: Métricas e Roteiros criados com o layout novo (no ar)

- **Métricas** abre com o que decide: de cada 100 que começam, quantos chegam ao roteiro; quantos baixam ou enviam; a nota. Depois, onde param, até onde leem, o que fazem, cliques em reserva, origem e destinos. O detalhe antigo ficou em "Ver mais". Erro no navegador aparece fora dele.
- **Roteiros criados:** quatro números, filtros pelo que a pessoa fez e uma tabela que vira cartões no celular, com o link para a jornada.
- **A jornada passa a levar a origem (`via`)**, para saber de onde veio quem começou e não terminou. Antes de 31/12 aparece "Sem origem".
- **Ingresso tocado dentro do roteiro grava dois cliques** (ingresso e passeio): a tela desconta o repetido.
- **Testes do motor:** com o PC ocupado, `trip-personas`, `classics` e `meal-variety` podem estourar o tempo. Repetir com o PC livre antes de procurar defeito.

### 31/12/2026: Jornadas refeita e dados guardados por 12 meses (no ar)

- **Prazo:** `journey_events` (era 30 dias), `trips`, `starts` e `steps` (eram 90) passam a ser apagados em 12 meses. O tech lead revê se o volume subir. O código do aparelho continua trocando a cada 30 dias, então a mesma pessoa vira outra depois disso. O filtro do admin ganhou "12 meses". Sino, pedidos, reportes e cadastros recusados não mudaram.
- **Registros novos:** dia lido até o fim, fim da página e ingresso tocado, com o nome. Valem só para visitas depois do deploy.
- **Tela Jornadas:** onde cada pessoa parou e, por pessoa, o que fez dentro do roteiro. Desenho em [desenho-painel-admin.md](desenho-painel-admin.md).
- **`/privacidade`** atualizada com o prazo e os registros novos.
- **Teste local de gravação:** o filtro de robôs descarta o navegador sem interface (`HeadlessChrome`); usar um user agent de celular.

### 31/12/2026: Falhas em produção à vista: vigia, erros do navegador e tela de erro (no ar)

- **Vigia** (`vigia-site.yml` + `scripts/site-watch.mjs`): de hora em hora, no GitHub Actions, abre a home e os scripts dela, um guia (outro a cada hora; avisa também se a home ou o guia vier com `noindex`), `/planejar`, um roteiro e os dados da cidade; só conta o que falhar duas vezes, com 1 minuto de intervalo. Lê também os 5xx de visitantes na última hora (limite: 10; só `eyeball`, porque os 504 internos do cache não são erro). Abre **uma** issue, atribuída ao dono, e a fecha quando o site volta. O repositório é público: só contagens, nunca endereço de visitante. Não roda JavaScript: roteiro que quebra na tela aparece no item seguinte.
- **Erros do navegador:** seção 6 de `docs/desenho-d1-gravacao.md`. Migração `0035_site_errors.sql`.
- **Tela de erro** em português e espanhol, com "Tentar de novo" (recarrega: a viagem está no endereço, e isso também busca os arquivos novos depois de um deploy) e "Ir para o início". `global-error.tsx` cobre a quebra do próprio layout.

### 31/12/2026: automações enxutas, publicidade discreta e reel 33

- **Comentários em post de outro perfil encerrados** (tech lead: "não ficou bom"). `parseInbox` do vigia só conta respostas nos nossos posts; o radar é disparado só às 14h (mais a rodada das ~7h do workflow).
- **Um horário de reel no vigia:** `REEL_HOURS = [11.75]`. Post a mais de 3 h do horário não ocupa a vaga, então um carrossel às 17h45 não esconde o reel das 11h45.
- **Publicação de reserva desligada no vigia:** quem dispara é o Worker `roteirosc-cron`. `WATCH_PUBLISH=1` religa a reserva.
- **Publicidade uma vez só** (tech lead: a palavra em tudo afasta o público). `ticket-gate.ts` aceita "#publi", "publicidade" ou "parceria" uma vez na legenda e não pede mais a palavra no 1º comentário; no vídeo vai uma etiqueta pequena "parceria" na cena do cupom.
- **Checklist diário** (`.claude/hooks/daily-reminder.sh`) atualizado: só respostas no radar; reel do dia nos modelos 32 e 30.
- **Teste do cron do publicador** (`admin.test.ts`) passou a conferir os crons do Worker (`workers/cron/wrangler.jsonc`). Ele falhava na main desde a troca do agendador e travaria o deploy diário dos guias.
- **Reel 33, Beto Carrero com menos fila** (01/01, 11h45, ilustrado): é a fase de roteiro, com voz grátis, 47,7 s. Tem a fila virtual grátis no app do parque, a altura mínima de 1,30 m e o cupom ROTEIROSC dentro do recorte do site. Ficou em aberto se o ingresso comprado na Parksnet entra no app do parque, e a legenda pede para conferir. Na primeira captura o motor pôs o Beto Carrero num sábado; com `inicio` numa terça, caiu numa quinta.
- **Sincronização da árvore compartilhada:** o trabalho sem commit de outras sessões foi mesclado em três vias sobre a main. Cópias velhas ficaram com a versão da main; `cli.ts`, `journey.mjs`, `PersonalizeTip.tsx` e `desenho-preco-restaurantes.md` também ficaram com a versão da main.

### 31/12/2026: o cupom vai aplicado no link da Parksnet

- Teste do tech lead: `cupom=ROTEIROSC` na URL já aplica o desconto. Conferido no navegador pelo nosso redirecionador, com o 8017 mantido, nas 20 páginas de atração, e no carrinho da Roda FG (R$ 44,00 → R$ 41,80, sem comprar).
- `ticketOffer` acrescenta o parâmetro só com cupom válido. Vale para home, guias, páginas de lugar, roteiro, /ig e `/i/` (stories já postados inclusive). O botão de copiar fica como garantia, com o texto "O cupom já vai no link; se o desconto não aparecer, cole no carrinho".
- Motivo: em 29/12, 8 das 16 pessoas que abriram um ingresso não copiaram o cupom.
- Meus testes de 31/12 somam cerca de 30 aberturas no portal com o 8017: descontar dos cliques do dia.
- A previsão de publicação do `/admin` passa a seguir as janelas do agendador (11h45–12h45 e 17h45–18h45): post marcado fora delas mostra a rodada seguinte (`PUBLISH_RUNS_UTC` em `src/admin/status.ts`, com teste contra o `publicar-social.yml`).

### 30/12/2026: reels alternam mapa 3D e ilustrado

- **Decisão do tech lead**, ao aprovar o reel 32 (Pomerode, 31/12 11h45): os modelos de que ele mais gosta são o mapa 3D (reel 32) e o ilustrado (reel 30, BR-101, publicado em 30/12 11h30). Os reels passam a alternar os dois, um rico por dia.
- **Reel 32, revisão 2** (pedido do painel): a voz diz "Pomerôde", e o reel passou de 38 para 60 s com quatro dicas novas: origem do pomerano, selo da ONU Turismo (2021), café colonial e zoo mais antigo de SC. A festa ganhou o traje típico completo, que dá entrada grátis "nas regras da festa". O travel-critic barrou "pomerano nas escolas" (fonte única) e o social-strategist pôs a Rota antes da curiosidade.
- **Onde ficou:** [docs/marketing/padrao-reels.md](marketing/padrao-reels.md) junta as lições das sessões de vídeo (formato da vez, ordem, fontes, pronúncia, legibilidade, ferramentas de cada formato), com uma linha no `CLAUDE.md` e o formato da vez em `desenho-reels-automaticos.md`.

### 30/12/2026: agendador no Cloudflare para o publicador

- **O que aconteceu:**
  - o reel 29 saiu às 18h11, e não às 18h00, porque foi disparado à mão;
  - o `schedule` do GitHub rodou de 3 a 4 vezes por dia, e não as 48 configuradas;
  - o vigia local estava parado desde 28/12, às 11h55.
- **O que mudou:**
  - o Worker separado `roteirosc-cron` (`workers/cron/`) dispara o `publicar-social.yml` a cada 15 min, só nas janelas de postagem: das 11h45 às 12h45 e das 17h45 às 18h45 (tech lead, 30/12);
  - o `schedule` do GitHub ficou nas mesmas janelas, como reserva;
  - story ou outra rede vencida fora da janela espera a seguinte;
  - está no ar, com o token gravado pelo tech lead, e o primeiro disparo automático foi às 13h00 de 30/12.
- **Desenho:** [docs/desenho-agendador-cloudflare.md](desenho-agendador-cloudflare.md).
- **Pendência:** trocar o token *fine-grained* antes de vencer (1 ano).

### 30/12/2026 (4): toques mais rápidos no celular (INP)
- **Sintoma:** em campo, INP p75 do planejar até 300 ms (35 medições; meta < 200). A conta inclui `/planejar/sugestoes`, e era ali: formulário e quiz já ficavam abaixo de 150 ms.
- **Causas e correções:** (1) o giro no botão da sugestão recalculava o motor inteiro dentro do clique → `computeSuggestions` em `useMemo`; (2) todo menu, passo do tour ou "Personalizar" redesenhava o `PrintView` escondido com os QR codes dos dias → `memo` com `samePrint`, e um desenho por texto em `qrSvg`; (3) `fmt` criava um formatador por preço → um só `Intl.NumberFormat`.
- **Laboratório (CPU 6×, build local; antes → depois):** sugestão → roteiro 568 (produção) → 80 ms; abrir todos os dias 1152 → 552; pular tour 352 → 208; mapa 432 → 216–272; personalizar 640 → 336–432; voltar para a lista 2184 → 1208–1336; menu ⋯ 496–824 → 368–496.
- **No ar em 31/12** (versão 91a56fd6): sugestão → roteiro em 80 e 120 ms em produção, com a mesma CPU 6×.
- **Falta:** o menu ⋯ gasta 200–330 ms no `showModal`, que deixa a página inteira inerte (`show()` custa ~8 ms). Saídas: popover com foco preso à mão, ou `content-visibility` nas seções (abre em ~55 ms, com risco na rolagem até as âncoras). Voltar para a lista remonta todos os dias. A transição sugestão → roteiro ainda leva ~0,6 s depois do toque.

### 30/12/2026 (3): ingressos fora da /ig
- O bloco de ingressos saiu da `/ig` a pedido do tech lead; segue na home, no roteiro e nos guias. O link do story geral passa a ser `/?via=story-ingressos-bc#ingressos`, e quem abre `/ig#ingressos` de um story antigo vai para o mesmo bloco da home.

### 30/12/2026 (2): evitar frutos do mar tira também sushi, temaki e poke
- **Regra (`isSkipped` em `engine.ts`, todas as cidades):** `semcozinha=seafood` barra também as casas japonesas e de poke, pela tag ou pelo nome. Exceção: quem pediu `cozinha=japanese` continua recebendo japonês. Evitar japonês não tira frutos do mar.
- **Medição (6 cidades, 8 perfis, todas as versões):** refeições em casa japonesa para quem evita só frutos do mar foram de 45 para 0; nenhuma refeição perdida e cerca de 3,9 opções por "Trocar".

### 30/12/2026: "Me recomende" de carro foge do pico previsto da BR-101 no Ano Novo

- **Motivo:** no reel 30 (BR-101 no Ano Novo), a ferramenta dizia "saia cedo" e "volte até umas 14h", e as duas sugestões caíam dentro do pico previsto pela Arteris. Decisão do tech lead (opção A): o motor passa a seguir a previsão, e o reel faz a ponte com a ferramenta.
- **Feito** (`road-peaks.ts`): horários de maior movimento da Arteris Litoral Sul de 30/12 a 04/01, com fonte e data. O "Me recomende" de ida e de volta, de carro, em viagem de até 5 h que passa pelo corredor (Palhoça–Curitiba, aproximado pela latitude), sugere sair **depois** do pico, nunca antes (travel-critic: ninguém dirige virado na manhã do dia 1º). O motivo cita a Arteris e o Waze. Fora dessas datas, nada muda: o dado vence sozinho.
- **Fica de fora:** Porto Alegre–Floripa (BR-101 Sul, outra concessão), a serra (BR-282) e as viagens longas.
- **Testes:** `road-peaks.test.ts` e 7 casos em `travel-times.test.ts`; suíte 1.881/1.881.

### 29/12/2026 (6): primeiro dia de ingressos com anúncio, muita visita e nenhuma venda

Leitura às ~17h50, no D1 (só pessoas, sem robôs), mais os prints do anúncio e do portal da Parksnet. Só análise: nada mudou no site.

- **O que aconteceu:** 303 pessoas na home (27 no dia 28). 261 vieram do anúncio e 42 do resto.

| Origem | Pessoas | Abriram um ingresso | Taxa |
|---|---|---|---|
| Anúncio | 261 | 6 | 2,3% |
| Resto (bio, stories, busca, direto) | 42 | 10 | 24% |

- **Anúncio:** R$ 18,71 gastos de R$ 280, R$ 0,08 por visita, 3 seguidores, 0 venda. Saiu a ~R$ 3,10 por pessoa que abriu um ingresso. **Cancelado pelo tech lead no mesmo dia.**
- **Zero venda ainda não prova defeito:** com só 16 pessoas abrindo ingresso, zero é o esperado mesmo com 2% a 3% de compra (taxa suposta, não medida).
- **Comissão:** 10% no ingresso das nossas atrações, inclusive Beto Carrero. Tabela e contas em [plano-monetizacao.md](plano-monetizacao.md).

**Aprendizados:**
1. **Visita barata não é intenção de compra.** 247 das 261 pessoas do anúncio não tocaram em nada. O número a olhar é o custo por pessoa que abre um ingresso, não o custo por visita.
2. **Fazer a conta do retorno antes de anunciar.** Um pedido de 3 ingressos rende ~R$ 22, então quem abre um ingresso vale R$ 0,45 a 0,67. O anúncio custava 5 a 7 vezes isso.
3. **Provar no orgânico primeiro.** Não anunciar ingresso de novo antes da 1ª venda orgânica ou de 100 a 150 pessoas abrindo ingresso.
4. **Todo anúncio com link próprio:** `roteirosc.com.br/?via=ig-ads#ingressos`. Desta vez a origem teve de ser deduzida do `fbclid`.
5. **Separar o teste do clique real.** O portal mostrou 95 cliques no dia 29 e o nosso D1, 28; até 22 são testes nossos por `curl`, e o resto segue sem explicação. Até lá, a referência de cliques é o D1, e a de vendas é o portal.
6. **Metade desiste antes do cupom:** 8 das 16 pessoas não copiaram o código. O motivo ainda não é conhecido.

**Próximos passos:** dar mais espaço ao Beto Carrero em stories e reels (a Roda FG segue como isca, por ser a mais clicada); falar com família e grupo; manter os stories com link. A comissão pesa só na divulgação: o motor e a ordem no roteiro continuam sem saber dela.

### 29/12/2026 (5): quem evita frutos do mar não recebe casa "regional" sem cardápio conferido
- **Regra (só no litoral, `mayServeSeafood` em `engine.ts`):** com `semcozinha=seafood`, saem as casas cuja tag é só `regional`, `brazilian` ou `local`, e as sem tag com nome de petiscaria, rancho, "do mar" ou "sabor/tempero da ilha". Nome que já diz outra cozinha (Uai de Minas, Rosa Grill, Cozinha da Mamma) fica. Nada disso aparece na tela como fato.
- **Conferidas na web:** Ilha Formosa (Florianópolis) e Zequinha (Barra de Ibiraquera) são de frutos do mar e entraram em `seafoodHouses`. Araçá Silvestre, sem cardápio encontrado, está em `uncheckedMenu`.
- **Bug anterior corrigido:** no jantar de luxo, a última saída devolvia casa de frutos do mar. Agora ela só vale na releitura final (`mealReach === 2`), depois de aceitar casa sem avaliação nossa.
- **Medição (6 cidades, 8 perfis, todas as versões):** nenhuma refeição perdida, nenhuma casa a evitar, cerca de 4 opções por "Trocar".
- **Limite:** perto de 70% das casas do litoral não têm tag de cozinha; as de nome neutro continuam entrando, com o aviso "confira o cardápio".

### 29/12/2026 (4): preço do restaurante é da casa, preferências guardadas e três correções

Desenho e números em [desenho-preco-restaurantes.md](desenho-preco-restaurantes.md) (etapa 1 de 3).
- **Preço por casa:** `mealRange` (`engine.ts`) não olha mais a categoria da viagem. Com fonte, vem de `data/<destino>/meal-prices.json` (8 casas, 12 meses de validade); sem fonte, faixa fixa pelo nível da casa, marcada como estimativa. A categoria pesa só na escolha da casa.
- **Base diária de comida** recalibrada para o cartão da sugestão bater com o roteiro (teste em `meal-price.test.ts`).
- **Evitar cozinha:** "japonesa" e "frutos do mar" barram a casa pela tag, pelo nome e por uma lista curada (`seafoodHouses` em `local-facts.ts`, com fonte: LuLa, Oliveira, Francielle, Âncora, Petisqueira Alirio, Das Antiga Taquaras), em toda refeição e no Trocar (`skip-cuisine.test.ts`). Casa "regional" ou sem tag, sem fonte sobre a cozinha, ainda pode entrar.
- **O roteiro abre no topo:** ao abrir, recarregar e voltar (`RoteiroClient.tsx`); link para uma parada (`#parada-…`) continua indo até ela.
- **Personalizar fica 3 h no aparelho** (`tune-memory.ts`) e volta no próximo roteiro. A URL sempre vence; "Desfazer" também apaga da memória; link de "só ver" não grava. Gestante, orçamento e campos do formulário ficam fora; nada vai ao servidor. A página de privacidade diz isso.
- **`eval:trips` estrito:** 4 perfis passam do teto (p11, p25, p29, p43), porque o preço das casas baratas ficou mais realista.

### 29/12/2026 (3): ingressos nos guias "BC em 3 dias" e "Verão com crianças"

Pedido do tech lead, com publicação autorizada. O bloco `texto` dos guias aceita `ingressos` (ids de atrações com oferta nossa; um teste barra atração sem vendedor) e mostra um cartão no fim da seção (`TicketList`).
- **BC em 3 dias:** Beto Carrero; no plano B de chuva, Oceanic Aquarium e Classic Car Show.
- **Verão com crianças:** Unipraias e Beto Carrero, além dos três que já tinha.
- URL, title, H1 e texto iguais. O que olhar no Search Console por volta de 05/01/2027: posição e cliques dos dois guias, antes de levar os botões a Pomerode.

### 29/12/2026 (2): ingressos por cidade em abas na home (no ar em 29/12)

Pedido do tech lead, com publicação autorizada.
- **Home:** "Ingressos em Santa Catarina" com abas de BC (8, já aberta), Pomerode (5), Penha (2), Itapema (1) e Itajaí (1). Todas as 17 atrações têm imagem: 6 com foto livre, 11 com desenho nosso. O botão "Copiar cupom" fica fixo no topo da seção em qualquer aba.
- **Oito atrações novas**, com cupom testado no carrinho e preço oficial conferido em 29/12. A tabela, as que ficaram de fora e o motivo estão em `docs/desenho-ingressos-afiliados.md`.
- **Links:** todos com `/roteirosc` e `bookingAgency=8017`, travados por teste.
- **Crédito das fotos** o mais discreto possível na home (pedido do tech lead): "i" sem fundo, texto dentro da foto.
- **`/ig`:** as mesmas cidades, em acordeão.
- **Pendente:** botões de Pomerode nos guias e páginas de lugar por volta de 05/01/2027, depois de olhar o Search Console; pedir à Parksnet autorização para usar as fotos das atrações.

### 29/12/2026: artes de story para as 9 atrações, Beto Carrero e link da bio

- **Stories:** `/admin/stories` com 9 artes. Novas: Beto Carrero e Cristo Luz (foto do Commons, crédito na arte), Barco Pirata, Classic Car Show e Aventura Jurássica (desenho nosso em `scripts/story-art.mjs`, porque não há foto livre).
- **Ofertas novas:** Beto Carrero, Barco Pirata, Classic Car Show e Aventura Jurássica, com o preço oficial conferido em 28/12 e igual ao da Parksnet. Aparecem na home, na `/ig` e nos guias que citam a atração. Beto Carrero mostra "em Penha" (`city` no ingresso).
- **De fora:** Space Adventure (sem o cupom, R$ 20 mais caro que a bilheteria oficial), Aventura Pirata e Multiparque (preço oficial não conferido).
- **Bio do Instagram:** aponta para `roteirosc.com.br/#ingressos`, que abre a home no bloco de ingressos (decisão do tech lead).
- **Publicador:** `publicar-social.yml` roda a cada 15 minutos e `esperar-post.yml` segura a hora exata, sem depender do PC.
- **Cupom em evidência na home (29/12, ok do tech lead):** o botão de copiar fica junto do título "Ingressos em Balneário Camboriú", maior, com ícone de cupom e "Copiar cupom" (`CopyCoupon` com `icon`). Na `/ig` e nos guias o botão continua o menor. `qa:layout` da home 48/48.

### 28/12/2026 (6): ingressos na home, link com `/roteirosc` e Cristo Luz (no ar em 28/12)

- **Bloco de ingressos na home, no ar** (`HomeTickets.tsx`): links diretos à Parksnet, botão de copiar o cupom, linha no hero que leva ao bloco, origem `home` na medição. Só em português; title e H1 iguais. Suíte 1.690/1.690, `qa:layout` da home 48/48, CLS 0. O ux-critic pediu a linha no hero, o botão de copiar, o aviso antes dos links e a lista mais baixa (478 → 413 px).
- **Ingressos: link, destaque e Cristo Luz, no ar:** links pelo `link.parksnet.com.br/roteirosc/...`; cartão laranja com o cupom que copia no toque (`CopyCoupon.tsx`) na home, nos guias, nas páginas de lugar e na `/ig`; a palavra "Publicidade" saiu do site e ficou a ★ com "link de parceiro"; Cristo Luz entrou como 5ª atração, com o preço oficial conferido. Suíte 1.776/1.776, `qa:layout` 660/660.
- **Reel especial de BC:** storyboard aprovado em 28/12 (especial-bc-verao/storyboard.md), para 29/12 às 12h. O rascunho 2 é todo ilustrado, sem foto nem vídeo real (exceção à regra da imagem real, pedida em 28/12), com bonecos humanos no meio e a coruja só na primeira e na última cena.

### 28/12/2026 (5): satisfação do roteiro (5 pontos), ônibus com duas passagens e datas de ida e volta

Pedido do tech lead. Desenho em `docs/desenho-satisfacao-roteiro.md`. No ar em 28/12/2026, com o ok do tech lead.

- **Link quebrado da DeÔnibus:** cada botão agora só existe se o trecho estiver no sitemap público deles. Sem linha direta, o motor procura uma troca de ônibus e a tela mostra duas passagens, na ordem (Caraguatatuba → São Paulo → Balneário Camboriú). Sem trecho nenhum, não há botão. `data/br/deonibus.json` guarda 1.940 cidades com plano e 1.330 trechos; `npm run data:deonibus` regera, `npm run data:deonibus:check` confere, e o workflow `conferir-onibus.yml` roda a conferência toda terça às 9h.
- **Datas no texto inicial:** "ida 12/02 e volta 17/02" vira 6 dias, com as duas datas.
- **Tarde vazia:** vira sugestão com nome e motivo perto da última parada, com "Incluir". Só fica livre quando não há nada curado por perto.
- **Ponto alto:** uma parada por viagem (uma por cidade na viagem combinada) ganha o selo, de acordo com a categoria.
- **"Você pediu":** linha no topo com o dia de cada pedido; o que não coube diz o motivo conhecido.
- **Chegada e volta:** a troca de ônibus soma 2 h de espera estimada; volta de 9 h ou mais vira dia de estrada.
- **Avisos:** no máximo 2 por dia, o resto em "Mais N dicas" (no PDF saem todos). 27 textos genéricos de Urubici reescritos com fonte. Segurança e estrada vêm primeiro e nunca ficam escondidas (`Day.mustRead`).
- **Nota:** aparece depois de baixar o PDF; "O que faltou?" só depois da nota.
- **Revisão (product, ux e travel):** a ideia da tarde repetia lugar de outro dia (agora é escolhida com todos os dias prontos) e não dizia que pet ou acesso não foram conferidos; o ponto alto caía em praia fria; a troca de ônibus não aparecia na lista "Reservar"; gestante recebia bar no pôr do sol; o aviso do Morro da Igreja saía em quem já ia lá. Tudo corrigido, com teste.
- **Dica do Personalizar:** em celular lento, ela disparava no meio do deslize de volta ao topo (depois de fechar o tour) e se gastava. Agora só conta quando a página para mesmo (`PersonalizeTip.tsx`).
- **32 perfis simulados de novo, antes das correções da revisão:** média 4,6 e 10 de 32 baixariam o PDF (rodada anterior: 4,5 e 10). Sem melhora mensurável. O que segura a nota: preço de restaurante pela categoria da viagem e não da casa; o motivo da viagem (Oktoberfest, surfe, história) não molda os dias; datas automáticas em feriado ou janeiro chuvoso; orçamento que "cabe" com ingresso caro de fora.

### 28/12/2026 (4): só links de afiliado no roteiro e ingressos com cupom, fases 1 e 2 (no ar em 28/12)

- **Decisão do tech lead:** o roteiro mostra só link com afiliado nosso, mais Booking, Airbnb e Rentcars. Revoga "os mesmos botões com ou sem parceiro" (04/12). Motivo: ter receita para impulsionar os reels.
- **Feito:** o filtro fica em `withPartners` (`booking.ts`, `PLAIN_ALLOWED`), antes do corte em 2 botões. Saíram Civitatis, Google Voos, Skyscanner, ClickBus, Buser e Hostelworld; cada um volta sozinho ao entrar em `AFFILIATES`.
- **Efeitos:** o bloco de busca de voo some inteiro; ônibus só aparece com rota conferida da DeÔnibus; o Mochileiro volta a ter o Airbnb.
- **Ingressos com a Parksnet, fases 1 e 2** ([desenho-ingressos-afiliados.md](desenho-ingressos-afiliados.md)):
  - **Site:** botão no roteiro, nos guias de BC e na página do lugar (`TicketButton.tsx`), seção na `/ig` e link curto `/i/<atração>` (302, `noindex`). A oferta some sozinha 30 dias depois da última conferência (`tickets.ts`).
  - **Medição:** tabela `ticket_clicks` (migração 0034, **aplicada em produção em 28/12**), só contagem por dia, atração, vendedor e origem.
  - **Redes:** `/admin/stories` com 4 artes para baixar e o link para copiar; `social cupom <id>`; trava no `social check`/`stage`; cena animada do cupom nos modelos de reel.
  - **Cupom `ROTEIROSC`:** testado no carrinho em 11 atrações de BC, válido em 10 (Beto Carrero não validado). Aparecem só as 4 com preço oficial conferido.
  - **Ajustes dos revisores (SEO, viagem e UX):** na `/ig`, os ingressos vêm logo depois do post mais recente; nas listas a linha é "Publicidade · cupom ROTEIROSC", com o aviso completo uma vez por guia; os nomes são iguais aos das artes; `onde-ficar` não tem botão. As dicas dos stories foram corrigidas pelos sites oficiais.
  - **Prazo:** guia e página de lugar são HTML estático. As ofertas atuais vencem em 27/01/2027: até lá, reconferir preço e cupom e publicar de novo.

### 28/12/2026 (3): capa própria no YouTube

- **Causa:** o YouTube recusava a capa porque o canal não tinha o telefone verificado. O tech lead verificou, e a API passou a aceitar.
- **O que mudou:** o `capa-youtube.yml` (`social youtube-cover <id>`) reenvia só a capa, sem mexer no vídeo. Reels 21, 24 e 06 trocados e conferidos na imagem que a aba Shorts usa.

### 28/12/2026 (2): CSS das páginas públicas separado do da ferramenta (no ar em 28/12)

- **O que mudou:** o `prototipo.module.css` (210 kB) virou dois. Ele ficou com o que as páginas públicas usam (81 kB), e o que só a ferramenta usa foi para o `tool.module.css` (128 kB). Saíram 9 classes sem uso.
- **Ganho:** guias, destinos e Sobre baixam 15,6 kB de CSS comprimido em vez de 28,4 kB (−45%). O `/planejar` sobe cerca de 2 kB no total.
- **Como usar:** tela da ferramenta importa `s` de `(app)/toolStyles.ts`, que junta os dois arquivos; página pública importa só o `prototipo.module.css`. Classe nova da ferramenta entra no `tool.module.css`. Classe que existe nos dois vira dois nomes separados por espaço, então não serve em `classList` nem em seletor. O `css-split.test.ts` barra os erros.
- **Conferência:** estilo calculado de cada elemento, antigo × novo, em 25 telas (celular, tema escuro, desktop e impressão), sem diferença.

### 28/12/2026: reposts nas outras redes e skeletons do admin (pedidos #10 e #11)

- **Fila própria no YouTube, Facebook e TikTok:** cada rede aceita `publishAt` no `post.json`; o Instagram não muda. Os 5 reels com mais visualizações no Instagram saem primeiro nas outras redes, sem "Amanhã: ..." nem "link na bio": 06 (TPA), 16 (SC-401), 19 (Praia do Rosa), 13 (praias de Bombinhas) e 05 (vento sul), de 28/12 11h45 a 30/12 11h45. O 04 (Natal no Vale) tinha mais visualizações que o 13 e o 05, mas o tema acaba em dezembro.
- **Em espera:** o 25 sai nas outras redes em 30/12 17h45 e o 26 em 31/12 11h45. O reel aprovado depois entra no fim dessa fila sozinho, ~5 horários atrás do Instagram.
- **Skeletons do admin:** os cartões encolhiam até virar uma faixa no meio da tela (margem automática dentro de `grid`) e o menu ficava aberto por cima. Agora usam a moldura real da tela (`adm-main`, larga em Métricas, Jornada e Roteiros), o menu fecha no toque e um filtro da mesma tela só esmaece a página.

### 27/12/2026 (9): usuários simulados, limpeza do código e Lighthouse

Pedido do tech lead. No ar em 28/12/2026.

- **Usuários simulados:** 32 perfis (grupos, idades, bolsos, origens e temperamentos diferentes) geraram o roteiro pelo "Conte sua viagem" e pelo formulário e criticaram o que receberam, em 3 rodadas. Nota média 3,7 → 3,9 → 4,5 (de 10); baixariam o PDF 4 → 6 → 10 de 32. A 3ª nota é anterior aos últimos ajustes. Serve para achar defeito, não para prever nota de gente.
- **Leitura do texto livre:** hora de saída, orçamento, pernoite na estrada, cidade citada e grupos lidos com mais acerto; o que não dá para atender é dito na tela.
- **Dias:** a manhã depois da balada começa às 10h30 e a balada só cai em sexta ou sábado; sem trilha no dia da volta quando já houve outra; mar abaixo de 20 °C encurta a praia (2 h) sem tirá-la do inverno; um pôr do sol em praia voltada para o oeste quando há uma perto; 2ª vinícola em viagem de 4 dias ou mais para quem pediu; cadeirante com até 4 paradas; barco sem bebê; jantar 2h30 depois do café colonial; café entre os planos de chuva; penalidade para restaurante muito concorrido.
- **Estrada:** velocidade calibrada com o OSRM (erro médio do tempo 13,7% → 7,7%); almoço no caminho na troca de cidade, na tela e no PDF.
- **Avisos novos:** fuso de quem vem de AM, RO, RR, MT, MS e AC; quem viaja só; jantar de 12/06.
- **Limpeza:** saiu o `LinkPending.tsx`, 19 classes do `prototipo.module.css` (−6 kB), 11 textos sem uso por idioma e exportações sem quem as importasse. `sharp` declarado no `devDependencies` (era usado sem estar lá).
- **Lighthouse:** medido em produção local (`next start`), 22 páginas-tipo e as outras 67 do sitemap, celular e desktop.
  - **Públicas:** desktop 99–100 em tudo; celular 78–94 de desempenho (maioria 85–91) e 100 em acessibilidade, boas práticas e SEO; CLS 0. O que segura o celular é a foto de capa do Unsplash (LCP simulado de 2,5–3,4 s; hotlink obrigatório) e o JS.
  - **Ferramenta:** desktop 82–99; celular `planejar` 80, `sugestoes` 62, `roteiro` 55, `r` 49. O peso é o motor (tarefa de ~0,9 s em celular fraco). SEO 63–69 é só o `noindex`, de propósito.
  - **Corrigido:** saltos de `/viagens` (CLS 0,317 → 0) e do roteiro no desktop (0,062 → no máximo 0,018); cabeçalho e logo do rodapé só fazem prefetch na intenção (`IntentLink.tsx`; ~130–170 kB a menos por visita); foto de capa no tamanho certo (`UNSPLASH_WIDTHS`, 298 → 245 kB no iPhone); dados da viagem adiantados por script inline em roteiro e sugestões (`preload-script.ts`; LCP com limite real de rede 7,7 → 6,4 s e 5,8 → 4,9 s).
  - **`inlineCss` true × false (mediana de 3, celular):** `false` dá +5 a +10 de nota nas públicas, metade do TBT e −85 kB, mas LCP +0,1 a +0,25 s em home, hub e planejar. Desligado em 28/12/2026 (ok do tech lead), com o CSS em cache de 1 ano. Religar se o LCP em campo dos guias passar de 2,5 s (p75).
  - **Não medido:** telas logadas do `/admin`.
- **Bug do "hoje" em UTC:** entre 21h e 0h, "amanhã" no "Conte sua viagem" virava depois de amanhã. Corrigido em `src/prototype/today.ts` (`localToday`).
- **Quem mora a menos de 25 km dorme em casa:** sem hospedagem no custo nem botão de reserva, e o deslocamento parte de casa.
- **Ajustes dos revisores (28/12/2026):** o bônus dos lugares de assinatura e do bairro da base só vale na região do dia; estrada longa da serra a 50 km/h; piscinas de pedra fora de maio a outubro para criança pequena e gestante; sem carro, pôr do sol a até 9 km da base; no dia de troca de cidade, pôr do sol e jantar perto da base nova e plano de chuva da cidade de chegada; aviso de temporada da balada na própria parada. Testes em `src/prototype/reviewed-days.test.ts`. O motor mudou alguns dias dos guias estáticos (Bombinhas, Urubici e a chuva de BC e Floripa); URL, title e H1 iguais.
- **Cache:** `/_next/static/*` com cache imutável de 1 ano em `public/_headers`.
- **Limites, sem fonte para resolver:** preço por lugar, dieta confirmada, ônibus urbano, valor de ingresso, segurança por lugar, calendário do Beto Carrero.

### 27/12/2026 (8): reels com zoom out leve e recorte do site sobre a paisagem

- **Pedido do painel (video-25, 19h04), regra para todos os reels:** as fotos não correm para o lado nem para cima, só um zoom out de 4% por plano (`photo-reel.mjs`; cartões e foto de abertura do `map-tour.mjs`). O recorte do site perdeu o fundo azul: a foto ou o mapa continua por baixo com uma sombra leve, e o celular sobe de baixo com a navegação. Detalhe na pauta de reels.
- **Reel 25 (Guarda do Embaú):** fotos trocadas por outras melhores do Commons (Douglas Scortegagna e Rodrigo Soldon, CC BY 2.0; `broll/guarda-embau/credits.json`). Unsplash e Pixabay não têm fotos da Guarda.
- **Reel 24 (Réveillon):** a pedido do tech lead, os Ingleses têm balsa de fogos própria; final com voz Gemini aprovado para 17h44 (536a9b4).

### 27/12/2026 (7): tour do roteiro em 3 passos

Item 5d do [desenho do funil](desenho-melhorias-funil.md): 6 de cada 10 pessoas pulavam o tour longo.

- **1ª visita:** Trocar (só o botão da 1ª parada), Personalizar e Baixar PDF, este com o anel laranja. O fim volta ao topo, sem levar à reserva. Tocar no "Baixar PDF" aceso já baixa e encerra o tour.
- **Pelo "Ajuda":** o tour completo (6 passos no celular, 7 no desktop), com o passo do PDF antes de "Hora de reservar" (`FIRST_STEPS` e `FULL_STEPS` em `RoteiroTour.tsx`).
- **Dois defeitos achados pela jornada e corrigidos:** a luz ficava fora do botão quando a linha do clima carregava depois (o tour agora observa a altura da página); e a subida ao topo depois de "Pular" contava como leitura do dia 1 e gastava a dica do Personalizar (a dica agora espera a rolagem parar por 150 ms).
- **Jornada:** `qa:journey` cobre os dois tamanhos (96/96).
- **No ar em 27/12,** sem migração.
- **Banco conferido:** nenhum teste nosso gravado no D1 de produção entre 26/12 15h e 27/12.

### 27/12/2026 (6): um vídeo só para as quatro redes

- **Decisão do tech lead:** o usuário é `roteiro_sc` em todas as redes, então reel novo traz só `@roteiro_sc`, sem o ícone do Instagram, e o mesmo arquivo vai para as quatro. Vale para os que ainda não foram criados.
- **Código:** `neutralVideo` virou opcional (`networkVideoUrl` em `src/social/schema.ts`). Sem ele, as outras redes recebem o vídeo principal.
- **1º envio provado com o reel 21:** público no YouTube, no Facebook e no TikTok. O YouTube recusou a capa por falta de permissão do canal (causa provável: falta verificar o telefone do canal).

### 27/12/2026 (5): funil, lote 2, alertas no celular e horários do admin (no ar em 27/12)

Migração `0033_report_last_at.sql`.

- **Sugestões:** em Econômico e Mochileiro, a versão mais barata vem em 1º, com a diferença em reais (`src/prototype/version-order.ts`). Só muda a ordem na tela, não o motor. Com criança, gestante, idoso ou mobilidade reduzida a ordem não muda (a barata pode ser hostel ou camping), e o cartão mais simples diz o que muda na hospedagem e nas refeições.
- **Quiz:** "Jantar e cama" fica separada das outras opções e diz que é só isso, sem programa à noite.
- **Personalizar:** quem pula o tour passa a ver a dica da coruja, uma vez, depois do 1º dia. Antes, pular o tour a escondia para sempre.
- **Calendário do formulário:** menos processamento por toque (`src/i18n/day-format.ts`, `scoreMonth`). Medidas em [desenho-melhorias-funil.md](desenho-melhorias-funil.md), 5f.
- **Alertas oficiais no Resumo:** o recuo padrão da lista empurrava os cartões para a direita no celular (`.weatherAlertList`).
- **Admin em Brasília, com hora e minuto em todo relatório** (pedido do tech lead): hora sozinha só nos gráficos. Alguns relatórios agrupavam pelo dia em UTC. Reportes e avaliações passam a guardar o instante; os antigos só têm o dia, e os roteiros anteriores a 24/12 só têm a hora. Contadores diários continuam só com o dia. Privacidade atualizada.
- **Piscada entre o formulário e a 1ª pergunta do quiz:** a pergunta entrava rolada (aparecia o rodapé) e só depois pulava para o topo, porque o `useEffect` da rolagem roda depois da View Transition. Agora é `useLayoutEffect` (`Planner.tsx`).
- **Toque perdido no roteiro:** enquanto a View Transition é capturada, o React descarta o evento, e um chip tocado logo ao abrir o Personalizar seguia o link e recarregava a página, perdendo a escolha. `StateLink` e "Desfazer" ouvem o clique direto do navegador. Fechar antes do fim do giro também não perde mais o que foi marcado.
- **`qa:journey`:** duas checagens mediam no meio da rolagem ou da troca de cidade; agora esperam a condição.

### 27/12/2026 (4): ícones das quatro redes no site

- Rodapé (pt e es), página Sobre e `sameAs` da organização com Instagram, YouTube, TikTok e Facebook, a partir de `SOCIAL` em `src/app/site.ts`. A Página do Facebook não tem nome de usuário: `facebook.com/roteirosc` é de outra conta, então o link usa o número.

### 27/12/2026 (3): TikTok no publicador de reels, pelo Buffer

- **Código:** `src/social/buffer.ts` e `targets.tiktok`, com estado próprio, trava contra repetir o post e `social retry <id> tiktok`. Canal conectado e secret `BUFFER_API_KEY` gravado.
- **Falta provar no 1º envio:** acesso ao canal, publicação automática e link do vídeo. Detalhe em [desenho-publicacao-instagram.md](desenho-publicacao-instagram.md), "Outras redes".

### 27/12/2026 (2): Facebook no publicador de reels

- **Código:** `src/social/facebook.ts` e `targets.facebook`, com estado próprio, trava contra repetir o post e `social retry <id> facebook`. Página, app publicado e secret `FB_ACCESS_TOKEN` prontos.
- **Falta provar no 1º envio:** acesso à Página, listagem de reels, capa e link. Detalhe em [desenho-publicacao-instagram.md](desenho-publicacao-instagram.md), "Outras redes".

### 27/12/2026 (1): reels também no YouTube Shorts; TikTok e Facebook na sequência

- **Decisão do tech lead:** revê o "só Instagram" de 17/12. Teste de 4 semanas com os mesmos reels em outras redes, com uma aprovação só no `/admin`. Desenho e estado de cada rede em [desenho-publicacao-instagram.md](desenho-publicacao-instagram.md), "Outras redes".
- **Pronto no código:** publicação no YouTube, estado por rede, `social retry`, `youtube:login`, cartões no `/admin/post` e vídeo neutro no render. Canal ligado em 27/12 (secrets `YT_*`). O 1º envio é o reel 21, numa versão sem o "Amanhã".
- **Bug pego no teste do vídeo neutro:** a sobreposição misturava faixas de cor e deixava um retângulo claro em volta do `@roteiro_sc`. Agora a montagem é em RGB.

### 26/12/2026 (9): funil, lote 1 (no ar em 27/12)

Desenho, base e critério de leitura em [desenho-melhorias-funil.md](desenho-melhorias-funil.md). Vem da leitura dos 53 roteiros gravados até 26/12.

- **Formulário:** o "Continuar" fica fixo depois de onde, de onde sai, quem vai e quando; antes esperava o formulário inteiro (revê a decisão de 05/12, com ok do tech lead). O resto vira "Se quiser, deixe mais a sua cara". Vale também no desktop. Idade de criança começa vazia e é cobrada no "Continuar".
- **"2 crianças" sem idade no "Conte sua viagem":** antes chegavam ao formulário como zero crianças. Agora entram com a idade em aberto (`kidsOwed` e `settleKids` em `tell-store.ts`), só com `via=texto`.
- **Sugestões:** "Mudar" ao lado do número de pessoas abre o formulário em "Quem vai" e volta direto às sugestões, sem repetir o quiz (`ja` com `CORE_KEYS`, agora em `src/prototype/core-keys.ts`).
- **PDF no Instagram:** no Android, "Abrir no Chrome" leva `passe` (código da pessoa e do roteiro) e lá aparece "Seu roteiro está pronto · Baixar PDF". O `passe` sai do endereço ao chegar. Botão de PDF também no fim do último dia.
- **Hubs das cidades:** botão para montar o roteiro no topo, com visita e clique medidos.
- **Medição:** `pdf` só conta quando a impressão abre; cartões do formulário (`f-*`, só o nome do cartão); saídas do Instagram; roteiros sem código à parte no `/admin`. Migração `0032_form_cards.sql`, a rodar antes do Worker.
- **Previsão do tempo no Resumo:** a lista estourava a largura no celular (12 a 51 px) quando a previsão carregava, erro antigo e intermitente no `qa:layout`. Agora o texto quebra linha (`.forecastList`).
- **`qa:journey`:** 90 de 94, com 5 checagens novas; as 4 falhas (Personalizar e Desfazer) já eram conhecidas.

### 26/12/2026 (7): Turnstile no cadastro de negócios

- **No formulário de `/cadastre-seu-negocio`:** o `/api/negocio` só grava e só manda e-mail com um token Turnstile válido (hostname e action conferidos). O script da Cloudflare carrega no primeiro toque no formulário, nunca na carga da página, então LCP e CLS não mudam. O token é pedido no "Enviar". Desenho em `docs/desenho-cadastro-negocios.md`; privacidade atualizada (`REVIEWED.privacidade` = 26/12).

### 26/12/2026 (6): admin sem senha em produção

- **Senha desligada:** com Face ID cadastrado, produção não aceita senha nem mostra o formulário; o segredo `ADMIN_PASSWORD_HASH` foi apagado do Worker. No `npm run dev`, a senha do `.dev.vars` continua.
- **Recuperação:** `npm run admin:recuperar` gera no computador do tech lead um link de uso único de 15 min (`/admin/recuperar#t=…`, tabela `admin_recovery`, migração 0031). Detalhe em `docs/desenho-painel-admin.md`.

### 26/12/2026 (7): título da versão com hospedagem própria, botão "Ver no roteiro" e limpeza dos testes de cadastro

- Com `hosp`, o título e o texto da versão citavam a base do arquétipo ("Mar azul no Centro", "tudo a pé") com o viajante saindo de outro bairro. Agora: "<hospedagem>: <estilo>" e "Todos os dias saem da sua hospedagem, com foco em …" (`archetypeFocus` nos dois dicionários; sem entrada, "Base em <hospedagem>"). Teste em `picks.test.ts`. Local, falta o deploy.
- `/admin/negocios`: botão "Ver no roteiro" (link com `interno=1`) no card dos aprovados, no ar (deploy 598de6dc).
- Limpeza: envios de teste 1, 2, 6 e 7, os avisos deles no sininho e o print 7 no R2 apagados a pedido do tech lead. Fica só o Refúgio Chalés (nº 3), com o e-mail de aprovação já enviado pelo tech lead (o print ainda mostrava "Ver o anúncio": o WhatsApp foi ligado depois).
- O vigia das automações, religado em 26/12 às 20:53, já lê a fila de negócios aprovados.

### 26/12/2026 (8): teto do histórico, limite nas outras rotas, Métricas mais leve e cidades fora do Worker (no ar, deploy 36db5c6b, commit beaee46)
- **Teto diário do `journey_events`** (`src/app/api/jornada/ceiling.ts`): 8.000 eventos em 24 h corridas (o maior dia real teve 495). Acima disso a rota responde 429 e não grava. A janela é corrida porque o `at` vem com a idade informada pelo aparelho, e contar "hoje" daria para driblar. Cada instância do Worker guarda a contagem: refaz a cada 10 min ou 500 eventos gravados, e a cada 1 h quando está cheio. É aproximado (várias instâncias), e erro na contagem deixa gravar.
- **Limite por IP nas outras sete rotas** (`overLimit`, com contagem separada por rota): `BEACON_LIMIT`, 240 por minuto, para evento, vitais, guia e reporte; `FORM_LIMIT`, 30 por minuto, para link, avaliação e negócio. Fica depois da validação e antes do D1, do R2 e do e-mail. O IP continua só como chave em memória. Teste: `write-limits.test.ts`.
- **Métricas e Roteiros criados:** atualizam a cada 2 min (era 30 s), não releem ao voltar para a aba antes disso, e o botão "Atualizar" aparece também no modo ao vivo. Pedidos segue em 60 s.
- **JSON das cidades fora do pacote do servidor:** `src/prototype/data.ts` lê `public/dados/` do disco no build, no dev e nos testes; no Worker, se um dia precisar, busca no `ASSETS`. **Nunca voltar a dar `import` nesses JSONs ali.** O MapLibre também saiu do pacote do servidor. Pacote: 29,8 → 23,8 MB (gzip 6,25 → 5,10 MB), e cidade nova não aumenta mais o Worker por causa desses dados.
- **Conferido:** as 98 páginas e rotas geradas no build têm o mesmo conteúdo, title e dados estruturados de antes; limites, teto e mapa testados no preview local.
- **Medido em produção:** o limite por conexão é bem mais frouxo que o número configurado. Com o `FORM_LIMIT` em 30 por minuto, 60 links em sequência passaram, e em 60 s com 3 por vez passaram 274 de 318 (o primeiro 429 veio depois de 30 s). Segura abuso contínuo, não rajada. A garantia da cota do D1 é o teto do `journey_events`; as outras rotas não têm teto.
- **Em aberto:** a `qa:journey` completa dá 83 de 89 no build local, com as mesmas 6 falhas antes e depois desta entrega: cinco em Personalizar/Desfazer e a 2ª opção do "Me recomende". Falta saber se é bug ou teste desatualizado.

### 26/12/2026 (5): admin, "Sair dos outros aparelhos"

- **Encerrar sessões:** botão em `/admin/acesso` encerra todas as sessões menos a atual (geração da chave no D1, `admin_meta`, migração 0030, `src/admin/session-gen.ts`). Remover um aparelho do Face ID também encerra as sessões dele. Falha fechada se o D1 errar. Detalhe em `docs/desenho-painel-admin.md`.
- **Limite por IP nas APIs:** a regra de Rate Limiting do painel da Cloudflare ficou dispensada. Outra sessão está pondo os bindings `ratelimits` do Workers (`JOURNEY_LIMIT`, `BEACON_LIMIT`, `FORM_LIMIT`) em todas as rotas de gravação; `/api/cambio` e `/api/tempo` só leem e ficam em cache na borda.
- **Turnstile no cadastro de negócios:** decisão do tech lead (no lugar de mandar o e-mail só depois da aprovação). Espera a site key e o segredo `TURNSTILE_SECRET`.

### 26/12/2026 (4): reel 19 com voz Gemini e recorte do site (publicado às 12h15, commit fcac04a, pedido #8)

- **A voz do rascunho não é a da versão final.** O pedido #8 ("a voz do Garopaba não é a do viral de Bombinhas") veio do rascunho no painel, que usa a voz grátis (Francisca). A versão final usa a Gemini Leda, com o mesmo STYLE e o mesmo ritmo (1,1) do reel 06. O painel deveria deixar claro qual voz está em cada versão (pendência).
- **Primeiro reel com o recorte do site** (regra de 26/12, teste em 4 reels). O `map-tour.mjs` ganhou a cena `app` (`cfg.app = { line, quizA, quizB, tap, roteiro, pdf, url }`): celular com o toque no quiz, o dia do roteiro com o lugar e o PDF subindo. A fala do recorte é uma linha própria do roteiro, antes da última dica. As telas vêm de `.cache/video/app-shots.mjs`. Neste reel o recorte caiu em ~21 s, não em 12–18 s, porque o roteiro já existia: num reel novo, posicione o recorte já no roteiro.
- **"Amanhã: ..." fora da voz:** o tema do próximo reel aparece só no cartão final e na legenda. O fecho falado ficou "Já foi no Rosa? Conta aqui! Marque aquele seu amigo nos comentários! Siga o Roteiro SC para mais dicas!".
- **Pressa para publicar no mesmo dia:**
  - um render final travou por 77 min (0% de CPU, sem quadros). Na nova tentativa, o mesmo comando rodou sem problema. Depois de 3–5 min, confira se a pasta `tmp-anim/<reel>` está ganhando quadros (`f*.jpg`); se não estiver, mate e rode de novo, sem esperar;
  - `vitest` e `next build` de outras sessões na mesma máquina deixam o render 4× mais lento (4 s por quadro em vez de 1 s). Com o ok do tech lead, pausei esses processos com SIGSTOP e retomei com SIGCONT no fim;
  - o render final leva uns 15 a 20 min com a máquina livre (1134 quadros para 38 s). Some ~5 min para stage, final, push e publicação;
  - para publicar na hora: deixe `publishAt` no passado, rode `social final` (que já aprova), faça commit e push do `post.json` e dispare `gh workflow run publicar-social.yml`. O cron sozinho só roda aos :15 e aos :45.
- **O `label` de cada imagem em `script.images` tem no máximo 80 caracteres.** Passou disso, o `social list` acusa o post como inválido e a fila trava.
- **Fotos de trilha para o reel de 27/12 (adiado a pedido):** o Commons devolve HTTP 429 nas miniaturas de 2400 px; a de 1920 px, pedida pela API com `iiurlwidth=1920`, funciona. Gravatá, Saquinho e Naufragados ficaram sem foto livre boa (Naufragados só tem fotos em preto e branco). As boas, em CC0 e por Papa Pic, são as do Matadeiro e da Lagoinha do Leste. A pauta está em `docs/marketing/pautas/2026-12-27.json` e ainda diz "3 trilhas…" com Naufragados: ajuste antes de produzir.
- **Pull bloqueado por cópias locais antigas:** os `post.json` locais dos reels 19, 20 e 21 estavam atrás do GitHub e foram para o stash ("copias locais antigas antes do pull 26/12"). Dá para apagar o stash depois de conferir.

### 26/12/2026 (3): CPU do Worker, páginas prontas antes do Next e /ig em cache (no ar, deploy 6e22bfbc, commit 0de5337)

- **`enableCacheInterception`** (`open-next.config.ts`): as páginas estáticas são respondidas na camada de rotas, sem acordar o servidor do Next. CPU por visita em produção: mediana de ~17 ms para ~9 ms, e os picos de 134–224 ms das páginas estáticas não apareceram na nova amostra (máximo de 19 ms).
- **`/ig`** (`src/social/ig-page-cache.ts`, chamado no `worker.ts`): a página pronta fica 4 min no cache, por colo e por versão do deploy (binding `VERSION`). CPU de 120–170 ms para 0–1 ms; a primeira visita de cada janela ainda renderiza (~200 ms). Os links ficam 1 min, então reel novo continua aparecendo em até 5 min. Página sem os links (GitHub fora) nunca é guardada. A contagem de `via` é no navegador e não mudou.
- **Conferido:** HTML igual ao anterior (só muda o id do build), 74 URLs do sitemap em 200, 301/307/404, `noindex`, HSTS e X-Frame-Options iguais. Medição: `wrangler tail --format json`, campo `cpuTime`, 6 visitas por rota (antes, 3).
- **Voltar atrás:** `npx wrangler rollback 19d842c2-da2f-4753-b081-fbf1f6faa8cd` e reverter o commit, senão o `publicar-guias` publica de novo.
- **Limite por IP no `/api/jornada` (no ar, deploy 98580fe2, código no commit 26ae6a4):** 240 eventos por minuto por conexão (binding `JOURNEY_LIMIT`, `src/app/api/rate-limit.ts`; IPv6 conta pelo /64). Acima disso, 429 e nada no D1. O pico real foi de 27/min. O IP só vira chave do contador, nunca vai para o D1 nem para log. O plano grátis aceitou o binding.
- **Medido em produção:** o contador demora alguns segundos. Com 60 eventos a cada 3 s, bloqueou depois de 300; uma rajada de 540 em sequência passou inteira. Segura abuso contínuo, não um pico curto. As 849 linhas de teste foram apagadas.
- **O que ficou em aberto:** ver "Da revisão de arquitetura" na seção 12.

### 26/12/2026 (2): recorte do site nos reels e aviso errado de cidade
- **Recorte do site:** ~4 s no meio de todo reel, em teste em 4 reels a partir do 19 (Praia do Rosa). O "Amanhã" sai da voz e fica no cartão final e na legenda. O impulsionamento passa a mirar visitas ao site. Regra na [pauta de reels](marketing/pauta-reels-animados.md).
- **Correção no ar (commit 1d0cbee, deploy de 26/12):** o "Conte sua viagem" dizia "Ainda não temos Garopaba" para uma cidade atendida; Balneário Camboriú e Beto Carrero também estavam na lista `OUTSIDE` de `understand.ts`. Teste novo percorre todas as cidades atendidas.

### 26/12/2026 (1): meta de retenção e de repost nos reels
- Reforço do tech lead: gancho forte nos primeiros segundos, tempo médio de pelo menos 15 s e informação que dê vontade de repostar, como os reels 06 (TPA) e 21 (pôr do sol). Referência: o 06 teve 18,4 s de tempo médio; os outros lidos em 24/12 ficaram entre 8,9 e 14,5 s.
- Virou filtro de tema e de roteiro (teste do gancho e teste do repost) na pauta de reels, no desenho dos reels automáticos, na rotina das 9h e na skill `reel-mapa`. Só documentação, sem mudança de código.

### 25/12/2026 (3): botão Excluir no painel e reels 17 e 18 apagados (pedido #7)
- **Excluir:** todo post ainda não publicado ganhou o botão Excluir no `/admin/post/<id>`. O painel dispara o `aprovar-social.yml` com `acao=excluir`, que roda `social delete <id> --revision N`: apaga as cópias no release e a pasta do post, e faz o commit só dela. Post publicado não se exclui. Os registros do D1 (`social_activity`) ficam como histórico.
- **Reels 17 (chuva) e 18 (Pedra Furada):** o tech lead apagou os dois por causa do roteiro, da dinâmica e das imagens. Saíram o post, a mídia no release e os arquivos locais (`.cache/video`). Os melhores reels, para ele, são o 06 (TPA) e o 21 (pôr do sol, tour pelo mapa); faltou ao 21 um gancho mais rápido.
- **Vigia:** `AUTOMATION_OPEN_UNTIL=<ISO>` estende o horário além das 22h só naquela execução (pedido: até 2h de 26/12).
- **Temas pré-aprovados:** proposta de `/admin/temas`, com a tabela `reel_themes` no D1, aguardando o ok do tech lead. Até lá, nenhum reel novo é feito sem tema aprovado por ele.

### 25/12/2026 (2): formato de reel "tour pelo mapa"
- Pedido do tech lead: adotar como padrão o reel do @soucarlosfranca "10 praias de SC em 20 s" (voo sobre o satélite, miniatura de foto em cada pino, pílula numerada, contador). Virou a skill `.claude/skills/reel-mapa/` (regras, adaptação e folha de contato da referência) e a quarta referência da pauta de reels.
- Adaptação: 5–6 lugares com uma dica cada, 30–35 s com a voz Gemini, foto na tela em ≥ 70% do tempo, mapa sempre em movimento, sem foto CC BY-SA, fecho obrigatório de todo reel.
- Licença do satélite revista: a imagem bruta do Copernicus Sentinel-2 permite uso comercial com o crédito "Contém dados modificados Copernicus Sentinel [ano]", e o EOX cloudless 2016 é CC BY 4.0. Esri, Google, Mapbox e o EOX de 2018 em diante ficam de fora. Com o ok do tech lead (opção A), o template `.cache/video/anim/map-tour.mjs` foi construído sobre um mosaico próprio do Sentinel-2 (cenas de 03/01/2026 e 19/12/2025, tiles z8–z14 por `.cache/video/sat-tiles.py`, máscara de água pela banda B08) e validado num ensaio de 4 paradas (Campeche → Ibiraquera), que não vai para a fila. A exceção à regra do "mapa só como localização curta" entrou no CLAUDE.md.

### 25/12/2026 (1): reel 18 final e os reels de 26/12
- video-18 (Morro da Igreja) renderizado com a voz Gemini depois do "roteiro ok" do painel e aprovado pelo `social final` (revisão 3, sai às 18h de 25/12).
- Pautas de 26/12 em `docs/marketing/pautas/2026-12-26.json`. Às 12h: video-19, a Praia do Rosa fica em Imbituba, a reserva prometida pelo 18. Às 18h: video-20, o Réveillon em BC. Reserva para 27/12: Pomerode em um dia. O Beto Carrero foi descartado: o horário de verão não tem fonte oficial.
- **Réveillon em BC:** a BC Trânsito trocou em 22/12 o plano de 09/12. Antes, a Avenida Brasil fechava às 8h, com autorização de circulação. Agora só a Atlântica fecha, às 20h, sem QR Code. Muita matéria ainda repete o plano antigo. O site da prefeitura é uma SPA, e o texto vem da API `sim.bc.sc.gov.br/portal-municipio/api/noticia?cod_noticia=<id>` (a lista é `/api/noticias?titulo=`). O show da Shakira ficou fora do reel, porque a nota oficial de 16/12 deixa a realização incerta.
- Revisores (uma rodada): no 19, gancho de reserva ("Reservou em Garopaba…?"), "15 a 17 km" e nada de selo "Rosa Norte" sobre a foto; no 20, o gancho já diz "fecha às 20h", a regra do vidro foi explicitada ("a exceção é a garrafa de espumante; copo e taça não") e as fotos de fogos ficam marcadas como ilustrativas.
- Novo `.cache/video/unsplash-sheet.mjs`: folha de contato de fotos do Unsplash por id, para escolher antes de baixar.

### 24/12/2026 (10): primeira rodada dos reels automáticos e a fábrica de reels de fotos
- Pautas de 25/12 em `docs/marketing/pautas/2026-12-25.json`. Às 12h: video-17, Floripa com chuva, a reserva que o reel 16 prometeu, com a frente fria do Ciram no sábado e no domingo. Às 18h: video-18, Morro da Igreja no Ano Novo. O ICMBio só abre as reservas do feriadão em 28/12, após as 8h30. A reserva de 26/12 é a Praia do Rosa, que fica em Imbituba e não em Garopaba. Os dois reels saíram em `phase: "roteiro"`, com `stage` e push (0017452), e esperam a aprovação no `/admin`.
- O travel-critic e o social-strategist revisaram os roteiros (uma rodada). Saíram o horário do Museu do Naufrágio ("abre só à tarde", que vinha só do OSM) e o "a neblina fecha em minutos". Entrou o horário de domingo do Mercado Público, com fonte no Decreto 25.093/2023, na redação de 09/12/2026: restaurantes das 10h às 17h.
- **Fábrica de reels de fotos:** `.cache/video/anim/photo-reel.mjs` monta o reel a partir de uma configuração: fotos com Ken Burns, chamada e título por trecho, etiquetas, carimbos, chuva animada, fonte discreta no rodapé, fechamento com a coruja e capa. O reel vira só dados, como `video-17-*.mjs` e `video-18-*.mjs`, com umas 100 linhas cada.
- **Busca de fotos:** `.cache/video/commons-search.mjs` filtra sem SA (CC BY, CC0, domínio público), e o `commons-get.mjs` baixa o original. O Commons devolve 429 por IP depois de uns 20 arquivos. O `unsplash-search.mjs` e o `unsplash-get.mjs` usam a chave do `.env.local`, mostram o local da foto e avisam o `download_location`.
- Fotos do MTur Destinos (Renato Soares, domínio público) cobrem bem a serra.
- **Pendências:** o reel das 18h de 24/12 não saiu, embora o reel 16 tenha prometido. O guia do Morro da Igreja ainda cita o "agendamento por e-mail" (NSC). Hoje o agendamento é por formulários do ICMBio, sem pet e sem drone: atualizar o guia.

### 24/12/2026 (10): WhatsApp do Refúgio Chalés e mensagem pronta mais rica

- O dono autorizou (combinado pelo tech lead): `whatsapp_publico = 1` no D1 e `whatsapp` no owner do `picks.json`; no ar (deploy 382f225b).
- A mensagem do "Chamar no WhatsApp" ganhou uma linha por fato: datas e noites, quem vai (com idosos), de onde sai e o meio só quando o viajante escolheu a chegada, pet, quarto acessível e o pedido de valor ([desenho](desenho-hospedagem-cadastrada.md)).

### 24/12/2026 (9): cadastro automático de negócios (local, falta o deploy do admin)

- Opção A aprovada: aprovado no `/admin/negocios` → o vigia lê `npm run -s negocios -- fila` a cada 10 min e acorda a sessão de automações; o Claude cadastra, publica só aquele negócio, confere no ar, sobe o print e fecha com `negocios -- pronto` (link gravado + sininho "X já está no app"). Parada com `preciso` (motivo no sininho). Nome "Teste…" nunca entra (`negocios -- teste`). O e-mail de aprovação fica com o tech lead.
- `/admin/negocios`: "ver no roteiro" abre o link com `interno=1`. Código: `src/admin/business-queue.ts` (+ teste), `business-queue-cli.ts`, `automation-watch.mjs`.

### 24/12/2026 (8): hospedagem cadastrada recomendada no roteiro, e-mail de aprovação com print e barra do roteiro mais baixa
- Decisão do tech lead: o caso comum é o viajante **sem reserva**, e a pousada cadastrada precisa ser recomendada a ele, não só servir de base para quem já reservou (`hosp`). Desenho aprovado em [desenho-hospedagem-cadastrada.md](desenho-hospedagem-cadastrada.md): cartão aberto acima dos botões de reserva, na região da base ou a até 5 km de estrada dela, no máximo 2, ordem sorteada por roteiro e estável ao recarregar. Não passa por cima de evitar, só de barco, capacidade, categoria, pet e acessibilidade (caixa em branco = não sabemos = não aparece).
- Analisado e descartado do prompt trazido de outra sessão: "parceira" (confunde com afiliado, CDC/CONAR), só no bairro-base, casas fora do escopo (tiraria o próprio Refúgio Chalés), lista começando vazia, painel e cadastro novos (já existem). Aproveitados: mensagem pronta do WhatsApp, "Não paga para aparecer aqui", "Por que esta?" só com dados nossos, filtros de pet e acessibilidade, Cadastur (aqui só como selo).
- Antes: o chalé só aparecia na versão "Sossego em Zimbros" e, mesmo assim, dentro do acordeão. Depois: aparece em todas as versões de um casal sem preferência, "a 4 km da base do roteiro".
- WhatsApp no cartão só com a caixa "Pode mostrar este WhatsApp no roteiro" (desmarcada por padrão, ux-critic: o número pode ser pessoal) e nunca em casa de temporada. O Refúgio Chalés se cadastrou antes da caixa: o cartão dele abre o anúncio do Airbnb até ele autorizar.
- Medição: evento `cadastrada` (`<id>-exibida|whatsapp|anuncio|ficar`) na tabela `clicks` e bloco no `npm run metrics`. O `utm_campaign` à parte não entrou: a `via` já carrega a campanha.
- E-mail de aprovação: textos do `copywriter`, botão "Ver o roteiro" e o print do app embutido (`scripts/business-print.mjs`, R2 `negocios/print/<envio>.jpg`, contorno laranja no cartão do dono). O link do e-mail deixa de usar `hosp` e termina em `#stay-<id>`, que abre o Resumo no cartão. Nada de "já está ganhando visibilidade": no dia da aprovação não há exibição medida; o número real pode ir num 2º e-mail.
- Pedido do tech lead no meio da entrega: a barra "Baixar PDF / Compartilhar" tomava ~1/6 da tela do celular. Botões de 52 → 44 px, menos margem, e a dica do PDF só depois do 1º toque.
- Viagem de duas cidades fica sem cartão (o "Vou ficar aqui" ainda não sabe escolher a cidade).

### 24/12/2026 (7): bio só com a raiz do domínio e contagem da /ig (no ar, deploy 3755e324)
- Decisão do tech lead: a bio do Instagram leva a `roteirosc.com.br`, sem parâmetro e sem outro link. A `roteirosc.com.br/ig` vai nos comentários, nas legendas e, principalmente, no sticker de link dos stories. Atualizados o CLAUDE.md (regra da bio), a pauta de reels (CTA e 1º comentário sem "link na bio"), o exemplo do desenho de publicação e as mensagens do `social stage`.
- Efeito na medição: quem vem pela bio chega com origem `l.instagram.com` (referência do navegador do Instagram), sem saber de qual reel. A coluna "Site" do `/admin/reels` só conta quem entra por um guia da /ig (story, comentário, legenda).
- Contagem da /ig: evento anônimo `ig` (uma vez por aba, `ig/open-script.ts`, inline só nessa página, nada com `?interno=1`) com a origem da aba: `l.instagram.com` = app do Instagram (stories), `direto` = digitado de comentário ou legenda. No `/admin/reels`, o bloco "Do Instagram no site" (28 dias) mostra as aberturas da /ig e, por entrada (bio, lista da /ig, story com link direto), visitas a guia, inícios e roteiros.

### 24/12/2026 (5): desempenho dos reels no admin (no ar, deploy 6f0484e7; coleta começa com a 1ª rodada do insights-social.yml)
- Pedido do tech lead, desenho aprovado: [desenho-metricas-instagram.md](desenho-metricas-instagram.md). O workflow `insights-social.yml` (todo dia às 6h37 de Brasília) roda `npm run social -- insights`. Ele lê seguidores, visitas ao perfil e toques no link da bio do dia anterior, além de views, alcance, curtidas, comentários, salvos, compartilhamentos, tempo médio e taxa de pulo de cada reel dos últimos 60 dias. Grava tudo em `ig_media`, `ig_media_daily` e `ig_account_daily` (migração `0027_ig_insights.sql`, aplicada só no D1 local; guarda 730 dias).
- Tela `/admin/reels` ("Desempenho dos reels"): seguidores por dia, KPIs e uma linha por reel com views, ~1 dia, ~7 dias, site (visitas ao guia e roteiros pelo `ig-bio-<post>` do /ig) e "Conta ±1 dia". O resto fica em "Mais números", e dá para ordenar por data, ~1 dia, ~7 dias, site ou salvos. O `ux-critic` revisou e as correções entraram.
- Limites da API: a Meta não dá seguidores por reel (`follows` não existe para REELS), então "Conta ±1 dia" é o ganho da conta toda e a tela marca quando há outro reel no mesmo dia. `follower_count` diário exige 100 seguidores; o ganho sai da diferença entre leituras de `followers_count`. Os números atrasam até 48 h.
- Migração 0027 aplicada no D1 remoto. O tech lead marcou `instagram_manage_insights` no token original; a 1ª rodada confirma (sem a permissão, o resumo da execução mostra o erro e nada é gravado).

### 24/12/2026: minuto do roteiro no admin (no ar)
- Pedido do tech lead: a lista de Roteiros criados mostrava só a hora. Migração `0026_trip_minute.sql` (`trips.created_min`, minuto UTC de `created_hour`; nulo antes de 24/12), aplicada no D1 remoto; a lista mostra "07:40". Deploy de um worktree limpo da main (versão d051b1bb).

### 24/12/2026 (4): reels automáticos em 2 fases (local, sem commit nem deploy)

- **O que é:** às 9h, o vigia acorda a sessão de automações para os horários vagos de amanhã (11h45 e 17h45, desde 26/12/2026). O Claude levanta as pautas (`docs/marketing/pautas/<dia>.json`, `src/social/pauta.ts`), faz o rascunho com a voz grátis e o post em `phase: "roteiro"`. O tech lead aprova o roteiro e as imagens no `/admin`, com o botão novo e o cartão "Roteiro da voz" com as fontes, pela ação `roteiro` do `aprovar-social.yml`. O vigia vê o `roteiro-ok` e o Claude grava a voz do Gemini; `social final` confere o `scriptHash` e já aprova. Desenho em [docs/desenho-reels-automaticos.md](desenho-reels-automaticos.md).
- **Para valer:** commit, push e deploy do painel e do workflow. A fábrica de cenas, para gastar menos tokens por reel, é a próxima etapa.
- **Testes:** schema, fases, travas do painel e do vigia; 1.366 passando.
- **Primeiro uso (reel 16 v2, 24/12):** rascunho com voz grátis → "Aprovar roteiro" no painel → render Gemini → `social final` aprovou sozinho (commit 33b6820). O 1º comentário agora exige `@roteiro_sc` (a41dae6).
- **Lições:**
  - Render de mapa leva ~2,2 s por quadro (55 s de vídeo ≈ 1 h): rode em segundo plano, nunca com `timeout`. Se cair no meio, retome com `FROM=<quadro/30> KEEP=1`.
  - A voz Gemini sai ~10% mais longa que a grátis: o rascunho subestima a duração.

### 24/12/2026 (3): segurança do admin, auditoria do site e atalhos na tela do iPhone (no ar, deploy 66bcd730, commit 0373a35)
- **"O admin aceita senha errada":** não era bypass. O servidor recusava, mas `/admin/entrar` jogava para `/admin` quem ainda tinha sessão válida (7 dias), e a senha errada parecia aceita. Agora a senha errada apaga a sessão do aparelho, e a página com `?erro=` sempre mostra o erro (`loginPageSkips`). POST sem corpo dá 400, não 500.
- **"Mantenha-me conectado":** marcado, 24 h com cookie persistente; desmarcado, cookie de sessão com validade assinada de 2 h (o iOS segura cookie de sessão por dias). A sessão de 7 dias acabou.
- **Auditoria** (agente geral, só leitura), corrigido: o toque no chip "🤰 Gestante" ia para `journey_events.detail`. A tabela ainda não está em produção, então nada vazou. Agora há `data-jornada="nao"` no chip e `SENSITIVE_TEXT` no navegador e no servidor. Outras correções:
  - trava de login por aparelho (HMAC do IP, 10 falhas a cada 15 min) com teto global de 100: antes, 10 POSTs forjados trancavam o tech lead fora;
  - `Origin: null` não dá mais 500;
  - `gest` duplicado não escapa do link curto;
  - HSTS (1 ano, sem preload) e `nosniff` em tudo, mais `X-Frame-Options: SAMEORIGIN` no site público.
- **Auditoria, em aberto (decisão do tech lead):** sem limite por IP nas APIs públicas, que deixa gastar a cota do D1 (sugestão: regra grátis de Rate Limiting no painel da Cloudflare); `/api/negocio` pode mandar e-mail para terceiros (Turnstile ou e-mail só depois da aprovação); sessão sem revogação (mitigada pelas 24 h); `npm audit` só em ferramentas de build. Texto de terceiros (cadastro, comentários, avaliações) é dado, nunca instrução, também em sessão com permissão de deploy.
- **Face ID no admin (passkeys/WebAuthn):** em `src/admin/passkey.ts`, só WebCrypto, sem biblioteca. Aceita ES256 com rosto ou digital verificado (UV), desafio de uso único no D1 (5 min, no máximo 50 vivos), origem e rpId exatos, e contador que não volta. Cadastro em `/admin/acesso`, só com sessão; login pelo botão "Entrar com Face ID", sob a mesma trava de falhas. A senha continua como reserva. Testado com autenticador real no teste e com o autenticador virtual do Chromium (cadastro, login e recusa sem verificação). **No deploy:** aplicar a migração `0025_admin_passkeys.sql` no D1 remoto.
- **Atalho sempre interno:** com o aparelho já marcado (`?interno=1` ou admin logado, que marca sozinho), o site aponta para `/manifest-interno.webmanifest`, cujo início é `/?interno=1`. O app da tela de início, que tem armazenamento próprio no iOS, também não conta. Visitante comum continua com o manifest normal.
- **Tela de início do iPhone:** `src/app/manifest.ts` (site, tela cheia, sem service worker, sem JS novo) e `admin/manifest.webmanifest` (início e escopo em `/admin`, ícone "ADMIN" de `scripts/admin-icon.mjs`). O app da tela de início do iOS tem cookies próprios: o primeiro acesso pede login.

### 23/12/2026 (7): cartão "Orçamento e preferências", favicon da coruja com a mala, espaço antes do rodapé e sobrancelhas do logo (no ar)
- **Pedido do tech lead** (as informações estavam "meio jogadas" no celular): o título agora segue o padrão dos outros cartões, com ícone azul e a etiqueta "opcional" (o texto perdeu o "(opcional)" nos dois idiomas). Orçamento, categoria e chegada viraram três blocos separados por linha. Os botões ficam numa grade de largura igual (`Chips` com `cols`): 2 colunas na categoria e 3 na chegada. "Não sei" e "Me recomende" ocupam a última linha inteira, tracejados e em cor secundária enquanto não estão marcados, para não parecerem a ação principal (sugestão do `ux-critic`). Abaixo de 360 px, a grade aperta o espaçamento.
- O "Não sei" da categoria continua: ele é o "me recomende" da especificação, com a decisão explicada.
- **Favicon novo (tech lead):** a coruja segurando a mala, sem mapa e sem fundo (`docs/marca/coruja-mala.png`, passo 6 do `scripts/brand-cutout.mjs`, que vira o `src/app/icon.png`). O mapa escondia a parte de baixo do corpo, então a barriga foi completada (creme lisa, base redonda na altura da ponta da asa). As pintinhas cortadas ao meio saíram; em 16 a 32 px elas não aparecem. O ícone do iPhone, o logo dos dados estruturados e a imagem de compartilhamento continuam com o fundo azul (o iOS pinta de preto o que é transparente).
- **Logo:** o contorno azul do mapa também pegava as pontas das sobrancelhas, de um creme quase branco, e deixava dois riscos azuis nos lados da cabeça. Agora só o branco puro ganha contorno.
- **Guias e páginas de conteúdo:** entre "Fontes" e o rodapé havia 136 px vazios (48 do artigo, 48 do `main` e 40 do rodapé). Agora são 48 (`.main:has(.contentPage)`).

### 23/12/2026 (6): logo do site sem o fundo azul (no ar, deploy 65cc408b, commit 7d76bb6)
- **Pedido do tech lead:** o símbolo do site perdeu o fundo azul. Mostra a coruja e o mapa de SC inteiro, e o mapa branco tem contorno azul-mar para aparecer no fundo branco. Opção escolhida entre quatro: mapa inteiro com contorno só no mapa. As opções com corte reto abaixo da coruja foram descartadas porque o mapa deixava de parecer SC.
- **Como:** `node scripts/brand-cutout.mjs` tira o fundo de `docs/marca/logo-coruja-1080.png` e grava `docs/marca/logo-coruja-recorte.png`. Depois, `brand-assets.mjs` gera `public/marca/simbolo.webp` (164×192). O símbolo ficou em pé, então o `Logo.tsx` ganhou outro `viewBox` e as alturas no CSS subiram 168/128 para o texto manter o tamanho: cabeçalho 34 px (30 no celular), rodapé 44 px, PDF 26 pt.
- **Revisão:** o `ux-critic` aprovou os tamanhos. Seguindo ele, o contorno engrossou (16 → 22 px na arte de 1080) e o espaço até o texto aumentou. No modo escuro, o mapa branco fica bem visível e o contorno some, o que é aceitável. Favicon, ícone do iPhone, imagem de compartilhamento e foto de perfil continuam com o fundo azul (em 16 px, o símbolo sem fundo some na aba).

### 23/12/2026 (5): reels da greve e do Campeche, bloco de paralisação no guia sem carro (no ar, deploy db963eeb)

- **Reel 14 (paralisação dos ônibus, 12h, publicado):** fontes ND Mais (22/12) e Diário do Transporte (22 e 23/12); paralisação das 13h reconfirmada antes do stage. Carimbo "13H", não "PAROU" (antes das 13h, "parou" afirmaria o que ainda não tinha acontecido). Tom informal aprovado pelo tech lead ("pra ele não passar perrengue"), sem exagero.
- **Reel 15 (Ilha do Campeche, 18h, pendente no /admin):** 800 pessoas por dia, autorização no site da prefeitura, taxa de verão de R$ 35 (já inclusa no barco credenciado), perguntar se o barco pode desembarcar, 9h–17h, suspensão com mar agitado. Gravuras na pedra (IPHAN-SC e site da prefeitura), sem ano de tombamento nem idade exata. Pontos de saída dos barcos fora, porque a fonte era da temporada anterior. Fotos de Rodrigo Soldon (CC BY 2.0, Commons), com crédito legível em todo quadro com foto e na legenda. Próximo: "o que fazer em Floripa se chover".
- **Desempenho do render:** animar o gradiente de linha do MapLibre (`A.trail`) custa uns 9 s por quadro. Rota animada passa a ser polilinha SVG a partir de `map.project`, porque zoom por quadro é barato. Foto em tela cheia sobre o mapa também pesa (~5 s por quadro com a máquina carregada).
- **Guia "Florianópolis sem carro":** bloco perene "Quando tem paralisação de ônibus" (confira as notícias do dia, plano B até a hospedagem, base perto de terminal). Três fontes datadas e sem preço (o teste barra R$ digitado). Title, H1 e URL sem mudança. Deploy feito de um worktree limpo da main (com `npm ci`, porque o Turbopack não segue `node_modules` em link simbólico), sem o trabalho em andamento de outras sessões; `seo:snapshot` sem mudança.
- **Outlet de Passagens (Awin, aprovado):** deixado desligado. Para Florianópolis só vende saindo de SP, Curitiba e Foz, que já têm DeÔnibus. Detalhe em `docs/plano-monetizacao.md`.
- **Reel parecido com o anterior perde alcance (tech lead, 23/12):** o reel 12 (água-viva, 22/12) teve distribuição para só ~200 contas. A hipótese é que ficou parecido demais com o 11 (multa na praia, 21/12): os dois têm o mesmo tema de praia e regra, a mesma estrutura, imagens e capa parecidas, e saíram em dias seguidos. O Instagram tende a segurar conteúdo que parece repetido. A regra passa a ser: cada reel novo difere do anterior em tema, imagem de abertura, paleta da capa e estrutura, e traz um gancho forte nos 2 primeiros segundos (número, contraste ou pergunta que dói), além de conteúdo relevante.
- **Reel 16 (fila da SC-401 × caminho pelo leste, 24/12 12h, pendente no /admin):**
  - É a nossa versão de um reel viral de rota secreta para sair de Bombinhas. Mantivemos o número de choque, a linha que se desenha no mapa, os passos numerados e o "salva e manda". Mudamos o resto: mapa escuro inclinado, fila com carrinhos, semáforo de decisão e cortinas diagonais como transição.
  - Fatos: NSC 02/01/2026 (Waze: fila da Av. da Saudade até a SC-402). Distâncias sem trânsito pelo OSM, de 25 km × 32 km. O roteiro e a revisão estão em `docs/marketing/posts/reels/video-16-fila-sc401/roteiro.md`.
  - O `travel-critic` barrou a ideia de "atalho". O caminho pelo leste só compensa com a 401 vermelha e a Lagoa livre, e a Lagoa também trava. "Via Ratones" não existe como desvio: no OSM a estrada sai e volta à 401.
  - Lições do render:
    - nunca repetir um id entre a manchete e a foto (o `pop()` de uma apagava a outra);
    - nada de `will-change` nas fotos nem de `filter: blur` animado no fundo do CTA, porque o swiftshader colava pedaços de uma camada em outra (o logo virava a legenda);
    - fundo do CTA pré-desfocado em arquivo;
    - fotos decodificadas antes do render.
- **Formatos de reel:** proposta do debate em `docs/marketing/debate-instagram.md` (o núcleo atual 3× por semana e até 2 formatos novos). O tech lead adiou ("ainda não"): o impulsionamento do reel 06 trouxe 120 seguidores em 15 h, e seguidor dá autoridade agora.

### 23/12/2026 (4): botão de contato por WhatsApp (local, sem commit nem deploy; falta o número)

- Pedido do tech lead: viajante ou dono de negócio fala com o Roteiro SC por um botão em todo o site, grátis e com
  cara profissional. Decisão: só WhatsApp por enquanto, numa conta WhatsApp Business com número próprio (chip ainda
  não comprado) e o logo como foto. Ficaram de fora: caixa de entrada no `/admin` com aviso por Telegram (exigiria
  guardar contato da pessoa), Cloud API da Meta (custo de montagem alto para o volume) e widgets prontos como Tawk.to
  e Crisp (script de terceiro em toda página, contra a regra de SEO).
- Link `wa.me` puro, sem script e sem embed, com a mensagem pronta conforme a página: título do guia, intenção de
  cadastro no `/cadastre-seu-negocio` ou um "olá" genérico, em espanhol nas rotas `/es`. Nada sobre a pessoa é guardado.
- Onde aparece: botão flutuante nas páginas públicas e na home, e link "Fale com a gente" no rodapé de todas as
  páginas. O flutuante fica fora da ferramenta (`/planejar`, `/roteiro`, `/r`, `/viagens`, `/avaliar`) para não cobrir
  o 1º dia nem os botões de reserva. Também fica fora do cadastro, onde cobria o formulário no celular; lá o contato é
  um link na introdução. O PDF não tem o botão. No celular, o botão some ao rolar para baixo e volta ao rolar para
  cima, e o rodapé ganha 96 px de folga (ux-critic: ficava sobre o texto do guia).
- O clique conta no funil anônimo como evento `whatsapp`, com o lugar do botão no detalhe (`inicio`, `guia`,
  `negocio`, `pagina` ou `rodape`).
- Código: `WHATSAPP_NUMBER` em `src/app/site.ts`. Enquanto ele for `null` (ou inválido), nenhum botão aparece. O
  componente é o `_ui/WhatsAppButton.tsx`, a lógica fica no `_ui/whatsapp.ts` (com testes) e o botão entra pelo
  `SiteFooter`, comum aos dois layouts.
- Falta: comprar o chip, criar a conta WhatsApp Business (nome Roteiro SC, logo, descrição, site, saudação e
  mensagem de ausência com o horário de atendimento), preencher o número, mudar `REVIEWED.privacidade` em `site.ts`
  para a data do deploy e fazer o deploy. A seção "Conversa pelo WhatsApp" da privacidade só aparece com o número
  preenchido: o site não guarda nada, mas quem manda a mensagem nos passa o número (LGPD).

### 24/12/2026 (6): e-mail do responsável obrigatório no cadastro (local, sem deploy)

- Pedido do tech lead: o campo "Seu e-mail ou WhatsApp" virou "Seu e-mail", obrigatório no navegador e no servidor,
  para a pessoa receber os avisos de recebido e aprovado. O WhatsApp obrigatório continua sendo o do negócio.
  Privacidade e desenho do cadastro atualizados. `qa:layout` do formulário: 12/12 sem problema.

### 23/12/2026 (3): primeiro negócio cadastrado entra nos dados (local, sem commit nem deploy)

- Envio 3, Refúgio Chalés (Bombinhas, Sertãozinho): nenhuma base aberta tem o lugar. O Instagram `@felipe_reischales`
  e o anúncio do Airbnb na bio confirmam que existe (cabana para 2, Sertãozinho). O cadastro veio com o Airbnb de outro
  anúncio e o Instagram sem o "_".
- Decisão do tech lead: casa do cadastro sem registro aberto entra no `picks.json` com `owner` (`OwnerPick`), com a
  posição no meio da rua do OSM quando a rua tem até 300 m (Rua Graviola, 107 m). Fora disso, pedir o pin ao dono.
  `reputation.json` em `weak` ("official"), selo em `business-info.json`. Rotina no `desenho-cadastro-negocios.md`.
- Motor: hospedagem com `capacity` não aparece para grupo maior. A casa do cadastro fica junto das do OSM no ranking
  (`secondHand`, engine.ts). Teste em `picks.test.ts`.
- A lista "Algumas hospedagens mapeadas" mostra "para até N pessoas" e "informado pelo estabelecimento" (pt e es). A
  assimetria é conhecida: só a casa que informou capacidade sai da lista de grupo maior.
- Formulário: site só como endereço ou @ do Instagram (vira o link do perfil) e horários sem e-mail nem link, no
  navegador e no servidor (`src/app/api/negocio/fields.ts`). Revisado pelo `ux-critic` (textos encurtados).
- Teste: toda hospedagem do `business-info.json` está em `places.lodging`, então aparece no "Já tenho hospedagem".
- Nos dados de hoje, o chalé não entra nos exemplos de hospedagem de nenhuma viagem: a base mais próxima é o bairro de
  Zimbros, que tem 3 pousadas do OSM. Ele aparece quando o viajante o escolhe como hospedagem (`hosp`).
- Hospedagem cadastrada vem primeiro nos exemplos de onde ficar e entra na lista do bairro-base quando está na mesma
  região (decisão do tech lead: quem se cadastra precisa ver vantagem). A tela diz isso (etiqueta "cadastrada no
  Roteiro SC" e a nota da lista), e o formulário também. Com isso, o chalé aparece em primeiro no "Sossego em Zimbros".
- E-mails ao responsável (recebido e aprovado), com status no `/admin/negocios` e link de roteiro `via=negocio` fora
  das métricas: `docs/desenho-emails-negocios.md`. Falta o tech lead criar a conta do Resend, o DNS e o segredo; a
  migração 0020 só foi aplicada no D1 local. A privacidade cita o Resend.

### 23/12/2026 (5): funil por pessoa, tempo por etapa e cliques de reserva por empresa (local, sem commit nem deploy)
- Pedido do tech lead: ver onde as pessoas param e por quê (avaliou Hotjar; decisão: primeiro o funil próprio, gravação de sessão só se o funil não explicar uma queda, por `gest=1` na URL, LGPD e script de terceiro) e saber qual segmento e empresa recebem mais cliques de reserva.
- Desenho e detalhes em `docs/desenho-painel-admin.md` ("Funil por pessoa e cliques de reserva"). Migração `0021_form_steps.sql` (aplicar no D1 remoto no deploy; a 0020 é de outra sessão). Clique de seguro viagem era descartado no servidor: corrigido.
- Barra de PDF e Compartilhar: já é fixa no rodapé do roteiro desde a abertura; só o tour da primeira visita a cobre. Mudar o tour (um passo final apontando a barra) ficou para decisão do tech lead, porque a ordem do tour é dele.
- Dado de produção (28 dias, por evento): 40 formulários; 75% veem a 1ª pergunta, 68% a 4ª, 73% escolhem uma versão, 8% baixam ou compartilham (meta 15–25%).

### 23/12/2026 (2): métricas por pessoa, gráfico de linhas e filtro por data (no ar)
- Pedido do tech lead: separar roteiros de pessoas (a mesma pessoa monta vários) e ver os dois; gráfico de linhas, por hora, filtro por data; Roteiros criados mais rica. Ele aprovou a opção A (código de visitante no navegador, troca a cada 30 dias) e as metas por pessoa.
- Desenho e detalhes em `docs/desenho-painel-admin.md` ("Pessoas, gráfico de linhas e filtro por data"). Migração `0017_trip_visitor.sql` (aplicar no D1 remoto no deploy). `/privacidade` atualizada (corpo, sem mudar title ou H1). `npm run metrics` ganhou a coluna de pessoas.
- Revisão do resultado (ux-critic e product-critic, sobre prints com dados de teste locais, já apagados): aplicados o ponto de hoje oco, o filtro recolhido em "Data, destino e canal", a legenda numa fileira, o selo com mais contraste e área de toque, "amostra pequena" por extenso, o mapa de calor com amostra mínima, metas com a unidade no rótulo e deltas de pessoas suprimidos antes do código.
- Corrigido junto: o relógio do `AutoRefresh` causava erro de hidratação em todas as telas do admin (o React refazia a página).
- Decisões do tech lead (23/12): contar pessoas a partir de agora, com o passado valendo uma pessoa por roteiro; o código vai também no início do formulário (`starts`, migração 0018), e "chegam ao roteiro" passa a ser por pessoa. Migrações renumeradas para 0017 e 0018 (a 0016 já era a da casa de temporada). Regra nova no CLAUDE.md: teste em produção com `?interno=1`, e o que gravar no D1 é apagado na hora.
- Guias mais lidos (aprovado pelo tech lead, com o meio do texto): `guide_reads` (migração 0019) conta visita, metade, fim e clique para montar o roteiro por guia e dia; o roteiro guarda o último guia aberto na aba (`trips.guia`). Card em Métricas com o selo "gatilho?" (muito lido, pouco clicado). /privacidade atualizada. Ilha nova nos guias: um marcador sem altura e um ouvinte de rolagem passivo, sem script de terceiro.
- **No ar em 23/12/2026** (deploy manual pedido pelo tech lead, versão 5325ceb6, feito de um worktree limpo com o HEAD mais só estas mudanças, sem o trabalho em andamento de outras sessões): migrações 0017, 0018 e 0019 aplicadas no D1 remoto. O `AutoRefresh` só atualiza sozinho em período ao vivo (termina hoje, até 7 dias, `isLive`); 28 e 90 dias ou datas passadas carregam uma vez, com o botão "Atualizar", para não gastar leituras do D1 (5 milhões de linhas por dia no plano grátis). Junto: `PUBLISH_CRON_MINUTES` e o texto do painel do post foram para :15 e :45, como o `publicar-social.yml` (o teste que mantém os dois iguais estava falhando desde o fa8b1b3).

### 24/12/2026 (2): jornada por pessoa no admin (local, falta a migração 0024 e o deploy)
- Pedido do tech lead: o histórico do que cada pessoa fez, em `/admin/jornada` (link em Roteiros criados e no cartão de cada pessoa): respostas do formulário e do quiz, roteiro inicial e final com os dias, cada troca ("Dia 1 · jantar: A → B"), dias vistos, toques pelo rótulo, PDF, reservas. 30 dias, sem `gest` nem texto digitado. Desenho na seção 5 do `desenho-d1-gravacao.md`; a privacidade ganhou o parágrafo "Caminho no app".
- E2E no dev (iPhone 13): formulário → quiz → roteiro → troca → rolagem; a tela mostrou tudo na ordem. Lição: beacon no `pagehide` se perde em navegação completa, por isso a fila fica na aba e o servidor ignora repetidos.

### 24/12/2026: quem abriu o Personalizar (local, falta a migração 0023 e o deploy)
- Pedido #3 do painel: `trips.personalized_at` marca a primeira abertura do Personalizar (evento `personalizar`, mesmo caminho de `salvar`). Em Métricas aparece "Pessoas que abriram o Personalizar"; em Roteiros, o total e o selo "personalizou" no roteiro e na pessoa. O `track.ts` e o `event.ts` também têm o WhatsApp da outra sessão: subir juntos.

### 23/12/2026 (2): Pedidos ao Claude no painel
- `/admin/pedidos`: o tech lead pede qualquer ajuste pelo celular, com ou sem "Pode publicar em produção", e acompanha quando o pedido vai ser lido (cartão online/offline), o status, a conversa e o commit. O sino avisa quando o Claude precisa dele ou termina.
- O vigia lê a fila a cada 10 min (`npm run pedidos-claude -- fila`), o que também grava o batimento. Desenho em [desenho-pedidos-claude.md](desenho-pedidos-claude.md). Migração `0022_claude_requests.sql`.

### 23/12/2026: responder no app com o @ da pessoa (no ar)
- Pedido do tech lead: responder no Instagram para marcar quem comentou (a API não marca). O card de resposta do `/admin/comentarios` ganhou "Copiar e responder no Instagram", que copia o texto editado e abre o link do comentário (`commentLink`, `/c/<id>/`), sem enviar nada. Ganhou também "Já respondi no app" (`feito`), que fecha o rascunho e apaga o comentário do D1. O envio pela API virou "Enviar sem marcar".
- O usuário de quem comentou continua fora do D1: o @ entra pelo próprio botão Responder do app.
- Radar: 9 perfis grandes de Bombinhas, BC e Floripa em `data/social/radar.json` (22 no total).

### 22/12/2026 (2): casa de temporada e fotos no cadastro de negócios (no ar, deploy 1bd131f5)

- Pedido do tech lead: uma anfitriã que aluga as próprias casas. Tipo novo "Casa ou apartamento de temporada" (`temporada`), um cadastro por imóvel; "Hospedagem" virou "Pousada, hotel ou hostel". Campos, fotos e regras em [desenho-cadastro-negocios.md](desenho-cadastro-negocios.md); migração `0016_business_rental.sql`.
- Fotos (pousada e casa) no R2 privado `roteirosc-negocios`, plano gratuito: até 8 por cadastro, reduzidas no celular (sem EXIF/GPS), declaração de direito de uso obrigatória, apagadas ao recusar. Ativar o R2 pede cartão na Cloudflare (aviso dado e aceito no chat).
- Casa de particular: o site mostra só o bairro. Como a casa aparece no app fica para depois do primeiro cadastro aprovado.
- Revisão: `travel-critic` (entraram ar nos quartos, piscina privativa × condomínio e acesso à casa; ficou fora "aceita festa") e `ux-critic` (aviso de foto que não abre visível, × com 44 px, respiro). `qa:layout` 12/12.
- Fotos leves: até 1280 px, WebP (JPEG no Safari) com qualidade 0,72, ~100–200 KB, teto de 700 KB; 8 por imóvel e 160 por dia. Nos 10 GB grátis cabem ~65 mil fotos (~8 mil imóveis).
- WhatsApp do negócio obrigatório em todos os tipos (pedido do tech lead). Formulário redesenhado com ícones (`FormIcon.tsx`, Lucide): contadores −/+ na casa, blocos de escolha e de comodidades, área de fotos; revisado pelo `ux-critic`.
- Impulsionamento do reel 06 (R$ 203 em 7 dias, visitas ao perfil) feito pelo tech lead em 22/12, revendo a decisão de 21/12 (7).
- **Balão de erro nas caixas de marcar (no ar, deploy 378520e9):** sem marcar o direito das fotos ou o consentimento, a caixa fica destacada e um balão com seta aponta para ela (o tech lead esqueceu a caixa no próprio teste). Marcar a caixa tira o balão.

### 22/12/2026: logo da coruja, reels 12 e 13, padrão @roteiro_sc

- **Logo novo (tech lead):** a coruja com a mala sobre o mapa branco de SC (`docs/marca/logo-coruja-1080.png`, também a foto de perfil). No site, vira um selo arredondado recortado na coruja (`public/marca/simbolo.webp`) ao lado de "Roteiro SC" em `Logo.tsx` (cabeçalho, rodapé e PDF). Favicon em `src/app/icon.png` (saiu o `icon.svg`), ícone do iPhone, logo dos dados estruturados (`/marca/logo-512.png`) e imagem de compartilhamento nova (`public/og.png`, servida como `/og.png?v=2` para o WhatsApp não reusar a prévia antiga). Tudo sai de `node scripts/brand-assets.mjs`.
- **Reel 12 (água-viva e bandeiras):** revisão 2 com os pedidos do painel (etiquetas fora da coruja, `@roteiro_sc` com o logo do Instagram no topo, fim "Marque aquele seu amigo nos comentários!"). Aprovado pelo painel para hoje às 18h.
- **Reel 13 (Bombinhas sem erro, ep. 2, qual praia escolher):** baía × mar aberto, vento sul (Bombas ou centro) × nordeste (Zimbros ou Morrinhos), Sepultura só com mar calmo, temporada lota. Mariscal ficou fora da lista "calma com vento sul" (travel-critic: é mar aberto o ano todo). Revisão 2 refez a abertura a pedido do painel (baía com boia e castelo → corte rápido → onda quebrando e bandeira vermelha).
- **Padrão de todo reel novo:** pílula com o logo do Instagram e `@roteiro_sc` no topo e fim "Marque aquele seu amigo nos comentários!" antes do "Amanhã: ..." (pauta de reels e CLAUDE.md).

### 21/12/2026 (10): reel 11 no ar hoje, multa da caixa de som corrigida e limpeza do D1

- **Reel 11 antecipado** (pedido do tech lead): render final com a voz Gemini (37 s), `social stage` e `post.json` para seg 21/12 às 21h, revisão pelo `/admin`. Ritmo do modelo do reel 06: carimbo "MULTA" com zoom, transições pela pata (mapa) e pela fumaça (escada da churrasqueira), guincho na rua, selo verde de "como evitar" em cada tema, e "Amanhã: queimou de água-viva?" no fim. O reel 12 vai para ter 22/12.
- **Fato corrigido na revisão:** a caixa de som em Floripa tem **multa fixa de R$ 500 e apreensão na hora** pelo decreto em vigor desde 16/12/2025, que regulamentou a LC 774/2025. A multa dobra na reincidência, e a caixa só volta com ela paga. Vale quando o som perturba a ordem ou o sossego, não "em qualquer volume". O "até R$ 700 e/ou apreensão" do Código de Posturas caiu. Fonte: ND Mais, de 18/12/2025. O número do decreto ainda precisa ser conferido no Diário Oficial. O guia de dicas de Floripa foi ajustado da mesma forma.
- **D1 de produção:** apagados 21 roteiros de teste do Claude (Bombinhas, 4 dias, 21/12 de madrugada, via direto) e as 3 contagens ligadas a eles, com backup em `.cache/backup/d1-2026-12-21-*.json`. Ficaram 7 roteiros reais em 21/12.

### 21/12/2026 (9): reels de temporada "Dá multa?" e água-viva (roteiros v2, falta animar)

- **Pauta (tech lead):** virais de temporada, muito dinâmicos e informativos, que gerem envio, salvamento e comentário. A "polêmica" que vale é a verdadeira (lei, multa, o que o turista não sabe), nunca a fabricada. Os revisores (`social-strategist` e `travel-critic`) cortaram Réveillon (programação 2026/27 ainda não oficial), trânsito, outras taxas de turista, drone e guarda-sol por falta de fonte.
- **Reel 11, "Dá multa?" 1** (sex 26/12, 19h): caixa de som (LC 774/2025 de Floripa, multa de até R$ 700 e/ou apreensão; Itapema também), cachorro (Decreto 29.014/2026: só trechos do Campeche e dos Ingleses, antes das 9h ou depois das 17h), churrasqueira (Lei 9.421/2013, escala conferida no texto) e carro na calçada ou vaga de idoso (CTB, art. 181). BC só na legenda, com a condição do sossego (decreto não aberto).
- **Reel 12, água-viva e bandeiras** (sáb 27/12, 19h): primeiros socorros pela Sobrasa (água do mar, nunca doce), as 5 bandeiras, caravela, 193 e "19 das 25 mortes em área sem guarda-vidas" (CBMSC 2024-25). Vinagre fora da voz (contraindicado na caravela), com resposta pronta. Anuncia o 13: Ilha do Campeche.
- **Achados da pesquisa:** o "Decreto 21.332/2020" do cachorro, citado pela imprensa, não existe; a multa de R$ 7,6 mil em BC não tem fonte; o RBAC-E 94 de drone foi revogado (RBAC 100, Res. ANAC 805 e 806/2026).
- **Guia:** bloco "Na praia: bandeiras, água-viva e o que dá multa" em `content/florianopolis/dicas.json`, sem valores de multa (o teste de conteúdo barra "R$" seguido de número; os valores ficam no reel, com a lei).
- **Teste dos guias (21/12):** valor de multa de lei pode aparecer quando "multa" ou "infração" vem antes do "R$" na mesma frase e a página tem fonte oficial (`withoutLegalFines` em `content.test.ts`). Qualquer outro "R$" segue barrado. O artigo próprio de multas em Floripa ficou para depois (decisão do tech lead); quando sair, trocar o `link` do reel 11 no `post.json` para ele.
- **Falta:** voz e animação no PC com `.cache/video/` (a caixinha de som é o fio condutor do 11), quadros pelos dois revisores antes do render, `post.json` e `social stage`. Roteiros, fontes, legenda e 1º comentário em `docs/marketing/posts/reels/video-11-da-multa/` e `video-12-agua-viva-bandeiras/`.

### 21/12/2026 (8): 1º comentário com o link da bio em todo post

- **Pedido do tech lead:** sempre ter o link no 1º comentário. Link em comentário e em legenda não é clicável no Instagram; link clicável no reel só na assinatura paga Meta One (fora da regra de ferramentas pagas). Então o comentário aponta para a bio e escreve `roteirosc.com.br/ig` por extenso, na 1ª linha, com a pergunta de engajamento depois.
- **Feito:** `firstCommentProblem` em `src/social/schema.ts`. O `social stage` barra post não publicado sem `firstComment` com o link da bio ou sem `link`, e um teste confere a fila inteira. Posts já publicados ficam como estão. O workflow já publicava o `firstComment`; fixar continua à mão no app (a API não fixa).
- **Ideia para o próximo viral:** comentário com palavra-chave que responde com o link clicável na DM (resposta privada pela API, grátis, pede permissão de mensagens da Meta).

### 21/12/2026 (7): impulsionar o reel 06? Não (decisão do tech lead)

- **Pergunta:** impulsionar o reel viral da TPA (R$ 60, objetivo "visitas ao perfil"), proposta vinda de um ChatGPT. O `social-strategist` e o `marketing-strategist` foram contra, e o tech lead decidiu: **nada de anúncio pago por enquanto**. Só entra se aparecer uma oportunidade de ouro ligada a um viral.
- **Por que:** a polêmica do "enganoso" seria amplificada para público frio; o anúncio pagaria por alcance que o reel já tinha; seguidor não é a métrica do negócio; e um roteiro no app ainda não gera receita, porque nenhum afiliado foi aprovado.
- **Se um dia for testar:** objetivo de tráfego para `roteirosc.com.br/ig?via=ig-ads`, nunca "visitas ao perfil". Público amplo em SC, PR, RS, SP e MG, 25 a 55 anos. Conteúdo novo com intenção de reserva, como "onde ficar em Bombinhas", nunca um reel com polêmica. O critério é o custo por roteiro com `via=ig-ads`; parar no 4º dia se o clique passar de R$ 1,50 ou se não sair roteiro depois de ~60 cliques. Antes, conferir se o reel usa música da biblioteca do Instagram (costuma barrar o anúncio) e como fica o rótulo de IA.
- **De graça, a fazer:** fixar o reel 06 com um comentário que corrige as 24 h e leva ao `/ig`; ver nos insights de onde veio o alcance e, se foi um perfil grande de Bombinhas, propor collab ou repost; seguir a minissérie "Bombinhas sem erro".

### 21/12/2026 (6): acessos por dia no painel e no `npm run metrics`

- **Acesso** = página carregada: o beacon de TTFB em `vitals` (sem amostragem, um por entrada no site; a navegação dentro do app não conta). Sem analytics de terceiros.
- `/admin/metricas`: KPI "Acessos" (7 dias contra os 7 anteriores), "hoje até agora", leitura da barra diária e coluna na tabela. `npm run metrics`: bloco dos últimos 7 dias de Brasília (acessos, início, roteiros únicos, PDF/compart.).
- Limites: `vitals` só tem linhas desde 18/12/2026; até o deploy do dia de Brasília, os dias eram UTC (a noite de domingo, 20/12, caiu em 21/12). Visitante único de verdade exigiria o Cloudflare Web Analytics, com token de leitura.

### 21/12/2026 (5): agências de passeio no cadastro, regra de ordem e favicon com o mapa

- **Decisões do tech lead:**
  - Ordem pública das empresas locais na mesma rota: atende a rota, depois cadeirinha, depois reserva online, depois ordem alfabética (em passeio, a cadeirinha vira "aceita a idade das crianças").
  - Ele mesmo pede a liberação da Kiwitaxi e da GetTransfer na Travelpayouts.
  - O desenho dos "operadores locais" foi aprovado na ordem: cadastro de passeios e curadoria de Floripa agora; `operators.json` e os botões no roteiro quando chegarem os primeiros cadastros aprovados.
- **Cadastro:** para passeio, "Quais passeios vocês fazem" (caixas dos passeios curados da cidade) e "outros passeios" (a fila de curadoria). Migração `0015`. Teste de guarda: toda cidade com `tours.json` precisa estar em `negocio/tours.ts`.
- **Passeios de Floripa (curadoria):** 6 programas novos em `data/floripa/tours.json`, com fontes e revisão do `travel-critic`:
  - catamarã da Beira-Mar Norte;
  - barco pirata de Canasvieiras, curto e longo (Ilha do Francês, Baía dos Golfinhos);
  - caiaque ou SUP até a Ilha do Francês;
  - Ilha do Campeche saindo da Barra da Lagoa (dez–mar) e da Armação (sem maio a agosto, pela parada da safra da tainha em 2026).
  - Descartados, com motivo nas notas do rascunho: Anhatomirim da Escuna Martin (suspenso), a Scuna Sul (duplicata do barco pirata da ponte) e o barco da Costa da Lagoa, que é linha e não passeio.
  - Espanhol aplicado.
  - Decisões pendentes do tech lead: barco pirata longo com 270 min (dia inteiro) e idade mínima de 2 anos, as duas sem fonte; e se o Campeche fica sempre fora em maio e junho.
- **Favicon:** o mapa branco de SC com o pin laranja no azul da foto de perfil, sem a rota (vira borrão em 16 px). Sai do `scripts/brand-assets.mjs`.

### 21/12/2026 (4): transfer no cadastro de negócios e pesquisa para o roteiro

- **Pedido do tech lead:** recomendar transfer pelo app, pelos dois caminhos (afiliado e empresas locais). Ele já conversa com empresas de transfer e passeio de Floripa.
- **Feito:** tipo "transfer" no cadastro, com rotas atendidas e opções específicas. Passeio pode marcar "também faz transfer". Migração `0014` (reconstrói `business_submissions` com `rotas`). Desenho em `docs/desenho-cadastro-negocios.md`.
- **Pesquisa** (`travel-critic` e `revenue-strategist`; ainda falta o desenho do botão no roteiro):
  - Gatilhos: sem carro E (criança ≤ 7 anos, trecho > 40 km, chegada 22h–6h, grupo ≥ 5 ou destino sem app confiável: Urubici, Garopaba/Imbituba, Pomerode). Para criança pequena, só privativo.
  - Afiliados: Kiwitaxi, GetTransfer e Welcome Pickups (Travelpayouts, 8–11%, a confirmar no painel) e a Civitatis, que já é nossa linha de passeios. Só cobrem FLN → Ilha e FLN → Garopaba; NVT, Bombinhas e Urubici ficam com operador local.
  - Parceria local: comissão só por reserva vinda do link, ordem por regra pública e entrada grátis para todos.

### 21/12/2026 (3): painel de métricas ao vivo, por dia de Brasília e com roteiros únicos

- **Por que:** a tela Métricas mostrava 21 roteiros e 0 PDF; a tela Roteiros criados mostrava 44 e 6, e "Chegam ao roteiro" dava 105%. Havia três causas. Métricas parava ontem, em UTC. O evento "roteiro" conta versões e reaberturas. E a taxa dividia esses eventos pelos inícios, incluindo quem chegou por link compartilhado.
- **Agora:**
  - Janelas até hoje: "7 dias, com hoje" e "28 dias, com hoje". A tela se atualiza sozinha a cada 2 min (30 s até 26/12/2026) enquanto está visível (`AutoRefresh.tsx`, também em Roteiros criados).
  - Roteiros, PDF e compartilhamento vêm de `trips`, cada roteiro uma vez.
  - "Chegam ao roteiro" = roteiros com o tempo do formulário (`clicks` `tempo-*`, um por formulário) ÷ inícios. Nunca passa de 100%.
  - A tabela por canal segue em eventos, com o aviso.
- **Dia de Brasília** (`src/app/api/day.ts`, `brDay`): todos os contadores diários (`events`, `clicks`, `place_hits`, `guide_votes`, `vitals`, `place_reports`, `feedback`, dedupe do sino) passam a gravar o dia de Brasília. Até 21/12/2026 gravavam em UTC.
- **Gráfico "Roteiros criados por dia"** (`DailyChart.tsx`): roteiros únicos por dia, a parte que virou PDF ou compartilhamento e hoje listrado. Tem tooltip, tabela e destaques calculados em `insights()` (`metrics.ts`): hoje × média, melhor dia, semana × anterior (a partir de 10), % de PDF, canal, destino e horário de pico. Cores conferidas no validador de dataviz.
- Nota: o canal "direto" domina em `trips` porque o navegador do Instagram muitas vezes não manda o referer. O `?via=` nos links da bio e dos stories é o que separa a origem.

### 21/12/2026 (2): voz do radar revista pelo tech lead

- **Respostas nos nossos posts:** sempre terminam com uma pergunta ligada ao assunto, em tom amigável e, quando couber, divertido. Substitui o "no máximo uma pergunta de volta" e o "sem pergunta de engajamento" de 19/12.
- **Comentários em post alheio:** só em perfis de audiência grande; tem que soar como alguém que entende de viagem em SC, nunca como pergunta de leigo (o rascunho "e a mala de mão?" no post do E195-E2 foi o contraexemplo) nem como texto robotizado. Sem gancho para um comentário com conhecimento, não comenta.
- Regras completas no guia de estilo de `docs/desenho-radar-instagram.md`. Falta podar `data/social/radar.json` pelos seguidores (o critério antigo era 5 a 80 mil).

### 21/12/2026: cadastro de negócios e INP medido na página certa (no ar desde o deploy de 21/12)

- **Cadastre seu negócio** (pedido do tech lead depois do contato com um dono de pousadas em Bombinhas; desenho aprovado no chat): `/cadastre-seu-negocio`, `noindex` e fora do sitemap, link no rodapé. Todo tipo de negócio; o contato do responsável fica com consentimento e é apagado ao recusar ou em 12 meses. O painel ganhou `/admin/negocios` (aprovar, recusar, voltar para novos) e o sino avisa cada cadastro. Aprovar não publica nada: "cadastra os negócios aprovados" no Claude Code segue a rotina de [desenho-cadastro-negocios.md](desenho-cadastro-negocios.md) e dá o selo "Informações do estabelecimento" (`business-info.json` → tag `roteirosc:owner`). `/privacidade` ganhou a seção (atualizada em 21/12). Migrações novas: `0012_business_submissions` e `0013_admin_feed_negocio` (aplicadas só no D1 local; **no deploy, rodar `npx wrangler d1 migrations apply roteirosc --remote` antes**).
- **INP em campo:** o `web-vitals` do Next guarda um INP por aba e envia ao sair; o caminho gravado era o da saída. Um toque lento no roteiro aparecia como "hub" (o hub, medido com CPU 6× mais lenta, não passou de 420 ms). Agora o INP vai para a página em que o toque aconteceu, e LCP, CLS e TTFB para a página de entrada (`pathAt` em `Vitals.tsx`). Os números antigos do hub no painel estão errados.
- **Tempo até o roteiro:** 64% levam 2–5 min, quase tudo tempo da pessoa. O gargalo técnico achado: tocar numa sugestão leva 3–3,7 s até o roteiro com CPU 6× mais lenta (abrir o mesmo roteiro direto leva 1,8 s); ~2 s são o React desenhando o roteiro inteiro e ~0,7 s o motor, com uma tarefa de ~890 ms logo após o toque (explica o INP de 500–1.000 ms do roteiro e do planejar). **Pendente:** desenhar primeiro Resumo e Dia 1 e o resto depois, e medir o tempo de cada etapa.

### 20/12/2026 (5): "Baixar PDF" mudo no navegador do Instagram (deploy feito)

- **Bug (prod):** no navegador interno do Instagram, do Facebook e do TikTok, `window.print()` não faz nada: o botão mostrava "Preparando PDF…" e voltava, sem aviso. Achado pelos números do viral: 17 roteiros e 0 PDF em 20/12, quase todos vindos do app (o tech lead reproduziu no iPhone).
- **Correção:** `roteiro/in-app.ts` detecta o app pelo user agent. Nesse caso, "Baixar PDF" mostra um aviso: no iPhone, "⋯ → abrir no navegador"; no Android, o botão "Abrir no Chrome" (link `intent://`). Os dois têm "Copiar link do roteiro". Os textos estão nos dois dicionários. O evento novo `pdf-app` mede quantos esbarram nisso. Testes em `in-app.test.ts`; `qa:layout` 600/600; conferido em produção com o user agent do Instagram (iOS e Android, PT e ES).
- **v2 (deploy 232d3a92):** o tech lead não percebeu a caixa na linha dos botões. O aviso virou uma folha de baixo para cima (`role="dialog"`), com o fundo escurecido, uma seta animada apontando o ⋯ no canto de cima e o botão "Agora não". O portal vai para o `.shell`, para não perder os tokens do CSS. O foco vai para o botão principal e o Esc fecha. Agora **o toque em "Baixar PDF" conta como `pdf`** (decisão do tech lead), mesmo quando o app não baixa. O `beforeprint` só conta quando a impressão não veio do botão (Ctrl+P), para não contar duas vezes, e o `pdf-app` fica só como diagnóstico. A comparação de PDF antes e depois de 20/12 não vale como série contínua.

### 20/12/2026 (4): reel 06 viralizou; comentários de um post sem prints (local, falta commit)

- O reel 06 (TPA) passou de 25 mil visualizações no dia. Houve 38 comentários, todos já respondidos à mão, e o radar confirmou 0 pendentes. Para aproveitar a onda: sequência de 4 Stories (o reel, um teste, a resposta com a caixa de perguntas e o link `?via=ig-story-tpa`), com artes em `docs/marketing/posts/reels/video-06-tpa-bombinhas/stories/`. O reel do Pomerode fica amanhã, como prometido, e um reel de resposta a um comentário de Bombinhas entra como 2º post.
- **Números do reel 06 no fim do dia:** 46,8 mil visualizações, 533 envios (1,1%), 249 salvamentos, 157 seguidores, tempo médio de 16 s em ~35 s.
- **Reel 09 (resposta ao comentário de Itapema):** a regra das 24 h a partir da 1ª passagem, em tom neutro, sem dar visibilidade ao comentário "vídeo enganoso" (decisão do tech lead). **Postado à mão pelo tech lead em 20/12 à noite**, com "Responder com reel". Por isso não tem `post.json` e não passa pelo `/admin` nem pelo `publicar-social.yml`. Kit em `docs/marketing/posts/reels/video-09-tpa-24h/`.
- **Minissérie "Bombinhas sem erro" (ok do tech lead em 20/12):** cada episódio anuncia o seguinte. Ep. 1 = reel 09 (TPA 24 h, no ar). Ep. 2 = reel 10 "ver peixe sem barco" (roteiro v2 em `video-10-bombinhas-mergulho/roteiro.md`, segunda 21/12 às 19h, falta a animação). Ep. 3 = onde ficar em Bombinhas. O tema "praia pelo vento" saiu porque o vento já apareceu em 3 reels. Na segunda, o Natal no Vale continua às 12h15 (aprovado), e o "Floripa sem carro" vai para terça.
- **Novo:** `comentarios-social.yml` (sob demanda) + `social comments-fetch` / `social comments <post>`. Lê todos os comentários de um post e grava no D1 (`ig_comment_dump`, migração `0011`) só o texto, que é apagado na leitura ou em 48 h. Testes em `comments.test.ts`. Detalhe em `docs/desenho-radar-instagram.md`.

### 20/12/2026: reel 04 v3 (relevância do conteúdo) e deploy do painel

- **Deploy de 20/12** (versão `dd1d4f5e`): o `worker.ts` do vídeo do `/admin` está no ar.
- **Pedido no `/admin`:** a v2 do reel de Natal foi recusada por conteúdo pobre e pouca animação. A v3, "Dois Natais num dia só", é um plano com horários e tem um cenário por trecho. Revisão 3, pendente; detalhes e fontes no `kit.md` do post.
- **Regra nova:** a relevância do conteúdo é o item crucial de todo reel, revisada sempre pelo `travel-critic` e pelo `social-strategist` (roteiro antes da voz, quadros antes do render). Está no CLAUDE.md, na pauta e nos dois agentes.
- **Em produção:** reel 08, "Floripa sem carro" (terça, 22/12), em `.cache/video/anim/video-08-sem-carro.mjs`. Falta dar movimento à câmera e passar pelos revisores.

### 20/12/2026 (2): sessão de automações

- `scripts/automation-watch.mjs` (desenho em [automacoes.md](automacoes.md)) checa painel, radar, fila, Actions e GSC das 9h às 22h sem gastar tokens e só acorda o Claude quando há trabalho. Trava em 95% do uso semanal.
- **Motivo da publicação pelo script:** o agendamento de 30 min do `publicar-social.yml` vem rodando a cada 2h30 a 6 h no GitHub. O script dispara o workflow quando um post aprovado vence.
- Testes em `src/social/automation-watch.test.ts`.

### 20/12/2026 (3): reel 06 v3, TPA de Bombinhas

- Refeito pelo pedido no `/admin`: como não pagar a TPA duas vezes, Beto Carrero na ida ou na volta e a praia pelo vento. Detalhes e fontes no `kit.md` do post.
- **Erro corrigido:** a v2 mostrava uma cancela, que não existe; a placa é lida por câmera. Nova cobrança só para quem sai e volta mais de 24 h depois da entrada; prazo de 30 dias (imprensa, citando a prefeitura).
- **A avaliar:** os guias de Bombinhas ainda não trazem as regras de 24 h e 30 dias.

### 20/12/2026: Error 1102 no vídeo do `/admin` e reel 06 com o gancho do próximo

- **Bug (prod):** abrir o vídeo do reel 04 no painel dava "Error 1102, Worker exceeded resource limits". A rota `/admin/release/<asset>` era um route handler do Next: o corpo do vídeo (30 e 56 MB no release) passava pedaço por pedaço pela camada Node do OpenNext e estourava a CPU do plano grátis (10 ms).
  - Correção: `worker.ts` na raiz virou o `main` do `wrangler.jsonc`. Ele atende `/admin/release/*` antes do OpenNext (`src/admin/release-proxy.ts`, mesma sessão HMAC e mesma lista de assets) e devolve o corpo do GitHub direto, sem JS por pedaço. O resto vai para o `.open-next/worker.js`, com os Durable Objects reexportados. A rota do Next ficou só para o `next dev`.
  - Conferido no `wrangler dev`: sem sessão 403, com sessão 206 `video/mp4` com Range e o vídeo de 30 MB inteiro. Testes em `release-proxy.test.ts`. **Falta deploy** (só com pedido).
- **Pedidos do `/admin`:** o reel 06 terminava com "Dica nova todo dia". Agora termina com "Amanhã: dica 07 · Natal no Vale" (o reel 04, segunda 21/12 12h15), como o reel 05. Virou regra no CLAUDE.md e na pauta: todo reel anuncia o tema do seguinte, que é decidido antes do render final.

### 19/12/2026 (7): radar em produção e reel 04 v2

- **Radar, 1ª rodada em produção (manual, 19/12 22h06):**
  - a leitura dos nossos comentários funciona (2 sem resposta em 6 posts), então o token já tem `instagram_manage_comments`;
  - os 18 perfis deram erro 10. O Business Discovery pede `instagram_manage_insights` e `pages_read_engagement` no token do usuário do sistema;
  - as 8 hashtags deram erro 10. A busca por hashtag pede o recurso "Instagram Public Content Access", que passa pela revisão do app (App Review);
  - passo a passo em `docs/desenho-radar-instagram.md`.
- **Reel 04 v2** (Natal no Vale), refeito no modelo do 05 para segunda, 21/12, 12h15:
  - o mapa girado com a rota real de 27 km, árvores que acendem e apagam, câmera que acompanha o carro;
  - o `travel-critic` achou um erro de fato: o Visite Pomerode diz que o mercado **não abre em 24 e 31/12**. A v1 dizia "horários especiais: confira". Corrigido no vídeo, na legenda e no kit;
  - brinquedos pagos só têm fonte em Blumenau.

### 19/12/2026 (6): link fixo da bio, `/ig`

- **Por quê:** o Instagram não deixa link clicável na legenda nem no comentário, e trocar o link da bio a cada post era trabalho manual demais (pedido do tech lead).
- **A página:** `/ig` (`src/app/(pt)/(conteudo)/ig/`) mostra o guia de cada post já publicado, do mais novo para o mais antigo, um por guia e no máximo 12. Depois vêm o botão "Monte seu roteiro" e os hubs das cidades.
- **Dados:** a página lê a fila no GitHub com o leitor do `/admin`, então não precisa de deploy quando um post sai. O resultado fica 5 minutos no cache do Worker. Se a leitura falhar, a página mostra só os hubs.
- **Links:** levam `via=ig-bio-<id>`. A página é `noindex, follow` e fica fora do sitemap.
- **Campo novo:** `post.json` ganha `link: { path, label }`. Um teste confere que o `path` é um guia que já está no ar na data do post. O campo foi preenchido nos posts já publicados e nos pendentes.
- **Bio do Instagram:** trocar o link, uma vez só, para `https://roteirosc.com.br/ig`.

### 19/12/2026 (5): fila do Instagram sem cópia local atrasada; reel 06 (TPA)

- **Bug:** o reel 05 foi aprovado no painel com "publicar agora" e saiu às 14:39. No GitHub ele já estava `publicado`, mas o clone local ainda dizia `pendente` (sem `git pull`). Um `social stage` local reenviaria o post para a fila por cima do `publicado`.
- **Correção:**
  - `stage`, `approve`, `reschedule` e `unapprove` locais comparam com o `post.json` do `origin/main` (`staleLocal` em `src/social/queue.ts`) e recusam quando o GitHub já publicou, aprovou ou revisou o post;
  - o `list` marca a linha com ⚠;
  - o publicador só olha `aprovado` (já era assim), e a checagem de legenda repetida subiu de 12 para 50 posts recentes;
  - testes em `social.test.ts`.
- **Reel 06** ("Vai de carro pra Bombinhas? Tem taxa pra entrar"): no modelo do 05, gravado direto com o Gemini por pedido do tech lead e sem rodada de revisores. Leva ao guia `bombinhas/onde-ficar?via=ig-tpa`. O TTS do Gemini agora usa a segunda chave (`GEMINI_SECOND_KEY`) quando a primeira esgota a cota.

### 19/12/2026 (4): radar e comentários do Instagram (local, sem commit nem deploy)

- **Pedido:** analisar o que viraliza no nicho e interagir. Skills de terceiros descartadas (scraping fora dos termos, Apify pago, alertas de scanner); automação de comentário em post alheio descartada (viola os termos e arrisca a conta).
- **Decisões do tech lead:** texto do comentário no D1 sem o usuário, até 14 dias e apagado quando respondido; envio da resposta por workflow (token só no GitHub); o Claude escolhe os perfis.
- **Feito:** `radar-social.yml` (diário) grava no D1 os comentários sem resposta e o radar (perfis por Business Discovery, hashtags, marcações); "atende o radar" no Claude Code gera os rascunhos (`social inbox` → `drafts push`, Zod com as regras de voz); `/admin/comentarios` envia as respostas (`responder-social.yml`) e dá "Copiar e abrir no Instagram" para os comentários à mão; item no sino. Migração `0010_ig_radar.sql`. Desenho em `docs/desenho-radar-instagram.md`.
- **Revisão:** `ux-critic` (Descartar longe do Enviar, toque duplo travado, rótulos de quem posta, estados de erro) e `social-strategist` (piso de 30 interações, Reel comparado com Reel, limites 400/280, hashtags de intenção, marcações primeiro, guia de estilo). Aplicados; a lista "Estudar" ficou como fase 3.
- **Testes:** 25 novos (`src/social/radar.test.ts`, `src/admin/ig-comments.test.ts`), SQL num SQLite de verdade, incluindo comentário hostil como valor.
- **Para ligar:** token do Instagram com `instagram_manage_comments`; `CLOUDFLARE_API_TOKEN` do GitHub com D1 Edit; `wrangler d1 migrations apply roteirosc --remote`; deploy; rodar o radar à mão e podar os @ que a API recusar (os 18 de `data/social/radar.json` são candidatos). Busca por hashtag pode exigir App Review.

### 19/12/2026: pauta dos próximos 3 reels e rascunho do reel 04, Natal no Vale (local)

- **Insights:** não há leitura por API. O token de publicação só tem `instagram_basic` e `instagram_content_publish`, e o Business Suite não mostra Insights porque o portfólio não tem Página.
  - Depois de o tech lead mexer nas configurações do portfólio, o Instagram bloqueou a conta e pediu a "limpeza da conta". Instrução: não remover nada, porque os posts são nossos.
  - Por enquanto, os números vêm por prints do app. Depois, um token com `instagram_manage_insights` para um `social insights`.
- **Leitura do tech lead:** vídeo traz muito mais visualização que carrossel, e a capa pesa muito.
- **Pauta (social, marketing e travel-critic, 18/12):**
  - 23/12: Natal em Blumenau e Pomerode;
  - 29/12: 3 erros de praia em Floripa (vento e IMA, com o mapa da ilha animado);
  - 06/01: Carnaval 2027, 3 decisões.
  - Réveillon (fogos e bloqueios) ficou fora: falta fonte oficial e o assunto envelhece.
- **Reel 04:** `docs/marketing/posts/reels/video-04-natal-vale/` e script `.cache/video/anim/video-04-natal-vale.mjs`.
  - Rascunho de ~54 s, com fatos dos sites oficiais em 18/12.
  - O "mercado de Pomerode fecha 24 e 31/12" saiu porque só um blog afirma.
  - O `engine.mjs` ganhou `KEEP=1` + `FROM=` para retomar um render interrompido.

### 18/12/2026 (5): cadência de guias sobe para 5 por semana (local, sem commit nem deploy)
- Pedido do tech lead: publicar com mais frequência. O Google pune texto em série, não frequência; o teto de 3 era cautela nossa.
- GSC de hoje (`npm run gsc`): 66 de 68 URLs do sitemap indexadas (97%); as 2 de fora são de 16 e 17/12 (hub de Garopaba e BC verão com crianças); `bombinhas/onde-ficar` entrou no índice. Isso cumpre a leitura marcada para 19/12.
- **Regra nova em `seo.test.ts`:** até 5 guias por semana ISO (um por dia útil), lote de lançamento de uma cidade só por semana e **um guia de cada tema (mesmo `pagina`) por semana**, para "carnaval" e "saindo-de-curitiba" de três cidades nunca saírem juntos. Vale enquanto o GSC mostrar ≥ 90% indexado; abaixo disso, volta a 3.
- **Fila remanejada** (o teste barrou os 3 de Carnaval na W01 e os 2 de Curitiba na W02): Bombinhas Carnaval 31/12, BC saindo de Curitiba 04/01, BC Carnaval 05/01 (mantido), Garopaba Carnaval 11/01, Bombinhas saindo de Curitiba 12/01. Links conferidos pelo teste de "só linka página no ar".
- **4 guias novos da pauta jan–fev** (copywriter + travel-critic, todos "ok com ajustes", ajustes aplicados): `florianopolis/fevereiro` 06/01, `urubici/saindo-de-florianopolis` 07/01, `garopaba/o-que-fazer` 08/01, `florianopolis/marco` 23/02. A W01 fecha em 5.
  - Ajustes do travel-critic: Carnaval "termina na terça 9/02, Cinzas 10/02" nos dois guias de Floripa; "férias acabam em vários estados" (só MG e DF têm fonte); Corvo Branco sem a data de reinauguração (19/12) e só "como volta ou passeio"; trecho Bom Retiro–Urubici = SC-110 (antiga SC-430, Alesc); Morro da Igreja: "agende com o ICMBio e confirme o canal atual" (fontes divergem); Museu da Baleia Franca fora do plano de chuva de Garopaba (fontes divergem se está aberto); praias do Sul "mais abrigadas" do nordeste, não "de costas".
  - Capa do fevereiro: `praia-do-santinho` (o Sambaqui não tem foto).
  - **A conferir:** se o Corvo Branco reabrir de fato em 19/12, atualizar juntos `urubici/fim-de-semana`, `urubici/o-que-fazer` e `urubici/saindo-de-florianopolis` (travel-critic). Alinhar o `fim-de-semana` para "SC-110 (antiga SC-430)".
- **Lote 2 proposto** (8 guias, 13–22/01, aguarda ok): na pauta `docs/marketing/pauta-guias-jan-fev-2027.md`.
- Testes 1130 de 1130, typecheck e `data:validate` ok.

### 18/12/2026 (4): horário escolhido no painel e publicação que dá erro mas sai (local, sem commit nem deploy)

- **Horário na aprovação:** o diálogo "Aprovar" do /admin ganhou data e hora (Brasília, até 60 dias) e a opção "Publicar agora" (checkbox, opcional). O `aprovar-social.yml` grava o `publishAt` (`social approve --at`) e, se o horário já chegou, chama o publicador na hora, porque o cron do GitHub falha muito (em 18/12, o `publicar-social` rodou só 3 vezes no dia). Post já aprovado ganhou "Mudar horário". Os guias seguem com publicação automática; o tech lead revisa no painel só o Instagram (decisão de 18/12). Detalhes em `docs/desenho-painel-admin.md`.
- **`media_publish` com erro e o post no ar:** o reel 03 saiu, mas o Meta respondeu "unexpected error", então o post ficou sem link e sem 1º comentário. Agora o `publishPost` procura o post gêmeo pela legenda e segue com o link e o comentário.
- **Stories do reel 03:** nenhum estava previsto no `post.json`. O tech lead postou à mão o Story com a figurinha de link (a API não faz figurinha). O kit dos próximos reels vai ter a seção "Story (à mão)".

### 18/12/2026 (3): reel 03 do Beto Carrero e deploy de tudo (commit `d0106a7`, deploy feito)

- **Reel 03, "3 erros que estragam o seu dia no Beto Carrero":** está em `docs/marketing/posts/reels/video-03-beto-carrero/` (final, 44,4 s, Leda). Evolui o template do 02:
  - o 1º quadro é a capa já em movimento;
  - cada erro vem como "errado × certo" (✗ vermelho e depois ✓ verde);
  - a rota real BC → Penha (OSRM) aparece no mapa;
  - o fim emenda no começo (loop).
  Passou por social-strategist, travel-critic e ux-critic. As falas foram conferidas por transcrição (Gemini 3.5 Flash Lite). Está na fila do Instagram como `pendente`, para hoje às 18h, e só sai com a aprovação no /admin.
- **Português das falas:** imperativos sempre na forma "você" (confira, meça, mande). O tech lead pegou um "mede as crianças" no rascunho.
- **Deploy:** subiu tudo o que estava local desde 16/12: painel admin, métricas, vitais, espanhol dos lugares e o `sameAs` só com o Instagram. As migrations 0007–0009 foram aplicadas no D1 remoto antes do deploy. O `robots.txt` tem `Disallow: /admin` e o `/admin` responde com `X-Robots-Tag: noindex`. O `seo:snapshot` não mudou.

### 18/12/2026 (2): painel admin, ícones e paginação (local, sem commit nem deploy)

- **Pedido:** melhorar o visual do painel com ícones e paginar onde precisa, antes de subir.
- **Feito:**
  - `src/app/admin/icons.tsx`: ícones SVG de traço (estilo Lucide), sempre decorativos (`aria-hidden`), em títulos de seção, menu, sino (um por tipo), KPIs, selos, botões do post e estados vazios. Sem fonte de ícones nem JS.
  - Paginação no servidor (`pager.ts`, `Pager.tsx`, `?p=N` com âncora): Roteiros criados (30 por página, no lugar do "Ver mais"), Interações (avaliações, guias e reportes, 15 cada, parâmetros `av`, `gp`, `rp`) e Publicados na fila (10, `pub`). `recentTrips` e `recentFeedback` ganharam `offset`; `feedbackCount` é novo.
  - `qa:layout` marca o aparelho como interno (`planejai:interno`): uma rodada tinha gravado 302 roteiros no D1 local. Em produção não acontece (o QA roda contra o dev), mas sujava as métricas locais.
- **Checagens:** 1122 testes, typecheck e `data:validate` passam. O `qa:layout` não cobre o `/admin` e o site não mudou. ux-critic sobre a folha de contato.

### 18/12/2026: painel admin, fase 2 (métricas e sino) e ajustes da fase 1 (local, sem commit nem deploy)

- **Pedido:** ver no painel quantos roteiros foram criados (com a data), se baixaram o PDF ou salvaram, e receber no sino cada curtida de guia e cada avaliação, "para saber se estamos crescendo sem rodar comandos". Desenho e conclusões dos agentes pré-aprovados; sem publicar nem fazer deploy.
- **Feito:**
  - Tabelas `trips` (resumo em whitelist por roteiro, 90 dias), `place_hits` (agregado diário, 13 meses), `admin_feed` (sino) e `admin_state` (`0009_metrics.sql`).
  - Telas Métricas, Roteiros criados e Avaliações e interações. Menu real.
  - Sino com avaliações, curtidas agrupadas, reportes, marcos, o resumo de ontem e o alerta de 2 dias sem evento.
  - Página `/privacidade` com o parágrafo "Resumo de cada roteiro".
  - O TikTok saiu do site (`SOCIAL`): só Instagram, por decisão do tech lead (alcance menor).
  - Detalhes em [desenho-painel-admin.md](desenho-painel-admin.md).
- **Fase 1:**
  - diff antes e depois no histórico;
  - motivo do bloqueio no topo;
  - status da execução no GitHub;
  - "Tirar da fila" discreto;
  - grupo "Com o Claude" na fila;
  - título legível do post.
- **Aprendizados:**
  - Headless Chromium é descartado como bot pelo `/api/evento` (`HeadlessChrome`). Para testar a gravação, use um user agent de celular.
  - A classe `.adm-bar` já era a barra fixa, e o gráfico precisou de outro nome.
  - Os testes de SQL agora rodam num SQLite real (`node:sqlite`) com todas as migrações.
- **Para ir ao ar (só com pedido):**
  - migrações 0007–0009 no D1 remoto;
  - `npm run admin:secrets`;
  - token fine-grained do GitHub;
  - commit, push e deploy.

### 17/12/2026 (4): painel admin, fase 1 (fila do Instagram)

- **Pedido:** painel em `/admin` para métricas, avaliações e lugares mais usados, começando pela aprovação dos posts: ver o conteúdo, pedir alteração, o Claude refaz, o tech lead aprova e o post entra na fila. Desenho em [desenho-painel-admin.md](desenho-painel-admin.md).
- **Decisões do tech lead:** login `kauan97` com senha em hash (não Cloudflare Access); post pendente e mídia ficam públicos no GitHub antes da aprovação; ranking de lugares gravado junto com o roteiro (fase 3); mídia sai do release depois de publicada.
- **Feito (local):** login com PBKDF2 (10 mil iterações; 100 mil custam ~47 ms, acima dos 10 ms do plano grátis) e trava de 10 erros por 15 min; fila lida do `main` por GraphQL; prévia com swipe, player, legenda e stories; "Pedir alteração" grava em `social_reviews` (D1, `0008_admin.sql`); "Aprovar" dispara o `aprovar-social.yml`, que recusa revisão velha. CLI nova: `stage`, `approve --revision`, `pedidos`, `cleanup`. 21 testes novos.
- **Aprendizado:** `Referrer-Policy: no-referrer` faz o Chrome mandar `Origin: null` no POST de formulário, e a conferência de origem recusava o login. Ficou `same-origin`.

### 17/12/2026 (3): publicação automática no Instagram (local, falta commit)

- **Pedido:** automatizar a publicação. O tech lead só revisa e diz "post X aprovado", e o resto anda sozinho. Ele preferiu o script ao agendamento manual no Meta Business Suite.
- **Meta:**
  - o @roteiro_sc (Business) saiu do portfólio automático "Roteiro SC | Viagem em SC", preso ao login do Instagram, e foi para o portfólio "Roteiro SC", do Facebook pessoal;
  - o app "Roteiro SC Publisher" está em modo de desenvolvimento, no login unificado;
  - o usuário do sistema `roteirosc-publisher` tem um token que não expira.
- **Decisões:**
  - aprovação pelo chat, com commit e push só do `post.json` (autorização permanente, registrada no CLAUDE.md);
  - mídia na release `social-media` do GitHub, e não no Worker (25 MiB por arquivo; os reels têm de 50 a 70 MB) nem no R2 (pede cartão).
- **Feito:**
  - `src/social/` (schema, Graph API, publicação com deduplicação pela legenda, checagem e conversão de mídia, CLI `npm run social`) e 17 testes com a API simulada;
  - workflows `publicar-social.yml` (a cada 30 min) e `saude-token-ig.yml` (às segundas).
  - Desenho em `docs/desenho-publicacao-instagram.md`.
- **Achado:** os nossos renders saem com áudio a 96 kHz, e a API aceita até 48 kHz. O `approve` converte sem mexer na imagem.
- **Primeiro post automático (17/12, 14h04):** o carrossel de balneabilidade, adiantado da sexta a pedido do tech lead (https://www.instagram.com/p/DhDrIFNnQsE/). Ficou confirmado:
  - a Meta segue o redirect da release;
  - a API aceitou as 7 lâminas em 3:4 (falta conferir no app se não houve corte para 4:5);
  - o primeiro comentário entrou.

  O `is_ai_generated` ainda não foi testado, porque o post não pedia rótulo. O primeiro reel confirma.
- **Stories (pedido do tech lead):** o campo opcional `stories` publica um story simples 2 h depois do post. A API não tem figurinha de link nem de enquete, então story com figurinha continua à mão. O de balneabilidade já foi feito à mão e não entra.
- **Lição:** o GitHub guarda em cache o 404 de uma URL consultada antes do upload. O nome do asset agora leva o hash do conteúdo, e o `approve` confere a URL pública antes de aprovar.

### 17/12/2026 (2): Instagram, carrossel de balneabilidade e a próxima pauta de reel (local)

- **Pedido:** o tech lead quis um post de mais engajamento antes da Praia Vermelha, que fica guardada. Propôs Beto Carrero e BC e perguntou se valia surfar o comunicado do IMA sobre praias próprias.
- **Decisão sobre o assunto em alta:** nada de lista de praias próprias ou impróprias. O laudo muda toda semana, e um post antigo pode levar uma família a um ponto impróprio. Entramos com o "como conferir", que não envelhece, num carrossel de 7 peças sem foto. Os fatos vêm da nota do IMA de 11/12/2026, conferida pelo travel-critic. Kit em `docs/marketing/posts/carrosseis/balneabilidade/kit.md`. Gerador: `.cache/video/carrossel-balneabilidade.mjs`.
  - Fica de fora: o percentual da semana, os números de E. coli, os artigos da CONAMA 274 (o texto original não foi lido e a resolução aparece como revogada numa compilação) e o app CBMSC Cidadão.
- **Próximo reel:** "3 erros que estragam seu dia no Beto Carrero" (detalhes em `docs/marketing/pauta-reels-animados.md`).
- **Calendário:** carrossel na sex 18/12 às 19h (dia do laudo novo), Beto Carrero na seg 21/12 e Praia Vermelha opcional em 22 ou 23/12. O intervalo entre posts é de horas, não de dias: os 4 a 5 dias sugeridos eram critério de medição, não do algoritmo.
- **Pendente:** o guia do Beto Carrero cita `betocarrero.com.br`, que agora redireciona para `www2.betocarrero.com.br`. O redirect funciona, então revisar na próxima revisão do guia.

### 17/12/2026 (1): robots.txt bloqueia as telas da ferramenta (deploy feito)

- **Gatilho:** e-mail da Cloudflare, "Workers CPU limit exceeded" (100+ vezes em 24 h).
- **Causa:** o Worker passou de ~2 mil requisições/dia para 24,8 mil em 16/12, e a curva continuava subindo. Em 2 min de `wrangler tail`, 115 de 115 eram do Googlebot smartphone, todas em `/planejar/sugestoes?…`, `/roteiro?…` e `/r?…` (PT e ES), muitas com `_rsc=`.
  - Cada chip da ferramenta é um link com outra query string, e a tela é `noindex, follow`. O Google seguia os links e permutava parâmetros sem fim.
  - Cada URL é SSR: CPU p50 10,6 ms e p99 ~170 ms. Estourou 2,4% (1.445/dia).
- **Risco:** o teto de 100 mil requisições/dia do plano grátis derruba o site inteiro, e o orçamento de rastreio estava indo para telas fora do índice em vez dos guias.
- **Decisão:** `Disallow` em `/planejar/`, `/planejar?`, `/roteiro`, `/viagens`, `/avaliar`, `/r/` e `/r?`, com as versões `/es` (`TOOL_DISALLOW` em `src/app/robots.ts`).
  - Inverte a regra antiga ("não bloquear nada para o Google ver o noindex"). Nenhuma dessas URLs estava no índice.
  - O `/planejar` sem query fica aberto (é o CTA das páginas públicas), assim como as páginas públicas, os links com utm e o `/api` (o render das públicas pode precisar dele).
  - `seo.test.ts` barra bloqueio de URL do sitemap.
- **Upgrade (US$ 5/mês) descartado:** tiraria o e-mail, mas não a causa.
- **Deploy:** feito de um worktree limpo do `HEAD` só com `robots.ts` e `seo.test.ts`, para não levar o trabalho local não commitado. Depois veio o `seo:snapshot`.
- **Pendente:**
  1. ~~Commitar no `main`~~: feito em `34c7f1b`, com push, para o `publicar-guias` não voltar o robots antigo.
  2. ~~Acompanhar a queda~~ (18/12): de ~3 mil/h para 10–100/h a partir de 15h UTC de 17/12. Zero estouros desde então (18/12 até 15h30 UTC: 1.030 requisições, 0 estouros). O e-mail "1,000+" de 18/12 é o resumo diário do dia 17/12 UTC (1.224 estouros, todos antes do deploy). Conferido pela GraphQL Analytics (`workersInvocationsAdaptive`, token do wrangler).
  3. Depois: tirar a query string do `href` dos chips da ferramenta e/ou servir essas telas estáticas, lendo os parâmetros no cliente, para zerar o CPU delas.

### 16/12/2026 (6): reels animados. Floripa final e virou o modelo; Praia Vermelha refeita e final (local)

**Modelo.** O reel 02 (Floripa em janeiro) passou por duas rodadas de social-strategist, travel-critic e ux-critic, e o tech lead o definiu como modelo dos reels animados. O que ele fixa:
- **voz:** Leda, leve, com pouca surpresa e conectores ("então", "por isso");
- **abertura:** título completo no primeiro segundo;
- **fatos:** com ressalva ("costuma", "praias como") e lembrete de guarda-vidas quando o assunto é mar com criança;
- **fecho:** quadro "Salva esse resumo" e pergunta fechada falada ("Responde 1, 2 ou 3"); o CTA aponta só para o guia no link da bio, seguido do slogan;
- **som:** só a nossa música discreta com os efeitos das animações (o tech lead desistiu de pôr música à mão, então acabou a versão "sem música").

**Posição dos elementos.** A legenda fica fixa em y≈1300 de 1920, fora da faixa de baixo do Instagram, e a pílula de fonte em y≈1228. Todo desenho animado termina acima de y≈1210. Textos ficam à frente de objetos, e nenhum objeto fica na frente da coruja. O guarda-chuva passou para trás dela.

**Arquivos.** Cada reel tem uma pasta em `docs/marketing/posts/reels/<nome>/` com o `kit.md` (legenda, hashtags, link da bio, fontes), as capas e uma única versão do vídeo. Rascunho e final substituem o mesmo mp4, e o `versao.txt` diz qual dos dois está lá. O mp4 e as folhas de revisão ficam no `.gitignore`. A pasta antiga `.cache/video/out/anim/` foi apagada.

**Floripa.**
- **Status:** final pronto, 61,4 s, voz Gemini 3.1 conferida por transcrição. **Postado em 17/12/2026.**
- **Conteúdo novo, a pedido do tech lead:**
  - canto sul dos Ingleses (fonte: Melhores Destinos);
  - Forte e Daniela entre as praias de baía. Canajurê saiu do vídeo porque a voz pronunciava errado;
  - trânsito: "perto das praias que você vai visitar, e sair cedo e voltar cedo pra fugir do trânsito".
- **Pendente:** levar o canto sul dos Ingleses ao guia de janeiro, pelo copywriter.

**Praia Vermelha (refeita no modelo).** O travel-critic corrigiu três fatos:
- sai "só se chega a pé": o guia diz que o acesso pode mudar;
- sai "contorna o morro pelo costão", que misturava a trilha do Rosa com o 1,3 km pelo lado de Garopaba;
- sai "a hora de voltar": o guia não traz horário.

Entraram "sem guarda-vidas confirmado" e "área particular". **Final pronto em 17/12/2026:** 50,2 s, as 6 falas na Leda 3.1 conferidas por transcrição.

**Cota do TTS.** A cota grátis de 10 falas por dia é por projeto, não por chave. O faturamento por uso custaria menos de US$ 3 por mês (sem preço oficial confirmado); o tech lead vai ativar depois. Os finais de 16 e 17/12 usaram uma segunda chave, de outra conta, por decisão do tech lead.

### 19/12/2026 (3): deploy do E3 e das praias com guarda-vidas; câmbio com plano B
- **No ar** (versão `20dadda1`), sem migração D1 pendente. `seo:snapshot` rodado.
- **O PTAX não sai do Worker:** a API Olinda do Banco Central responde 403 aos IPs da Cloudflare, mesmo com User-Agent (daqui responde 200). O `/api/cambio` tenta o PTAX e cai para a taxa de referência do Banco Central Europeu (Frankfurter, dado aberto, sem chave), e a tela nomeia a fonte certa ("Dólar de referencia del 18/12 · Banco Central Europeo"). Diferença medida no dia: 5,6756 (BCE) × 5,6807 (PTAX), menos de 0,1%. Cache de borda só para resposta 2xx (`cacheTtlByStatus`), para um 403 não ficar preso 12 h. Os avisos vão para o log do Worker (`wrangler tail`).

### 19/12/2026 (2): espanhol, etapa E3: quem sai da Argentina, do Uruguai e do Paraguai
- **Desenho aprovado pelo tech lead no mesmo dia** ([desenho-espanhol-e3.md](desenho-espanhol-e3.md)): câmbio por Worker com cache, as 6 origens novas.
- **Origens:** 12 cidades do exterior (Mendoza, La Plata, Mar del Plata, Santa Fe, Paraná, Ciudad del Este novas; Wikidata conferido). Na tela em espanhol, "Montevideo, Uruguay" e "Asunción, Paraguay" (`localOriginName`, `localRegion`), e a busca acha pelos dois nomes. Ciudad del Este ganha o aeroporto de Foz (IGU, a 10 km; regra `BORDER_AIRPORT_KM`). Rotas aéreas novas com fonte: MDZ e MDQ (conexão em AEP). O `data:origins` também trouxe Dourados (DOU) como aeroporto com voo regular (OurAirports).
- **Carro e ônibus pela fronteira** (`data/br/border-routes.json`, OSRM, 72 rotas): Argentina e Chile passam por Paso de los Libres–Uruguaiana (ponto fixo: uma aduana; o OSRM preferia o Uruguai, com duas); Uruguai por Río Branco–Jaguarão; Paraguai pela Ponte da Amizade. Aduana estimada por passo (ver revisão abaixo), dentro do próprio trecho ("…, por la frontera en … (aduana ~1 h 30, estimado)") para a ordem dos trechos nunca pôr a fronteira depois de casa. Ônibus: "Micro internacional hasta …". Buenos Aires → Florianópolis passou de ~1.480 km (linha reta × fator) para 1.752 km.
- **"Antes de cruzar"** (`data/br/border-notices.json`): no "Antes de ir" da tela e do PDF, só em espanhol, só de carro ou ônibus; documento (AR, UY, PY), menores (só com criança) e papéis do carro (só de carro), cada linha com o site e a data. Fontes: argentina.gob.ar (fronteiras/Brasil), afip.gob.ar (vehículos Mercosur), gub.uy (MRE), migraciones.gov.py. Seguro do carro: a única fonte oficial é a argentina; para UY e PY a linha só manda confirmar com a seguradora.
- **Feriados do país de origem** (`holidaysOf` em `dates.ts`): AR pela Ley 27.399 (fixos, Carnaval e os móveis para segunda; fim de semana fica na data), UY pelas Leyes 16.805/17.414 (Semana de Turismo vira feriadão de 9 dias), PY pela Ley 7544/2025 (só os fixos: os móveis dependem de decreto anual). Os dias de folga vêm do país de origem; lotação e preço em SC seguem o calendário do Brasil. Nova frase: "Incluye 9 de julio, feriado en Argentina: un día menos de trabajo".
- **US$ pela PTAX:** `/api/cambio` lê o Banco Central (Olinda, aberto) com cache de 12 h na borda; "≈ US$ 1.400 – 1.830 (dólar PTAX del 18/12, Banco Central de Brasil)" sob o total, só em espanhol, arredondado a dezenas. Sem cotação, some. O orçamento continua em R$.
- **Testes:** `abroad.test.ts` (rotas, avisos, nomes, feriados) e `ptax.test.ts`; 3 viagens novas no `i18n.test.ts` (carro de Buenos Aires, ônibus de Montevideo, voo de Asunción) e os avisos no detector de português.
- **Revisão (travel-critic e ux-critic, 19/12):**
  - aduana por temporada: 1 h na baixa e 4 h em dezembro a fevereiro, porque a imprensa fala de 3 a 8 h em Paso de los Libres no verão; nova linha "En verano la espera en la frontera puede pasar de 3 horas…";
  - seguro do carro citando a cobertura no Mercosul (AFIP); DNI sem "digital" ambíguo; menores com a certidão do vínculo;
  - na tela, os avisos viraram um item fechado "Papeles para cruzar la frontera (n)", com a fonte como link, e o PDF mantém o texto completo;
  - o US$ ficou em texto normal, com a fonte numa linha menor, e não entrou no total do topo, que chega depois e faria a tela pular (CLS);
  - o texto do trecho passou a "espera en la aduana ~4 h, estimado".
- **Fica para depois:** revisão de nativo; guias em espanhol (gatilho do Search Console); 6 de enero no Uruguai e os feriados móveis do Paraguai (decreto anual); prazo de permanência do carro no Brasil (sem fonte oficial lida).

### 19/12/2026: praias com guarda-vidas (código, sem dado) e desenho da E3 (local, sem deploy)
- **Praias (item 15, desenho aprovado em 16/12):** o código está pronto (schema, validação, tag no runtime, +2 no motor para criança < 12, idoso ou gestante, e a linha "Posto de guarda-vidas dos Bombeiros na temporada 2026/27. Confira a bandeira no dia" nos dois idiomas, só entre `desde` e `ate`). Testes em `lifeguard.test.ts`. Detalhes em [desenho-praias-estrutura.md](desenho-praias-estrutura.md), seção "Estado".
- **Dado travado:** o CBMSC não publica a lista por praia (site, notícias e relatório 2024/25 conferidos). Só o app CBMSC Cidadão mostra os postos ativos. Próximo passo: prints do app pelo tech lead (caminho a) ou pedido pela LAI para 2027/28.
- **Temporada 2026/27 (noticias.sc.gov.br, 19/12):** temporada de 17/12 a 14/02; pós-temporada até 28/03/2027.
- **Espanhol E3:** desenho em [desenho-espanhol-e3.md](desenho-espanhol-e3.md), aguardando o tech lead: nome local das origens, 6 origens novas, carro pela fronteira (OSRM, com aduana estimada), aviso "Antes de cruzar" com fontes, ônibus internacional, feriados AR/UY/PY e US$ pela PTAX.
- **Search Console (19/12):** 26 impressões da Argentina, do Paraguai, do Chile e do Uruguai em 17 dias, zero clique; guias em espanhol continuam esperando o gatilho (reavaliar em meados de janeiro).

### 16/12/2026 (5): espanhol, etapa E2: nossos textos de lugar em espanhol (local, sem deploy)

Pedido do tech lead ("faça o espanhol agora"), item 5 da lista de próximos passos.
- **O que mudou na tela em espanhol:** o motivo do rascunho, a descrição, o motivo da cozinha curada (inclusive sorvetes e cafés) e o nome dos passeios pagos ("Sendero guiado a Lagoinha do Leste") agora aparecem em espanhol. Antes ficavam de fora (só os motivos das regras) e o nome do passeio saía em português. Também corrigido: a oferta de bate-volta (`dayTripOffer`) mostrava o motivo em português.
- **Dados:** `data/<destino>/es.json` (`SpanishFile` em `schemas.ts`), com `drafts`, `cuisine` e `names`. Cada entrada guarda `of`, o `ptHash` do português que traduz. Se o português muda, a entrada fica velha e o runtime a deixa de fora: a tela volta ao motivo das regras, nunca mostra tradução que diverge da fonte. O `data:validate` confere só o schema (tradução velha nunca barra a publicação diária).
- **Runtime:** arquivo separado por destino, `src/prototype/runtime/<id>.es.json` e `/dados/<id>-es-<hash>.json` (`RUNTIME_SPANISH` no manifesto). Só as páginas em espanhol baixam (`loadDestinationClient` lê o `<html lang>`); o português baixa exatamente o mesmo de antes. Falha no download não quebra nada (fica o motivo das regras). No servidor e nos testes, `loadDestination` registra o espanhol junto.
- **Motor:** `draftWhyOf`, `draftDescriptionOf`, `curatedWhyOf` e `localName` em `engine.ts` escolhem o texto pelo idioma da viagem.
- **Tradução:** 1.369 textos (1.273 rascunhos, 88 cozinhas, 8 nomes), feitos aqui no Claude Code, offline, em rioplatense (vos), com os mesmos fatos e sem fato novo. Nomes próprios ficam em português (Praça XV, São Joaquim, Trilha das Três Quedas). "Anchova" virou "anchoa de banco" (é o nome do peixe no Rio da Prata); "marreco", "pato". Etiquetas técnicas do OSM que vazavam nos rascunhos ("sac_scale hiking", "tourism=viewpoint") não foram traduzidas.
- **Fluxo:** `npm run data:es -- plan` lista o que falta em `.cache/es/<id>.todo.json`; a tradução vai para `.cache/es/<id>.done.json`; `npm run data:es -- apply` aplica (recusa o que tem `of` velho) e depois `npm run data:runtime`. Linha nova no `checklist-nova-cidade.md` e no CLAUDE.md.
- **Testes:** o detector de português do `i18n.test.ts` agora lê também a descrição, roda em 11 viagens (mais Garopaba, Blumenau e BC) e em todos os textos do `es.json` das 6 cidades, com uma lista de nomes próprios e pratos permitidos (`KEPT`) e endereços web ignorados (o "com" de "fgbigwheel.com.br" acusava falso). Testes do fluxo (`spanish.test.ts`), do carregador (só o espanhol baixa o arquivo; falha não quebra) e do arquivo atualizado (`runtime.test.ts`). 1044 testes, `eval:trips`, personas 190/190, typecheck e `data:validate`. Conferido no navegador: roteiro em `/es/roteiro` com o motivo em espanhol.
- **Fica para depois:** revisão de um nativo (critério próprio do progresso), E3 (origens AR/UY/PY, câmbio, fronteira) e guias em espanhol. Sem revisão de agentes: nenhum revisor do projeto é falante nativo; o `travel-critic` não muda fatos aqui (só tradução).

### 16/12/2026 (4): lugares do outro lado da divisa, duplicado do Nipô e Casa Negra (local, sem deploy)

Item 4 da lista de próximos passos: pendências pequenas de dados.
- **Lugar fora do município com bairro errado.** O runtime dava a todo lugar o centro de bairro mais próximo (até 1,5 km), sem olhar a divisa. A geocodificação reversa (Nominatim) achou 95 casos: Brava Sushi, Drummond e Hortelã Pimenta (Praia Brava, Itajaí) como "Praia dos Amores"; 89 casas de São José com bairros de Florianópolis (67 em Jardim Capoeiras); 3 de Porto Belo como "Bombas". Arquivo novo `data/<destino>/outside-town.json` (`OutsideTownFile` em `schemas.ts`, checado no `data:validate`): o lugar fica sem bairro, a tela diz "perto de <bairro>", e ele sai dos exemplos de hospedagem e do bônus de "mesmo bairro da base". Linha nova em `licoes-por-cidade.md`.
- A cidade do Overture e do Foursquare não é confiável para isso: dos 129 lugares com "outra cidade" na origem, 37 estavam dentro do destino, e o Drummond, que fica em Itajaí, consta como BC.
- **Vista Nipô = Nipô Sushi** (SC-401, 4150, Passeio Primavera, mesmo site): fica o Vista Nipô (nome atual, curado), e o `nipo-sushi` do OSM entra em `closed-overrides.json` como `engano`.
- **Casa Negra Trutaria** (Urubici) entra em `picks.json` (via Foursquare), com reputação e cozinha curada (Wanderlog). Aparece em 3 roteiros simulados de Urubici. O `data:validate` passou a aceitar `picks` em `cuisine-curated.json`.
- Conferido: 1027 testes, `eval:trips`, personas 190/190, typecheck, `data:validate`, `data:runtime`.

### 16/12/2026 (3): Core Web Vitals em campo (local, sem deploy)

Item 1 da lista de próximos passos (pedido do tech lead, desenho pré-aprovado). Detalhe em [desenho-d1-gravacao.md](desenho-d1-gravacao.md), seção 4.
- `Vitals.tsx` no `RootDocument` mede LCP, INP, CLS e TTFB em toda página com o `web-vitals` do Next e manda para `/api/vitais`. O servidor guarda só faixa × tipo de página × celular/computador por dia (migration `0007_vitals.sql`, 13 meses). `npm run metrics` mostra p75 e % no "bom".
- Por que não o Cloudflare Web Analytics, que já está ligado: é amostrado, não separa por tipo de página, conta os aparelhos internos e fica fora do nosso funil. Os dois convivem.
- Custo: +4,3 KB gzip em todas as páginas (guia: de ~107 para ~111 KB), carregado depois da página. Um beacon por métrica (até 4 requisições ao Worker e 4 gravações no D1 por visita), longe da cota grátis.
- Conferido: 5 testes novos (`vitals.test.ts`), 1026 testes no total, typecheck, `data:validate`, `next build`; ponta a ponta no D1 local com Chromium simulando Android. Em dev cada métrica conta 2 vezes (StrictMode roda o efeito duas vezes); em produção, não.
- **Ao fazer o deploy:** antes, `npx wrangler d1 migrations apply roteirosc --remote`. Sem a tabela, a rota falha em silêncio e nada quebra.
- Página de privacidade com o parágrafo "Velocidade do site".

### 15/12/2026: métricas zeradas (início da divulgação)

- Tudo o que estava no D1 até aqui era teste do tech lead e de amigos. Com a divulgação nas redes começando, `events`, `clicks`, `feedback`, `place_reports` e `guide_votes` foram zerados em produção. **A série real começa em 15/12/2026.**
- `short_links` ficou intacta (20 links), para não quebrar roteiros já compartilhados.
- Backup antes do reset, só local e fora do git: `.cache/backup/d1-2026-12-15-antes-reset.sql`.
- O Cloudflare Web Analytics e o Search Console não podem ser apagados: ao lê-los, considerar só a partir de 15/12/2026.
- **Aparelhos do tech lead fora das métricas:** abrir qualquer página com `?interno=1` (ex.: `roteirosc.com.br/?interno=1`) marca o navegador no `localStorage` (`planejai:interno`), e ele deixa de enviar funil, reportes, avaliações e votos nos guias (`isInternal` em `track.ts`; a caixa de avaliação finge o envio). `?interno=0` desmarca. Vale por navegador: marcar celular, PC e cada navegador. O Cloudflare Web Analytics continua contando.

### 15/12/2026 (2): agente `social-strategist` e estratégia de Instagram
- Pedido do tech lead: ganhar alcance e seguidores no Instagram (@roteiro_sc, quase zero seguidores). Restrições: conta sem rosto e sem voz própria (voz Gemini Autonoe, fotos licenciadas, tela do app), 8 h ou mais por semana.
- Diagnóstico: o `docs/plano-videos.md` foi feito para levar visitas ao site (demos do app). Demo de ferramenta não dá motivo para seguir. A conta precisa de conteúdo útil sobre SC em séries, com o app como desfecho.
- Criado `.claude/agents/social-strategist.md`: cuida do jogo dentro da plataforma (formatos, sinais de distribuição, ganchos, cadência, perfil, colabs, Insights). O `marketing-strategist` continua com canais e funil.
- Estratégia em `docs/marketing/estrategia-instagram.md`.
- Debate (mesmo dia): `ux-critic`, `marketing-strategist`, `seo-critic`, `product-critic` e `travel-critic` criticaram (`docs/marketing/debate-instagram.md`), o `social-strategist` replicou e o tech lead aprovou as 6 decisões:
  - 4 posts por semana (1 animação "Dia pronto", 2 carrosséis, 1 drone com informação), ~8,3 h, e a semana 0 com o template da animação;
  - drone só com clipe autorizado, e nada no Parna São Joaquim até resposta escrita do ICMBio;
  - métricas: envios por alcance e roteiros `ig-*` com o mesmo peso; `via` por série; decisão firme no dia 60 (13/02);
  - evento `guia` só quando o `via` da sessão começa com `ig-` (beacon dentro do `VIA_SCRIPT`);
  - link do Instagram no fim do guia (depois de "Mais guias") e no rodapé do PDF;
  - guias de janeiro e fevereiro pedidos ao `copywriter`, a partir de 04/01.

- Implementado (local, sem commit):
  - **fim de cada guia:** uma linha depois de "Mais guias": "Dicas de {cidade} no Instagram: @roteiro_sc" (`INSTAGRAM` em `site.ts`, `.socialLine`, alvo de 44 px);
  - **rodapé do PDF:** " · Instagram @roteiro_sc";
  - **evento `guia`:** sai do `VIA_SCRIPT` (agora em `src/app/_root/via-script.ts`, com teste) só quando o `via` da sessão começa com `ig-`, uma vez por página e aba; o `detail` é `guia-<slug>`, e `npm run metrics` mostra as visitas por `via`;
  - **testes:** 991 de 991 passando, typecheck ok e `qa:layout` dos guias com 72 de 72 telas sem problema.
- **Consulta ao ICMBio:** o rascunho está em `docs/marketing/consulta-icmbio-drone.md`; o tech lead envia.
- **Guias de janeiro e fevereiro:** pedidos ao `copywriter`, com a pauta em `docs/marketing/pauta-guias-jan-fev-2027.md`.
- **Carnaval 2027 fora de Floripa:** 3 guias já na fila (Bombinhas 04/01, BC e Itapema 05/01, Garopaba e Rosa 06/01).
  - O `travel-critic` conferiu os fatos e as correções foram aplicadas: a Ferrugem sem desfile de blocos; a abertura de BC "adiada", não cancelada; saíram as ruas 307–313 de Itapema, o "concurso de fantasias", a Laranjeiras como praia calma e o "toda a programação gratuita".
  - Os outros 6 guias da pauta ficam para as próximas sessões. Os de fevereiro e março pedem `fevereiro` e `marco` em `SEASONS`.
  - Sem página própria para a TPA: o valor muda a cada temporada.
  - Testes: 1006 de 1006, typecheck e `data:validate` ok.

### 16/12/2026 (2): fila de guias conferida e indexação
- Os 17 guias da fila têm revisão registrada. Os 5 revisados em 03/12 passaram de novo pelo `travel-critic`, só nos fatos que mudam com o tempo:
  - `urubici/fim-de-semana`: a SC-370 (Corvo Branco) deixa de constar "em obra"; agora está "perto da conclusão em dez/2026, confirme se está liberada", com a fonte de 22/11/2026;
  - `florianopolis/saindo-de-porto-alegre`: "cerca de seis horas" de carro, como diz a fonte da ANTT, e não mais "perto de cinco";
  - os outros 3 estão ok.
- GSC (run manual da checagem semanal): 64 de 66 indexadas, `garopaba/trilhas` entrou no mesmo dia. Fora do índice: `bombinhas/onde-ficar` (rastreada, não indexada, 14 dias) e o hub `/destinos/garopaba` (novo). Detalhe em `docs/indexacao.md`.

### 16/12/2026: reels animados (motion graphics com a coruja)
- O tech lead priorizou uma série de reels animados e informativos (vetor plano, mapa real do OSM com zoom, a coruja interagindo com objetos animados), no lugar de mais carrosséis estáticos. A referência de estilo é um reel do @floripa (09/12).
- O padrão, a pauta e a ordem de produção estão em [docs/marketing/pauta-reels-animados.md](marketing/pauta-reels-animados.md). Na publicação, Floripa vem primeiro (maior procura); a Praia Vermelha serviu para montar o template.
- Gerador (fora do git): `.cache/video/anim/video-01-praia-vermelha.mjs`. Cada quadro é calculado a partir do tempo e os tempos das cenas saem da duração da voz. A voz de rascunho é o edge-tts, a final é do Google AI Studio (Leda desde 16/12). Os efeitos e a música são os do vídeo 02.
- Rascunho 1 em 16/12, com 30 s. O "comente X e receba na DM" ficou de fora porque é DM automatizada.
- Vídeo 1 final (16/12, 42,2 s, com e sem a nossa trilha). O tech lead recusou a voz Autonoe e escolheu a **Leda** entre 8 amostras, com uma direção nova: levemente sorrindo, curiosa e informativa (padrão em `gemini-tts.mjs` e no motor).
- Aprendizados de 3 referências (@floripa, Dunas da Joaquina, "Floripa Explica") aplicados nos dois vídeos:
  - legenda palavra por palavra, com as palavras-chave em laranja (`*assim*` no `cap`);
  - selo "Roteiro SC · Dica NN" no alto;
  - fonte do fato em letra pequena acima da legenda;
  - número contando (1,3 km);
  - ícone andando na ponta da trilha do mapa;
  - em Floripa, barras de dias com chuva por mês vindas do `data/floripa/climate.json` (janeiro ≈ 21, NASA POWER 2016–2025); o calendário passou a marcar 21 dias, e não 14 sem fonte;
  - pergunta para comentário no fim, num balão (sem DM automatizada).
- Cuidado com a direção do Gemini TTS: com aspas e regras de pronúncia, a Leda leu a instrução em voz alta ("SC se fala letra por letra"), o que deixou cada fala com 10–17 s. A direção agora só descreve o tom, e o "ésse-cê" fica no próprio texto. Antes de renderizar, confira cada fala nova pela transcrição (Gemini 3.5 Flash Lite, fora da cota de TTS).
- Motor: `.cache/video/anim/engine.mjs` e `page-lib.js` (`captions`, `meta`, `along`, `count`). A cota grátis do Gemini TTS é de 10 falas por dia, e os dois vídeos somam 11 falas: a voz final sai em dois dias.

### 15/12/2026 (5): carrosséis de Garopaba em mapa e 5 posts por semana
- Decisões do tech lead:
  - carrossel em mapa quando falta foto licenciada (das 14 fotos de Garopaba, 13 são CC BY-SA);
  - 5 posts por semana a partir da semana 1, com o carrossel "SC esta semana" às quintas;
  - rotina de comunidade manual em `docs/marketing/estrategia-instagram.md`.
- O gerador fica em `.cache/video/carrossel-garopaba.mjs`:
  - MapLibre do repositório + tiles do OpenFreeMap no Playwright, cores da marca, 1080×1440;
  - as trilhas vêm dos nomes no OSM, coletadas em z14 e desenhadas em qualquer zoom;
  - o Overpass estava fora do ar; o Unsplash bloqueia acesso automatizado.
- Prontos: "Trilhas do Rosa" (7 lâminas) e "Calma ou onda? #1" (8). Revisados pelo `ux-critic`, o `travel-critic` e o `social-strategist`. O kit de publicação está em `docs/marketing/posts/2026-12-semana-0.md`.
- Regras que saíram da revisão:
  - traçado parcial no OSM não entra (Caminho do Rei, Siriú–Gamboa);
  - lagoa é "água calma", não "mar calmo";
  - a Praia Vermelha nunca recebe rótulo de município (a divisa do OSM passa em cima dela).

### 15/12/2026 (4): deploy do Instagram e mais 2 guias na fila
- No ar (deploy manual pedido pelo tech lead, versão `84b802b9`): linha do Instagram no fim dos guias e no rodapé do PDF, e evento `guia` só para `via=ig-*`. O beacon respeita o `?interno=1` (o `INTERNAL_SCRIPT` roda antes do `VIA_SCRIPT`, com teste).
- Na fila: "Beto Carrero e Balneário Camboriú saindo de Curitiba" (12/01) e "Bombinhas saindo de Curitiba" (14/01), do `copywriter`, conferidos pelo `travel-critic`. O de Bombinhas fica sem capa: as fotos boas já são capa de outros guias.
- `guideKind`: selos Fevereiro, Março, Saindo de Florianópolis e Saindo de Balneário Camboriú. Os guias 6, 7 e 9 da pauta já podem ser escritos.
- Bombinhas (`carnaval`, `onde-ficar`, `3-dias`): saiu a frase "a lei fala em acesso único", que não foi confirmada na LC 185/2013. Agora é "uma única via pavimentada de acesso, a partir da BR-101 em Porto Belo", com a fonte do Melhores Destinos. Os pontos de cobrança da TPA em Bombas e Zimbros não são uma segunda estrada.
- Faltam 4 guias da pauta (6 a 9).
- Testes: 1021 de 1021, typecheck e `data:validate` ok.

### 15/12/2026 (3): CLAUDE.md enxuto e regras de economia de tokens
- O CLAUDE.md passou de 69 KB para ~18 KB: só regras e decisões vigentes. A versão longa está em `docs/arquivo/CLAUDE-completo-2026-12-15.md`.
- Seção nova "Economia de sessão e tokens":
  - só os revisores pertinentes, com entrada resumida;
  - uma rodada de crítica e uma de réplica;
  - agente novo com resumo, em vez de retomar o antigo;
  - folha de contato para revisar imagens;
  - logs e arquivos lidos só no trecho que interessa.
- Revisão por tamanho da entrega: pequena, visual ou maior.

### 14/12/2026 (4): na dúvida, remover; passeios de dia inteiro; "Contá tu viaje" (fim da sessão, tudo na `main`)

Pedido do tech lead: "se tivermos dúvidas, podemos remover… seguir com passeios de mais de 4 horas e espanhol completo. Cidade nova, só depois de validar as atuais." A sessão terminou com tudo commitado e enviado para a `main` (o deploy sai na próxima rodada do `publicar-guias.yml` ou num `npm run deploy` manual).

- **Regra nova, "na dúvida, remover":** lugar com fontes divergentes (horário, qualidade, aberto ou fechado) vira `avoid` na reputação, sem pesquisa a fundo. Aplicada a Zeca Bar e Restaurante Deca (horários divergentes) e à Pousada Pequeno Príncipe (recepção irregular). Zeca saiu também de `picks.json`, da culinária curada e de `HOURS_OVERRIDES`. Refeições em lugar conferido: 90,2% (média das 6 cidades). Regra também no CLAUDE.md e na memória do Claude.
- **Passeios de mais de 4 horas** (detalhes em [desenho-passeios-pagos.md](desenho-passeios-pagos.md)):
  - `TourProgram.duration_minutes` vai até 720. Acima de 240 min, um programa de `tours.json` ocupa um dia inteiro do meio da viagem pelo caminho do dia de parque (`wholeDayTour`, `wholeDayRoom` e `stop.fullDay` em `engine.ts`). Precisa de 3 dias ou mais e de nenhum bebê. Só entra por "Incluir" ou pela oferta do Resumo, que passa a dizer "Ocupa um dia inteiro" (`TourOffer.wholeDay`).
  - O campo `covers` tira dos outros dias os lugares que o passeio visita.
  - Saída às 8h30; trilha no verão de praia às 7h30 (pedido do `travel-critic`). O dia termina com a dica de conferir o ponto de encontro, a saída, o almoço e o cancelamento.
  - Programas: barco pirata saindo da ponte Hercílio Luz e trilha guiada à Lagoinha do Leste (14+) em Florianópolis; tour completo por Urubici. Excursões para outra cidade ficaram de fora.
  - Revisão do `travel-critic` sobre a saída real do motor. Corrigido: trilha cedo no verão, e a Ilha do Campeche (link, 5 h) não vira mais dia inteiro. Aceito como está: tarde livre depois do passeio, jantar no horário normal e restrições de gestante (barco e aventura já são barrados em `tourFits`).
- **Espanhol, E4 ("Contá tu viaje"):**
  - A home em espanhol ganhou a caixa de texto e a voz (`es-AR`).
  - `understand(text, today, "es")` passa o texto por `ES_TO_PT` (palavras do espanhol, inclusive rioplatense: "finde largo", "boliche", "micro", "nene") e usa as mesmas regras do português. Os chips voltam em espanhol (`chipEs`).
  - Valor em dólar ou peso nunca vira orçamento em reais: o cartão pede o valor em reais.
  - TellTrip, o cartão "Entendí así" (`Understood.tsx`) e a mala do quiz (`PackingTrack`, que mostrava "tênis confortável" em espanhol) agora leem os dicionários `t.tell`.
  - Testes em `understand-es.test.ts`. As personas em português seguem em 190/190.
  - Conferido no Chrome headless: home → "Entendí así" → quiz em espanhol.
- **Espanhol, o que falta:**
  - ~~**E2:** rascunhos `.es`~~: feito em 16/12/2026 (`es.json` e `npm run data:es`).
  - ~~**E3:** origens AR/UY/PY, rotas, fronteira e câmbio.~~ Feita em 19/12/2026.
  - Guias em espanhol.
  - Revisão de um nativo.
- **Pendências desta sessão:**
  - Civitatis ainda em análise: ao aprovar, pôr `civitatis` em `affiliates.ts` e incluir os cartões das paradas em `anyPartner`.
  - Estrutura de praia: perguntar ao CBMSC. O desenho em `docs/desenho-praias-estrutura.md` foi aprovado em 16/12/2026; falta codificar.
  - Search Console: reler em 19/12.
  - **Risco em março de 2027:** um fechamento `reforma` vencido (Taboo Tiki Bar em 14/03, outros em 13/03) só sai do runtime no próximo `data:runtime`, e o teste de runtime desatualizado pode barrar a publicação diária. Antes dessas datas, rodar `npm run data:runtime` e commitar, ou reconferir as casas.
  - ~~Vista Nipô talvez duplique o Nipô Primavera~~: resolvido em 16/12/2026 (duplicado escondido).
  - Casas novas de Itapema e Pomerode quase não entram, porque nenhuma versão tem base perto.
  - ~~Brava Sushi e Drummond ficam em Itajaí, mas aparecem como `praia-dos-amores`~~: resolvido em 16/12/2026 (`outside-town.json`, e mais 92 casos em outras cidades).

### 14/12/2026 (3): casas bem avaliadas que faltavam

Pedido do tech lead: atuar nos dados, começando por Florianópolis. Números e regra em [desenho-reputacao.md](desenho-reputacao.md), na segunda rodada.

- **Novo arquivo:** `data/<destino>/picks.json`, casas que só um dado aberto lista e que a nossa conferência confirma. Testes em `picks.test.ts`.
- **Resultado:** refeições em lugar conferido foram de 86% para 90%; em Florianópolis, de 64% para 85%.
- **Fechados que ainda apareciam:** Barracuda (Lagoa), Armazém Tamandaré (BC) e 1824 Café Bistrô (Pomerode). Taboo Tiki Bar volta a ser conferido em março.
- **Revisão do `travel-critic`, já corrigido:**
  - **Costa da Lagoa** só tem acesso por barco ou trilha, e o motor mandava almoçar lá "a 20 min de carro". Área `boatOnly` em `local-facts.ts`: nunca é escolha do motor; posta à mão, avisa da travessia.
  - **Pizzaria sem horário conhecido** quase não entra mais no almoço.
  - **Link "Site"** não aponta mais para Tripadvisor, iFood, Rappi ou Maps, e perde códigos de rastreio (`ownSite`).
- **Em aberto:** horários de Zeca Bar e Restaurante Deca (fontes divergem, confirmar por telefone); muitas casas novas de Itapema e Pomerode quase só aparecem em "Adicionar", porque nenhuma versão tem base perto.
- **Civitatis:** perfil em análise; os links seguem simples.

### 14/12/2026 (2): publicação diária recupera atraso

As duas primeiras rodadas do `publicar-guias.yml` começaram ~17 h depois das 6h, já no dia seguinte em UTC, e a segunda pulou o guia do dia.

- **Agora:** publica todo guia vencido que não está em `seo-published.json` (`scripts/guides-due.mjs`, com teste) e tenta três vezes por manhã (4h17, 6h47 e 10h23).
- **Prova:** mudar o arquivo do workflow dispara uma rodada completa, com deploy. A de 14/12 (1c3e0c8) passou inteira: primeiro deploy feito pelo GitHub com os secrets.
- **`gh` nesta máquina** está numa conta que não é a `kauan97`: acompanhar pela página pública do Actions.

### 14/12/2026: passeios pagos, 1ª etapa

Detalhes, limites e o que falta em [desenho-passeios-pagos.md](desenho-passeios-pagos.md).

- **Novo:** 5 programas conferidos, três opções em "Incluir", uma oferta no Resumo e o link de reserva no cartão da parada.
- **Corrigido:** ilha de barco aparecia de 9h às 10h55; agora ocupa a manhã (Campeche, 9h às 14h) e o almoço vem depois. Os botões do cartão de oferta não quebram mais em duas linhas.
- **Checagens:** testes, 80 perfis, `qa:layout` completo e `qa:journey` 89/89. Revisado pelo `travel-critic`.

### 13/12/2026 (15): lugares conferidos nas 6 cidades

Pedido do tech lead: recomendar só lugar bem recebido, conferir o que fechou e mostrar o antes e depois. Regra, números e limites em [desenho-reputacao.md](desenho-reputacao.md).

- **Resultado:** refeições em lugar conferido foram de 57% para 86% das paradas simuladas; hospedagens citadas, de 43% para 68%.
- **Museu Engenho do Sertão (Bombinhas):** uma lista o marca como fechado por um tempo, sem outra fonte. Continua no app, porque três guias no ar o citam. **Confirmar com o museu.**
- **Revisão do `travel-critic`:** mirante conferido tomava o lugar de outros passeios, então paisagem saiu da regra, e o bônus caiu de 4 para 3 pontos para manter variedade.
- **Layout:** o botão da home cabe inteiro em qualquer altura de tela, e os cartões do Personalizar seguem a largura do painel.

### 13/12/2026 (14): reputação dos lugares recomendados (na `main` local, fora do ar)

- **Medição e proposta:** [desenho-reputacao.md](desenho-reputacao.md), com três agentes ouvidos. Aprovado e aplicado na entrada (15).
- **Corrigido:** lugar marcado como `engano` (repetido ou no lugar errado) continuava no app, porque o filtro só tirava fechado e em reforma. Eram quatro: Casa do Camarão (BC, em 42% das viagens simuladas), Casa da Lagosta (Bombinhas), Choperia Schornstein (Blumenau) e Pão Saloio (Urubici). Teste em `closed-overrides.test.ts`.
- **Textos:** saíram os motivos do Amalfi e do Restaurante Deca (Floripa), que falavam de outro bairro; "Costa o do Santinho" virou "Costão do Santinho".

### 13/12/2026 (13): um imperdível já pesa na hospedagem (na `main` local, fora do ar)

Pedido do tech lead: quem quer ver a Barra da Lagoa em 3 dias não pode dormir longe dela, em nenhuma cidade.

- **Criar base nova** continua pedindo duas praias ou um bairro (`stayNear`). **Escolher entre as bases prontas** agora pesa qualquer imperdível (`farPenalty`, em `buildVersions`):
  - até 5 dias: 0,6 ponto por km, e a base 6 km ou mais além da mais próxima vai para o fim da fila;
  - 6 e 7 dias: 0,4; 8 ou mais: 0,25, porque a viagem longa tem um dia para ir e voltar.
- **Não contam:** parque de dia inteiro, bate-volta e lugar de barco, que já têm o próprio dia.
- **São Joaquim** abre como base para quem marcou algo lá, mesmo sem pedir vinícola (criança, Luxo e ônibus continuam de fora).
- **No cartão:** "Hospedagem perto do que vocês não querem perder" ou "X, que vocês não querem perder, fica a ~N km" (a partir de 10 km em linha reta).
- **Limite conhecido:** só com a Praia dos Ingleses marcada, a 1ª versão fica em Jurerê (~14 km) ou, para quem quer gastronomia, em Santo Antônio (~17 km).

### 13/12/2026 (12): pedidos do tech lead no próprio roteiro e etapa F (na `main` local, fora do ar)

- **Cervejaria para quem não bebe:** só entra quando pedida; "Trocar" oferece sorveteria, café, praia ou passeio antes de outra cervejaria; `evitar=alcohol` ("Cervejaria e vinícola") vale para a viagem toda. Papel novo `treat` no motor e `sweets` virou lugar completo no runtime. Ver [desenho-troca-por-outro-tipo.md](desenho-troca-por-outro-tipo.md).
- **Último dia antes de estrada longa** (carro, 5 h ou mais): um programa de até 2 h a no máximo 4 km da hospedagem, sem trilha, almoço às 12h e a dica "Dia de estrada". Sem nada perto, um passeio a pé pelo bairro (`roadHome` em `engine.ts`).
- **Chegada tarde em casa:** quem não escolheu o horário da volta e chegaria depois das 21h lê isso no último dia, com o caminho para mudar.
- **Pet:** a Ilha do Campeche não aceita animais (só cão-guia, com fonte); sai dos roteiros com pet, salvo se pedida (`banned` em `notices.ts`).
- **Mapa:** o cartão do pin mostra o bairro ("Santinho", "perto de Ingleses", "Centro de Pomerode") em vez da região (`areaLabelOf`).
- **"Manter o ritmo"** virou "Não, dias cheios" e avisa quando há bar após o jantar.
- **Etapa F:** motivos próprios com fonte em dezenas de restaurantes das 6 cidades, horários que faltavam em 20 casas e 13 lugares escondidos (fechados, repetidos ou no endereço errado). `closed-overrides.json` ganhou o tipo `engano`.
- **Etapa G:** só o desenho, em [desenho-praias-estrutura.md](desenho-praias-estrutura.md).

### 13/12/2026 (11): hospedagem perto dos imperdíveis (na `main` local, fora do ar)

- **Pedido do tech lead:** com Ingleses e Santinho marcados, o roteiro hospedava em Santo Antônio de Lisboa.
- **Regra (`stayNear` em `engine.ts`, todas as cidades):** se pelo menos dois terços das praias e bairros imperdíveis ficam a até 7 km de um mesmo ponto (duas praias, ou um bairro), a 1ª sugestão dorme ali. Uma base pronta que já fique perto ganha; senão, entra "Base em <bairro>" (`perto-<bairro>`), num bairro com 5 hospedagens mapeadas ou mais.
- **Não muda a base:** imperdíveis espalhados, uma praia só, atrações, parque de dia inteiro e quem já tem reserva. Com orçamento, se ela não cabe e a base comum cabe, fica em segundo.

### 13/12/2026 (10): nenhuma refeição vazia e "Por que aqui?" só com motivo (na `main` local, fora do ar)

- **Refeições vazias: zero** nas 6 cidades, em todas as versões, com 5 perfis, 3 meses e viagens de 3 e 5 dias (antes, até 27 almoços e 18 jantares em 216 dias no luxo de Urubici). Quando a busca normal não acha nada, o motor tenta de novo (`widening`, `mealReach`): aceita dirigir mais no dia leve ou na pousada rural e, no luxo, casa de conforto e depois casa sem revisão (nunca lanchonete nem cafeteria).
- **Pomerode sem carro:** um dia caía no Garcia, sul de Blumenau, sem passeio nem almoço. Sem carro, nenhum dia vai para outra cidade a mais de 22 km da hospedagem.
- **"Por que aqui?" (tech lead):** só aparece com argumento. "Confira o horário" sozinho não abre painel; só com horário conhecido, o botão vira "Horário". Tipo de cozinha e distância ficam juntos na linha visível, e a distância solta some quando há motivo melhor.
- **Marca `var` removida:** o app ainda não foi lançado, então links antigos podem mudar (tech lead). Todo roteiro usa as regras novas; só os guias ficam sem sorteio (`noDraw`).
- **p52:** a família não informou orçamento e o teto era palpite do avaliador; a checagem agora aceita quando a mesma tela oferece uma versão dentro dele. 80 de 80 perfis.

### 13/12/2026 (9): roteiros de exemplo dos guias com as regras novas (no ar desde 13/12)

- **Guias:** os 6 roteiros de exemplo usam as regras novas de refeição (`var`), mas sem sorteio e sem o limite do prato típico (`noDraw` em `BuildOptions`). Os dois existem para espalhar viajantes entre as casas; a página mostra um exemplo só, e com eles a Ozzy Dog e a Toco Dog entravam no almoço.
- **O que mudou:** 2 de 6 guias, 5 refeições. Garopaba em 3 dias trocou o jantar na Gaudério Lanches pelo Z12 Sushi; Florianópolis em 5 dias trocou 4 refeições. Nenhum texto contradiz o roteiro; URL, title e H1 iguais.
- **No app:** o sorteio não troca mais um restaurante por lanchonete ou cafeteria, e cafeteria (`isCoffeeHouse`) perde pontos no jantar (a Havanna aparecia em Jurerê). Links novos (`var=1`) já abertos podem mudar uma refeição; os antigos, não.

### 13/12/2026 (8): Bombinhas, Urubici, Balneário e Florianópolis curadas; limite do prato típico (no ar desde 13/12)

- **Dados:** `cuisine-curated.json` nas quatro cidades (7 casas em Bombinhas, 9 em Urubici e São Joaquim, 4 em Balneário, 6 em Florianópolis), com horários em `HOURS_OVERRIDES`. Onde as fontes divergem, só as horas em que concordam. Quase todas as fontes são agregadores; nada foi confirmado com a casa.
- **Correções de fato:** o Pequeno Príncipe fecha às 18h ou 19h e era o jantar de boa parte dos roteiros; o Casarão de Urubici é buffet caseiro só no almoço, não cozinha serrana.
- **Fora dos roteiros:** Costão de Laranjeiras e Restaurante Estância (constam como fechados) e Moon Gastrobar (fechado por um tempo; reconferir até 13/03/2027), em `closed-overrides.json`.
- **Motor (só roteiro novo, `var`):** o bônus do prato típico vale para metade dos dias (mínimo de 2 refeições); depois as outras casas competem com margem maior no sorteio. Beach club não é refeição com criança nem fora do verão. Jantar de luxo aceita casa curada: na lua de mel em Balneário, 54 de 81 dias ficavam sem jantar, e agora 1.
- **Horário:** restaurante sem horário conhecido diz "Confira o horário antes de ir" no "Por que aqui?" e no PDF; horário vindo de guia não é mais atribuído ao OpenStreetMap.
- **Limites que ficam:** Bodegão da Serra (93%, a única casa típica de Urubici aberta no almoço), Concha das Ostras (70%) e Pequeno Príncipe (63%, o único de frutos do mar curado no Campeche).
- **A conferir:** Pão Saloio está em São Joaquim nos dados, mas o endereço achado é de Lages; Porto do Contrato (uma fonte diz desativado, outra o lista em abril de 2026); o site da "Casa da Lagosta" de Bombinhas (`casa-da-lagosta`) é o da casa de Balneário.

### 13/12/2026 (7): Blumenau curada e jantar perto da hospedagem (no ar desde 13/12)

- **Blumenau e Pomerode:** 7 casas em `data/blumenau/cuisine-curated.json`. O restaurante mais repetido caiu de 83% para 51% (270 roteiros). Quase todo o ganho na Vila Germânica vem do Alemão Batata; Rancho Lemke, Wunderwald, Mundo Antigo, Abendbrothaus e Bierhaus ficam mais longe ou abrem poucos dias e quase não entram sozinhos (aparecem no "Trocar" e na busca).
- **Horários:** Abendbrothaus só no domingo, no almoço e com reserva; Bierhaus de terça a sexta no almoço (os únicos dias em que as fontes concordam).
- **Motor, todas as cidades, só roteiro novo (`var`):** sem pôr do sol nem parque de dia inteiro, o jantar é perto da hospedagem (antes, Pomerode às 16h e jantar lá às 20h30, a 30 km da cama); refeição só em casa aberta por mais 45 minutos. As outras cidades mantiveram a mesma repetição.
- **Não usado:** Schornstein (a casa entra duas vezes nos dados e a avaliação mais recente é ruim).
- **Resolvido em (8):** restaurante sem horário conhecido entrava sem aviso de "confira".

### 13/12/2026 (6): casas de Garopaba curadas e refeições (no ar desde 13/12)

- **`data/<destino>/cuisine-curated.json`** (opcional, validado): tipo de cozinha e, quando a fonte diz algo útil, o motivo. O motivo curado abre a lista e tira a linha "Cozinha: …" (só em português). Entraram 6 casas de Garopaba e Rosa. **Fontes fracas** (agregadores): motivo só com o que foi lido.
- **Ficaram de fora:** Bistrô Pedra da Vigia (consta como fechado), Urucum (fechado por um tempo) e Setenta e Sete (dados contraditórios).
- **Resultado:** em 270 roteiros de Garopaba, o restaurante mais repetido caiu de 71% para 60%.
- **Todas as cidades:** tipos de cozinha traduzidos ("german" aparecia em inglês em 12 casas de Blumenau; valor sem tradução some); casa de açaí ou sorvete perde pontos como almoço e jantar; sem programa à tarde, o jantar é perto da hospedagem. As duas últimas só em roteiros novos (`var`).
- **Pendente:** os roteiros de exemplo dos guias não usam `var`, então ainda podem trazer lanchonete no jantar (Garopaba em 3 dias: Gaudério Lanches). Horário e dia de abertura dessas casas não têm fonte.

### 13/12/2026 (5): preparo do teste e restaurantes menos repetidos (no ar desde 13/12)

- **Kit do teste com pessoas:** [teste-com-pessoas.md](teste-com-pessoas.md), com convite, 3 tarefas e ficha sem nome. Links com `?via=teste-1` a `teste-3`.
- **Orçamento no Personalizar sem "Aplicar":** o valor entra sozinho 400 ms depois da última tecla, ou na hora ao sair (`budgetFlush`).
- **Um aviso por parada no cartão:** o resto fica em "Por que aqui? Mais 1 aviso". Segurança vem antes de "bom saber" (`minor` no fim de `buildItinerary`).
- **Sorteio estável dos restaurantes:** roteiro novo leva `var=1`, posto no "Montando". Sem a marca (links antigos, viagens salvas, guias), a escolha não muda. Números e limites em [desenho-variedade-restaurantes.md](desenho-variedade-restaurantes.md).
- **Preço e distância da refeição:** faixa de luxo só em casa revisada como luxo, lanchonete sempre na econômica; no dia mais leve, o almoço é perto da praia da manhã.
- **Teste com pessoas:** o tech lead já fez várias entrevistas, origem de muitos bugs corrigidos; novas rodadas só com o app mais maduro.
- **`eval:trips`:** 18 perfis tinham `comida` como texto, e não lista, então o gosto deles era ignorado. Corrigido; a avaliação passou a usar `var=1`.

### 13/12/2026 (4): etapa 1 do plano e ajustes do roteiro (no ar desde 13/12)

- **Tour:** luz e balão andam por `transform`, e não por `top`/`left`. O salto de layout no celular foi de 1,37 para 0.
- **"Trocar":** com CPU 4x mais lenta, 4 dias foi de 367 para 236 ms, e 10 dias, de 742 para 361 ms. O motor roda uma vez por endereço (`useMemo`), e aviso, brilho e diálogo de desfazer têm estado próprio, sem redesenhar o roteiro. `ItineraryView` não pode ler `PendingContext`.
- **Plano B de chuva:** só lugar coberto (`rain_ok: false` sai) e a até 12 km em linha reta do programa do dia ou da hospedagem. Sem opção perto, o texto diz a distância (`rainFarKm`). Link antigo com plano ao ar livre recebe um coberto.
- **Voltar com o Personalizar aberto** (navegador, gesto do celular ou seta do app) faz o mesmo que "Ver roteiro": aplica as escolhas e fica no roteiro. Abrir o painel cria uma entrada no histórico, e todo fechamento passa por ela.
- **Personalizar aberto:** ideias, Resumo, Orçamento, checklist e avaliação saem da tela e só voltam com o roteiro novo pronto. Os atalhos de dia e "Lista | Mapa" ficam inativos.
- **Pulinho do cartão de reservas:** descia 1 px, e a coluna lateral ganhava barra de rolagem por um instante. Agora nunca passa do lugar.

### 13/12/2026 (3): segredo fora do pacote, medições e plano versão 2 (local, sem commit)

- **Deploy:** o OpenNext copiava o `.env.local` (só o `HF_TOKEN`) para dentro do pacote do servidor. `scripts/build-worker.mjs` limpa o arquivo, confere o pacote inteiro e barra o deploy se sobrar algum valor. `deploy` e `preview` usam o script.
- **Branches:** `serra-catarinense` e `feat/espanhol-imprescindiveis-previa` apagadas; as duas já estavam inteiras na `main`.
- **Medições** em celular simulado e nos 80 perfis (salto de layout, "Trocar", plano B, repetição) e as prioridades que saíram delas: [plano-melhorias-2026-12.md](plano-melhorias-2026-12.md).

### 13/12/2026 (2): "Me recomende" com orçamento, carro e as 6 cidades, e ajustes da tela do roteiro (publicado em 13/12)

- **Plano até 31/01:** [plano-melhorias-2026-12.md](plano-melhorias-2026-12.md), aprovado. Este é o item 2; desenho e diferenças em [desenho-me-recomende.md](desenho-me-recomende.md).
- **Escolha** (`choose-destination.ts`): filtro (carro, mar, dias), pontos por interesse e época, e o orçamento só troca a cidade quando a troca resolve.
- **Cidade fixa:** o "Montando" grava `destino=<cidade>&rec=1`. Antes, `auto` era recalculado a cada ajuste e a cidade podia mudar no meio do roteiro. `recommend.ts` ficou congelado para os links antigos.
- **Tela:** motivo, orçamento e um link para a 2ª opção, com volta.
- **Bug antigo corrigido** (`useDestination.tsx`): trocar de cidade nas sugestões quebrava a página.
- **Ajustes da tela do roteiro (tech lead):**
  - "Priorizar programas grátis" vive na caixa do orçamento, como chave que não muda de lugar;
  - caixas do Personalizar em ordem de relevância (`tunePriority` em `quiz.ts`), só pelas respostas do formulário e do quiz, para um toque nunca mover nada; orçamento sempre primeiro;
  - "Comida que preferem evitar" dentro da caixa de comida;
  - tour na parada mais alta da tela, seja qual for; "Salvar em Minhas viagens" centralizado também no desktop;
  - orçamento: "3 a confirmar" virou "2 sem preço", com os nomes do que pode ter custo. Trilha e igreja, em geral grátis, saíram da conta (`usuallyFree`);
  - aviso de edição como toast vindo da esquerda, por cima da página, sem encolher a coluna.
- **Checagens:** 896 testes, typecheck, `data:validate`, `qa:journey` 82/82, `qa:layout` 516/516 (Chromium). `eval:trips`: só o p52 falha, como antes.
- **Pontos revistos** depois do `travel-critic`: seção 9 do desenho.
- **Em aberto:** quem prefere programas grátis ainda pode receber a Ilha do Campeche (barco pago) e visita a cervejaria.

### 13/12/2026: aperfeiçoamento do motor antes do verão e funil por etapa (na `main` em 13/12/2026)

Saiu do levantamento com quatro agentes (produto, UX, roteiros, SEO). O tech lead aprovou os itens 1 a 4.

- **Clássicos (`highlights`):** Unipraias (manhã, 3+ dias) e Cristo Luz (pôr do sol, 4+) em Balneário; Parque Vila Germânica (tarde) e um dia em Pomerode (Zoo, 4+) em Blumenau; Praia do Rosa em Garopaba (de carro, sem criança de até 3 anos). Campos novos: `paid` (fora de "grátis primeiro" e mochileiro) e `farMinDays`. Programa de meio dia nunca entra sozinho na manhã da volta.
- **Números (288 roteiros por cidade, antes → depois):** Unipraias 12 → 268; Cristo Luz 0 → 232; Praia do Rosa 41 → 163; confeitaria de Pomerode 288 → 235, agora só em dia de Pomerode (antes, salto de ~30 km).
- **Horário:** roda-gigante, Cristo Luz e feira noturna nunca de manhã (`laterOnly`); os dois primeiros contam como pôr do sol (`roteirosc:sunset`). Os horários da roda-gigante e do Unipraias divergem entre as fontes, então viraram aviso ("confira no site"). Cristo Luz: 16h à meia-noite (Civitatis e Grupo Dicas).
- **Distância:** último dia até 10 km da hospedagem enquanto houver o que ver; alta temporada de praia, 15 km primeiro (viagem com menos de 7 dias); degustação automática até 20 km fora da serra.
- **"Trocar":** o horário que estava vazio continua vazio (`GAP_SLOT`, `--` no `fixo`); sem isso, o lugar recusado voltava em outro dia. O dia em outra cidade mantém a região depois da troca.
- **Guias (só corpo do texto):** "feriados 2027" e "quando ir" ligam a Carnaval, janeiro e Urubici no inverno; "BC 3 dias" foi ajustado ao roteiro novo (bondinho no 1º dia).
- **Funil:** eventos `quiz` (com `pergunta-<n>`), `sugestoes` e `escolha` (`versao-<n>`), sem migration; `npm run metrics` mostra onde as pessoas param. A página de privacidade cita as etapas novas.
- **Checagens:** 876 testes, `qa:journey` 79/79, `qa:layout` 504/504 (Chromium; sem WebKit neste PC).
- **Do `travel-critic`, recusado:** tirar a Vila Germânica fora da Oktoberfest (as fontes dizem que lojas e restaurantes abrem o ano todo) e "trilha repetida" no p26 (eram dois perfis).
- **Em aberto:** pet na praia sem fonte da regra municipal; p48 e p52 estouram o orçamento em ~4%; horários oficiais do Unipraias e da roda-gigante.

**Progresso por segmento:** em [progresso.md](progresso.md), com critérios e histórico. Motor 69%; o que mais trava é a validação com pessoas (38%).

### 12/12/2026 (8): Serra Catarinense, com São Joaquim como segunda base (branch `serra-catarinense`, sem deploy)

- **O destino `urubici` agora cobre Urubici, São Joaquim e Bom Jardim da Serra** e aparece no formulário como "Serra Catarinense". URL e páginas públicas não mudaram. Desenho e diferenças em [desenho-serra.md](desenho-serra.md).
- **Versão nova "Vinhos e frio"**, com base em São Joaquim, só para quem dá sinal de querer. Uma vinícola por dia livre e o Rio do Rastro a partir de 4 dias.
- **Vinícolas:** cinco novas em `experiences.json`, todas com visita numa página lida em 12/12/2026 (Villaggio Bassetti, Villa Francioni, Leone di Venezia, D'Alture e Pericó). Suzin, Vivalti, Monte Agudo, Altopiano, Serra do Sol e Urupema ficaram de fora, sem confirmação de visita.
- **Duplicatas OSM × Overture** (`isTwin` em `import/overture.ts`): 34 restaurantes e bares entravam duas vezes no motor em todas as cidades. A cópia do Overture fica só na busca, então links antigos continuam valendo.
- **Vinícola sem carro:** o motor não põe mais degustação sozinho para quem está sem carro num destino que exige carro.
- **Município por região** (`town` em `destinations.ts`): as buscas de avaliação e de hospedagem usavam a cidade principal. Corrigido também para Pomerode, Itapema, Penha e Imbituba, onde o erro está no ar.
- **Serra do Corvo Branco** marcada com `dirt_road` (o aviso já dizia "trecho de terra"): não vai mais para gestante nem para quem evita estrada de terra.
- **Bate-volta:** o cartão mostra um tempo de estrada só (antes, "~45 min" e "~65 min" juntos).
- **Comparação com a base anterior (1.728 roteiros):** só Balneário Camboriú mudou (39, pelas duplicatas). Depois dela entrou a regra da vinícola sem carro, que muda Urubici para quem está sem carro.
- **Perfis:** 10 novos da serra (80 no total). `eval:trips` acusa p48 e p52 por orçamento, e os dois já falhavam antes deste trabalho.
- **Decisão do tech lead:** em 4 dias, uma vinícola e o Rio do Rastro; duas vinícolas a partir de 5 dias.
- **Problemas antigos de Urubici corrigidos:**
  - sem carro: passeios a até 8 km entram de dia, com a nota "vá com agência ou motorista da cidade" (`guided` em `engine.ts`); antes, só refeições;
  - idosos em ritmo calmo ou mobilidade reduzida: sem Corvo Branco (`notCalm`) e sem degustação a mais de 12 km da hospedagem (também muda Garopaba); "Família na serra" vem primeiro;
  - jantar a mais de 8 km da pousada rural ganha a nota para perguntar se a pousada serve jantar.
- **Revisão do `travel-critic`: 3 de 5 para "Vinhos e frio"**, por ter só uma vinícola em 4 dias (o outro dia livre é do Rio do Rastro).
- **Checagens:** 861 testes, typecheck, `data:validate`, `qa:journey` 79/79 e `qa:layout` 504/504 (sem WebKit neste PC).
- **Pendências:**
  - a prévia do link compartilhado (`/r`) ainda diz "Urubici" quando a base é São Joaquim;
  - datas de 2027 da Vindima e da Festa da Maçã não confirmadas, então sem aviso de época;
  - orientação do Belvedere e do Mirante das Araucárias sem fonte (nunca entram como pôr do sol);
  - guias só com a indexação avançada (45+ páginas).

### 12/12/2026 (7): plano de expansão 2027 e correções antes da serra (local, sem deploy)

- **Plano aprovado** ([plano-expansao-2027.md](plano-expansao-2027.md)), depois de ouvir seis agentes: São Joaquim + Bom Jardim da Serra dentro do destino `urubici` até 30/04/2027; guia de baleias em maio; São Francisco do Sul para o verão de 2027/28; Laguna e Praia Grande só com sinal de busca.
- **Foursquare:** o cache guarda a área consultada e é refeito quando um destino fica fora dela; cidade sem nenhum lugar na área é erro. O formato antigo do cache é descartado, então a próxima rodada precisa do `HF_TOKEN`.
- **Rascunhos por IA** (`enrich/select.ts`): teto por cidade, e não por rodada (120 restaurantes, 40 bares), com mínimo em volta de cada base, cozinha típica primeiro e fechados de fora.
- **Revisão por amostra:** praias, trilhas e atrações continuam completas. Em restaurantes e bares, `npm run -s data:review:plan -- --dest=<id>` lista os sinalizados (dúvida, luxo, pôr do sol, acesso difícil) e 15% dos outros; acima de 10% de erro na amostra, o `data:review:check` exige todos. Rascunho já revisado não volta, e o que ficou fora da revisão continua sem `ai_review`.
- **Fatos locais:** o teste agora confere também `rough`, `noSunset` e `seasonSpots`. Nenhum id errado hoje.
- **Próximo passo:** ok do tech lead em [desenho-serra.md](desenho-serra.md). Depois, `city:doctor` e "Me recomende" com orçamento e carro.
- 847 testes, typecheck e `data:validate` passando.

### 15/12/2026: vídeo "Veja como funciona" na home (tech lead)

- **Onde:** dentro da faixa "Como funciona" da home em português (fora da 1ª dobra). No celular fica acima dos passos; no desktop, à direita deles (220 px). Não aparece em `/es`, porque o vídeo é em português.
- **Como:** a capa é HTML/SVG renderizado no servidor: azul da marca, mapa de SC da logo (`STATE`, `ISLAND`, `ROUTE`, `PIN` de `Logo.tsx`), "Veja como funciona" (texto escolhido pelo tech lead), play laranja e selo "1 min". O `<video>` só entra no toque (`HowVideo.tsx`, ilha de cliente pequena). Nada do vídeo baixa antes disso; o foco vai para o vídeo e o `play()` é chamado no toque.
- **Arquivo:** `public/videos/como-funciona-29b71904.mp4` (3,9 MB, 720p). É o vídeo 02 cortado no PDF, sem o "link na bio" da versão das redes. Cache imutável em `public/_headers` (`/videos/*`). Trocar o vídeo = arquivo com hash novo + `HOW_VIDEO` em `HomeScreen.tsx`.
- **SEO:** sem `VideoObject`, porque o vídeo não é o assunto principal da home. Title, H1 e URL não mudam. Os 3 passos ao lado são o equivalente em texto (`aria-describedby`).
- **Revisão do `ux-critic` sobre o resultado:** passos primeiro e vídeo à direita, foco no vídeo, contraste do selo e rótulo acessível mais curto. A sugestão de outro texto na capa foi recusada, porque o texto foi pedido pelo tech lead.
- **Junto:** as vantagens da home em espanhol ficaram mais curtas ("Gratis, sin registro", "Desde donde estés", "PDF sin conexión"). Elas quebravam em duas linhas e tiravam o "Armar mi viaje" da 1ª tela em notebook (8 falhas no `qa:layout`, vindas da E4).
- **Estado:** só local, sem deploy.

### 12/12/2026 (10): troca de datas flexíveis/exatas sem perder o card (tech lead)

- Bug: ao tocar em "Escolher datas exatas", o painel encolhia e, no celular, o card de datas ficava acima da tela (era preciso rolar para cima). O mesmo acontecia na volta para as flexíveis.
- Correção em `Planner.tsx` (`switchMode` + `useLayoutEffect`): depois da troca, se o topo do card saiu da tela (ou ficou abaixo da metade), a página rola até ele (`block: "start"`, respeita `scroll-margin-top` e reduced motion). Conferido em 390 e 1280 px, nas duas direções; testes e typecheck ok. Ainda não publicado.

### 12/12/2026 (9): padrão dos vídeos semanais (tech lead)

- **s01 (Beto Carrero) aprovado no formato:** fotos de paisagem com Ken Burns e depois a tela do app.
- **Voz e legendas:** passam a ser as mesmas do vídeo 02 (Gemini TTS `Autonoe` e cartão escuro com destaque laranja).
- **Imagens:** paisagens melhores e clipes de vídeo quando houver.
- **Regravação:** o s01 será regravado quando a cota do Gemini voltar.
- **Detalhes:** [plano-videos.md](plano-videos.md), seção 0 ("Padrão dos vídeos semanais").

### 12/12/2026 (6): calendário de ida e volta no formulário (tech lead)

- **Um calendário só** (`planejar/DateRange.tsx`, lógica pura em `range.ts` com testes) no lugar dos dois `input[type=date]`. Os campos Ida e Volta viram botões que abrem o calendário: o 1º toque marca a ida, o 2º marca a volta e preenche os dois. Tocar em "Volta" com a ida marcada edita só a volta. Antes da volta, o passar do mouse mostra a faixa.
- **Celular:** folha de baixo com 1 mês. **A partir de 700 px:** janela central com 2 meses. Respeita o limite de 15 dias (`MAX_DAYS`), com a linha "Volta até X" enquanto se escolhe a volta. Os dias passados ficam desligados. Fechar sem a volta descarta a ida pendente.
- **Feriado nacional** tem um ponto laranja e aparece no rótulo de leitor de tela (`nationalHolidays`). **Fim de semana** tem só os números em azul, sem fundo: com fundo, ele se confundia com a faixa (revisão do `ux-critic`).
- **Acessibilidade:** `role=dialog` modal, grade com `tabindex` móvel, setas, Home/End e PageUp/PageDown, Esc, foco preso no painel e devolvido ao campo.
- **Textos:** `planner.calendar` nos dois dicionários.
- **`qa:layout`:** a tela `formulario-sem-datas` espera os botões novos, e entrou `formulario-calendario` (o calendário aberto); o clique se repete até a hidratação. 837 testes.

### 12/12/2026 (5): bugs do formulário e do roteiro no celular (tech lead)

- **"Quando":** com ida e volta vazias, o resumo não mostra mais "4 dias". O 4 é só o padrão da URL; o resumo diz "escolha a ida e a volta".
- **"Orçamento e preferências (opcional)"** sai do `<details>` e fica sempre aberto: fechado, o tech lead passava por ele e esquecia o orçamento.
- **Cada passo do formulário e do quiz começa no topo.** Só a query muda entre os passos, então o Next mantinha o scroll, e no celular aparecia o rodapé no lugar da pergunta. O `Planner` remonta a cada passo e chama `scrollTo(0)`, a menos que a página tenha vindo com `#datas`.
- **"Montando" dura pelo menos 3 s** (`MIN_TOTAL_MS` em `Building.tsx`): as linhas do mapa se espalham pelo tempo, com ou sem cache. Com movimento reduzido, continua curto.
- **Roteiro:** "Salvar em Minhas viagens" fica centralizado no celular (o `.tapTarget` fixava `justify-self: start`) e "Escolher outras datas" ganhou espaço antes do botão.
- `qa:layout` sem problemas no formulário, quiz, Montando, resumo do roteiro e roteiro escuro; 826 testes.

### 12/12/2026 (4): Sobre refeito e curadoria protegida nos Termos

- **Sobre (`/sobre`):** URL, title e H1 continuam iguais (guardrail). A página abre com o tech lead em primeira pessoa e foto (`public/sobre/kauan-barros.{jpg,webp}`, flutuando ao lado do texto e com 72 px no celular), e a foto também foi para o `PERSON`. Seções novas:
  - "Em números", calculado no build: destinos do manifesto, lugares arredondados para baixo ("2.900+") e `CONTENT_PAGES`;
  - destinos com link para os hubs que existem;
  - "Como um roteiro nasce", com exemplo, no lugar da lista de fontes (as fontes ficam com link para `/creditos`);
  - "O que a gente não faz" (mantém o id `#politica`);
  - "Como se sustenta" enxuto e um CTA "Montar meu roteiro" no fim.
- **JSON-LD:** `PERSON` ganhou `jobTitle`, `homeLocation` e `worksFor`; `ORGANIZATION` ganhou `founder`. A description foi alinhada às seções novas. Revisão do `seo-critic` e do `ux-critic` sobre os prints, já aplicada.
- **Termos, "Conteúdo e dados":** o texto antigo dizia que os arquivos de dados publicados seguem a ODbL, e isso liberava a cópia da curadoria que está em `/dados/<cidade>-<hash>.json`. Agora só o recorte que vem do OSM segue a ODbL. A curadoria (perfil, horários, restrições, motivos, descrições), as regras e os textos são todos os direitos reservados, com proibição de extração automatizada.
- **Proteção contra cópia, conclusão:** citar as fontes não é o risco, e os créditos são obrigação de licença. Tirar o motor do aparelho ou bloquear robôs custaria mais do que protege.
- **Pendências:** separar a curadoria num arquivo próprio, para reforçar a "base separada" da ODbL; um advogado conferir a cláusula antes de monetizar. Perfis pessoais (LinkedIn e Instagram) entraram no `sameAs` do `PERSON` e numa linha discreta em "Quem faz", com `rel="me"`.

### 12/12/2026 (3): Search Console pela API (`npm run gsc`)

Pedido do tech lead: trabalhar os resultados do Search Console sem exportação manual e saber se os guias novos já foram indexados.

- **Acesso:** conta de serviço `gsc-reader@roteirosc.iam.gserviceaccount.com` (projeto `roteirosc` no Google Cloud, conta pessoal), adicionada como usuária da propriedade de domínio `sc-domain:roteirosc.com.br` com permissão Completa. A chave fica fora do repo, em `~/.config/roteirosc/gsc-key.json` (`GSC_KEY_FILE` no `.env.local` muda o caminho), e no GitHub vai como o secret `GSC_KEY`. Sem SDK: o JWT é assinado com `node:crypto` (`src/seo/gsc.ts`).
- **`npm run gsc`** (`src/seo/gsc-run.ts`) puxa o desempenho desde 03/12/2026 (consulta, página, página×consulta, país, dispositivo e dia), os sitemaps e a inspeção de URL de cada URL do sitemap no ar. Grava `.cache/gsc/<data>/` (JSON bruto e `relatorio.md`).
- **O relatório mostra:** quantas páginas estão indexadas; a lista "Pedir indexação à mão" (fora do índice 7+ dias depois de `publicadoEm`, com link da inspeção); canonical do Google diferente do nosso; consultas na posição 5–20; páginas por impressão com o 🏠 do `HOME_GUIDES`; e países, com ⭐ para AR, UY, PY e CL, o gatilho dos guias em espanhol.
- **Sem "Solicitar indexação" pela API:** a Indexing API do Google é só para vagas de emprego e transmissões ao vivo, e usá-la para guias vai contra os termos. O pedido continua manual e só para o que a lista apontar.
- **Automação:**
  - `publicar-guias.yml` reenvia o `/sitemap.xml` depois de cada guia publicado (`--submit-sitemap`, sem barrar o deploy);
  - `indexacao-semanal.yml` roda às segundas, às 8h30, publica o relatório no resumo do run e como artifact, e falha (o GitHub manda e-mail) quando há página fora do índice há 7+ dias (`--fail-on-stale`). Os dois só valem depois do push para a `main`.

### 12/12/2026 (2): Awin ligada (DeÔnibus e Melhor Seguro)

- **Aprovados na Awin (11/12/2026):** Quero Passagem, DeÔnibus e Melhor Seguro. Publisher 3177575; deep link `cread.php?awinmid=<mid>&awinaffid=3177575&ued=<url>` (DeÔnibus 65292, Melhor Seguro 120992). Redirect conferido em 12/12: mantém caminho e query e soma `awc=`, que é o que paga.
- **Quero Passagem:** aprovado, mas fica desligado (conversão de 0,01%, eCPC zero).
- **DeÔnibus no lugar da ClickBus** no bloco de ônibus (as duas são marketplace de rodoviária; Buser segue como 2º, outro modelo). O endereço `/passagens-de-onibus/<origem>-para-<destino>` aceita `-todos` só em algumas cidades e dá 404 na forma errada, sem regra e sem lista pública. `npm run data:deonibus` confere uma vez por HTTP os municípios a até 700 km dos destinos e grava `data/br/deonibus.json`; o slug vai no shard da origem (7º campo). Origem sem slug conferido continua com ClickBus. Refazer por trimestre. **Trocado em 28/12/2026:** a conferência é por trecho, pelo sitemap público, e aceita uma troca de ônibus (ver o histórico dessa data).
- **Melhor Seguro:** uma linha só no "Antes de ir", só para origem no Brasil e só na tela (nunca no PDF): "Seguro viagem: opcional… · ★ Cotar no Melhor Seguro", com a nota de parceiro logo abaixo. Busca `/search/2/<ida>/<volta>/<idades>/false/ALL` (2 = Brasil; uma idade por pessoa). Crianças com a idade real; adultos 30 e idosos 60 porque não perguntamos idade de adulto, e o texto pede para conferir as idades lá. Nunca vira item de "Reservar sua viagem".
- **Revisão sobre o resultado (ux-critic e product-critic, 12/12/2026):** o texto do seguro passou a dizer a idade suposta ("Na cotação, ajuste as idades: usamos 30 anos para adultos e 60 para idosos"), porque o Melhor Seguro conta as pessoas pela lista de idades e não aceita adulto sem idade; o link foi para uma linha própria, com área de toque maior. A DeÔnibus fica no lugar da ClickBus (mesmo papel de marketplace; a ordem "marketplace, depois Buser" não mudou), mas a dúvida de confiança (marca menos conhecida) se decide pelo clique: comparar `reserva onibus-deonibus` × `onibus-buser` em `npm run metrics` por 2 semanas de tráfego e, se a DeÔnibus perder por larga margem, voltar a ClickBus ou inverter. `data:deonibus` é trimestral, junto com o Foursquare.
- **Conferido pelo tech lead (12/12/2026):** no celular, São Paulo → Florianópolis de ônibus abriu a busca da DeÔnibus com origem, destino e datas corretas.

### 12/12/2026: Aviasales descartada

- A Aviasales (Travelpayouts) só abre em inglês e em USD, então não entra no lugar do Skyscanner. Voo continua com Google Voos + Skyscanner como links simples, sem comissão. Saiu de `ProgramId` em `affiliates.ts`.
- Travelpayouts premium (Booking, Trip.com…) segue bloqueado por falta de tráfego. Hospedagem com comissão depende da Awin (Expedia) ou do Stay22.

### 11/12/2026 (2): pendências fechadas sem o tech lead (curadoria, fontes e perguntas abertas)

O tech lead delegou: curadoria, escolha de fontes e perguntas abertas de dados e produto passam a ser decididas aqui, com os agentes. Ele foca em bugs, marketing e UX. Pesquisa feita por dois `travel-critic` (web, 11/12/2026); texto de guia ajustado pelo `copywriter`.

- **"Montando sua viagem":** a frase do avião ficou honesta. Rota de confiança baixa diz "(rota a confirmar)", rota com conexão diz ", com conexão", e cidade longe do próprio aeroporto (mais de 40 km: Urubici, Garopaba, Bombinhas, Blumenau) diz "de avião até o aeroporto de X". Feito em `fromMode` (pt/es) e `MontandoClient.tsx`.
- **Ida e volta (perguntas do travel-critic de 08/12), fechadas sem código:**
  - o porta a porta do voo já soma 2 h de aeroporto e 1,2 h de táxi e subida (`flightHoursOf`);
  - chegada depois da meia-noite não soma diária, porque a 1ª diária já é a noite em que a pessoa chega; a dica "reserve a partir da noite anterior" já existe;
  - ônibus noturno fica para quando houver horário real das linhas ("ida à noite" já cobre).
- **Garopaba:**
  - Vigia continua liberada para criança pequena (mar de enseada calmo, NSC Total 19/02/2025), com descrição de aviso sobre a falta de posto de guarda-vidas do CBMSC 2024/25; `kids` 0,4 → 0,5;
  - Praia do Rosa: idade mínima 8 → 4 (famílias vão; postos nos cantos Sul e Norte, NSC 03/11/2021; Lagoa do Meio sem vigilância);
  - frase da Vigia em `com-criancas.json` corrigida pelo `copywriter`, com fonte;
  - a temperatura do mar já estava preenchida.
- **Blumenau:**
  - Museu da Água com `skip` (agregador diz fechado, a lista de museus da NSC de 28/04/2026 não o inclui, sem fonte de reabertura);
  - aviso de pet "pergunte antes" no Zoo Pomerode e nos museus (Cerveja, Hering, Automóvel, Brinquedo), porque nenhum publica regra;
  - texto do Spitzkopf: "dias e horários mudam", com os dados de 2023 como referência. O motor não trava dia útil (as fontes divergem);
  - Eisenbahn e Wunder Bier seguem sem visita confirmada (o EisenHaus é bar);
  - **comida alemã:** `signatureWeight` 10 em Blumenau (antes +5 para todas as cidades), e as refeições alemãs subiram para ~2 de 5 na Vila Germânica e 3–4 de 6 em Pomerode;
  - o Biergarten Pomerânia não entrou (abertura de 2026 não confirmada).
- **Redes de fast-food** (Burger King, McDonald's, Subway…) nunca são escolhidas pelo motor numa refeição: apareceu Burger King como jantar Luxo em Blumenau. Continuam na busca. `isFastFoodChain` em `quality.ts`; testes em `blumenau-food.test.ts`.
- **Prévia de Urubici:** entrou a foto do Rio do Rastro (Unsplash, já revisada).
- **Decidido manter:** o par Bombinhas + Urubici (pedido "qualquer par"). Blumenau e Garopaba já estavam listadas.
- **Baixa prioridade, registrado:** o "Me recomende" com orçamento (p48 do `eval:trips`) exige calcular o custo de cada destino antes de carregar a origem. A tela já avisa e oferece "Trocar por X".
- **Vídeo:** o link do NotebookLM exige login; pedi ao tech lead o MP4 em `.cache/video/notebooklm.mp4`. Proposta: ele grava rosto e voz, e eu gravo as telas reais a 60 fps e monto.

### 11/12/2026: deploy manual do guia do dia e secrets do deploy diário

- O workflow `publicar-guias.yml` falhou no deploy (rodada de 10–11/12) porque faltavam os secrets. "Garopaba: onde ficar" (11/12) ficou em 404.
- Deploy manual autorizado pelo tech lead (versão `35fb6cad`): as checagens passaram (806 testes, typecheck e `data:validate`). "Garopaba: praias" e "onde ficar" estão no ar e no sitemap, e o `seo:snapshot` foi commitado.
- Os secrets `CLOUDFLARE_API_TOKEN` (token criado pelo tech lead, com política de zona `roteirosc.com.br` e de conta) e `CLOUDFLARE_ACCOUNT_ID` foram cadastrados com `gh secret set`. O token está ativo e consegue ler os deploys e o D1. A permissão de escrita será provada na 1ª rodada, em 14/12 ("Garopaba: 3 dias"): conferir com `gh run list --workflow publicar-guias.yml`.
- O token passou pela conversa; recomendado gerar outro e trocar com `gh secret set CLOUDFLARE_API_TOKEN`.
- **Atenção:** o workflow publica a `main` inteira. Tudo o que estiver na `main` num dia de guia vai para produção às 6h. Código ainda não pronto fica em branch.
- ~~O workflow só publica guias com `publicadoEm` igual ao dia.~~ Corrigido em 14/12/2026.

### 10/12/2026 (3): skeleton nos guias, cozinha pelo nome e pendências dos revisores (publicado em 10/12)

- **Skeleton e retorno no toque** (`_ui/NavPending.tsx`, nos dois layouts): escuta cliques em links internos do `<Link>`; link para guia, hub ou página institucional troca a página pelo skeleton do guia na hora (e sobe ao topo), qualquer outro mostra só a barra fina azul no topo. Some quando a rota muda; desiste em 15 s. A página antiga fica montada (só escondida). Sem efeito no HTML do servidor (SEO igual).
- **Cozinha pelo nome** (`src/prototype/cuisine-name.ts`, aplicada no `data:runtime` só a restaurante sem `cuisine`, marcada `roteirosc:cuisine=name`): só palavras que dizem a comida (sushi, temakeria, pizzaria, churrascaria, parrilla, costelaria, hamburgueria, burger, peixaria, frutos do mar, ostras, camarão, trattoria, osteria); "Japa", "Grill" e "Cantina" ficam de fora. Cobertura: Floripa 14%→28%, Urubici 13%→23%, Bombinhas 9%→25%, BC 8%→28%, Blumenau 21%→27%, Garopaba 17%→38%.
- **"Preferem evitar"** no Personalizar virou o link "Algo que preferem evitar?" (abre as opções; aberto quando já há algo marcado).
- **Jantar com criança de até 5 anos:** 18h30, ou 19h depois de um pôr do sol de verão (antes 19h–20h, igual para menores de 10); logo depois de uma parada de pôr do sol pode ir a ~19h45. Teste em `dinner-kids.test.ts`.
- **Barra fixa no iPhone SE:** a dica do PDF some enquanto o aviso de troca aparece e em telas com até 700 px de altura; o aviso fica numa linha. Depois de uma troca, 95 px de 679 (era ~30%).

### 10/12/2026 (2): datas exatas primeiro quando a pessoa não disse nada (publicado em 10/12)

- Pedido do tech lead: sem nada de data na URL (`mes`, `meses`, `feriado`, `inicio`), o card "Quando você pode ir?" abre em Ida/Volta, com o resumo "escolha a ida e a volta" e "Escolher datas flexíveis" a um toque. Com mês, janela ou feriadão (vindos do "Conte sua viagem" ou da volta do quiz), segue nos meses.
- Limite conhecido: quem escolhe só janeiro (o padrão, omitido da URL) e volta do quiz reabre em Ida/Volta. Quem segue sem preencher as datas continua com o mês padrão.
- QA: `qa:journey` ganhou "Quando sem datas na URL abre ida e volta primeiro" (79/79); `qa:layout` ganhou a tela `formulario-sem-datas`.

### 10/12/2026: bugs do celular, culinária e QA que barra quebras (publicado em 10/12)

- **Barra do roteiro:**
  - não quebra mais (`nowrap`);
  - abaixo de 480 px, o "Ajuda" vira só ícone, com `aria-label`;
  - em 320 px, padding e espaço menores.
- **Conector entre paradas:**
  - espaço igual acima e abaixo (32 px), sem a margem negativa;
  - trilho alinhado às bolinhas também no celular (coluna de horário de 56 px nas duas grades);
  - tempo livre e trajeto em duas pílulas;
  - "· 0 km" some quando a distância arredonda para zero.
- **"Por que aqui?"** em parágrafo corrido (`join-sentences.ts`, com teste).
- **Dias 2+ no celular:**
  - prévia da timeline cortada em 230 px, com máscara em degradê (segue o tema) e `inert` na parte escondida;
  - um toque no degradê abre o dia, e o botão "Ver dia completo" também.
- **Rodapé:**
  - "Montar meu roteiro" vai para `/planejar?destino=auto`, no topo;
  - "Conte sua viagem" rola suave e foca a caixa (`tell-glide.ts`, `TellTripLink.tsx`).
- **Culinária:**
  - parâmetros `cozinha` (até 3) e `semcozinha` (até 2), com os valores japanese, pizza_pasta, steak_house, burger e seafood;
  - no motor, a cozinha pedida vale só no jantar: no máximo 1 por dia e em metade das noites, +8 (+4 com criança pequena), sem furar o orçamento apertado, e ganha da cozinha típica;
  - a cozinha evitada vale −12 em qualquer refeição;
  - o motivo aparece como "Vocês pediram japonês";
  - sem nenhum lugar com a tag a até 6 km, uma nota única "Não temos nenhum lugar de X confirmado perto daqui";
  - com "evitar", o dia 1 traz a dica "Confira o cardápio";
  - no Personalizar, só aparecem cozinhas com 3 lugares ou mais (`cuisineOptions`), e uma cozinha marcada numa lista some da outra;
  - "Conte sua viagem" entende "amamos sushi, sem frutos do mar" (negação só na mesma oração; "massa" sozinho não conta);
  - testes em `cuisine.test.ts`.
- **Cobertura da tag `cuisine`:**
  - FLN 14%, BC 8%, BOM 9%, URU 13%, GAR 17%, BLU 21%;
  - próximo passo: derivar pelo nome no `data:runtime` (sushi, pizzaria, churrascaria, burger) e/ou preencher nos rascunhos, com desenho antes.
- **QA de layout** (`scripts/qa/layout.mjs`):
  - checagens novas: controle sozinho na linha, rótulo curto quebrado, conector fora do meio ou com trilho desalinhado, e focável escondido na prévia;
  - estados novos: depois de uma troca (com Personalizar de 2 dígitos), dia 2 recolhido e aberto, tema escuro e iPhone de 375×660;
  - `QA_DEVICE` filtra os aparelhos;
  - a função `visible()` agora ignora o que está `inert` e o `summary` dentro de outro `details` fechado;
  - as checagens novas falharam no código antigo antes da correção.
- **Chips do formulário e do Personalizar, e botões de reserva:** crescem para preencher a linha.
- **Jornada** (`qa:journey`): checa os links do rodapé e o "Ver dia completo".
- **Revisores:**
  - `ux-critic` e `product-critic` revisaram os prints e o que estava claro foi aplicado;
  - ficaram para depois: a barra fixa de baixo grande no iPhone SE (aviso de troca e dica do PDF), "Preferem evitar" atrás de um toque e o jantar das 20h com criança pequena, que é horário padrão do motor.

### 09/12/2026 (2): bugs do celular, culinária e trava de conta (planejado; executado em 10/12, acima)

- **Plano completo para retomar:** [docs/plano-bugs-celular-2026-12-09.md](plano-bugs-celular-2026-12-09.md). O plano das correções de Blumenau pelo copywriter está em [docs/plano-copywriter-blumenau-2026-12-09.md](plano-copywriter-blumenau-2026-12-09.md).
- **Bugs do celular** (tech lead, iPhone em modo escuro), revistos por `ux-critic` e `product-critic`, que concordaram com todos:
  1. "Montar meu roteiro" no rodapé abre com Floripa e rolado até as datas. Vai para `/planejar?destino=auto`, no topo.
  2. "Conte sua viagem" no rodapé não rola nem foca. Rolagem suave até a caixa e foco no texto.
  3. Dias recolhidos no celular: prévia com degradê e "Ver dia completo".
  4. A linha "~3 h livres · ~5 min" parece ser da parada de baixo. Vira pílulas no trilho, com espaço simétrico.
  5. "Por que aqui?" em texto corrido.
  6. "Ajuda" quebra sozinho na barra. Vira só ícone no celular, e a barra não quebra.
  7. Preferência de culinária.
- **Decisões do tech lead:**
  - culinária entra já como bônus (até 1 refeição por dia, com aviso quando não houver perto), e depois um lote offline preenche `cuisine` nos rascunhos, com revisão do `travel-critic`. Hoje só 8% (BC) a 15% (Floripa) dos restaurantes têm a tag;
  - "evitar" (ex.: sem frutos do mar) entra com o aviso fixo "confira o cardápio", nunca como garantia;
  - "Por que aqui?" em texto corrido.
- **QA de layout:** precisa barrar essas quebras, com controle órfão numa linha, rótulo quebrado, conector entre paradas, estados com troca e dia recolhido, modo escuro e 375×660.
- **Fontes que sustentaram fatos de Blumenau** (manter citando a fonte):
  - Museu da Cerveja na praça Hercílio Luz, com vista do rio (NSC ?p=7886261);
  - desfile gratuito da Oktoberfest na Rua XV (NSC ?p=8005974).
- **Trava de conta:** o Claude Code só funciona nesta pasta com a conta pessoal. Ver "Contas" no CLAUDE.md.

### 09/12/2026: guias de Garopaba e Blumenau, fila de um por dia útil e deploy diário (local, sem deploy)

- **Cadência (revisão do `seo-critic`):** o teto de 3 guias por semana era cautela nossa, não regra do Google, que pune texto em série e não a frequência. Regra nova em `seo.test.ts`: 3 por semana ISO, salvo o lote de lançamento de uma cidade sem guia (os 5 primeiros dela, uma cidade por semana, teto de 5 por semana). (Substituída em 18/12/2026: 5 por semana.)
- **Fila (pedido do tech lead):** um guia por dia útil, cidades novas primeiro.
  - Garopaba: praias 10/12, onde ficar 11/12, 3 dias 14/12, com crianças 15/12 e trilhas 16/12, quando o hub nasce.
  - Depois: BC verão com crianças 17/12 e Bombinhas 3 dias 18/12.
  - Blumenau: o que fazer 21/12, onde ficar 22/12, Pomerode 23/12, cervejarias 24/12 e com crianças 25/12, quando o hub nasce.
  - Por fim: Urubici fim de semana 28/12, Floripa saindo de POA 29/12 e saindo de SP 30/12.
- **Hubs na fila:** `ALL_CITY_HUBS` guarda os textos e `CITY_HUBS` só inclui a cidade com 5 guias no ar, então o hub entra sozinho.
- **Teste novo** (`content.test.ts`): um guia só linka guias e hubs que já estarão no ar na data dele, sem 404 no meio da fila. Os links para irmãos que saem depois saem do texto (o slider "Mais guias" cobre a ligação): feito em Garopaba e em Blumenau (plano do copywriter aplicado; conferido em 16/12/2026).
- **Deploy diário** (`.github/workflows/publicar-guias.yml`, autorizado pelo tech lead só para os guias):
  - roda de segunda a sexta às 6h de Brasília e só faz deploy se houver guia do dia;
  - antes, testes, typecheck e `data:validate`; depois, confere as URLs e faz o commit do `seo:snapshot`.
  - **Para ligar:** push da fila para a `main` e os secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no GitHub.
- **Guias:** escritos pelo `copywriter` e conferidos pelo `travel-critic`.
- **Correções de Garopaba:**
  - o Rosa, a Luz e Ibiraquera ficam em Imbituba;
  - baleias de julho a novembro, com pico em agosto e setembro; em 2026, filhote visto em junho;
  - Vigia é costão sem guarda-vidas;
  - avisos de bandeira e ressaca.
- **Correções de Blumenau:**
  - a Bierland fechou, e a fábrica passou à Alles Blau em 08/2026;
  - a Eisenbahn reabriu o bar como EisenHaus em 10/2026;
  - Museu da Água sem confirmação recente;
  - Spitzkopf com "confirme";
  - pet "pergunte antes", porque não há fonte pública.
- **Dados:**
  - `experiences.json` de Blumenau: a Bierland saiu, e Alles Blau e Eisenbahn ficaram com `visit: null` e fontes novas.
  - Aviso `museu-da-agua-confirmar` em `notices.ts`; `spitzkopf-horario` vale até 31/03/2027.
  - Sem a Bierland, Blumenau fica sem visita de cervejaria automática: a Schornstein só abre com data marcada e o bar fecha à tarde. O teste da regra passou a usar Floripa.
- **Perguntas abertas ao tech lead:**
  - fonte para pet em museus e no zoológico;
  - status do Museu da Água;
  - Vigia para criança pequena no motor;
  - regra de 8 anos no Rosa.

### 08/12/2026 (2): bug crítico da troca no dia de parque e coruja com animações novas (publicado em 08/12, versão 68d5f0e3, commit 9349785, na main)

- **Bug crítico (reportado pelo tech lead): trocar uma atração mudava o dia inteiro.** Reproduzido em BC com criança (dia do Beto Carrero) e em Urubici com o bate-volta do Rio do Rastro. Todo "Trocar/Mover/Deixar livre" trava as outras paradas (`fixo`). O motor só montava o dia de parque quando o parque **não** estava travado, então o dia virava dia comum e as paradas travadas caíam nas posições erradas. A troca seguinte desfazia o problema, e o dia ficava alternando. Correção em `engine.ts` (`pinnedParkDay`): o dia com o parque travado na 1ª posição continua dia de parque, e o ramo do parque vem antes do ramo da parada travada. Teste em `park.test.ts` (falha sem a correção). Conferido no navegador: 40+ trocas em Floripa, Bombinhas, Urubici e BC (desktop e celular), e em todas só a parada escolhida muda.
- **"Trocar" que não fazia nada:** a próxima opção da lista podia já estar em outra parada (o motor não repete lugar e ignorava a fixação). `nextInRing` (`swap-ring.ts`) pula o que já está no roteiro; teste em `swap-ring.test.ts`.
- Os dois entraram em [licoes-por-cidade.md](licoes-por-cidade.md).
- **Verificação antes do deploy:** vitest 728/728, typecheck, data:validate, qa:journey 74/74 (uma 1ª rodada deu 71/74 por lentidão do dev; o Personalizar conferido à parte e a 2ª rodada passou inteira), qa:layout 341/341. Depois do deploy: 200 nas rotas principais, troca no roteiro do Beto Carrero conferida em produção e `seo:snapshot` sem mudança.
- **Para a próxima sessão:** branch `feat/espanhol-imprescindiveis-previa` = `main` = produção. As pendências dos revisores do "Montando" (frase "de avião" com rota de confiança baixa) e as perguntas do `travel-critic` (tempo de aeroporto, diária na chegada depois da meia-noite, ônibus noturno) continuam abertas, na entrada anterior.
- **Coruja: a "Duninha" (redesenho) foi recusada.** O tech lead não gostou do desenho novo (pílula areia com asa azul; estudo guardado em `docs/marca/duninha-v1.html`). Gostou só das animações, então a coruja continua com o desenho de sempre (`Mascot.tsx`) e ganhou os humores novos:
  - `happy`: pisca e faz o balanço de cabeça da buraqueira, 3 vezes;
  - `talk`, `thinking`;
  - `celebrate`: asas a 55° e bico abrindo;
  - `worried`: sobrancelhas em V, afunda e treme, mantém a pose;
  - `point`: a asa aponta e os olhos seguem, mantém a pose;
  - `wave`: acena 2 vezes;
  - `key={mood}` reinicia a animação ao mudar de humor. Com reduced motion, nada se move, e as poses mantidas aparecem já no estado final.
  - **Onde aparecem:** sugestões (`wave`; `worried` quando o orçamento não fecha), aviso de orçamento no roteiro (`worried`), tour (`wave` no 1º passo, `point` nos do meio, `celebrate` no último) e "Montando" (`thinking`).
  - O nome "Duninha" não foi adotado.
  - `ux-critic` revisou os prints: a asa a -65° em vez de -80°, o balanço de cabeça não fica em loop infinito e o `key` por humor foram aplicados.

### 08/12/2026: ida e volta por período, custo que acompanha o roteiro e polimento do roteiro (publicado em 08/12, versão a2656720, commit 44e4eb8)

Pedidos do tech lead numa rodada longa; revisores sobre o resultado (prints). Publicado, commitado e levado à main com autorização do tech lead (tudo até 11h30 de 08/12).

- **Ida e volta** (desenho com `product-critic`, `ux-critic` e `travel-critic`): horário por período, nunca hora (quem ainda não comprou não sabe), no Personalizar (bloco "Ida e volta") e no "Conte sua viagem" ("saio sexta à noite", "voltamos domingo à tarde"; "gostamos de sair à noite" não conta). O motor (`travelTimes`) transforma em `chega`/`parte` estimados e reusa o corte de horários; chegada depois da meia-noite deixa o dia 1 só com a chegada. "Me recomende": de carro, sair 5h30 (≥ 4 h) ou 7h e voltar às 14h; de ônibus/voo, 7h e 15h, com o motivo ("costuma", nunca fato). Dicas: chegada cedo (check-in à tarde) e serra à noite. Atalho "Mudar horário de ida e volta" na Chegada e na volta. No formulário, "Não sei" do transporte virou "Me recomende".
- **"Dias de folga" fora do app:** os motivos de datas não falam mais em dia útil nem folga (vale só para CLT). O guia `feriados-2027` mantém, porque o assunto é feriado.
- **Custo:** a linha "Passeios" mostra quantas paradas estão a confirmar ("R$ X + N a confirmar"), então trocar, tirar ou pôr parada muda a linha sem inventar preço. "Ver como distribuímos o custo" abre a divisão por item. O valor nunca quebra linha.
- **Orçamento no Personalizar:** sem mensagem quando cabe; quando não cabe, atalhos "Para baratear" (1 dia a menos, priorizar grátis, categoria abaixo).
- **Carregando:** `useTransition` no `RoteiroClient` expõe `PendingContext`; todo `StateLink` mostra spinner até o roteiro refeito aparecer, há uma barra fina sob a barra do app, e o "Desfazer" do diálogo espera com spinner.
- **Roteiro:** cartão da viagem com etiquetas (pessoas, chegada, locomoção, categoria, pet/mobilidade/gestante); coluna esquerda de 372 px a partir de 1400 px, sem rolagem; Personalizar/Desfazer/Ajuda alinhados com os chips do mapa e "Dia a dia" abaixo; "Desfazer" virou botão curto na barra; bolinha do Personalizar sempre que o cartão não tem respostas; brilho com salto no "Reservar sua viagem" ao carregar e ao fim do tour; legenda do mapa explica a bolinha laranja (pôr do sol); estrelas do "Ajudou?" sem legenda até a nota; textos novos ("Escolher datas flexíveis", "Também gostaria de visitar", subtítulo curto do Personalizar sugerido pelo `ux-critic`).
- **Tour:** rolagem travada enquanto aberto (o menu fixo se soltava do botão); no passo "Trocar ou editar" a luz é uma aba sobre o menu (SVG), sem o texto da parada no canto.
- **Personalizar sem travar:** os chips e o orçamento editam um rascunho (`tuneDraft` em `ItineraryView`, com um `ReplaceContext` próprio em volta do verso do cartão); o motor roda uma vez só, quando o cartão volta para os dias ("Ver roteiro" no pé ou o botão da barra), depois da animação. Qualquer mudança real da viagem (Desfazer) descarta o rascunho. O contador do botão e os chips já mostram o rascunho; com escolha pendente, os dois botões viram "Aplicar e ver roteiro" e o pé diz "Escolhas ainda não aplicadas." (`ux-critic`); o "Desfazer" some da barra enquanto o cartão está aberto.
- **Reservar sua viagem:** linha do parceiro curta no pé do cartão ("★ Parceiro: você paga igual e o app segue grátis.", uma linha a partir de 360 px; em 320 px quebra para não cortar a identificação do CDC/CONAR); "Já tenho" com ícone de caixa vazia/marcada (`square`/`squareCheck`); brilho com salto também a cada 1 min e depois de cada "Aplicar" do Personalizar, **só enquanto falta reservar algo** (fora com a aba em segundo plano e com `prefers-reduced-motion`).
- **Sugestões:** "Ver roteiro dia a dia" mostra spinner no botão tocado até o roteiro abrir.
- **Depois do deploy (08/12, local):**
  - **Texto sem datas:** o "Entendi" não inventa mais "Só o mês de janeiro". Quando o texto não fala de quando (`noDates` no resumo da aba), ele diz "Você não disse quando: indico o melhor período…" e sempre mostra "Informar as datas". Com o formulário pulado, volta ao formulário em `#datas`; com o formulário na tela, rola até o cartão e abre ida e volta (o cartão ouve `hashchange`).
  - **Nova tela "Montando sua viagem"** (o tech lead achou a cena da coruja voando "tosca"; conceitos do `ux-critic`, direção do `product-critic`, escolha do tech lead: a rota do logo, coruja pequena como assinatura):
    - o mapa de SC do logo (`STATE`, `ISLAND` e `PIN` exportados de `Logo.tsx`) com a rota tracejada se desenhando da origem até o destino e o pin laranja caindo no fim (`montando/RouteMap.tsx`);
    - posições reais por `project()` em `montando/route-geometry.ts` (equirretangular calibrada pela caixa do contorno). O pin sempre cai em terra (a ilha para Floripa). Origem fora de SC entra pela borda (topo, base ou esquerda), na direção real, com "de X". Viagem local: sem rota, o pin pulsa 3 vezes. Combinadas: parada intermediária rotulada;
    - 3 linhas com dados que o motor usa: chegada (modo e km), dias e grupo, e depois orçamento ("Considerando seus R$ X…"), pedidos, gostos ("Priorizando natureza") ou o clima do mês. O pôr do sol, os "N lugares do mapa" e o vento saíram, e o "10 anos de clima em cada região" também (não vale para toda cidade);
    - ~2,1 s (550 ms por linha + 420 ms do pin), ~1,4 s com o destino em cache, e nunca sai antes de os dados baixarem (`Building.tsx`). Um status sr-only anuncia a linha atual; o cartão fica centrado na tela, sem rodapé visível;
    - `TripArt.tsx` e a cena saíram. O fallback do servidor tem as mesmas caixas, com o mapa vazio;
    - **pendente dos revisores, para decidir:** a linha 1 afirma "de avião" mesmo quando a rota aérea é de confiança baixa (o roteiro diz "conexão a confirmar"), e para Urubici o km é até a cidade, embora o voo vá até Floripa. Vale usar a confiança da rota na frase.
  - **/planejar sem "travada" no 1º acesso:** o `PlanFallback` ganhou skeleton com a forma dos cartões (H1 e texto ficam, pelo SEO). A home pré-carrega `/planejar` em idle e o índice de origens no foco do texto. O botão mostra spinner ("Lendo…"/"Abrindo…"), e o link em espanhol usava `LinkPending` (removido em 27/12, sem uso).
  - **Tour no celular:** no passo "Trocar ou editar", o menu da parada (camada acima do escurecido) passava por cima da coruja. Agora o tour mede e limita a altura do menu até a cabeça da coruja (o menu rola por dentro), e devolve o `max-height` ao fechar.
- **Revisores sobre o resultado:** `ux-critic` (aplicado: dica do Personalizar abaixo do botão, atalhos de baratear como chips com ícone de alerta, chance de chuva escondida no dia só de chegada, nota "Horário estimado, não é passagem."; recusado: menos etiquetas e sem brilho, que foram pedidos do tech lead). `travel-critic` (aplicado: voo/ônibus "Me recomende" com saída entre 5h e 8h conforme o porta a porta, serra à noite pelo pôr do sol e geada só de junho a agosto, texto de trânsito só em data movimentada: temporada, feriado, saída sex/sáb, volta no domingo). **Perguntas em aberto para o tech lead:** o porta a porta do voo inclui o tempo de aeroporto?; chegada depois da meia-noite deveria somar uma diária?; oferecer ônibus noturno como opção?

### 07/12/2026 (4): tour em spotlight com a coruja e coluna esquerda com reservas (local, sem deploy)

- **Pedido do tech lead:** o tour de 3 cartões ficou "muito ruim". Ele virou um spotlight: a página escurece e uma luz passa por cada parte, enquanto a coruja fala num balão. A ordem foi fixada pelo tech lead:
  1. Personalizar;
  2. cartão-resumo da viagem (o da coluna esquerda; no celular, o do topo), não a seção "Resumo" do fim;
  3. mapa;
  4. 1ª parada do Dia 1;
  5. Trocar;
  6. Editar, com o menu aberto;
  7. "Reservar sua viagem", com anel laranja, selo "Etapa final" e CTA laranja "Ver o que reservar".
- **Como funciona:** `RoteiroTour.tsx` marca os alvos com `data-tour` e abre o menu da parada pelo evento `planejai:tour-menu`. O botão "? Ajuda", ao lado de Personalizar, reabre o tour. O tour conta como visto assim que abre. O texto do passo final cita só o que o roteiro tem a reservar (`bookBody`), e a linha do parceiro só aparece com parceiro.
- **Desktop ≥ 1280 px (pedido do tech lead):**
  - a coluna esquerda tem só o cartão da viagem e o checklist "Reservar sua viagem";
  - a barra de dias e os atalhos Resumo e Orçamento saíram dela;
  - os chips de dia voltaram para cima do mapa, no formato curto "Dia N", com a data no `title`.
  - Abaixo de 1280 px nada mudou: a barra de dias continua, e o "Reservar" fica na coluna do roteiro.
- **Bugs achados nos prints do tour, que valiam fora dele também:**
  - `.enter` com `animation-fill-mode: both` deixava um `transform` residual no cartão do dia, e o `perspective` fixo no `.flip` criava um bloco de contenção. Os dois prendiam o menu "Editar" (`position: fixed`), que abria deslocado e, no desktop, por baixo do mapa. Agora é `backwards`, e o `perspective` só vale durante a virada.
  - O menu que não cabe nem abaixo nem acima abre do lado com mais espaço, com altura limitada, e nunca cobre o próprio botão.
- **Revisão do resultado (nova regra, ver CLAUDE.md):** o `ux-critic` e o `product-critic` revisaram os prints dos 7 passos em 390, 1280 e 1440 px. O que foi aplicado:
  - CTA laranja (a especificidade perdia para o botão primário);
  - coruja sobre o balão no celular (antes era cortada);
  - balão à direita dos alvos da coluna esquerda;
  - textos mais curtos e honestos ("a confirmar" explicado, trocas manuais somem ao personalizar);
  - "Baixar PDF" sem quebra de linha.
- **Segunda rodada (mesmo dia, pedidos do tech lead):**
  - **Tour:** 5 passos no celular e 6 no desktop (ele aprovou as duas sugestões dos revisores).
    - Trocar e Editar viraram um passo só, "Trocar ou editar", e o mapa saiu no celular.
    - No passo do mapa, o 1º pin pisca em laranja (`TOUR_PIN_EVENT`) e pode ser clicado dentro da luz, porque o bloqueio tem um recorte com `clip-path`.
    - O passo da parada tem 30 px a mais de luz embaixo, e o balão do menu fica à esquerda.
    - Ao terminar, a tela volta ao topo. O CTA final no celular é "Entendi, vamos lá".
  - **Desktop:** o cartão da viagem ganhou o link "Ver como distribuímos o custo" (âncora `#orcamento`).
  - **Reservar sua viagem:** compacto e destacado (fundo e borda laranja-claros, barra laranja). "Falta reservar" ficou só para leitor de tela, e o cartão cabe na coluna esquerda sem rolagem.
  - **"Por período" saiu:** o roteiro tem sempre horários; links antigos com `horarios=periodos` abrem com horários. Personalizar ficou à esquerda e Ajuda à direita.
  - **Bolinha do Personalizar:** fica até o 1º toque, mesmo quando o quiz já respondeu algo.
  - **Personalizar:**
    - o orçamento cabe numa linha ([−][R$][+][Aplicar]) e já vinha preenchido com o `orcamento` do formulário;
    - o subtítulo diz que tudo é opcional;
    - "Boteco e frutos do mar raiz" virou "Boteco e frutos do mar".
  - **Chips do mapa:** uma linha só, menores (34 px), com setas ‹ › quando não cabem. Saiu a quebra de linha no mouse.
  - **Bug: "Deixar livre", "Guardar nas ideias" e "Mover" recarregavam a página.**
    - Causa: o menu fechava no `onClickCapture`. O React aplica essa atualização antes da fase de bolha, o link saía do DOM antes do `preventDefault` do `StateLink`, e o navegador seguia o link.
    - Correção: agora fecha no `onClick`, e as paradas afetadas fazem fade (`vt-edit`).
  - **Pin e "Se chover":** o pin com popup aberto pisca (`tripPinOpen`). Trocar o "Se chover" faz a linha piscar e apagar devagar (`.rainFlash`).
- **Revisão do `ux-critic` na 2ª rodada (aplicada):**
  - **Passo da parada:** a luz vai até a linha de tempo seguinte, sem entrar na próxima parada, e o balão fica à direita, sobre o mapa.
  - **Linha entre paradas:** dividida em partes (`.leg`), com "·" só entre elas e espaço inquebrável em "min" e "km".
  - **Chips do mapa:** "Todos" selecionado fica azul; o rótulo é sempre curto ("Dia N"), com a data no `title`; as setas têm `aria-controls`.
  - **Textos:** "0 de 1 pronto" no singular.
  - **Botões de reserva:** 44 px no celular.
  - **Orçamento no iPhone SE:** "Aplicar" vai para baixo do campo.
- **Verificação:** 711 testes, `qa:journey` 72/72 e `qa:layout` 341/341.
- **Pendências:** nenhuma desta rodada.
- **Tema escuro:** conferido nos prints (`.cache/tour/dark-*`).

### 07/12/2026 (3): revisão do PDF por agentes e 11 personas (nada implementado ainda)

- **Material:** 11 PDFs gerados do site em produção com "Baixar PDF" (10 personas de `eval:trips`, mais o caso da entrevista), em `.cache/pdf-review/` com `casos.json`. Revisaram o `ux-critic`, o `product-critic`, o `travel-critic` e um agente que fez as 11 personas avaliarem o próprio PDF (de 0 a 10).
- **Nota das personas:** média 4,0/10 (de 2 a 5). As notas mais baixas foram a do cadeirante (p18) e a do aposentado sem carro (p36).
- **O que agradou:**
  - "saia de casa até HH:MM" com o tempo porta a porta;
  - avisos locais específicos: SC-401, TPA, gelo no Corvo Branco, mar frio, sol forte com bebê;
  - checklist por perfil: gestante, cadeirinha, eSIM;
  - veredito honesto quando o orçamento estoura.
- **Problemas que se repetem:**
  1. **O pedido central some sem aviso (9 de 11):** mergulho, Unipraias e calçadão, Morro da Igreja e geada, acessibilidade, norte da ilha e música, e o motivo do destino e das datas no "Me recomende" e no feriadão.
  2. **Orçamento:**
     - o veredito "cabe" usa o ponto central e ignora o teto da faixa (p03: total de 10.280 a 13.430 com orçamento de 12.000, e o PDF diz "cabe");
     - item "a confirmar" entra como R$ 0 em Passeios (Beto Carrero, mergulho).
  3. **Perfil sem carro recebe carro alugado (p36, p48):** no orçamento, no checklist e no trecho de volta. Há também vinícola seguida de jantar a 18–35 km, de carro.
  4. **Acessibilidade:**
     - `affinity.ts` só barra `wheelchair === false`, e a Praia do Moçambique entrou para o cadeirante;
     - o PDF não diz nada sobre acesso.
  5. **Plano B de chuva:**
     - fica longe da base (museu no Centro para um dia em Jurerê);
     - há "coberto" que é ao ar livre (Museu Arqueológico do Costão).
  6. **Problemas do PDF:**
     - bloco cinza vazio no fim da última página;
     - quebras de página ruins (cabeçalho do dia sozinho, "Se chover" separado do dia);
     - um QR por dia, sempre com a mesma frase;
     - dica de estação repetida em todo dia, e aviso do Corvo Branco duplicado na mesma parada;
     - o caso p00 saiu sem QR no fim.
  7. **Títulos de dia e qualidade:**
     - título de dia com nome de restaurante;
     - "do passeio da manhã" em dia sem manhã;
     - jantar no "Top Burguer… Delivery";
     - "assento de elevação" para bebê de 8 meses;
     - Saquinho (Costa da Lagoa) com "~15 min", sem dizer que só se chega de barco ou trilha;
     - horário checado só no início do slot.
  8. **Época:**
     - feriadão que não aparece no PDF (Corpus Christi, Tiradentes, 15/11);
     - "pediu sol" em mês chuvoso sem aviso;
     - geada com saída às 09:15;
     - volta de 20 h saindo às 14:45.
- **Ordem do PDF proposta pelo UX:** capa, "Antes de ir" com os avisos de época, chegada e reserva, dias, orçamento, telefones úteis, rodapé com o QR. O produto pede, na capa, uma linha por dia, a origem e um QR.
- **Decisão do tech lead (07/12/2026, "sim, pode seguir"):**
  - pedido que o catálogo não tem: dizer com honestidade no PDF (trocar de versão automaticamente fica para depois);
  - preço sem fonte: "Cabe se o que está a confirmar (X) ficar abaixo de R$ N";
  - fazer bugs, acabamento e capa numa entrega só, medir com as mesmas personas e só depois a curadoria.
- **Feito (local, sem deploy):**
  - **Orçamento:**
    - `budgetFit` (engine) decide pelo teto da faixa (`fits`, `maybe` com "no cenário mais caro passa R$ X", `over`), na tela, no PDF e no orçamento do Personalizar;
    - `itineraryCosts.unpriced` lista pelo nome o que ficou fora da soma, e "Passeios" a R$ 0 com itens sem preço vira "a confirmar";
    - o checklist ganhou "Ver ingresso… de: Beto Carrero…".
  - **Motor:**
    - título do dia nunca é restaurante ou bar;
    - "do passeio da manhã" só depois de uma manhã ("da hospedagem" quando é a 1ª parada);
    - dica repetida igual em vários dias aparece só no primeiro;
    - notas curadas da mesma parada viram uma linha só, e a nota antiga da mesma estrada sai;
    - parada termina no horário de fechamento (ou é marcada como fechada se sobra menos de 45 min);
    - nota de travessia em praia só de barco ou trilha;
    - "quem dirige não bebe" em degustação com carro;
    - cadeira de rodas: sem praia de surfe nem `rough`, com o aviso `mobility` no topo;
    - ônibus para cidade só de carro sem resposta de locomoção: aviso `busNeedsCar`;
    - `quality.ts` barra cozinha só de entrega.
  - **PDF (`PrintView`):**
    - capa com "Sua viagem" (`brief.ts`: por que o destino, feriado no período, pedido de sol), "O que você pediu" (✓ dias / ✗ não entrou, música ao vivo dita com honestidade), "Dia a dia" e QR do app;
    - depois, "Antes de ir" com avisos e checklist;
    - QR pequeno da rota ao lado do título do dia;
    - sem chance histórica de chuva por dia e sem repetir a saída de casa;
    - motivo genérico impresso uma vez;
    - dia sem quebra no meio;
    - número de página (`@page @bottom-right`);
    - QR no rodapé sempre (link longo se não houver curto).
  - **Bloco cinza:** era o fundo do `<html>` aparecendo depois do conteúdo, mais a transição de cor do `.shell`. Agora fica branco na impressão.
  - **Cadeirinha pela idade:** bebê-conforto, cadeirinha ou assento de elevação. "Parada a cada 2 h" para gestante só com trecho de estrada de 2 h ou mais.
  - **Testes:** `src/prototype/pdf-review.test.ts` (15). PDFs novos em `.cache/pdf-review/v2/`.
- **Próxima etapa (curadoria):**
  - mergulho e barco em Bombinhas;
  - âncoras de BC (Unipraias, Cristo Luz, calçadão);
  - Morro da Igreja/Avencal e saída cedo para geada;
  - acessibilidade das praias principais;
  - plano B coberto de verdade e perto da base;
  - avisos de feriadão e de mês chuvoso;
  - checklist de documentos para quem vem de carro do exterior;
  - "Me recomende" e versões que cubram o pedido.

### 07/12/2026 (2): correções da entrevista com usuário novo (local, sem deploy)

**Plano aprovado:** `~/.claude/plans/consultes-os-meus-agentes-logical-planet-of-44bb4c25-47d0-40e2-85ca-b2e778427842.md` (fora do repo; o resumo das etapas está abaixo). Foi feito com `product-critic`, `ux-critic`, `travel-critic` e `revenue-strategist`.

**A entrevista:**
- **O texto da home:** "Ano que vem, quero ir pra uma cidade de sc que tenha as melhores praias. planejo ir com minha namorada gravida no primeiro semestre do ano que vem. precisa ser em feriado prolongado e de preferencia dias ensolarados."
- **O que o sistema entendeu:** só "namorada", que virou 2 adultos.
- **Outras queixas:** caixa de datas confusa, roteiro com informação demais, "Desfazer" sem confirmação, Personalizar sem orçamento e sem café ou vinícola, popup do mapa atrás da casinha e o botão "Montar roteiro" cortado no iPhone.

**Decisões do tech lead (07/12/2026):**
- **Gestante:** vira a flag `gest=1` na URL, com chip removível.
  - É dado sensível pela LGPD: nunca vai para o D1, para `/api/evento` nem para o link curto. Com ela, o PDF usa o link longo.
- **Datas:** modelo "janela + feriadão".
- **Desfazer:** pede confirmação num popup.
- **Dias 2+ recolhidos:** só no celular.
- **Reservas:** o "Antes de ir" vira um checklist "Reservar sua viagem".
  - A seção fixa de compras foi recusada pelos três revisores: hoje quase nenhum link paga comissão, e ela piora a queixa de "informação demais".
  - Reabrir quando a Awin ou a Booking aprovarem.

**Feito (etapas 0 a 7 e parte da 8):**
- **0. Polimento:**
  - "Montar roteiro" vira "Montar" abaixo de 439 px, com o `aria-label` completo. O corte vinha do `SavedLink`, que só aparece com algo salvo.
  - O `qa:layout` ganhou telas `salvo-*` com uma viagem gravada no `localStorage` (66 de 66). Antes, o bug aparecia em 3 aparelhos.
  - O metadado dos guias virou uma lista com ícones: relógio, calendário com `<time>` e user-check para "revisado por". O ícone `user-check` entrou no sprite.
  - O link "Conte sua viagem" do rodapé leva a `/#conte`, só em pt.
- **1. Mapa:**
  - O popup ganhou `z-index:5`, acima dos pins.
  - No desktop (`followScroll`), os chips de dia do mapa saíram; fica só "Ver todos os dias", porque a lista de dias já está à esquerda.
- **2. Desfazer:** novo componente `_ui/ConfirmDialog.tsx`, com `<dialog>` nativo. É uma folha de baixo no celular e uma caixa no centro a partir de 720 px. O foco começa em "Manter".
  - O "Desfazer" do fim dos dias saiu; ficam o da barra e o do aviso.
  - O diálogo fica no nível do `ItineraryView` para não sumir com o aviso.
- **3. "Conte sua viagem"** (`understand.ts`):
  - **Período:** semestre, trimestre, verão e inverno viram `meses`. "Trimestre" sozinho fica em "Não consegui usar".
  - **Pedido de recomendação:** "uma cidade de SC", "qualquer cidade" e "algum lugar" levam a `destino=auto`.
  - **Feriadão:** vira `feriado`.
  - **Sol:** "ensolarado" vira `sol`.
  - **Gravidez:** "grávida" e "gestante" viram `gest`.
  - **Praia genérica:** "melhores praias" vira só praia, com o chip "o quiz pergunta qual".
  - **O que não usamos:** o cartão "Entendi" ganhou a linha "Não consegui usar: …" (`unused`) para "melhores praias", trimestre, cruzeiro, all inclusive e neve.
  - **Persona:** o texto do entrevistado virou a persona `casal-gestante` (estilo `entrevista`) no fixture. `eval:personas` dá 190 de 190.
- **4. Estado:** `meses` (lista), `feriado`, `sol`, `gest` e `inclui`, em `params.ts`, `trip.ts` e `query.ts`, com os testes de paridade.
- **5. Datas** (`dates.ts`):
  - `candidatePeriods` devolve até 3 períodos.
  - Com feriadão, entram os feriadões dentro da janela, nos próximos 400 dias.
  - Sem feriadão, entra o melhor trecho de cada mês.
  - **Sol:** `sol` dobra o peso da chuva histórica, e o texto diz que é histórico, não previsão.
  - **Clima:** o resumo mensal de chuva, mar e máxima de cada destino foi para o manifesto (`RUNTIME_CLIMATE`, gerado por `data:runtime`).
  - **2027 conferido:** Carnaval 06/02 (4 dias), Sexta-feira Santa 26/03 (3) e Corpus Christi 27/05 (4, com 1 dia de ponte). Não há feriadão de Tiradentes.
- **6. Caixa de datas** (`Planner.tsx` `WhenCard`):
  - chips de mês com escolha múltipla e os atalhos 1º/2º semestre, verão e inverno;
  - "Só em feriadão" e "Prefiro menos chuva";
  - sugestões em cartões de rádio, com chuva, mar e o selo de pico. A primeira já vem aplicada;
  - "+1 dia de folga";
  - "Escolher datas exatas" (`#datas`);
  - o chip "🤰 Gestante".
- **7. Gestante no motor:**
  - usa as mesmas regras de criança pequena para praia e acesso;
  - sem trilha, sem estrada de terra, nada com esforço acima de 0,6 ("passeio puxado") e com pausa no sol forte;
  - sem degustação automática e sem balada;
  - "Me recomende" leva a Bombinhas;
  - uma linha no checklist ("confirme com seu médico"), sem nenhuma alegação médica;
  - a página `/privacidade` ganhou a frase sobre a marca "Gestante".
  - Os testes ficam em `experiences.test.ts`.
- **8. Personalizar → "Incluir":**
  - os chips Café colonial, Cervejaria e Vinícola entram em `tuneQuiz`, com o contexto `includes` vindo de `includeOptions(t)` em `engine.ts`;
  - o chip marcado põe um do tipo numa tarde, inclusive onde o motor não ofereceria sozinho (café no litoral, vinícola fora da serra);
  - degustação nunca entra com criança ou gestante.
  - **Mudança no critério aprovado:** o plano dizia "só com 3 ou mais curados". Contando, quase nada passaria: cervejaria com visita existe em Floripa (5), Blumenau (3) e Garopaba (1), café colonial em BC, Blumenau e Floripa (1–2) e vinícola em Blumenau e Urubici (1). Como o chip põe só um por viagem, o critério ficou "pelo menos 1 curado". **Confirmar com o tech lead.**

**Feito em seguida, na mesma sessão (etapas 8 a 10):**
- **8. "Quanto gastar" no Personalizar:**
  - campo R$ com −/+ 500 e "Aplicar orçamento" (mantém a versão);
  - veredito na hora, com o total do roteiro na tela contra o valor digitado: cabe, apertado até 15% ou "não fecha: faltam R$ X";
  - "Tirar o orçamento";
  - no aviso de "acima do orçamento" do bloco Orçamento, "Alterar orçamento" abre o painel já no campo;
  - o painel ficou em 3 blocos com `h3`: "Quanto gastar", "Ritmo e gosto" e "Incluir" (`TuneBlock`). O título da pergunta virou "Uma tarde com…", para não repetir "Incluir".
- **9. Roteiro mais leve no celular (abaixo de 760 px; desktop e impressão sem mudança):**
  - **Dias:** os dias 2 em diante começam com uma prévia ("Ver o dia", com as 3 primeiras paradas). "Abrir todos os dias" fica guardado no `sessionStorage` (`planejai:dias-abertos`).
    - Qualquer link `#dia-N` ou `#parada-N-…` (barra de dias, "Ver no roteiro" do mapa, hash ao abrir) abre o dia antes de rolar (`flushSync`).
    - É só uma classe de CSS (`dayCollapsed`, em `@media screen`), então o PDF sai completo.
  - **Resumo e Orçamento:** começam fechados, com uma linha de síntese (`SectionPeek`), e o link da barra os abre.
  - **Tour:** `roteiro/RoteiroTour.tsx`, com 3 cartões, "Pular" e "Passo N de 3".
    - Abre 1,5 s depois do roteiro, só no primeiro do aparelho e só se a pessoa ainda não rolou.
    - Grava `planejai:tour-roteiro` e marca o balão da coruja como visto. O balão agora espera o tour.
    - Reabre por "Como usar esta tela", ao lado de Personalizar.
    - O `qa:layout` marca o tour como visto.
  - **Aceite que não passou:** "Dia 1 com 2 paradas na primeira tela de 390×844". O `ux-critic` propôs um corte (abaixo), que depende de decisão.
  - **Plano B de chuva:** não virou acordeão, porque já é uma linha por dia.
- **10. "Reservar sua viagem"** (`BookChecklist`):
  - um item por coisa a reservar: hospedagem, passagem, carro e eSIM;
  - "Falta reservar" ou "Já tenho". O status fica no `localStorage` (`planejai:reservado:v1`, por destino, data e dias), nunca na URL;
  - "Já tenho reserva" (`hosp`, `chega`) aparece como "Você informou a reserva";
  - até 2 botões, os mesmos dos blocos, com ★ no parceiro;
  - a linha "Reserve pelos links…" só aparece com parceiro;
  - no evento `reserva`, o detalhe ganha o sufixo `-lista` (ex.: `hospedagem-booking-sem-lista`), já aceito pelo regex de `/api/evento`;
  - "Antes de ir" ficou só com os lembretes; o PDF não muda.
- **Testes e QA:**
  - fechamento: 696 testes, typecheck, `data:validate`, `eval:personas` com 190 de 190 e `qa:journey` com 72 de 72;
  - `quiz.test.ts` cobre o "Incluir";
  - `journey.mjs` ganhou passos: caixa de datas com feriadão, texto da entrevista, tour, dias recolhidos e Dia 3 pela barra, Resumo e Orçamento fechados, Desfazer com confirmação e orçamento no Personalizar.

**Revisão do `ux-critic` (07/12/2026):**
- **Aplicado:**
  - no celular, "Valores de exemplo" virou uma linha pequena sob o preço, no lugar da faixa do topo (desktop e PDF sem mudança);
  - a prévia do dia recolhido ficou em no máximo 2 linhas;
  - o "Incluir" repetido já tinha sido resolvido;
  - o balão da coruja espera o tour.
- **Bug achado na QA:** o `ConfirmDialog` (etapa 2), posto entre `.tripLayout` e `.bottomBar`, quebrou o seletor `.tripLayout + .bottomBar`, e a barra de PDF ocupava a largura toda no desktop. Os seletores viraram `~`.
- **Para decidir (o aceite "Dia 1 com 2 paradas na primeira tela de 390×844" depende disso):**
  1. O cartão do topo, de ~440 px, cai para ~160 px: "Salvar" vira ícone de 44 px no canto do título, a meta fica em 1 linha (sem "Conforto"), preço e "por pessoa" ficam na mesma linha, e "Por que essas datas?" vira um ⓘ.
  2. "Com horários / Por período" vai para dentro do Personalizar, junto com "Como usar esta tela", e o h2 "Dia a dia" fica `sr-only` no celular. Os controles ficam numa linha só: `[Lista|Mapa] … [Personalizar]`.
  3. A barra fixa cai para ~64 px: "Compartilhar" vira ícone, e a dica "Para o PDF: escolha Salvar como PDF" só aparece depois do toque.
  4. Outros pontos menores:
     - "Rota do dia" e "Adicionar" juntos numa linha de 2 botões;
     - "Se chover" fechado em 1 linha;
     - DayNav com chips de 1 linha;
     - desligar o indicador do Next nos prints da QA.

**Revisão do `travel-critic` (gestante e datas):**
- **Aplicado:**
  - a pausa no sol forte (praia às 8h e às 15h30, com a dica das 10h às 15h) agora vale também para gestante. Era um bug: só olhava criança pequena;
  - com gestante, o pico (Carnaval, Semana Santa, Réveillon) pesa o dobro nas sugestões de feriadão;
  - Carnaval e Corpus Christi mostram "ponto facultativo: confira a folga no trabalho";
  - com gestante e carro, o checklist pede uma parada a cada 2 h na estrada.
- **Pendente (decisão ou curadoria):**
  1. Aviso de verão para gestante (calor, hidratação, repelente para dengue e zika), com fonte do Ministério da Saúde: entra em `notices.ts` ou no motor?
  2. A base alterna entre Mariscal e Zimbros num roteiro de 4 dias em Bombinhas. Com gestante, preferir uma região só (`allowed` em `engine.ts`).
  3. Conferir `access` e `effort` dos mirantes de Bombinhas (Eco 360, José Estêvão Filho) para gestante.
  4. Linha com o pronto atendimento mais próximo (CNES ou prefeitura), só com fonte.
  5. Dica "praia para caminhar" a partir de 22 °C para gestante e criança (hoje, abaixo de 20 °C).

**Marketing:**
- prompts para testar os vídeos no NotebookLM em `docs/marketing/notebooklm-videos.md`: o vídeo fixado, com voz feminina, e o anúncio para Instagram e YouTube;
- o vídeo 01 narrado está em `.cache/video/out/video-01.mp4`.

### 06/12/2026 (15): baladas, vinícolas e pendências de dados (local, sem deploy)

Pedido do tech lead: ligar baladas, vinícolas e cafés; tirar o par Bombinhas + Urubici; cor nova no PDF; e resolver sozinho as pendências de dados e curadoria. Daqui em diante, o que faltar é ajustado pelo que chegar do feedback e dos reportes de erro dos usuários.

**Decisões do tech lead:**
- Foto com rosto no slide de Floripa: era cache, ignorar.
- O par Bombinhas + Urubici saiu de `combo-pairs.ts`: são dois lugares só de carro a ~4h30 um do outro, e a mudança come um dia inteiro. Pomerode não precisa de par, porque já faz parte da viagem de Blumenau (região própria).
- Atração fechada da entrevista: não foi anotada, então a pendência foi encerrada.

**Baladas e vinícolas** (`experiences.json`, schema `Experience` com `type` `nightclub` e `winery`, `fsq_id` e `months`):
- **Curadoria do `travel-critic`, com páginas lidas em 06/12/2026:**
  - Floripa: P12, Posh, Safari Beach e Terraza (Jurerê, só no verão, por `months`) e Jivago (Centro, o ano todo);
  - BC: Green Valley (dez a fev);
  - Garopaba: Pico da Tribo (verão);
  - Blumenau: Rivage, Ahoy!, Factory e Obs Bar, mais a Vinícola Casa Pavesi (visita no fim de semana, com reserva);
  - Urubici: Vinícola Thera (Bom Retiro, ~18 km).
- **Fora da lista:**
  - o Warung fechou em 06/06/2026;
  - as "wineries" do Overture em Floripa e em Urubici são lojas;
  - Bora Bora (Bombinhas) e Shed (BC) têm fonte fraca;
  - Urubici segue sem café colonial confirmado.
- **Motor (`engine.ts`):**
  - **Balada:** só para quem marcou "Balada". Entra uma por viagem, à noite, na véspera do último dia em qualquer ritmo (`partyNight`), ou numa das noites do ritmo intenso. Na temporada, a casa de temporada vem primeiro, até 30 km da hospedagem. O preço é "Entrada: confira valor e agenda" (conta em "a confirmar"). Sem "Balada", nenhuma casa noturna aparece, nem no "Trocar".
  - **Vinícola:** papel `winery`, à tarde. Faz parte de uma degustação por viagem para grupo só de adultos: a vinícola vem primeiro na serra e em lua de mel ou pedido de casamento, e a cervejaria vem primeiro no resto.
  - **Idade mínima:** a nota não afirma 18+ sem fonte; diz para conferir idade, agenda e ingresso.
  - **Casas só no Foursquare:** entram no runtime pelo `fsq_id` (`runtime.ts`), com a região do bairro mais perto; a vinícola sai da lista "só busca".

**Pendências de dados e curadoria resolvidas:**
- **Urubici com base rural:** os jantares vazios ganharam um terceiro raio, de 15 km (o centro fica a ~12 km).
- **Urubici sem carro:** o roteiro abre com um aviso de como funciona (ficar no centro, agência ou motorista local) (`warnings.noCar`, pt e es).
- **Spitzkopf:** horário de fim de semana (`HOURS_OVERRIDES` em `runtime.ts`, NSC); o motor não o põe mais em dia útil.
- **"Segundo o OSM":** saiu das 109 frases dos rascunhos. Fato de horário ou acesso virou "(a confirmar)".
- **Foto do Rio do Rastro:** Unsplash (Mateus Campos Felipe).
- **Fotos que seguem sem foto:** Quatro Ilhas (resultados genéricos) e Corvo Branco (a foto não mostra o corte com certeza).
- **Temperatura do mar de Garopaba:** já estava completa (60/60 meses).
- **Corvo Branco:** é clássico de propósito (uma vez por viagem, de manhã) e já tem os avisos de estrada e de gelo.
- **"Me recomende" (p48):** estoura 3,5% e cai em "apertado", com a saída mais barata. Corrigir de verdade exigiria baixar os dados de todos os destinos no celular, então fica aceito.
- **PDF:** a cor antiga `#0b6e74` virou o azul-mar `#0b6fa4`.
- **Testes:** `experiences.test.ts` ganhou baladas, vinícolas, base rural, aviso sem carro e Spitzkopf. 680 testes passando.
- **Logística, conferida pelo `travel-critic` em 06/12/2026** (FlightConnections, OSRM e agregadores de ônibus; falta a fonte oficial):
  - **`airport-routes.json`:** rota sem fonte atual vira conexão a confirmar (decisão: nunca prometer voo direto sem fonte).
    - Perderam o direto: CGB, MGF, LDB, IGU, PET, PFB, RIA, URG e GYN.
    - Recife: a rota de 2025/26 não está confirmada para 2026/27 (`low`).
    - Curitiba: só no verão (`low`).
    - EZE: sazonal.
    - COR e ROS: `medium`.
    - CNF: só para FLN.
    - LAJ e JOI: diretos para FLN (o motor ignora, por distância).
  - **Rio do Rastro:** o OSRM dá 83 min (mantidos 95). A dica agora diz para chegar entre 9h e 14h e avisa de gelo no inverno.
  - **Combo Garopaba–Urubici:** continua pela BR-282. A SC-390 só faria sentido como opção de paisagem; fica para o feedback.
  - **Ônibus:**
    - Floripa–BC: ~21–28 por dia;
    - Floripa–Blumenau: ~16;
    - BC–Blumenau: ~13–17;
    - Floripa–Garopaba: ~3;
    - Bombinhas: só com baldeação em Itapema.
    - Nenhum `needsCar` mudou.
  - **Bairro → região de Floripa:** nenhum erro claro.
  - **Próximo passo possível:** checar as rotas por trimestre com a ANAC (VRA/HOTRAN), no lugar de agregador.
- **Deploy:** commit `6f4cb9c`, versão `b845c3a7`, `seo:snapshot` rodado.
- **Segundo deploy (07/12/2026):** commit `69dc953`, versão `b06a9b17`, `seo:snapshot` rodado sem mudança no registro.
  - **Bug achado na gravação do vídeo:** o "Conte sua viagem" não contava "as crianças de 5 e 8 anos" (idades sem número na frente). Corrigido em `understand.ts`, com teste; as personas seguem em 184 de 184.
  - **Parada no celular:** a barra de ações não cobre mais o texto, que agora fica alinhado. O cabeçalho do app e as barras fixas são sólidos, não translúcidos.
  - **Checagens:** 681 testes, typecheck, `data:validate` e `qa:layout` (275 de 275, sem nenhum problema).
- **Vídeo 01 (local, fora do git):** narrado por um pai, com voz Piper (cadu, CC0), a mãozinha nos toques e o quiz com seleções de verdade. Roteiro em `docs/marketing/video-01-familia-floripa.md`, gerado por `.cache/video/rec.mjs`.

### 06/12/2026 (14): logo novo

Pedido do tech lead: rever o logo (primeira inspiração: GTA VI, letras preenchidas com paisagem). Cinco rodadas, todas guardadas em `docs/marca/`:
- v1 (desenho, contorno grosso, sol e onda) e v2 (horizonte ocre dentro das letras, selo de paisagem): descartadas por parecerem infantis e amadoras;
- v3 e v4: 6 direções sóbrias de UX e marketing (Fio, Ponto de chegada, Guia local, Rumo, Itinerário, Dia a dia);
- v5: mapa de SC (7 a 7f, com pin ou avião). O avião foi desaconselhado: o produto promete que ônibus e carro valem tanto quanto voo.

**Escolhida: 7d, com a rota tracejada** (pedido do tech lead). Mapa de SC (contorno do IBGE simplificado por Douglas-Peucker, de 374 para 191 pontos, cantos arredondados) em azul-mar, ilha à parte, rota tracejada do oeste a Florianópolis e pin laranja próprio sobre a rota; "Roteiro" em Sora 600 e "SC" em Sora 700, desenhadas como path (sem fonte nova no site).
- `Logo` em `src/app/(pt)/(app)/_ui/Logo.tsx`: header (26 px, sem a rota), footer e capa do PDF (com a rota); a rota e a borda do pin usam `--surface`, então funcionam no tema escuro.
- Favicon e `apple-icon.png`: só o pin no quadrado azul (o mapa vira mancha a 16 px). `public/og.png` refeito (fundo claro, logo, mesmo texto). Foto de perfil das redes: `docs/marca/perfil-1080.png`.
- `node scripts/brand-assets.mjs` regera essas imagens a partir do `Logo.tsx`.
- Checagens: 675 testes, typecheck e `qa:layout` 275/275. Commit `0390964` (branch `feat/espanhol-imprescindiveis-previa`), publicado na versão `eec6f9c9` do Worker, `seo:snapshot` rodado.

### 06/12/2026 (13): menu da parada, rodapé, botões dos guias, ilha no mapa e fotos da prévia

Pedidos do tech lead na noite de 06/12/2026. Publicado na versão `ced40d78` do Worker, com a migração `0006` aplicada no D1 remoto e `seo:snapshot` rodado; commit `0390964`.

- **Menu "Editar" da parada** (`StopMenu` em `ItineraryView.tsx`, aprovado com as 3 recomendações):
  - virou `<dialog>` modal na camada de cima: folha que sobe de baixo no celular (< 720 px) e menu ao lado do botão no desktop, abrindo para cima quando falta espaço; fecha com Esc, ✕, clique fora ou rolagem;
  - painéis: principal ("Ver e ir", "Mudar no roteiro", "Avisar um problema"), "Mover" (destinos agrupados por dia, "troca com X" ou "horário livre") e "Avisar um problema" (4 motivos: fechou de vez, fechado no horário, endereço ou mapa, outra informação; sem texto livre), com "Obrigado" visível e "Trocar por outra opção" quando fechou;
  - antes, o aviso era enviado mas o agradecimento nunca aparecia, e os submenus herdavam o estilo de pílula do botão;
  - `place_reports` aceita `hours` e `location` (migração `0006`, que recria a tabela com as mesmas linhas); `npm run metrics` mostra os 4 motivos.
- **Rodapé novo** (`SiteFooter`, igual no app e nos guias): marca, frase ("Roteiro personalizado…"; sem "pronto" e sem "feito em Florianópolis", pedido do tech lead), redes, "Guias por cidade" com nomes completos, "Planeje" e "Roteiro SC"; linha de baixo com o crédito do OSM e o ©. O espanhol tinha um texto de licença colado no "© OpenStreetMap" (corrigido).
- **Sliders no desktop:** só cards inteiros (4 por vez em `/destinos` e na home, 2 no guia, por container query) e a seta avança uma página; no toque continua a ponta do próximo card. Cards dizem só "5 min" (o resto para leitor de tela).
- **"Este guia ajudou?"** no fim dos guias e das páginas de lugar (`GuideActions`): gostei / não gostei (um dos dois, guardado no aparelho e mostrado de novo na volta), salvar (só no aparelho; lista em "Minhas viagens", seção "Guias salvos") e compartilhar (copiar link ou WhatsApp). Contagem anônima por página e dia em `guide_votes` (D1, `/api/guia`, 24 meses); salvar nunca sai do aparelho.
- **Botão "Minhas viagens" no cabeçalho** também nos guias e na home, contando viagens e guias salvos (`SavedLink`).
- **Mapa de SC da prévia:** a malha do IBGE fundia a Ilha de Santa Catarina com o continente; a ilha foi recortada e desenhada à parte (`ISLAND_PATH`), e o pin de Floripa vai para ela (`PIN_AT`).
- **Prévia do `/planejar`:** não é mais fixa na tela (batia no rodapé); fica ao lado do card "Para onde?", com o mesmo topo e a mesma altura.
- **Fotos da prévia:** Ponte Hercílio Luz com foto vertical própria da prévia (`preview-photos.ts`, Commons CC BY-SA 4.0, em `/fotos/previa`, creditada em `/creditos`); Garopaba abre com a Praia do Rosa (nova foto do lugar, `data/garopaba/photo-overrides.json`), depois Silveira e Barra.
- **Período no roteiro:** "Manhã", "Almoço", "Atardecer" nunca quebram no meio (coluna de 64 px, 13 px).
- **"Montando" sem piscar:** a página tinha `<Suspense>` sem fallback (o `useSearchParams` só lê a URL no cliente), então por ~1 s apareciam só o cabeçalho e o rodapé. Agora o fallback é `BuildingFallback` (cena 9:5, frase da coruja, barra e 5 passos em cinza, mesmos tamanhos) e o `Planner` faz `router.prefetch` de `/planejar/montando`.
- **Avaliação sempre no fim do roteiro** (tech lead, contra a regra do `product-critic` de só mostrar depois de um sinal de uso): o sinal (`pdf`, `share`, `scroll`) continua indo junto com a nota, e sem sinal vai `null`, o que separa as notas dadas antes de usar o roteiro.
- **"Copiar link":** ícone girando e "Criando o link…" enquanto o link curto é criado (espera até 1,5 s); ao fechar, o foco volta para "Compartilhar" com `preventScroll`. O pulo vinha da caixa de avaliação, que só aparecia no clique (`signalEngaged`) acima da barra; como agora ela sempre está na tela, a posição fica parada (medido: 1800 px antes e depois).
- **Pendente:** o tech lead viu uma foto com rosto no slide de Floripa do `/planejar`, mas as 5 fotos atuais (ponte, Lagoinha do Leste, Mirante da Lagoa, Mole, Canasvieiras) não mostram rosto; perguntar qual era.
- **Logo (só opinião do `ux-critic`, nada feito):** a ideia de letras com paisagem dentro funciona como assinatura grande (hero, OG, redes, vídeos), não na barra nem no favicon; manter o monograma SC; vetor em 3 faixas chapadas (céu, morro verde, mar), sem foto; evitar a paleta roxo-laranja, palmeiras e o desenho de letra do GTA. Perguntas ao tech lead: onde o logo grande aparece; aceita morro e mar no lugar de coqueiro.

### 06/12/2026 (12): bugs do celular e do PDF, revisão de todas as páginas pelos 7 agentes e pelo Lighthouse

Pedido do tech lead: conferir uma lista de bugs anotados antes da repaginada, corrigir os que ainda aconteciam, depois pedir a todos os agentes e ao Lighthouse uma revisão de todas as páginas, aplicar o que trouxessem e publicar.

**Bugs da lista:**
- **PDF sem mapa do dia, e "mapa" que não abre (ainda acontecia):** os links existem no PDF do Chrome, mas o "Salvar como PDF" do iPhone perde os links. Cada dia do PDF agora tem "Mapa do dia: abrir a rota no Google Maps" e um **QR code da rota** (uqr, só coordenadas, carregado quando o navegador está ocioso, de modo que Ctrl+P também traz os QR). `dayRouteUrl` tem coordenadas com 5 casas (QR menor). No dia da chegada a rota parte de onde o celular está, não da hospedagem. A pé, `travelmode=walking`; transporte público não aceita paradas intermediárias no Maps, então os outros modos ficam no padrão.
- **Ícone sozinho numa linha quando o texto quebra (acontecia):** preço "Gratuito…", dicas do dia, deslocamento, título das ofertas, "Volta para casa", fatos da página de lugar, "Ver todos ›" dos sliders. Regra: o texto quebra embaixo de si e o ícone fica na 1ª linha (caixa de 1 linha, `height: 1lh`, `.iconLine`). "Almoço · Restaurante": as partes quebram inteiras, e o "·" de quem começa linha some (`.kindText`).
- **Campo sem as bordas laterais no Chrome do iPhone 12:** não reproduzi no WebKit do Playwright, mas a borda (`--line`, ~1,2:1) era fraca demais. Os campos ganharam `--field-line` (3:1, WCAG 1.4.11), `appearance: none` (o `select` ganhou seta própria), placeholder em `--muted` e anel de foco.
- **Fundo branco no fim dos artigos (acontecia no iOS):** o `html` não tinha cor e o iOS mostrava o canvas branco no "quique" da rolagem. `html` agora tem a cor do fundo (claro e escuro).
- **Fotos da prévia do destino no formulário:** `PREVIEW_PICKS` em `src/prototype/runtime.ts`, com cartões-postais escolhidos olhando cada foto, na ordem dos pontos principais (revista pelo `travel-critic`), sem repetir a mesma foto (Garopaba tinha a mesma foto em dois lugares). Saíram cemitério, forte, museu e fachadas. Teste: toda escolha existe com foto e nenhuma foto se repete.
- **"i" do crédito sobre as bolinhas do slide:** foi para o canto inferior direito. O `qa:layout` ganhou duas checagens: controles sobrepostos dentro da mesma camada (foto, card) e ícone separado do texto.

**Revisores (UX, SEO, produto, viagem, marketing, receita, copywriter) e o que entrou:**
- SEO: `/planejar` (indexável) ganhou H1 e texto no HTML do servidor, em vez de casca vazia; imagens do JSON-LD com URL absoluta (`absoluteUrl`), e o Article das páginas de lugar com `image` e `mainEntityOfPage`.
- Viagem: Natal num sábado ou domingo não gera feriadão (2027 dizia "4 dias a partir de 24/12"); a dica da SC-401 só em dia de passeio no Norte, não na chegada à noite; "Corpus Christi cai entre maio e junho".
- UX: sem barra de rolagem grossa nos chips de dia no toque; "Como funciona" com título numa linha e explicação embaixo; "Ver no mapa" da página de lugar na cor da marca com 44 px; créditos de 11 para 12 px com fundo mais escuro; chips de 44 px; "Algum lugar imperdível" com borda de 3:1; foco visível no "Ver todos"; o gesto da mão no formulário aparece uma vez por aparelho (`planejai:dica-rolar`); "Montar roteiro" do cabeçalho dos guias como botão primário; distâncias acima de 1 km em km ("~1,2 km da praia").
- Copywriter (só `content/`): 6 títulos de bloco que o chip cortava; blocos que só repetiam o slider viraram introdução dele; links de "Perto daqui" que repetiam "Nos nossos guias" saíram; títulos de CTA iguais entre cidades; "nos nossos dados" nos hubs. `revisadoEm` desses 28 arquivos foi para 06/12/2026. Nenhum title, H1, description ou URL mudou.
- Texto da interface: botão do CTA "Montar meu roteiro" (o longo quebrava em 2 linhas), "Ver todos" nos sliders com o resto do rótulo para leitor de tela, e "com essas regras aplicadas" saiu.
- Marketing: data visível, CTA nas páginas de lugar e no /sobre já existiam.
- Receita: nada novo aplicável sem mudar regra.

- Lighthouse (build de produção, 66 páginas, celular): acessibilidade, boas práticas e SEO 100 em todas as páginas indexáveis. Performance 79–90 nas públicas, medida sem disputa de CPU. O LCP observado é igual ao FCP (~0,3 s); o simulado (3–4,5 s) vem do JS do React + Next, já aceito em 02/12/2026. CLS 0 em todas: o roteiro tinha 0,065 (o rodapé pulava quando o roteiro chegava) e o esqueleto agora ocupa uma tela.

**Deploy:** feito em 06/12/2026 (Worker `roteirosc`, versão 1b16367a), com `seo:snapshot` rodado em seguida. **Sem commit**: as mudanças das entradas (11) e (12) estão só na árvore de trabalho.

**Decisões do tech lead (noite de 06/12/2026), publicadas no mesmo dia:**
- `/creditos` e `/es/creditos` com `noindex, follow` (`toolRobots`), fora do sitemap e sem par de hreflang (`LANG_PAIRS` só tem a home); as duas URLs saíram de `seo-published.json` de propósito. Continuam linkadas no rodapé e no PDF (crédito ODbL);
- titles: `/planejar` passou a "Planejar viagem para Santa Catarina: roteiro grátis | Roteiro SC" (64 caracteres) e `/es` a "Itinerario de viaje gratis por Santa Catarina | Roteiro SC" (58);
- itens de UX do celular (acordeão "Dicas do dia", ES fora da barra, botão "Começar"): não fazer.
- performance (Lighthouse "imagens no tamanho certo"): fotos locais ganharam as larguras 640 e 760 (`LOCAL_PHOTO_WIDTHS`; o Commons não serve essas, `photos-local.ts` reduz a partir da próxima), Unsplash ganhou 640. A foto principal de um guia num celular de 412 px cai de ~51 KB (960) para ~31 KB (760); 118 arquivos novos em `public/fotos` (24 MB no total). O "JS legado" do Lighthouse é o polyfill fixo do Next (1,4 KB): o Next 16 já compila para navegadores modernos, nada a configurar.

**Ficou para decisão do tech lead:**
- ~~`/creditos` com `noindex`~~ e ~~titles longos~~: decididos na noite de 06/12/2026 (ver abaixo);
- copiar para `/fotos` as fotos do Unsplash usadas nos cards (hoje hotlink, permitido pela licença);
- dicas do dia (sol, criança no mar, sorvete) num acordeão "Dicas do dia" fechado, e PDF ou ES saindo da barra do celular (`ux-critic`);
- ~~home: botão "Começar" e menos itens de confiança no celular~~: recusado pelo tech lead (06/12/2026); o botão continua "Montar minha viagem". O acordeão de dicas e o ES fora da barra também ficam como estão;
- mapa do dia no último dia terminando no aeroporto ou na rodoviária; dividir dias com mais de 10 paradas (`travel-critic`);
- prévia do destino: faltam fotos boas de Praia do Rosa, Quatro Ilhas, Rua XV/cervejarias de Blumenau, Corvo Branco e Rio do Rastro (curadoria);
- WhatsApp no fim dos guias e CTA no meio do guia (`marketing-strategist`); passeios com Civitatis em link simples para medir (`revenue-strategist`).

### 06/12/2026 (11): cards em slider no lugar das listas de links crus, e home com os guias à vista (local, sem deploy)

Pedido do tech lead: trocar as listas de links crus por cards em slider e dar destaque aos guias na home. Desenho avaliado com `ux-critic` e `seo-critic` antes de construir.

**Escolhas do tech lead:**
- confiança compacta e visível;
- vitrine da home com a minha lista;
- setas no desktop;
- depois, tempo de leitura com relógio nos cards e o slider "em todos os lugares que fizer sentido".

**Componente:** `CardSlider` e `GuideSlider`, em `src/app/(pt)/(conteudo)/destinos/GuideSlider.tsx`.
- HTML do servidor com `scroll-snap` em CSS, sem biblioteca, e todos os links no HTML.
- Setas numa ilha cliente de ~1 KB (`SliderArrows.tsx`). Aparecem só com mouse (`hover:hover and pointer:fine`) e só quando a lista rola, com `prefers-reduced-motion` respeitado.
- Contêiner rolável com `role="region"`, `aria-label` e `tabIndex=0`.
- Card:
  - foto 16:10 com o selo do tipo por cima;
  - o H1 (ou o nome do lugar) como único link, esticado sobre o card;
  - cidade e "N min de leitura" com relógio.
- Sem capa, entra o ícone do tipo, nunca foto genérica. Com 1 ou 2 cards, vira grade.

**Tempo de leitura:** `guideMinutes()` em `src/content/guide-minutes.ts` dá o mesmo número da página do guia. O `exampleTrip` saiu de `page.tsx` para esse arquivo, que carrega a cidade sozinho.

**Onde entrou:**
- **Fim do guia:** "Mais guias de X" com 6 guias da cidade (antes 5, `RELATED_SAME`) e mais até 2 de outras cidades no mesmo slider. "Todos os guias de X" (o hub) vira o link do cabeçalho; sem hub, aponta para "Todos os guias" (`/destinos`). Saiu o H3 "Em outras cidades".
- **Página de lugar:** "Perto daqui" e "Nos nossos guias".
- **Hub da cidade:** "Para começar". O grid "Todos os guias" continua.
- **Rolagem suave em toda âncora:** dentro da página já era CSS. Entre páginas ("Ver todos" → hub), quem faz é a ilha `HashGlide` no layout de conteúdo: depois de uma navegação interna com `#`, a página nova começa no topo e desliza até a seção. Link aberto de fora e `prefers-reduced-motion` mantêm o pulo direto. O brilho de chegada vale também para "Todos os guias" do hub e para os sliders da `/destinos`.
- **`/destinos`, ajustes pedidos pelo tech lead:** um card sozinho (Feriados 2027) tem a largura dos outros, em vez de meia tela. O convite "Seu roteiro pronto" ocupa a largura toda, com texto e botão lado a lado a partir de 760 px.
- **`/destinos`:** um slider por cidade, com todos os guias dela no HTML. "Ver todos os N guias de X" leva ao hub em `#todos-os-guias` (`ALL_GUIDES_ID`), com a margem da barra do topo. Os atalhos `#guias-<cidade>` não mudaram. As 3 primeiras fotos da primeira cidade carregam de imediato.
- **Home:**
  - **"Ou abra um roteiro pronto" saiu** (decisão do tech lead): pulava o diferencial (quem vai, origem, orçamento) e entregava um roteiro genérico. Os guias fazem o papel de inspiração. Sem efeito de SEO, porque os links iam para telas `noindex`;
  - os guias sobem para logo depois do planejador;
  - entram 8 guias fixos por intenção de busca (`HOME_GUIDES` em `pages.ts`; um teste garante que todos existem);
  - atalhos com o nome completo de cada cidade, apontando para os hubs;
  - "Ver todos os guias" no cabeçalho.
  - "Como funciona" e "Por que dá para confiar" viram uma faixa só, com 3 itens. O 4º ("grátis, sem cadastro") já estava no selo do topo, e "nenhum lugar paga para aparecer" foi juntado ao item de preço, em pt e es.

**Sem seções duplicadas (pedido do tech lead):** o texto editorial que repetia um slider vira a introdução dele, sem segundo H2.
- **Página de lugar:** a seção "Perto daqui…" (14 páginas) passa a dar título e introdução ao slider de lugares próximos.
- **Guia:** blocos "Outros guias de X" ou "…nos guias de X" (BC e Bombinhas: o que fazer e praias) viram a introdução de "Mais guias" e saem do "Nesta página". O texto e os links continuam na página.
- A fusão só acontece quando o slider tem cards.
- `guides.test.ts` barra título editorial igual ao de um slider.
- `qa:layout` aceita rolagem lateral no desktop só quando há setas visíveis apontando para a lista (`aria-controls`).

**SEO:** nenhuma URL, title, H1 ou `noindex` mudou. Ficaram as mesmas âncoras (H1). Sem `ItemList`. Fotos com `loading=lazy`, dimensões e `aspect-ratio` fixos.

**Pendente:**
- revisar a lista `HOME_GUIDES` com as impressões por guia no Search Console;
- (resolvido no mesmo dia: o `qa:journey` voltou a 65/65 depois do ajuste das checagens.)

### 06/12/2026 (10): cervejarias e cafés coloniais em todas as cidades (local, sem deploy)

Pedido do tech lead: cervejarias e cafés nas cidades atuais e futuras. Desenho escolhido: **café colonial como parada no fim da tarde** e **cervejaria com visita de dia + bar à noite**.

- **Dados:** `data/<dir>/experiences.json` por cidade (schema `ExperiencesFile` em `schemas.ts`, conferido no `data:validate`: id existe nos candidatos ou no Overture e não está fechado no Foursquare). O runtime marca cada item com a tag `roteirosc:experience` (`colonial_cafe`, `brewery_visit`, `brewery`) e traz do Overture o que faltava.
- **Curadoria (22 itens):** Floripa 7 (6 cervejarias, 1 café colonial), Urubici 1 (Traçado, só bar), Bombinhas 1 (Maria Chorona, só bar), BC 4, Blumenau 8 (6 cervejarias, com visita em Bierland, Schornstein e Alles Blau; Mahlzeit e Torten Paradies como cafés coloniais), Garopaba 1 (Imbé, com visita). Ficaram de fora por falta de fonte ou por estarem só no Foursquare: Ana Maria, Paiol, Rio dos Bugres, Bodegão, Trem de Minas e Das Bier. Faltam nas nossas fontes (corrigir no OSM): Narcose (Garopaba), Cafehaus Glória, café da Nugali e EisenHaus.
- **Motor (`engine.ts`, `anchors.ts`):** papéis novos `teatime` (café colonial, a partir das 15h30, ~R$ 60–120 por pessoa nas refeições, dica de jantar leve) e `brewery` (visita, preço "a confirmar"). No roteiro novo (sem `fixo`, 2+ dias): um café colonial por viagem fora do litoral e uma visita a cervejaria para grupo só de adultos com 3+ dias, o mais perto da hospedagem, sempre à tarde. É âncora opcional: entra depois dos pedidos, nunca no dia mais leve, nunca aparece como "não coube" e não puxa a região do dia (senão o "Trocar" reembaralha). À noite, bar de cervejaria ganha bônus. No dia 1, a dica do café mais perto da hospedagem (até 600 m).
- **Testes:** `experiences.test.ts` (arquivo por cidade, horário, custo, só adultos, sem café colonial no litoral, bar sem visita nunca à tarde). Checklist de cidade nova atualizado.
- **Em aberto:** Eisenbahn e Wunder Bier com `visit: null` (confirmar visita guiada); Schornstein não recebe menores de 18 (hoje coberto pela regra "só adultos").

### 06/12/2026 (9): deploy, com Blumenau e Garopaba liberadas
- **Pedido do tech lead:** publicar tudo e deixar visível. Ele escolheu liberar **Blumenau e Garopaba** (`listed` ligado; as pendências de curadoria de 05/12 (2) continuam valendo como melhorias) e **manter a fila dos 5 guias** (3 em 10/12, 2 em 17/12; entram no primeiro deploy a partir dessas datas).
- **Fotos de Blumenau:** nenhuma das 18 estava revisada, e o app não mostra foto sem revisão. Revisei 10 e rejeitei 8: placas, fachada de empresa, detalhe sem contexto, foto pequena, rua com fiação e a de Pomerode, com data impressa. Ficam em `photo-overrides.json`, com cópias locais.
- **D1:** migrações 0003, 0004 e 0005 aplicadas no remoto.
- **Commit e deploy:**
  - commit `93b8405` no branch `feat/espanhol-imprescindiveis-previa`, sem push;
  - deploy no Workers, versão `6e223dea`.
- **Conferido em produção:**
  - páginas principais, guias, página de lugar e sitemap respondem 200;
  - Blumenau e Garopaba aparecem no formulário, e o roteiro de Blumenau abre sem erro;
  - link curto de ponta a ponta: pessoa → `/roteiro`, robô do WhatsApp → `/r`, com `noindex` e `Vary`.
- **SEO:** o `seo:snapshot` não mudou nada (nenhuma URL nova).
- **Ainda pendente:** testar PDF e compartilhar num iPhone real.

### 06/12/2026 (8): revisão dos 7 agentes aplicada (local, sem deploy)
- **Pedido do tech lead:** todos os agentes (ux, seo, produto, viagens, marketing, comercial, copywriter) revisaram a rodada (7). Ele aprovou as sugestões filtradas, com duas decisões próprias: **"ES" só onde há tradução** (saiu do cabeçalho das páginas de conteúdo; o tema continua em todas) e **"Resumo do guia"** no lugar de "Leitura resumida em 30 segundos". Guias em espanhol: adiados (seção 12).
- **Motor e dados:**
  - `placePrice`: mirante com `fee=yes` não é mais "Gratuito" (Mirante Eco 360). O OSM não marca a Passarela de Vidro de Urubici, mas ela fica dentro do Parque Altos do Corvo Branco (`fee=yes`); `INSIDE_PAID_PARK`, em `runtime.ts`, faz o mirante herdar a taxa do parque. O mirante da estrada do Corvo Branco segue grátis.
  - Pôr do sol: um mirante com acesso por trilha ou barco no rascunho nunca entra nesse horário (`darkDescent`, em `engine.ts`). Antes, o guia de 3 dias de Floripa mandava subir a Pedra do Morro do Lampião ao entardecer. Usar `requires_daylight` derrubava quase todos os mirantes.
  - Mirante da Serra do Rio do Rastro: de 420 para 60 min. A estrada já vem da matriz OSRM; antes, era contada duas vezes.
- **Página de lugar:** a faixa diz "Acesso livre" (praia) ou "Entrada gratuita"; a fonte fica em "Fontes". A duração aparece como "~1h30 de visita", e praia de 3 a 5 h vira "Meio dia de praia". Em Bombinhas, a faixa acrescenta "· taxa por carro de 15/11 a 15/04" e o "Bom saber" traz o texto da TPA (`TRIP_RULES`, válido até `validUntil`).
- **Guias e índice:**
  - a introdução de `/destinos` usa as palavras da busca e os nomes das cidades;
  - as linhas mostram a 1ª linha do resumo, sem markdown, no lugar da descrição que repetia o título;
  - as miniaturas do Unsplash pedem 72/144/216 px (antes, 480+);
  - `preconnect` para `images.unsplash.com` no layout de conteúdo. O hotlink fica: a API do Unsplash proíbe hospedar a foto em outro lugar (o seo-critic pedia hospedagem própria);
  - `TouristDestination` do hub ganhou `description` e `image`;
  - efeito ao rolar só em blocos (saiu das linhas de guia e dos cartões de dica);
  - brilho da âncora em 1,2 s e desligado também no `.cityHead` com movimento reduzido;
  - rodapé em 13 px;
  - o ícone "Guias" volta no celular a partir de 375 px.
- **Capas (copywriter):**
  - Floripa `o-que-fazer` → Praia Mole;
  - BC `3-dias` → Praia do Buraco (a orla);
  - novas: `beto-carrero` (Armação do Itapocorói), `dicas` (Ingleses), `quando-ir` (Mirante da Boa Vista);
  - Bombinhas `onde-ficar` ficou sem capa (não há foto do Centro);
  - **pendência de fotos:** Urubici tem só 3 fotos, todas em uso, então 4 guias seguem sem capa. Os `saindo-de-*` não têm foto ligada ao assunto.
- **Textos:**
  - "Quem vai?" / "¿Quién va?";
  - roteiro combinado diz "Florianópolis e Bombinhas" no carregamento;
  - "Está demorando…" diz o que fazer;
  - "Probar de nuevo" no espanhol;
  - resumo do 5 dias de Floripa ("mar mais calmo para as crianças").
- **Medição (produto):**
  - o `roteiro` leva o tempo desde o formulário em faixas (`tempo-0-1|1-2|2-5|5-mais`, gravado em `clicks`);
  - eventos `dia-leve` (mostrado) e `ritmo-normal` (desfeito);
  - `npm run metrics` mostra os dois. **Limiar decidido:** se mais de 30% desfizerem o dia mais leve, ele passa a começar em 5 dias (hoje, 4).
- **PDF e link curto:**
  - o código do link curto é pedido quando o dedo toca "Baixar PDF", então a janela de impressão abre quase na hora;
  - o fallback para o link longo (1,5 s) foi conferido;
  - `/r/<código>` responde com `Vary: User-Agent`.
- **Já existia:** "Montar o meu" para quem recebe o roteiro, planejador preenchido a partir do guia e `via=guia-<origem>`.
- **Plano de monetização atualizado:** a regra da ★ vigente, o premium da Travelpayouts recusado, eSIM e Stay22, nada de afiliado na faixa de fatos, o PDF como canal de volta e como medir as pousadas (`parceiro` no `shareQuery`).
- **Para depois (marketing):**
  - imagem de prévia do `/r` com a foto da cidade: precisa de um JPG por cidade, porque não há certeza de que o WhatsApp mostra WebP;
  - "Enviar este dia" (link com `#dia-N`);
  - modo de gravação 9:16 para vídeo sem rosto.
- **Não aplicado:**
  - sprite nos ícones dos guias: o ganho depois do gzip é pequeno, e as páginas de conteúdo não carregam o sprite de propósito;
  - unificar as pílulas de meta: fica para uma passada de design.
- **Checagens:** 657/657 testes, typecheck, `data:validate`, `qa:layout` 275/275 (duas rodadas).

### 06/12/2026 (7): vitrine de guias, links compartilhados padronizados e carregamento do roteiro (local, sem deploy)

- **Índice /destinos** (revisto no mesmo dia pelo tech lead: a primeira versão, com faixas de foto por cidade e cards com foto grande, "parecia uma galeria de fotos"): container de até 1160 px, texto de abertura em 44rem, uma seção por cidade (H2 com link para o hub e a contagem) e os guias em linhas com miniatura de 72 px da capa, em 2 colunas no desktop. Linha: selo do tipo com ícone (`guideKind`), H3 com o H1 do guia como único link (esticado sobre a linha), description em 2 linhas. O hub usa as mesmas linhas.
  - **Capa por guia:** campo opcional `capa` no schema, escolhido pelo `copywriter` (25 de 36; os outros mostram o ícone do tipo). A capa abre o artigo, logo abaixo do título (16:9, `fetchpriority=high`, crédito no "i"), e o lugar dela não repete a foto na lista. A foto da cidade (`CITY_COVERS`: Ponte Hercílio Luz, Praia Central, Morro do Macaco, Morro da Igreja) abre o hub. `content.test.ts` barra capa sem foto, repetida na cidade ou igual à da cidade, e guia sem tipo.
  - **Ordem:** Floripa, BC, Bombinhas, Urubici e SC no fim (`SHOWCASE_ORDER`); guias por intenção (`byIntent`).
  - **SEO:** title, H1, URL e âncoras `#guias-<cidade>` iguais (o id passou para a `<section>`); JSON-LD `CollectionPage` + `ItemList` com exatamente os guias da página.
- **Guias (artigos):**
  - **Tempo de leitura** com relógio, calculado do texto da página (`src/content/reading.ts`: texto editorial + 30 palavras por lugar + 12 por parada do roteiro, 200 palavras/min, mínimo 2), também em `timeRequired` no JSON-LD. Vale para todo guia novo, sem campo a preencher.
  - **Resumo:** "Leitura resumida em 30 segundos", com ícone (o "Em 30 segundos" solto parecia "o roteiro em 30 segundos"); 3 linhas de até 120 caracteres (schema `.length(3)`).
  - **Fontes** num acordeão fechado ("Fontes (13)"), também na página de lugar; a lista continua no HTML.
  - **Breadcrumb** com o item atual (seo-critic): o tipo do guia ("Trilhas", "Roteiro de 3 dias"), sem link, com `aria-current="page"`, e o mesmo nome no `BreadcrumbList`. Na página de lugar, o nome do lugar; no hub e no índice, o item atual em destaque.
  - **Âncoras:** "Nesta página", os chips e os chips de cidade deslizam até a seção e acendem o título por um instante (só CSS, `:target`). `data-scroll-behavior="smooth"` no `<html>` faz o Next desligar a rolagem suave na troca de página.
  - **Abrir um guia** começa no topo (o Next rolava até o primeiro elemento do conteúdo e escondia o breadcrumb sob a barra).
  - **Aparecer ao rolar:** cards, lugares, dicas, resumo e CTA entram com leve subida e fade, só com CSS (`animation-timeline: view()`): sem script, tudo no HTML, nada acima da dobra espera, a primeira foto nunca anima, e nada anima com `prefers-reduced-motion`.
- **Ícones com significado** (pedido do tech lead, só ícones que já existiam, sempre com texto ao lado; nunca só o ícone):
  - guias: lâmpada no título das dicas, relógio no tempo de leitura, livro no resumo, seta nos links de "Mais guias", ícone de link externo (com "(abre em nova aba)" para leitor de tela) nas fontes, ícone do período (manhã, almoço, pôr do sol, jantar, noite) no roteiro de exemplo;
  - página de lugar: faixa de fatos com tipo · região, tempo típico no lugar (do rascunho), "Gratuito" só quando `placePrice` diz grátis com fonte, e "Ver no mapa";
  - planejador: ícone no título de cada cartão (para onde, quem vai, quando, orçamento).
- **Tema e idioma em todas as páginas:** o cabeçalho das páginas de conteúdo ganhou o botão de tema (`ThemeButton`, sem o dicionário do app) e o "ES", que leva à home em espanhol (não há guia em espanhol, então nada de par falso). No celular, abaixo de 440 px, o ícone "Guias" sai (o breadcrumb tem "Guias"); até 360 px, só a marca do logo.
- **Guias em espanhol (seo-critic + marketing-strategist):** ainda não publicar. Primeiro preparar o código (rota `/es/destinos`, `lang` no schema, `LANG_PAIRS` derivado das páginas, cota de 3/semana **conjunta** pt + es, testes de SEO para es) e esperar o sinal da Argentina e do Uruguai no Search Console. Depois, uma coorte de 5 guias **escritos para o argentino**, não traduzidos (como chegar de carro desde Buenos Aires, playas de Florianópolis, qué hacer, cuánto cuesta, Bombinhas). Guias com roteiro ou preço dependem de E2 (rascunhos `.es`) e E3 (câmbio). **Decisão do tech lead (06/12/2026): fica para os planos futuros** (ver seção 12, "Ideias para próximas execuções").
- **Links compartilhados padronizados** (`src/prototype/share-query.ts`, pedido do tech lead): `destino` sempre explícito, chaves na ordem de `DEFAULTS`, depois o estado (versao, fixo…), `ver=1` e `via` no fim. Usado no link longo, no link curto (cliente e `/api/link`). **Bug corrigido:** Floripa (destino padrão, fora da URL) era recusada pelo `/api/link` e nunca ganhava link curto.
- **Carregamento do roteiro** (pedido do tech lead, desenho do ux-critic):
  - `TripSkeleton` (`_ui/TripSkeleton.tsx`) no lugar dos 5 blocos cinza: o formato da tela real, com o que já sabemos da URL (card "compartilhado com você", "Bombinhas, 4 dias", "2 pessoas", Dia 1…N) e barras com shimmer onde não sabemos (versão, datas, preço, paradas). A coruja desdobra um mapa (só CSS). Aos 8 s: "Está demorando mais que o normal." com "Tentar de novo", e a animação para. Sem animação com `prefers-reduced-motion`.
  - **Link curto direto para o roteiro:** `/r/<code>` manda pessoas para `/roteiro?...` (um salto a menos) e só os robôs de prévia (WhatsApp, Telegram, Facebook etc., `isPreviewBot`) para `/r`, que tem o título e a descrição da viagem.
  - `/r` (link longo) mostra o mesmo skeleton, já começa a baixar os dados do destino (`preload`) e navega no cliente (`router.replace`); se não andar em 5 s, recarrega; aos 3 s aparece "Não abriu? Toque aqui".

### 06/12/2026 (6): plano de aprovações aplicado (tech lead aprovou os 5 pontos; local, sem deploy)

- **Bodas:** a opção do quiz virou "Lua de mel ou bodas" (es: "Luna de miel o aniversario de casados"); "bodas", "aniversário de casamento" e "10 anos de casados/juntos" no Conte sua viagem viram `honeymoon` com o selo "Bodas".
- **Dia mais leve:** sem praia lotada na alta temporada (`crowded` ou `crowd` > 0,5 no rascunho; Floripa em janeiro foi para Morro das Pedras e Rio Tavares). Em Garopaba, de julho a novembro, o dia leve ancora num ponto de baleia (`seasonSpots` em `local-facts.ts`: Vigia, Rosa, Armação, mirantes, deck do Centro da Baleia Franca; fonte NSC Total).
- **Curadoria com fonte:** Cachoeira da Neve e Cascata Mundo Novo marcadas com estrada de terra e acesso por trilha (Mochileiros/Worldpackers e Viagens e Caminhos), aviso de geada de junho a agosto nas três cachoeiras (Xaxim sem fonte de acesso: só o aviso), Mirante das Baleias Francas só na temporada (`season` 01/07–30/11), aviso de mar frio na Piscina Natural da Sepultura de maio a outubro.
- **Guias no celular:** caixa "Em 30 segundos" (`resumo` no schema, 3 a 5 linhas, escrita pelo `copywriter`, mesmas regras de texto), dicas em cartões, chips de seção numa faixa rolável fixa sob a barra, lista de lugares mais compacta e mais respiro entre seções. Title, H1 e URL não mudaram.
- **"Guias para a sua viagem":** no Resumo do roteiro, depois do guia da cidade, até 2 guias por regra (`tripGuides` em `roteiro/guides.ts`): Carnaval nas datas, criança, janeiro ou inverno, mês chuvoso (12+ dias de chuva ou dia com 50%+). Só guias que existem (`byTopic` em `guideLinks`).

### 06/12/2026 (5): "Ajudou?", compartilhar curto, datas no "Entendi" e revisão (local, sem deploy)

- **"Esse roteiro ajudou?"** (item 3 do desenho do D1): nota 1–5 em um toque (grupo de opções com a escala em texto), comentário opcional de 280, "pode mostrar sem meu nome" (só com texto), isca anti-robô (`inert`). Tabela `feedback` (migração `0005`) com `link_code` (decisão do tech lead: o código do link curto do roteiro avaliado) e `sinal`.
  - **Só aparece depois de um sinal de uso** (product-critic): PDF, compartilhar ou o último dia na tela por 3 s; o sinal vai junto (`pdf`/`share`/`scroll`) para não ler só a nota de quem já decidiu.
  - Também em `/avaliar?via=pdf&r=<código>` (pt e es, `noindex, follow`), linkado no rodapé do PDF; o servidor tira destino e dias do link curto.
  - `npm run metrics` mostra média por destino e por sinal, quantas chegaram sem link e os comentários sem moderação; `npm run metrics -- --aprovar <id>` só aprova se a pessoa autorizou. Link ligado a uma avaliação não entra na limpeza de 12 meses (fica os 24 meses dela).
  - Depoimentos na home ainda não existem (só com 5+ aprovados, nunca em dados estruturados).
- **Compartilhar com link curto:** o código começa a ser pedido quando o dedo encosta no botão ou o menu abre; o toque espera no máximo 0,6 s (Safari perde a folha de compartilhar depois disso) e cai no link longo. `/r/<código>?via=wa|link` mantém o funil.
- **"Baixar PDF"** mostra "Preparando PDF…" enquanto busca o código (até 1,5 s). **Risco a testar num iPhone real:** `window.print()` depois de `await`; se o Safari bloquear, imprimir na hora e deixar o QR cair no link longo.
- **PDF:** QR e link curto em 8,5–9 pt, "mapa" em 8 pt, links no azul da marca, linha "Esse roteiro ajudou? Conte em roteirosc.com.br/avaliar" e "N itens com preço a confirmar" no orçamento.
- **"Entendi assim" (entrevista):** com só o mês, "Só o mês de maio: escolho os dias com menos fila e chuva. Já tem as datas?" + botão "Informar as datas", que abre o formulário já em "Já tenho as datas" (`#datas` agora abre esse modo, também pelo "Escolher outras datas" do roteiro). A lista "só temos X" sai de `LISTED_IDS` (estava com 3 cidades).
- **Conte sua viagem:** "sem balada"/"nada de festa" não vira Balada; "nada de bares" não vira barzinho; "aniversário de casamento", "bodas", "10 anos de casados/juntos" não viram Aniversário. Personas 184/184.
- **Motor:** lugar de temporada com janela (`season` em `PLACE_RULES`): Feira de Verão/Cultural de Bombas só de 15/12 a 31/03 (regulamento da prefeitura); fora disso o motor não escolhe e o aviso aparece. Dia leve: respeita `best_slots` (nada de feira noturna de manhã) e sem criança não pega parque infantil. Dias leves conferidos nas 6 cidades (nenhum com barco, ilha ou trilha).
- **Dados:** Garopaba ganhou a temperatura do mar (NOAA voltou): 60 de 60 meses.
- **"Me recomende" (p48):** não é bug. Urubici em junho está certo; a 1ª versão passa 3,5% do orçamento (faixa `tight`, com aviso) e a 3ª cabe.
- **Checagens:** 643+ testes, typecheck, `data:validate`, `qa:journey` 64/64 (passo novo do "Ajudou?"), `qa:layout` 275/275, personas 100%.
- **Antes do próximo deploy:** `npx wrangler d1 migrations apply roteirosc --remote` (0003, 0004 e 0005).
- **Para decisão:** ver [docs/plano-aprovacoes-2026-12-06.md](plano-aprovacoes-2026-12-06.md).

### 06/12/2026 (4): gravação no D1, itens 1 e 2 (local, sem deploy)

- **"Este lugar fechou?"** no ⋯ de cada parada: "Fechou" e "Informação errada" somam 1 por dia em `place_reports` (migração `0003`, `/api/reporte`, só o nosso domínio, sem robô, sem texto livre). `npm run metrics` lista lugares com 3+ reportes em 90 dias; quem tira o lugar é o tech lead (`closed-overrides.json`). A limpeza de 24 meses roda em ~1% das gravações.
- **Link curto + QR no PDF:** "Baixar PDF" pede `/api/link` (até 1,5 s) e o rodapé do PDF ganha QR (`uqr`, MIT, só carregado no clique) e `roteirosc.com.br/r/<código>`. Sem rede, sem D1 ou com Ctrl+P, fica o link longo. Código: 7 caracteres base62 do SHA-256 de caminho + query, então o mesmo roteiro dá o mesmo código; `salva`, `via` e `utm_*` saem e entra `ver=1`. `GET /r/<código>` faz 302 para `/r?…&via=qr` (ou `/es/r`), com `X-Robots-Tag: noindex` e soma `hits`. Tabela `short_links` (migração `0004`), limpeza de 12 meses sem uso em ~1% das gravações (sem Cron Trigger).
- **Maps no PDF:** "mapa" ao lado do nome de cada parada (coordenada). Endereço só quando houver fonte (ainda não está no runtime).
- **Privacidade:** linhas do reporte e do link curto em `/privacidade` (atualizada em 06/12/2026).
- **Decisão do tech lead (06/12/2026):** o feedback ("Ajudou?", item 3) grava o código do link curto do roteiro avaliado (`link_code`), para associar a nota ao que a pessoa viu. Link citado por um feedback não entra na limpeza de 12 meses.
- **Antes do próximo deploy:** `npx wrangler d1 migrations apply roteirosc --remote` (0003 e 0004).
- **Fica para depois:** o "Compartilhar" usar o link curto também; o QA headless não cobre o QR (o filtro de robôs barra o HeadlessChrome; conferido à mão com user-agent normal).

### 06/12/2026 (3): decisões do feedback, fechados e dia mais leve (local, sem deploy)

- **Decisões do tech lead:** ordem aprovada (fechados → PDF → dia leve → datas no "Entendi" → visual dos guias); dia leve para quase toda viagem, "dependendo do contexto", com a opção de pedir mais naquele dia; QR code com link curto no PDF; usar o D1 para o que fizer sentido. Desenho do D1 (link curto, "fechou?", "ajudou?") em `docs/desenho-d1-gravacao.md`, aguardando ok.
- **Fechados:** `data/<destino>/closed-overrides.json` (schema `ClosedOverridesFile`: permanente ou reforma com `ate`, motivo, fonte, data) somado ao `closed` do Foursquare em `runtime.ts`; validado em `data:validate`. `quality.ts` tira `opening_hours=closed/off`. Pesquisa das atrações "a confirmar" do `travel-critic`: nenhuma está fechada (Space Adventure, Aventura Jurássica e Classic Car Show ativos em nov/2026 pelo Grupo Oceanic; Ratones, Museu da Escola e Museu Naval com sinais de atividade em 2026), então nenhum override foi gravado. Aviso `bombinhas-feiras-verao` (abr–nov: feira de temporada pode não estar montada). **Falta saber quais atrações fechadas o entrevistado viu.**
- **Dia mais leve automático** (`lightDays` em `engine.ts`): a partir de 5 dias, ou 4 com criança pequena, idoso, mobilidade ou pet; ritmo intenso só com 7+ dias; 8+ dias têm dois; nunca o primeiro, o último ou o dia do pedido de casamento; ritmo tranquilo já é leve. O dia fica na região da hospedagem, com manhã + almoço + jantar, só lugares calmos a até 8 km (sem trilha, barco, acesso por trilha/barco nem bate-volta, inclusive os clássicos fixados como a Ilha do Campeche). Selo "Dia mais leve" no dia, com o motivo e "Prefiro o ritmo normal" (`folga=nao`) num toque; o Personalizar tem "Quero" / "Manter o ritmo" a partir de 4 dias. pt/es.
- **Checagens:** 629 testes, typecheck, `data:validate`, `qa:layout` 275/275; eval 69/70 (p48, conhecido).

### 06/12/2026 (2): deploy e feedback das entrevistas

- **Deploy** (versão 64d5a116), depois de 628 testes, typecheck, `data:validate`, `qa:layout` (275/275) e `qa:journey` (63/63; as duas checagens do mapa no desktop esperavam tempo fixo e passaram a esperar os pins). Subiram: todos os pares de cidades, "Trocar" sempre ativo, ★ nos botões de afiliado, redes sociais no rodapé e no `/sobre`, `alternateName`/`sameAs`, regras de refeição e correções do `travel-critic`. Blumenau e Garopaba seguem escondidas. `seo:snapshot` rodado.
- **Feedback de entrevistas (05/12/2026), analisado por produto, UX e viagens; aguarda decisão do tech lead:** (1) atrações fechadas aparecem: o ponto cego são atrações só do OSM (só o Foursquare `date_closed` e o Overture `permanently_closed` filtram); proposta de `closed-overrides.json` por destino, tirar OSM com `disused:*`/`was:*`, passada nas atrações "a confirmar" e botão de reporte depois; (2) PDF: link do Maps por coordenadas em cada parada, endereço só com fonte (hoje 0 no runtime; `addr:*` em ~1/4 do OSM; Overture tem, mas não importamos), link para o roteiro online; afiliado no PDF continua fora (alternativa: "Reservar pelo roteiro online"); (3) dia leve automático em viagem longa (o `folga` existe, mas só opcional) com selo "Dia mais leve" e motivo; (4) datas só com o mês no cartão "Entendi": linha "datas a escolher" com "Escolher datas"/"Deixe o roteiro escolher"; (5) guias "massivos": índice rolável/acordeão no celular, respiro entre seções, dicas em cartão; recomendação de guias por perfil só no Resumo do roteiro, por regras.

### 06/12/2026: marca no INPI adiada, com vigilância mensal

- O tech lead decidiu esperar para registrar "Roteiro SC" (classes 39 e 42) até um gatilho: marketing pago, receita relevante, sócio ou investidor, app nas lojas, ou pedido parecido no INPI. Como o nome é usado só desde 01/12/2026, não há direito de precedência (6 meses de uso) até junho de 2027: busca mensal no INPI por "roteiro" e "rota sc" e oposição em até 60 dias se aparecer um pedido parecido na RPI. Lembrete mensal agendado. Concorrente a vigiar: Rota SC (rotasc.com.br). Em 05/12/2026 o domínio estava vencido desde 17/11/2026 (`inactive` no RDAP do Registro.br, site sem DNS): provavelmente abandonado; o Google ainda mostra o resultado em cache.

### 05/12/2026 (4): todos os pares combinam, "Trocar" sempre ativo, ★ nos botões de afiliado e lições por cidade (local, sem deploy)

- **Combinações:** qualquer par de cidades listadas combina (pedido do tech lead). `COMBO_PAIRS` tem os 15 pares, com `minDays` pela estrada (OSRM): 5 até ~2 h; 6 para cidades muito próximas (BC + Bombinhas, BC + Blumenau), Floripa + Urubici e Blumenau + Garopaba; 7 para Urubici com as outras (~4 h). `needsCar` em Bombinhas, Urubici e onde não há ônibus direto frequente (há em Floripa–BC, Floripa–Blumenau, BC–Blumenau e Floripa–Garopaba; revisar com o `travel-critic`). `combinableWith` só oferece cidades listadas. `data/br/combo-routes.json` regenerado (134 rotas). **Trecho longo** (~3 h ou mais com o trânsito) sai depois da manhã (`longDrive` em `combo.ts`): Urubici → litoral sai 10h30 e chega até 15h30, em vez de chegar às 19h na serra. Teste novo monta os 15 pares.
- **"Trocar" sempre ativo:** sem outra opção, o botão mostra um aviso no toast (`noSwapNote`, pt/es): "Por enquanto, X é a melhor opção por perto para esse horário…", com as saídas (＋ do dia, deixar livre no ⋯). Não é mensagem de erro.
- **★ nos botões de afiliado:** só nos botões dos blocos de reserva (`OfferLink` com `star`), não nos links "Reservar no X" de "Antes de ir". Laranja escurecido (#b45309) para contraste; leitor de tela ouve "parceiro do Roteiro SC". Muda a decisão de 04/12 (sem "★ parceiro"); CLAUDE.md atualizado.
- **Revisão do `travel-critic` nos 15 pares, aplicada:** Floripa–Garopaba passa a exigir carro (~4 ônibus/dia, só até a rodoviária da vila; Buson); Urubici com 3 noites no mínimo (`minNightsOf`), então Floripa + Urubici a partir de 7 dias e Urubici + BC/Bombinhas a partir de 8; subida da serra chega até 16h de abril a setembro e até 17h no resto do ano (paradas do 1º trecho que não cabem viram livres); +30 min no trecho de ônibus (rodoviária → hospedagem); aviso "estrada de serra, curvas e neblina" no trecho com Urubici (pt/es). **Bug achado na conferência:** a alta temporada de inverno de Urubici ligava o trânsito de verão da BR-101 (Floripa–Urubici em junho dava 6h30); agora só a temporada do litoral conta. **Pendentes do critic:** conferir se a rota OSRM Garopaba–Urubici passa pela Serra do Rio do Rastro (neblina; tempo subestimado); travar Urubici primeiro quando há voo; aviso de inverno (gelo no Corvo Branco, nada de serra depois das 16h); frequência real dos ônibus Floripa–BC, Floripa–Blumenau e BC–Blumenau. O critic sugeriu remover Bombinhas + Urubici; ficou, com 8 dias, porque o pedido do tech lead foi "qualquer par" (pergunta em aberto para ele).
- **Pet:** o tech lead confirmou que os museus e o zoológico de Blumenau/Pomerode aceitam pet; os 19 rascunhos ganharam `pet: true` com nota de revisão.
- **Lições por cidade:** `docs/licoes-por-cidade.md`, com os bugs e aprendizados desta rodada e onde conferir nas outras cidades; ligado ao checklist de cidade nova e ao CLAUDE.md.
- **Ideias anotadas:** Stay22 e QR code em hotéis (seção 12).
- **Marca no Google (05/12/2026):** "roteirosc" já traz a home e o `/sobre` entre os 3 primeiros e a resposta de IA cita o planejador; "roteiro sc" separado ainda não (busca genérica). JSON-LD ganhou `alternateName` ("roteirosc", "roteirosc.com.br") no `WebSite` e na `Organization`, e `sameAs` com YouTube (@RoteiroSC) e Instagram (roteiro_sc); TikTok entra quando existir. Os perfis também aparecem como ícones (44 px) nos dois rodapés (`SocialLinks.tsx`, `rel="me"`) e numa linha do `/sobre` (contato); a lista fica em `SOCIAL` (`site.ts`), que alimenta o `sameAs`. O `/sobre` passou a dizer que o botão do parceiro ganha uma ★. Concorrente de nome parecido aparece junto: **Rota SC** (rotasc.com.br), mesma proposta; reforça a prioridade do registro no INPI.

### 05/12/2026 (3): respostas do tech lead, 20 perfis novos e regras de refeição (local, sem deploy)

- **Decisões do tech lead:** (1) cervejarias, cafés e comida alemã entram em Blumenau; (2) aviso de baixa temporada em Garopaba; (3) o Museu da Baleia Franca reabriu (nota de revisão trocada no rascunho). **Padrão novo para toda cidade:** cafés, padarias e cervejarias na importação, 10 perfis novos e totalmente diferentes no `eval:trips`, e os agentes responsáveis chamados para sugerir melhorias, que são implementadas (registrado em `docs/checklist-nova-cidade.md`).
- **Cozinha típica:** `LocalFacts.signatureCuisine` (frutos do mar no litoral, truta/fondue na serra, alemã em Blumenau) dá +5 à refeição, mesmo sem "comida da região". **Variedade:** -2 por refeição anterior da mesma família de cozinha (`cuisineFamily`), o que acaba com três pizzarias seguidas. **Orçamento apertado** (custo da versão acima de 90% do orçamento): o bônus típico não vale para cozinha mais cara que a média (`cuisineFactor > 1`).
- **Pôr do sol com criança pequena:** no máximo 2, em dias alternados (`slotsFor`). Quem pede `sunset_drinks` ou pedido de casamento continua com ele. `barra-da-ferrugem` entrou em `noSunset` de Garopaba (mirante voltado para o mar a leste; revisar).
- **Aviso `garopaba-baixa-temporada`** (`notices.ts`, abril a novembro): Maneca, Gamboa Mar, Cantinho da Dezinha, Bigodes, Siriú Norte, Bali Hai, Beleza Pura e Mar del Rosa, com "ligue ou veja as redes antes de ir".
- **eval:trips com 70 perfis** (20 novos para Blumenau e Garopaba). A checagem de orçamento ficou honesta: passa se cabe, se a tela já avisa (`budgetPlan` com `tight` ou `over`) ou se estoura até 3% (margem das faixas). **69/70.** O que falta é o p48 ("Me recomende" escolhe um destino cuja versão recomendada, de R$ 4.320, não cabe nos R$ 4.000): resolver exige montar versões de todos os destinos no `recommend.ts`, e fica pendente junto com a etapa C.
- **Travelpayouts:** recusou os programas premium por falta de tráfego (já em CLAUDE.md e `plano-monetizacao.md`).
- **Lacunas de curadoria em Blumenau:** poucos restaurantes alemães perto da base Centro, a versão Vila Germânica com só o programa da manhã, dias vazios na versão Pomerode e o p52 sem zoológico nem parque. Café Bauernhof e Alte Backstube não estão em nenhuma fonte (sugestão: cadastrar no OSM); Das Bier (Gaspar) só aparece na busca.
- **Revisão do `travel-critic` nos 20 perfis novos, aplicada:**
  - **Spitzkopf:** em `noSunset` de Blumenau e aviso `spitzkopf-horario` (trilha até o cume em geral só sábado e domingo de manhã, ingresso, documento com foto; fonte NSC Total de 30/03/2023, `validUntil` 2027-06-30). O motor ainda não impede o Spitzkopf num dia útil: pendente se o horário se confirmar.
  - **Garopaba `rough`:** Silveira e Ferrugem (fonte fraca, `review`), mais Ribanceira, Ouvidor, Vermelha e Siriú (coerentes com a idade mínima de 12 da nossa revisão). Praia Vermelha com acesso por trilha (~1,3 km, `review`), em pt e es.
  - **Avisos novos:** `baleias-garopaba` (jul–nov, observação da terra, binóculo, possibilidade e não garantia) e `oktoberfest-blumenau` (outubro: hospedagem cara e esgotando, ingresso pago, trânsito; confira as datas no site oficial).
  - **Bug do Centro:** a base "Centro" de outro município (Pomerode, Itapema, Penha, Imbituba) aparecia como "Centro de Blumenau/BC/Garopaba". `townOfCentro` em `engine.ts` lê o município pelo `osmRelation`.
- **Pendências levantadas pelo `travel-critic`:** pet em museus e zoológico (rascunhos com `null`); preço de luxo em cafés e lanchonetes (teto em `prices.ts`); cadeirante com `null` vira "acessibilidade a confirmar"; raio sem carro em Garopaba; picos de surfe e surfe ao amanhecer; aviso de Natal em Blumenau; trânsito de janeiro e estrada de terra até o Rosa; Rosa é de Imbituba (conferir textos); "Restaurante Chinês" genérico repetindo; cervejarias fora da região da base; café colonial para idosos; Pomerode para pedido e lua de mel; `events.json` vazio; temperatura do mar. Gamboa e Barra como `rough` é palpite: pergunta para o tech lead.
- **Respostas do tech lead (05/12/2026, noite):** Silveira e Ferrugem têm mar agitado (confirmado, sai o `review`); jantar na categoria Luxo só com restaurante que tem rascunho revisado (`draftFit` em `engine.ts`); pet é aceito nos museus e no zoológico de Pomerode (os lugares ficam no roteiro de quem leva pet; o `pet: true` nos rascunhos não foi gravado sem fonte).
- **Prévia local das cidades novas:** `NEXT_PUBLIC_PREVIEW_CITIES=1` em `.env.development.local` (fora do git; `next build` não lê) lista Blumenau e Garopaba no `npm run dev`. O formulário (`Planner.tsx`) passou a filtrar os destinos por `LISTED_IDS` e ganhou Blumenau e Garopaba, com textos em pt e es. Em produção nada muda até `listed` sair.
- **Checagens:** 627 testes, typecheck e `data:validate` ok; eval 69/70 (só o p48).

### 05/12/2026 (2): Blumenau + Pomerode e Garopaba + Imbituba com dados completos (local, sem deploy, `listed: false`)

- **Plano pré-aprovado pelo tech lead**, que vai decidir as pendências à noite. As duas cidades estão configuradas em `destinations.ts`, `archetypes.ts`, `local-facts.ts` e nos textos pt/es, todas com `listed: false`: o motor e os testes já usam esses dados, mas nada aparece para o viajante.
- **Blumenau (`blumenau`, com Pomerode):** dados completos até o runtime.
  - Fontes: OSM, Overture e Foursquare (325 lugares do Overture confirmados, 14 dos nossos fechados e 14 casas noturnas).
  - Rascunhos por IA: 716 no total, 631 aprovados, 77 corrigidos e 8 rejeitados pelo `travel-critic`.
  - Fotos: 18 de 237 lugares, pela regra "melhor sem foto que foto ruim".
  - O runtime pesa 405 KB.
- **Garopaba (`garopaba`, com Imbituba e Praia do Rosa):** dados completos até o runtime.
  - Fontes: OSM, Overture e Foursquare (4.608 lugares do Foursquare na área; nenhum do Overture confirmado, 6 casas noturnas).
  - **Temperatura do mar vazia:** o THREDDS da NOAA (OISST) seguiu em 503, então a importação rodou com `OISST_OPTIONAL=1` (novo em `climate.ts`) e `sea_temp_c` ficou `null` (o schema aceita). Sem ela, o motor não dá a dica "mar abaixo de 20°". **Pendente:** `npm run data:climate -- --dest=garopaba` quando a NOAA voltar.
  - `AWAITING_IMPORT` em `destinations.ts` continua existindo, agora vazio (serve para a próxima cidade travada na importação).
  - Rascunhos por IA: 152 (7 lotes), revisão do `travel-critic`: 127 aprovados, 24 corrigidos e 1 rejeitado (`caminho-das-praias`, parada de BR-101).
  - Correções principais da revisão: idade mínima nas praias de surfe (8 anos: Ferrugem, Rosa, Vila; 12: Silveira, Ribanceira, Ouvidor, Vermelha, Siriú), 6 anos nas trilhas costeiras, Praia Vermelha só por trilha, `sunset` fora do Mirante da Barra da Ferrugem, Pico da Diva e Porto da Vila em `skip`.
  - Fotos: 13 de 89 lugares. O runtime pesa 209 KB.
- **Teste de fumaça (4 dias, família e casal):** os roteiros saem completos em Garopaba. Em Blumenau, a versão Vila Germânica tem um programa por dia e jantares quase só de pizzaria, e um dia de Pomerode em setembro ficou sem programa de manhã: falta de curadoria (cervejarias, cafés coloniais, comida alemã), não do motor.
- **Para o tech lead decidir:**
  - regiões, alta temporada, aviso das baleias (jul–nov), versões e bases, e perfil de locomoção;
  - cervejarias (Eisenbahn, Das Bier, Bierland, Schornstein) e cafés coloniais: conferir no OSM antes de entrar;
  - Pomerode sem carro: avisar ou filtrar?
  - aviso da Vila Germânica fora das festas;
  - Rivage e Vidigal "a confirmar";
  - preço e horário do Bioparque (fontes conflitantes);
  - bar da Eisenbahn (EisenHaus) e visitas da Wunder Bier;
  - 159 restaurantes e 26 bares aprovados com dados rasos do OSM: cruzar com Foursquare/Overture;
  - rodoviária de Garopaba sem nome no OSM;
  - Spitzkopf, Museu Pomerano, Museu Haas, Cascata do Ouro, Ribeirão Saxônia, Castelinho da Havan e Rota do Enxaimel;
  - Garopaba: Museu da Baleia Franca aberto?; acesso das praias do Luz e do Ouvidor; restaurantes, bares e baladas que fecham na baixa (Gamboa, Siriú, Bali Hai, Beleza Pura, Mar del Rosa), talvez como aviso em `notices.ts`; mirantes do OSM visitáveis de verdade; estrutura e guarda-vidas nas praias de surfe; sítios arqueológicos (Oficinas Líticas, Sambaqui do Capão) com visita livre?; Igreja São Joaquim, Museu das Conchas e galeria Santo Ofício.
- **Checagens:** `data:validate` ok, typecheck ok e 627 testes passando.

### 05/12/2026: cidades combinadas (etapa A) e comércios só do Foursquare na busca (local, sem deploy)

- **Cidades combinadas, etapa A** (desenho em `docs/desenho-cidades-combinadas.md`, decisões do tech lead: a pessoa pode combinar; ida e volta pelo mesmo aeroporto; só a etapa A agora):
  - **Motor (`src/prototype/combo.ts`):**
    - a combinação é formada por dois roteiros de uma cidade, unidos pelo dia de troca;
    - a URL ganhou `com=<cidade>`, que é opcional;
    - pares em `combo-pairs.ts`, um módulo leve sem o motor, para não pesar a home: Floripa + Bombinhas, Floripa + BC e BC + Bombinhas;
    - mínimo de 5 dias, ou 6 na alta temporada (dez–fev) ou com criança de até 5 anos; BC + Bombinhas a partir de 6;
    - ordem: de avião, um aeroporto só (`withAirportOf` no motor; FLN se Floripa está no par) e a última cidade é a do aeroporto; por estrada, a última é a mais perto de casa;
    - noites: a cidade escolhida primeiro leva a extra, nunca menos de 2;
    - datas únicas para a viagem toda (`tripDatesOf`).
  - **Dia de troca:**
    - manhã e almoço na 1ª cidade; com trânsito pesado (alta temporada), só a manhã, e a saída vem logo depois;
    - trecho entre as bases = linha reta × fator de estrada (1,45 saindo da ilha) ÷ 55 km/h + 15 a 25 min;
    - multiplicador de trânsito: ×1,6 na alta temporada, ×1,8 no fim de semana de verão, ×2 no pico de 26/12 a 05/01;
    - chegada mínima às 14h; o mesmo carro nas duas cidades;
    - custo de exemplo: carro a 0,70/km, ônibus a 0,32/km por pessoa;
    - avisos de trânsito e, sem carro, de como chegar a Bombinhas.
  - **Telas:**
    - formulário: chips "＋ Juntar outra cidade", que sobem os dias até o mínimo e avisam;
    - "Conte sua viagem": "floripa e bombinhas" vira combinação, e "ou" continua como "me ajude a escolher";
    - sugestões: linha "Bombinhas 3 noites → Floripa 3 noites" no cartão;
    - roteiro:
      - título "Floripa + Bombinhas" e a faixa "Floripa até o dia 4, depois Bombinhas";
      - cartão do trecho no dia de troca;
      - uma hospedagem por cidade, com "Os dias X a Y saem daqui" e um bloco de reserva para cada;
      - custo com a linha do trecho;
      - PDF por cidade.
  - **Revisores:**
    - `ux-critic` e `travel-critic` revisaram, e o que era claro foi aplicado.
    - **Decididos pelo tech lead e feitos no mesmo dia:**
      - **Bombinhas exige carro (`needsCar` em `combo-pairs.ts`):** sem preferência, as duas cidades vêm com carro alugado; com ônibus, Uber ou a pé escolhidos, a combinação com Bombinhas não é montada e o topo explica o motivo. Sem carro, só Floripa + BC.
      - **Distâncias reais (`npm run data:combo-routes`):** tabela `data/br/combo-routes.json` com 33 rotas OSRM entre os bairros-base das versões, por exemplo Campeche → Centro de Bombinhas com 84 km e 82 min sem trânsito. O motor aplica +15%, +10 min e o trânsito da época; a linha reta só fica para hotel próprio.
      - **DayNav:** a cidade aparece no 1º dia ("Floripa"), o dia de troca mostra "→ Bombinhas", e há um espaço extra entre os dois grupos.
    - **Pedido do tech lead:** o cartão da cidade escolhida mostra também a segunda, "+ 🏝️ Florianópolis", no formulário.
    - **Fica para depois:** um "desfazer" na subida automática de dias.
- **Comércios só do Foursquare:**
  - restaurantes, bares, cafés, padarias e sorveterias que só o Foursquare tem entram na busca como lugares só de busca (`search_only` em `foursquare.json`, marca "· Foursquare");
  - abertos, atualizados desde 2025 e sem gêmeo no OSM nem no Overture;
  - o motor não os escolhe sozinho;
  - são 3.025 em Floripa, 2.223 em BC, 474 em Bombinhas e 47 em Urubici; a Don Zarichta Pizzaria entrou;
  - a busca de Floripa passou de 75 para 151 KB comprimidos, baixados só ao abrir a busca.
- **"Não quero perder" no formulário:** passou a carregar os lugares só de busca ao abrir. Antes eles nunca apareciam ali, como a Monte Pelmo.
- **"Sorvete por perto" (opção 3 aprovada pelo tech lead):**
  - nos dias de praia de novembro a março, o dia ganha a dica da sorveteria ou do açaí mais perto da praia, a até 1,2 km, com uma diferente a cada dia;
  - só entram lugares com duas fontes, isto é, do Overture com gêmeo aberto no Foursquare, e lanchonetes que também vendem açaí ficam de fora;
  - os dados ficam em `sweets` no arquivo de runtime: 50 em Floripa (inclusive a Monte Pelmo), 31 em BC e 11 em Bombinhas.
- **Busca:** lugares só do Foursquare aparecem depois dos do Overture.
- **Bug corrigido antes de publicar:** um lugar só do Foursquare podia receber o id de um restaurante do Overture já promovido (`a-brasileira`). Agora os ids nunca se repetem, e o `runtime.test.ts` confere isso.
- **Mãozinha de volta (pedido seguinte do tech lead):**
  - sem legenda na tela (o texto fica só para leitor de tela);
  - desenho próprio no formato da referência do tech lead (`_ui/SwipeHand.tsx`): mão direita com dois dedos esticados na diagonal, punho e setas ↑↓, só contorno, translúcida, com sombra, à direita da tela;
  - a página rola ~70 px junto com o gesto, duas vezes, e volta;
  - some no primeiro toque, roda do mouse ou tecla; com movimento reduzido fica parada e não rola;
  - o "Continuar" fica no fim da página até a pessoa rolar até ele uma vez (`IntersectionObserver`, `FORM_SEEN_KEY` no `sessionStorage`). Depois volta a ser fixo, também na volta do quiz, até um roteiro novo começar na home (`NewTripReset` na `HomeScreen`, pt e es).
- **Antes, no mesmo dia, a mãozinha tinha sido removida:** o `ScrollHint`, a legenda, o ícone e o texto saíram. No lugar, o "Continuar" do formulário (1º passo) deixou de ser fixo (`.bottomBarInline`): ele fica depois do último cartão, e no celular a pessoa passa pelas datas e pelo orçamento antes de continuar. O quiz e as outras telas seguem com a barra fixa.
- **Datas exatas no "Conte sua viagem" (pedido do tech lead, `exactDates` em `understand.ts`):**
  - "11 de maio, 4 noites" vira de 11 a 15/05; "de 11 a 15 de maio", "11/05 a 15/05" e "28 de dezembro a 2 de janeiro" também funcionam;
  - "voltando dia 15 de maio" com o número de dias calcula o início; sem o número de dias, não inventa;
  - uma data que já passou neste ano vai para o ano seguinte, e mês sozinho continua sendo só mês;
  - o cartão "Entendi" mostra "De 11 de maio a 15 de maio";
  - personas seguem em 184/184.

### 04/12/2026 (5): melhorias da entrevista com usuário (local, sem deploy)

- **"Conte sua viagem" → "Não quero perder"** (`understand-places.ts`):
  - aceita o nome como as pessoas falam: sem a cidade nem "World" no fim ("beto carrero", "projeto tamar") e, em nomes longos, sem "Mirante/Parque" no começo ("serra do rio do rastro");
  - bairro conta também como visita ("conhecer a lagoa da conceição"), mas nunca "ficar em";
  - não houve nenhum falso positivo nos 20 textos das personas, e o `eval:personas` segue em 184/184;
  - a Ilha do Campeche não está no catálogo e não é inventada.
- **Hospedagens sugeridas com link:** cada hotel de "Algumas hospedagens mapeadas" ganhou "· Reservar no Booking", que abre a busca pelo nome com as datas e o grupo. Vira link de parceiro sozinho quando a Travelpayouts aprovar o Booking.
- **Mãozinha no formulário (celular):** a pílula "Role para revisar datas e orçamento" com a mão (`ScrollHint` em `Planner.tsx`) aparece acima do "Continuar" quando há campos abaixo da dobra. Some no primeiro rolar e não volta na sessão; com movimento reduzido fica parada; no desktop não aparece.
- **Botão "×" no "Conte sua viagem":** limpa o texto e devolve o foco para a caixa.
- **Ajustes pedidos pelo tech lead em 05/12/2026:**
  - **Mãozinha:**
    - só o contorno, preto a 55% (branco a 60% no tema escuro), com um brilho na cor do fundo;
    - legenda "Role para ver datas e orçamento" numa pílula sólida, 120 px abaixo, fora do caminho da mão;
    - aparece toda vez que o formulário abre no celular, não só uma vez por sessão, e some no primeiro rolar.
  - **"Conte sua viagem":** ao atualizar a página (`PerformanceNavigationTiming.type === "reload"`), o texto começa vazio. Voltando à home por dentro do app, continua lá.
- **Cidades combinadas:** o desenho está em `docs/desenho-cidades-combinadas.md`, aguardando aprovação, com 3 perguntas.
- **Mãozinha refeita a pedido:** virou o gesto de "deslize para cima", uma mão translúcida num círculo no meio da tela, subindo em loop até o primeiro rolar. O texto fica só para leitor de tela.
- **Lista de hospedagens mapeadas:** ficou só com o nome, o tipo e "Reservar no Booking". Os links "avaliações no Google" e "site" saíram, a pedido do tech lead, por poluírem a lista.
- **Busca de lugares (`PlaceSearch`), bug já no ar:** os restaurantes promovidos pelo Foursquare ("… Jurerê") ocupavam as 8 vagas e escondiam o "Passeio por Jurerê".
  - Agora a ordem é: nome que começa com o texto, depois passeios, depois praias, trilhas e atrações, depois comida e por último os lugares só de busca.
  - A jornada no navegador usa um restaurante que ainda é só de busca.
- **Ilhas visitadas de barco:**
  - **Por que faltavam:** no OSM elas são `place=islet`, e nenhum seletor da importação lia esse tipo. Foram trazidas por `extraOsm`:
    - Ilha do Campeche (`relation 6455065`) e Anhatomirim (`relation 7107907`), em Floripa;
    - João da Cunha, a Ilha de Porto Belo (`relation 7798186`), em Bombinhas.
  - **Importação:** entraram só as 3 ilhas, coladas em `candidates/attraction.json` e `ids.json`. A importação completa de atrações trazia uma versão nova do OSM e mudava a classificação de praias, porque o `--only` não respeita o tipo já reivindicado.
  - **Fichas (`drafts`):** acesso por barco, mar calmo, sem carrinho nem cadeira de rodas, fatos com fonte e preço "a confirmar".
  - **Avisos em `notices.ts`:**
    - Campeche: cota de 800 por dia e autorização no site da prefeitura (temporada 2025/26; o aviso vale até 30/04/2027);
    - Anhatomirim: ingresso da UFSC à parte do barco, escuna saindo de Canasvieiras;
    - Porto Belo: só de barco, saindo do píer.
  - **Busca:** o texto reconhece "anhatomirim" e "ilha de porto belo" por apelidos (`ALIASES`).
  - **Sugestão automática (pedido do tech lead):** os `highlights` de `destinations.ts` ganharam `months`, `interests` e `group` (no máximo um de cada grupo por viagem).
    - Floripa: Campeche de dezembro a março, para quem quer praia sossegada ou natureza, a partir de 4 dias e criança com 4 anos ou mais; ou Anhatomirim de outubro a março, para quem quer cultura. Nunca as duas.
    - Bombinhas: Ilha de Porto Belo de dezembro a março, a partir de 3 dias.
    - Pergunta não respondida conta como sim. A ficha bloqueia quem não pode ir (barco, mobilidade).
    - O dia escolhido é o mais seco, e o aviso diz que o barco depende do mar.
    - Nos 50 perfis, 6 ganharam uma ilha (lua de mel, uruguaios, mochileiros, mergulho, Carnaval e Réveillon com adolescentes) e continuam 49 de 50 sem falha.
  - **Arvoredo:** ficou de fora. O desembarque é proibido, só dá para mergulhar na ponta sul, e a saída é de madrugada, de Ponta das Canas.
  - **Pendente:**
    - revisão das fichas pelo `travel-critic`;
    - taxa da temporada 2026/27 do Campeche (as fontes trazem R$ 15 e R$ 35);
    - dias e horários da escuna de Anhatomirim.


### 04/12/2026 (4): aluguel de carro com parceiro e checklist de cidade nova (local, sem deploy)

- **Travelpayouts ativa** (marker 816518, projeto "Roteirosc" verificado).
  - **Booking:** em análise.
  - **Rentalcars:** saiu do catálogo.
  - **QEEQ:** aprovada (5–10%, cookie de 30 dias). Abre em português e em reais, com páginas para os aeroportos FLN e NVT.
  - **Localrent e GetRentacar:** sem evidência de atuação em SC.
- **Bloco "Alugar carro no aeroporto (IATA)"** no card de chegada, só quando `version.local === "rental_car"`. Fica fora do PDF.
  - Botões em ordem fixa: Rentcars (link simples até a Awin aprovar) e QEEQ (★ parceiro).
  - A QEEQ só gera link curto por página, sem formato de deep link, então `QEEQ_LINKS` mapeia página → link e `wrap` devolve `null` para página sem link (fica simples).
  - Clique registrado como `carro-qeeq` e `carro-rentcars-sem`.
  - As URLs da Rentcars (`/pt-br/aeroportos/brasil/<slug>`) foram confirmadas pelo tech lead no navegador. Um robô recebe 403.
- **eSIM para quem vem do exterior:** bloco "Internet no Brasil (eSIM)" no card de chegada.
  - Só aparece com origem `ext-*`, em pt e em es (quem decide é a origem, não o idioma).
  - Botões: Airalo e Saily, ambos ★ parceiro pela Travelpayouts, com links curtos para a página do Brasil.
  - Texto: só funciona em aparelho compatível e desbloqueado; alternativa de chip pré-pago com passaporte; sem preço.
  - `QEEQ_LINKS` virou `PAGE_LINKS`, que serve a todo programa de link por página.
  - O clique é registrado como `esim-*` (aceito no `/api/evento`).
  - Verificação: 595 testes; `qa:layout` com 275/275; prints `esim-pt.png` e `esim-es.png`. Origem brasileira não mostra o bloco.
- Distâncias: a perna de chegada aparece arredondada ("143 km", não "142.6 km") e a distância entre paradas sai no formato do idioma ("3,4 km").
- **Reservas em destaque (pedido do tech lead):**
  - Tirei a "★ parceiro" e o aviso por bloco. Os botões de reserva ficaram fortes, na cor da marca, iguais para todas as opções.
  - "Antes de ir" ganhou atalhos com os mesmos links (chips) em hospedagem, passagem, carro e eSIM, mais a linha "Reserve pelos links do Roteiro SC: você paga o mesmo preço e ajuda a manter o app grátis".
  - A linha só aparece se houver parceiro no roteiro, porque sem parceiro a frase seria falsa.
  - Ela é a identificação exigida pelo CDC (art. 36) e pelo CONAR. O tech lead aceitou mantê-la, então não remover sem nova decisão.
  - O `/sobre` foi atualizado.
  - "Google Vuelos" no espanhol.
  - Revisto em seguida pelo tech lead:
    - Os botões voltaram ao contorno de antes, e cada bloco de reserva fica numa faixa para chamar atenção.
    - Depois da revisão do `ux-critic`, a faixa (`.offerBand`) ficou branca com moldura azul e barra de 4 px, porque o laranja se confundia com o aviso de alta temporada.
    - Cada faixa tem o ícone do serviço no título, e a nota "buscas já preenchidas" aparece uma vez por card.
    - A linha do coração ganhou a mesma barra azul.
    - O link do checklist não quebra mais longe do ponto.
    - **Selo por faixa (`.offerTag`), proposta do `ux-critic`:** uma pílula pequena sobre a borda superior, sempre com algo verdadeiro: "Ida e volta" (voo), "Na chegada" (carro), "Antes de embarcar" (eSIM), "Busca pronta" (ônibus e hospedagem).
    - A nota "Buscas prontas: você reserva direto no site." virou uma linha só, antes do primeiro bloco de reserva do Resumo.
    - Em "Antes de ir", os chips viraram um link discreto depois de cada item, "· Reservar no X", que leva ao parceiro quando o item tem um e, senão, à primeira opção.
    - Quem não chega de avião vê "Alugar carro em Florianópolis/Navegantes (retirada no aeroporto)" (`carPickupCity`).
- **Checklist de cidade nova** em `docs/checklist-nova-cidade.md`. O `booking.test.ts` falha se o aeroporto de algum destino não tiver as páginas de carro.
- Verificação:
  - testes e typecheck passam;
  - `qa:layout` deu 275/275 sem problemas;
  - prints de Urubici (FLN) e BC (NVT) em `.cache/qa/carro/`.

### 04/12/2026 (3): plano de dados, primeiras etapas (local, sem deploy)

Aplicação do [plano-dados.md](plano-dados.md), aprovada pelo tech lead. Antes disso, o lote de Lighthouse foi publicado (script da Travelpayouts removido depois da verificação; `/planejar` sem salto de layout). No celular: home 88 e `/planejar` 77 em desempenho, 100 no resto.

- **Avisos de época e de lugar** ([src/prototype/notices.ts](../src/prototype/notices.ts)): ficaram em TypeScript com pt/es, e não em `rules.json`, porque o `LocalRule` só tem texto em português e o motor nunca o leu. Cada aviso tem fonte, data de conferência e `validUntil`.
  - **No Resumo** (`Itinerary.notices`, com a fonte ao lado):
    - **TPA de Bombinhas:** de 15/11 a 15/04, só quando há carro. R$ 40 até 15/04/2027; depois disso o aviso some até a fonte ser conferida de novo.
    - **Réveillon:** BC e Floripa.
    - **Carnaval:** BC e Floripa, com a semana calculada pela Páscoa.
  - **Na própria parada** (`Stop.notes`):
    - **Corvo Branco:** estrada de terra e obras; gelo só de maio a setembro.
    - **Beto Carrero com pet:** "confirme com o parque".
  - Teste: `notices.test.ts`.
- **Hospedagem do Overture como exemplo no "Onde ficar"** (`lodgingExamples` em `src/data/import/overture.ts` e `overtureLodging` em `runtime.ts`):
  - **O que entra:** confiança ≥ 0,9, com o tipo dito pelo próprio nome (pousada, hostel, hotel, camping, cabana/chalé). A categoria do Overture classifica casa de repouso e agência como hospedagem, e o `private_lodging` traz título de anúncio no lugar do nome, por isso fica fora.
  - **Ordem e categoria:** entram depois das do OSM e nunca como luxo. O bairro é o centro mais próximo da mesma região, até 1,5 km.
  - **Quantidades:**
    - Floripa: 221 → 627;
    - BC: 66 → 360;
    - Bombinhas: 67 → 197;
    - Urubici: 42 → 112.
  - Saem do arquivo de busca, para não aparecer em dobro. A nota da lista cita o Overture.
  - Pioneiros (BC) e o campo de Urubici passaram a ter exemplos econômicos.
- **Overture de BC importado:** 1.957 lugares fora do OSM (bar 172, hospedagem 562, restaurante 1.223), release 2026-11-18.0.
- **Foursquare OS Places, importado** (`npm run data:foursquare`; `HF_TOKEN` no `.env.local`, porque o dataset é restrito no Hugging Face; uma consulta DuckDB para as 4 áreas, ~70 s, com cache em `.cache/foursquare/`). Fica em arquivo próprio, `data/<dest>/foursquare.json`, separado do ODbL, com o NOTICE em `data/br/foursquare-NOTICE.txt` e o crédito em `/creditos`. Calibração com os dados reais:
  - **Gêmeo:** mesmo nome a até 80 m. Só confirma se estiver aberto e tiver sido atualizado desde 2025; ~90% dos gêmeos são de 2025-26.
  - **Promoção** (`promotedMeals`): restaurante e bar do Overture com confiança ≥ 0,8 e confirmados pelo Foursquare passam a ser escolhidos pelo motor.
    - Ficam fora sorveteria, açaí, padaria e doceria (uma sorveteria virava jantar), além de "winery", que em Floripa são lojas.
    - O nome passa pelo mesmo `isPresentable` do OSM.
    - Entram com −1 de completude, preenchendo lacunas sem tomar o lugar do OSM revisado.
    - Restaurantes no runtime:
      - Floripa: +961 (de ~480 para ~1.440);
      - BC: +385 (Taquaras ganhou restaurantes);
      - Bombinhas: +87;
      - Urubici: +19.
  - **Fechados:** lugar nosso cujo único gêmeo tem `date_closed` sai do runtime e da busca. São 82 em Floripa (ex.: Academia da Cerveja, fechada em 2014), 22 em BC, 2 em Bombinhas e 1 em Urubici.
  - **Casas noturnas,** só para a curadoria (o motor não usa): "Night Club" ou "Beach Club" atualizados desde 2025, sem nomes adultos.
    - Floripa: 70, inclusive P12, Pacha, Posh e Café de la Musique.
    - BC: 39, com Warung Beach Club e Green Valley; o Warung aparece aberto.
    - Bombinhas: 6.
  - **Efeito nos 50 perfis:** 19% das refeições vêm do Overture e a avaliação subiu para 49/50; o caso mãe e filho em BC voltou a caber no orçamento.
  - **Peso:** os dados de Floripa no celular passaram de 56 para 109 KB comprimidos, só na tela do roteiro.
  - **Ainda sem rascunho:** os promovidos têm afinidade neutra. Rodar o enriquecimento e a revisão do `travel-critic` neles é o próximo passo de qualidade.
- **Curadoria por cidade, só levantamento:** com fonte nos dados temos Bar do Boni e Café de la Musique (OSM), Posh Club (Overture, 0,77), Vinícola Serra do Sol (Overture, 0,94) e Aventura Pirata em BC (OSM). Thera, Pericó, Villa Francioni, Quinta da Neve, P12, Pacha e Stage não estão no OSM nem no Overture. As categorias "winery" do Overture em Floripa são lojas (Ponto do Malte, Abreu Garcia), ou seja, ruído. Nada foi ligado ao motor: falta a revisão do tech lead.
- **Cadastur, campos conferidos** (dados.turismo.gov.br, ODbL, XLSX trimestral; o último é o 3º trimestre de 2026):
  - **Agências:** CNPJ, nome fantasia, situação, município, site, validade do certificado, segmentos e número de embarcações. **Sem coordenada.**
  - **Guias:** pessoa física, com nome, telefone e e-mail pessoais. **Não usar** (LGPD).
  - **Agências regulares:** Floripa 602 (92 com barco ou segmento náutico), BC 173, Itapema 51, Penha 36, Bombinhas 31, Urubici 13, Porto Belo 12.
  - O selo só faz sentido quando houver passeios curados para casar por nome e município.

### 04/12/2026 (2): avaliação com 50 perfis, coordenadas no lugar certo e popup do mapa

**Avaliação com 50 perfis** (pedido do tech lead depois de um teste de BC low cost com praia deserta que veio caro e com avião):
- **O que foi montado:**
  - **casos:** `src/prototype/__fixtures__/trip-personas.json` traz 50 viajantes (famílias com bebê, 3 gerações, idosos, casais, amigos, mochileiros, argentinos e uruguaios, pet, cadeirante, "Me recomende"), com o que digitam e escolhem e o que esperam receber;
  - **avaliador:** `trip-personas.eval.ts`, rodado por `npm run eval:trips`, aplica as checagens automáticas (orçamento, chegada, praia sossegada, noite, trilha, mar agitado, programas pagos) e gera um relatório para os agentes;
  - **avaliação qualitativa:** dois `travel-critic` deram nota de 1 a 5 se colocando no lugar de cada pessoa, e o `product-critic` olhou o conjunto.
- **Correções no motor:**
  - com Econômico ou Mochileiro, todas as versões chegam e circulam do jeito barato (ônibus de até ~14 h, ônibus urbano);
  - a categoria Mochileiro é respeitada quando há orçamento, e os programas grátis vêm primeiro para ela;
  - praia lotada leva −6 para quem pediu sossego ou marcou evitar multidão;
  - a versão "Sossego" de BC saiu de Meia Praia (lotada) e foi para a Interpraias (base Taquaras);
  - nunca aparecem duas versões com a mesma base e a mesma categoria, e a versão "gastando menos" desce só um degrau de categoria;
  - região sem programa (Rio do Rastro) não recebe dia próprio, o que acabou com o "dia livre" em Urubici;
  - com "jantar e cama" ou com idosos, o jantar é às 19h30 no máximo;
  - monumento público conta como grátis, e atração sem preço conhecido aparece como "a confirmar" (antes, "R$ 0–40");
  - **dados com revisão pendente:** novas praias lotadas (norte de Floripa, Canto da Praia) e de mar agitado (Moçambique, Prainha do Leste, Mole, Joaquina; Quatro Ilhas, Mariscal, Morrinhos, Tainha, Cação e Canto Grande, este de mar de fora).
- **Resultado:** de 41/50 para 48/50 nas checagens automáticas. As 2 falhas que restam ficam até 3,5% acima do teto estimado. O que depende de curadoria ficou nas Pendências do CLAUDE.md.

**Coordenadas:** o Overpass "out center" usa o centro do retângulo do lugar. Em praia em meia-lua, isso cai no mar (a Praia Central de BC estava a 921 m da areia).
- `npm run data:fix-geo -- --all` lê a geometria na API do OSM e leva o ponto para a borda mais próxima quando ele cai fora da área, ou fica fora da linha da trilha.
- As correções ficam em `data/<destino>/geo-fixes.json`, e toda importação volta a aplicá-las.
- 106 lugares foram corrigidos nos 4 destinos.

**Mapa e roteiro:**
- clicar no número ou no item rola até a parada, o destaque some com fade e o popup fica aberto;
- rolar com a mão (mais de 120 px) fecha o popup;
- o popup não tem mais "Ver no roteiro" nem "Rota" no desktop; no celular fica só "Ver no roteiro";
- o menu ⋯ de restaurante, bar e atração mostra só "Avaliações", que já abre o Google Maps.

### 04/12/2026: custo que acompanha o roteiro, botões com parceiro, Personalizar vivo e coruja

**Notas:** sem Tripadvisor. O link "Avaliações" (Google Maps) no menu ⋯ resolve.

**Custo dinâmico:**
- `itineraryCosts` (`engine.ts`) soma as paradas: passeios pelo meio da faixa de cada parada, refeições pela base diária ajustada pelo restaurante, bar à noite. O que é "a confirmar" (parque, trilha) fica sem valor e entra na contagem.
- Os cartões das sugestões usam o mesmo cálculo: o número do cartão é o do roteiro ao abrir.
- A tela diz "Estimativa atualizada com as suas mudanças".
- Teste: `src/prototype/costs.test.ts`.

**Botões de reserva:** decisão do tech lead depois de ouvir produto, UX e comercial: mesmos botões, e o afiliado só troca o link.
- Hospedagem: Booking + Airbnb (Hostelworld no Mochileiro). Ônibus: ClickBus + Buser. Voo: Google Voos + Skyscanner.
- O link de parceiro ganha "★ parceiro" e `rel=sponsored`; o aviso só aparece em bloco com parceiro.
- O clique sem parceiro é registrado como `-sem`.

**Personalizar vivo:** 5 opções novas em `tuneQuiz(destino, lang, trip)`, cada uma só aparece quando se aplica:

| Opção | Quando aparece | O que faz no motor |
|---|---|---|
| "Programas grátis primeiro" (`gratis`) | Econômico, Mochileiro ou orçamento informado | Bônus para o que é grátis, penalidade para o pago e a tarde sem atração forçada |
| Trilhas leves, médias ou puxadas (`trilha`) | Destino escolhido | `affinity.effort` do rascunho: "leve" ≤ 0,35, sem dado nunca entra no "leve" |
| "Dirigir à noite: prefiro evitar" (`dirigir`) | Viagem de carro | Pôr do sol a até 8 km da base e jantar perto dela |
| "Soneca das crianças" (`soneca`) | Criança de até 5 anos | Tarde a partir das 15h30 |
| "Um dia mais leve no meio" (`folga`) | 5 dias ou mais | O dia do meio fica com manhã, almoço e jantar |

- Cada opção tem teste de que muda o roteiro.
- **Depois (precisam de curadoria):** praia com estrutura, passeio de barco, nascer do sol, troca de dia por chuva.

**Coruja + seta** (`PersonalizeTip.tsx`):
- **Quando aparece:** balão acima do botão "Personalizar", só na 1ª vez em cada aparelho (`planejai:dica-personalizar`).
- **Quando some:** ao tocar, ao rolar, depois de 8 s ou ao abrir o painel.
- **Posição:** abre para o lado com espaço (à esquerda no celular).
- **Depois:** um ponto laranja no botão até o primeiro uso (`planejai:personalizar-usado`).
- **Medição:** evento `dica`.

**Travelpayouts:** script de verificação só na home (`src/app/(pt)/(app)/page.tsx`), publicado em 04/12. No painel deles, manter desligadas as ferramentas que reescrevem links.

### 03/12/2026 (2): clima histórico com uso comercial e base dos afiliados

**Clima histórico sem Open-Meteo.** A API gratuita do Open-Meteo não permite uso comercial; a previsão já tinha saído dela em 01/12.
- **Fontes novas** (`src/data/import/climate.ts`, comando `npm run data:climate -- --all`, sem mexer nos lugares):
  - **NASA POWER** diário de 2016 a 2025: temperatura, chuva, dias de chuva e vento;
  - **NOAA OISST**: normais mensais de 1991 a 2020 da temperatura do mar, pelo servidor da NOAA PSL;
  - **altitude:** na serra (acima de 400 m), a temperatura é levada à altitude real do ponto (relevo SRTM pela OpenTopoData, −6,5 °C/1.000 m). Sem isso, Urubici ficava 1 a 6 °C mais quente.
- **Efeito:**
  - **Grade mais grossa (~50 km):** regiões vizinhas do litoral passam a ter os mesmos números (Norte, Sul e Centro de Floripa).
  - **Leste de Floripa:** cai numa célula de mar e é a única com vento próprio (E de janeiro a março).
  - **Floripa ficou mais perto das normais do INMET:** máxima de janeiro de 29 °C.
- **Guias:** o `copywriter` trocou as fontes em 22 guias e reescreveu as afirmações que mudaram. Exemplos: o vento por mês no guia do lado da ilha; o mar frio de junho a setembro; "o Sul é mais fresco" saiu; a chuva no verão de BC. Em Urubici, as frases do sudoeste mais frio e da mínima de julho perto de 7 °C voltaram depois da correção por altitude.
- **Créditos e textos do roteiro:** passam a citar NASA POWER e NOAA.

**Base dos afiliados** (decisões do tech lead: pessoa física, só aparece o que paga, busca filtrada):
- **`src/prototype/affiliates.ts`:** `AFFILIATES` vazio. Sem aprovação, sem botão: hoje "Como chegar" e "Onde ficar" não mostram nenhum link de reserva.
- **`booking.ts`:**
  - `monetized()` mostra só os links de programas aprovados, embrulhados com o nosso id;
  - `roomsFor()`: casal ou família = 1 quarto, senão 1 a cada 2 adultos;
  - nota 7+ (`nflt=review_score=70`). Confirmar, depois da aprovação, que o redirect do afiliado mantém os parâmetros.
- **Botões:** `rel="sponsored nofollow noopener"`, a marca "parceiro" e o aviso "Reservando por estes botões, você ajuda a manter o Roteiro SC grátis…".
- **Passagem já comprada:** com `chega`/`parte` informados, a busca de passagem não aparece.
- **Clique por tipo e programa:** tabela `clicks` no D1 (`migrations/0002_clicks.sql`, aplicar no remoto no próximo deploy).
- **Teste:** o motor não importa `booking.ts` nem `affiliates.ts`.
- **`/sobre`:** "Como o Roteiro SC se sustenta" explica os botões de parceiro.
- **Pesquisa para pessoa física** (resumo em `docs/plano-monetizacao.md`): Travelpayouts (Booking e Agoda), Quero Passagem na Awin, Civitatis. Voo fica sem programa por ora. O tech lead faz os cadastros depois.

### 03/12/2026: lançamento para o Google, medição anônima e o PDF/WhatsApp trazendo gente

Uma entrevista com um dono de agência trouxe 8 pedidos (número do voo, datas no texto, previsão mudando o roteiro, quartos, filtros de hotel, estacionamento). O plano foi feito, e o tech lead decidiu:
- **Adiado:** API de voos (plano grátis da AeroDataBox, quando voltar), datas, previsão, hospedagem e estacionamento.
- **Agora:** SEO e alcance.

**Indexação ligada** (`SITE.indexable = true`, só local até o deploy):
- **hreflang:** pt-BR/es/x-default só onde há tradução real, que são a home e os créditos (`LANG_PAIRS` e `langAlternates` em `site.ts`). Os guias, só em português, não têm hreflang.
- **Sitemap:**
  - ganhou `/es` e `/es/creditos`, com os alternates;
  - as datas vêm de `REVIEWED` em `site.ts`. **Atualize essa data quando mudar o texto da página.**
- **`src/app/seo.test.ts` cobre:**
  - indexação ligada;
  - `robots` sem bloqueio;
  - sitemap sem tela da ferramenta e sem query;
  - todo guia, hub e lugar presente;
  - datas válidas;
  - pares de hreflang;
  - title e description sem repetição.
- **Checagem local:** as 58 URLs do sitemap respondem 200, com `index, follow` e canonical igual à própria URL.
- **FAQ visível:** fica para depois. O schema não tem FAQ, e o resultado rico do Google é limitado.

**Medição anônima (funil):**
- **Rota:** `POST /api/evento` com `{e, destino, via}`. A validação fica em `src/app/api/evento/event.ts`, porque um arquivo de rota só pode exportar os handlers.
- **Tabela no D1:** `events(day, event, destino, via, n)`, com upsert (`migrations/0001_events.sql`). Não guarda IP, navegador, cookie nem id.
- **Filtros:** bots (inclusive o `HeadlessChrome`, por isso o QA não conta) e requisições de outros sites são descartados.
- **Eventos:**
  - `inicio`: o formulário, no `PlanejarClient`;
  - `roteiro`: uma vez por destino, dias e versão por aba;
  - `pdf`: no `beforeprint`, para contar também o Ctrl+P;
  - `compartilhar`;
  - `reserva`: o clique num link de busca.
  - Helper: `src/app/(pt)/(app)/_ui/track.ts` (`sendBeacon`).
- **Origem da visita (`via`):** um script inline no `RootDocument` (zero JS no pacote) guarda na aba, nesta ordem:
  - o parâmetro `via` ou `utm_source`;
  - o host do referrer;
  - `guia-<host>` quando a pessoa chega por um guia (`/destinos`).
- **Links curtos dos vídeos:** `/v/vNN` (e `/es/v/vNN`) redirecionam para `/?via=video-vNN`.
- **Leitura:** `npm run metrics` (produção) e `npm run metrics -- --local`. O funil sai por semana e por origem.
- **Privacidade:** a página ganhou a seção "Contagem anônima de uso" (atualizada em 3/12).
- **Antes do 1º deploy:**
  - `npx wrangler d1 create roteirosc`;
  - pôr o id em `wrangler.jsonc` (hoje há um id de mentira);
  - `npx wrangler d1 migrations apply roteirosc --remote`.

**O PDF e o WhatsApp trazendo gente:**
- **`/r?...`** (pt e es, `src/app/(pt)/(app)/r/`):
  - renderiza no servidor só a prévia (`og:title` "Roteiro de 3 dias em Urubici com crianças" e a descrição com o grupo);
  - depois leva a `/roteiro` com `location.replace`;
  - é `noindex`.
- **Links que passam a usar `/r`:** "Compartilhar" (`via=link` ou `via=wa`) e o link do PDF (`via=pdf`, refeito no `beforeprint`).
- **Roteiro compartilhado:** ganhou o botão "Montar o meu roteiro", que abre o formulário com o mesmo destino e os mesmos dias.
- **Rodapé do PDF:** "Quer montar a sua viagem? Montar o roteiro é grátis em roteirosc.com.br" (`via=pdf`).

**Revisão do `seo-critic` (03/12):** nada impede ligar a indexação. `/r` (`noindex`, fora do sitemap) e `/v` (307) não causam problema.
- **Nunca** pôr link para `/r` numa página indexável.
- **FAQPage:** não. O resultado rico do Google é só para sites de governo e de saúde. Seções de perguntas visíveis podem entrar depois, guia a guia, com base no Search Console.
- **Regra das primeiras semanas:** publicar 2 a 3 guias por semana, nunca em lote, e não mudar títulos nem slugs.
- **Depois do deploy, nesta ordem:**
  1. Conferir `/robots.txt` e `/sitemap.xml` (200, sem `noindex`) e `curl -sI https://roteirosc.com.br/ | grep -i robots` (não pode ter `X-Robots-Tag`).
  2. Search Console → Sitemaps: enviar `/sitemap.xml`.
  3. Inspeção de URL, uma por vez ("Testar URL ativa" e "Solicitar indexação"): `/`, `/destinos`, `/destinos/florianopolis`, `/destinos/florianopolis/3-dias`, um guia de Urubici, um de Bombinhas, um de BC e `/es`. Em cada uma, o canonical declarado tem que ser igual ao escolhido pelo Google.
  4. Inspecionar `/roteiro?destino=florianopolis&dias=3`: tem que dar "Excluída pela tag noindex".
  5. Bing Webmaster: importar do Search Console e enviar o sitemap.
  6. Aos 3 e 7 dias, ver o relatório Páginas. "Descoberta, mas não indexada" é normal no começo.
  7. Aos 14 dias, ver as consultas e escolher 3 guias para reforçar.
  8. Em paralelo: 5 a 10 links reais (bio do Instagram e do TikTok, parceiros).

**Plano de vídeo e pousadas:** `docs/plano-videos.md` (`marketing-strategist`), com:
- 10 roteiros de vídeo sem rosto;
- calendário até o Carnaval;
- kit de 10 pousadas;
- critérios para dobrar ou matar o canal em ~02/01/2027.

**Conteúdo:** lote de 8 guias escritos pelo `copywriter`. O `travel-critic` pediu correções em todos e o `copywriter` as aplicou.
- **Fila de publicação:** `ALL_CONTENT_PAGES` (todos, com o filtro de qualidade) × `CONTENT_PAGES` (só os com `publicadoEm` ≤ data do build). Um guia da fila só vai ao ar no primeiro deploy na data ou depois dela.
- **Datas:**
  - 03/12: Floripa em janeiro, Carnaval 2027 e saindo de Curitiba;
  - 10/12: BC no verão com crianças, saindo de Porto Alegre e saindo de São Paulo;
  - 17/12: Bombinhas em 3 dias e Urubici no fim de semana.
  - **Um deploy por semana publica a fila.**
- **Motor (`travel-critic`):** na serra, o pôr do sol fica sempre a até 8–12 km da hospedagem, porque a volta é de noite, com curva e neblina. Lugares em `noSunset` (`local-facts.ts`) nunca entram no pôr do sol; hoje só o Morro da Igreja, que tem horário do ICMBio.

**Proteção de SEO (pedido do tech lead):**
- **Regra:** a seção "Guardrail de SEO" do CLAUDE.md lista o que pede alerta antes.
- **`src/app/seo.test.ts` barra:**
  - URL publicada que some;
  - title publicado que muda;
  - mais de 3 guias novos por semana.
- **Registro:** o que está no ar fica em `src/app/seo-published.json`, atualizado com `npm run seo:snapshot` depois de cada deploy.

### 02/12/2026 (7): tela "Montando sua viagem" com arte por destino

**Arte (`planejar/montando/TripArt.tsx`)**
- SVG e CSS, sem biblioteca. A coruja voa pela rota e pousa num marco de cada destino:
  - Florianópolis: torre da Ponte Hercílio Luz, com o casario;
  - Urubici: Pedra Furada, com araucárias e neblina;
  - Bombinhas: mastro de um barco na enseada, com farol;
  - BC: prédio mais alto, com a roda-gigante e o bondinho.
- Destino sem desenho próprio recebe uma cena genérica de litoral.
- "Me recomende" mostra a cena do destino já escolhido.
- Com movimento reduzido, a cena fica parada e a coruja já pousada. No tema escuro, nuvens e sol ficam mais suaves.
- Revisada pelo `ux-critic`.

**Passos personalizados, com o que a pessoa preencheu:**
- origem, distância e modo;
- dias e grupo ("um casal e crianças de 5 e 9");
- pôr do sol do mês (NOAA);
- interesses do quiz;
- orçamento com os 10% de reserva, ou os lugares pedidos.

**Acessibilidade:** a frase da coruja é o único `role=status`; cada passo diz "(concluído)" ou "(em andamento)" para leitor de tela.

### 02/12/2026 (6): páginas de lugar, guarda de layout, reserva que replaneja, Corvo Branco e bate-volta

**Páginas de lugar:**
- 18 páginas em `/destinos/<cidade>/<id>`, com desenho em `docs/desenho-paginas-lugar.md`;
- texto em `content/lugares/`, escrito pelo `copywriter` e conferido pelo `travel-critic`;
- a página traz "Bom saber" (regras locais), "Perto daqui" e os guias que citam o lugar;
- o filtro de qualidade fica em `place-pages.test.ts`.
- **Fatos com validade:** fontes com `validoAte` e lugares fechados com `skip.revisarEm`. O teste falha na data.
- **Retiro dos Padres:** tem acesso por rua; o rascunho e 3 guias foram corrigidos.

**Guarda de layout (`npm run qa:layout`, Playwright):**
- as duas jornadas em 11 aparelhos e motores, de 320 a 1440 px;
- verifica rolagem lateral, sobreposição (linha a linha), controle cortado pela borda e texto vazando;
- é obrigatório na `/revisao`.
- **O que ele achou e foi corrigido:**
  - a barra do topo e os botões PDF/Compartilhar estouravam em 320 px;
  - os grids `.stack` alargavam a página (agora `minmax(0, 1fr)`);
  - o tipo da parada passou a quebrar linha no celular;
  - fundo sólido onde não há `color-mix` (iOS anterior a 16.2);
  - `-webkit-backdrop-filter` onde faltava;
  - menus limitados à largura da tela.
- **WebKit no Linux:** precisa de `sudo apt-get install -y libevent-2.1-7t64 libavif16` (instalado em 02/12/2026). O VS Code em snap vaza a `libpthread` antiga do snap no ambiente, e o processo de rede do WebKit quebra com "internal error". Por isso o `qa:layout` abre os navegadores sem as variáveis `SNAP*`, `GTK_*`, `GIO_*` e `LOCPATH`.
- **Resultado com WebKit:** 275 de 275 sem problema.
- **Bolinha numerada da parada:** era um oval de 20×24 com número de 16 px, porque o atalho `font: … inherit` é inválido e foi descartado. Agora é um círculo de 20 px com número de 11 px centralizado, e uma checagem do `qa:layout` impede que volte a ficar ovalada.

**Reserva replaneja:**
- com `hosp`, o hotel vira a base efetiva: região de cada dia, clima e vento, bônus do bairro, e as 3 versões ("Tudo planejado a partir da sua hospedagem");
- o hotel digitado no formulário espera os hotéis do Overture antes de casar o nome;
- remover a reserva replaneja;
- a passagem fixa `chegada`.

**Urubici (`travel-critic`, produto e UX):**
- **Importação de pontos de fora do município:** `extraOsm` em `destinations.ts` traz só esses pontos, sem a cidade vizinha inteira:
  - o corte da Serra do Corvo Branco (node 5494608421, na divisa);
  - o Mirante da Serra do Rio do Rastro (node 767990618, em Bom Jardim da Serra), numa região própria e sem vizinhas.
- **Clássicos (`highlights`):**
  - o motor põe o Corvo Branco sozinho, num roteiro novo, com carro, 3 ou mais dias e sem criança menor de 6 anos;
  - de manhã (horário do rascunho), com o aviso de obra na SC-370;
  - não é marcado como "Pedido".
- **Bate-volta (`dayTrips`):**
  - um único cartão "Bate-volta de um dia: …" no topo do Resumo, depois do roteiro pronto;
  - aparece só com carro, ritmo diferente de tranquilo, dias mínimos, sem criança abaixo da idade e com interesse em natureza (ou nenhum interesse escolhido);
  - "Pôr no roteiro" põe o lugar em `quero` e ele ocupa um dia inteiro do meio, o mais seco: saída às 8h, volta às 15h30, com a dica de neblina e SC-390;
  - "Agora não" esconde o cartão no aparelho;
  - Floripa, BC e Bombinhas ainda não têm bate-volta curado: produto e `travel-critic` sugerem começar só por Urubici (São Joaquim depois) e por Porto Belo, em Bombinhas.

### 02/12/2026 (5): Lighthouse, fotos próprias, número das paradas, hubs com texto próprio

**Lighthouse, medido no site e no build local:**
- **SEO:** a única falha em todas as páginas é o `noindex`, que é de propósito. Com `SITE.indexable`, as páginas públicas vão a 100. O /roteiro fica em 63 por desenho (`noindex, follow`, estado na URL).
- **Boas práticas: de 78 para 100.** As fotos do Commons saíram do hotlink, que gravava cookies de terceiros:
  - `npm run data:photos:local` baixa as miniaturas de 500, 960 e 1280 px e grava WebP em `public/fotos/<dir>/<id>-<hash>-<w>.webp`, com cache imutável;
  - o `data:runtime` grava `local` na foto, e o `photoSrc` usa a cópia;
  - o Unsplash continua em hotlink, como pedem as regras da API.
- **Performance:**
  - CSS embutido (`experimental.inlineCss`);
  - sem animação de entrada no título da home (ele é o LCP);
  - Inter com `display: optional` e `preload: false`: a troca de fonte depois da primeira pintura empurrava o LCP;
  - o primeiro mapa do roteiro só é montado na primeira interação ou depois de alguns segundos ociosos. No desktop, o TBT caiu de 3,9 s para 80 ms.
- **Notas no build local:**
  - desktop: 97 a 100;
  - celular: guia 97, hub 90, home de 83 a 93 (oscila; o peso é o JS do React e do Next);
  - o roteiro no celular continua em 63 (motor e dados no aparelho). Melhorar exige dividir o destino por região ou usar um worker; fica pendente.
- **Acessibilidade:** `--ok` mudou de `#1f8a4c` para `#187a42` (4,37 → 5,4).

**SEO (`seo-critic`):**
- `content/hubs/<cidade>.json` (`CityHubContent`) com title, description, introdução própria e "Para começar"; antes, o parágrafo era igual em todas as cidades;
- home com "Como funciona", "Por que dá para confiar" e JSON-LD de `WebSite` e `Organization`;
- imagem de compartilhamento 1200×630 (`opengraph-image.png` e `/og.png`) e `twitter: summary_large_image`;
- `not-found` nos guias.
- **Pendentes para o lançamento:**
  - hreflang pt/es só na home;
  - `/es` no sitemap;
  - `lastModified` real;
  - FAQ visível;
  - blocos "Quando ir", "Como chegar" e "Onde comer" nos guias.

**Roteiro:**
- cada parada tem o número e a cor do pin do mapa (`pin` em `StopView`);
- a moldura de "acabou de trocar" agora fica atrás da parada e não cobre o "~X h livres" da parada seguinte;
- "Escolher outras datas" abre o formulário em `#datas` e desliza até o cartão "Quando", que brilha por um instante.

**Outros:**
- foto do Beto Carrero removida (override `null`);
- decisão de receita registrada no CLAUDE.md: montar o roteiro é sempre grátis, e a receita vem das reservas (afiliados) e de parcerias;
- desenho das páginas de lugar e dos fatos com validade em `docs/desenho-paginas-lugar.md`, aguardando ok.

### 02/12/2026 (4): guias de Balneário Camboriú, fotos do MTur, "grátis" e legenda das fotos

**6 guias de BC** (`content/balneario-camboriu/`), escritos pelo `copywriter` e conferidos pelo `travel-critic` (13 correções aplicadas):
- os guias: o que fazer, praias, onde ficar, com crianças, Beto Carrero saindo de BC e 3 dias;
- o 3 dias é para família, com o Beto Carrero no dia 2;
- BC ganhou hub (6 guias).

**Correções do `travel-critic` que ficam como regra de texto:**
- **Bandeira Azul:** 2026/27 só para Estaleiro, Estaleirinho e Taquaras; Penha a confirmar.
- **Morro do Careca:** acesso fechado desde set/2025, sem data de reabertura; o Skyglass tem inauguração prevista para jul/2027.
- **Praia do Pinho:** a liminar protege os naturistas contra prisão, sem autorizar a prática.
- **Criança:** só Laranjeiras e Praia Central de Itapema; Taquaras é funda; no Estaleiro, ficar na areia; guarda-vidas e bandeira vermelha na Praia Central.

**Motor e dados:**
- `rough` em `local-facts.ts` (Buraco, Taquarinhas, Estaleiro, Praia Grossa, com fonte): fora de roteiros com criança abaixo de 12 anos ou idosos;
- no rascunho do Buraco, `beach_quiet` passou de 0,6 para 0,1;
- `skip` com fonte para o Morro do Careca e o Mirante do Encanto (fechados);
- Unipraias só de manhã (última subida à tarde).

**Fotos de BC:**
- busca nas categorias do Commons (`scratchpad cc/crawl.mjs`) e folhas de contato para o `travel-critic`;
- 10 fotos escolhidas, quase todas do MTur (domínio público, 2018);
- a prévia de BC passou de 3 para 13 fotos;
- sem foto que preste para: Mirante da Barra, praias de Itapema (exceto Meia Praia), Estaleiro, Estaleirinho, Pinho e Taquaras.

**"Grátis" (SEO + growth):**
- **onde entrou:**
  - selo "Grátis, sem cadastro" (es: "Gratis, sin registrarte");
  - title da home "Roteiro de viagem grátis por Santa Catarina | Roteiro SC";
  - description "Planejador de viagem gratuito…";
  - cartão e convite dos guias;
  - seção "Como o Roteiro SC se sustenta" no /sobre.
- **onde não entra:** títulos dos guias, H1 e botão principal.
- **medição:** CTR no Search Console depois de `SITE.indexable`.
- **promessa:** sempre "montar o roteiro é grátis", nunca "o site é sem anúncios".

**Legenda de crédito nas miniaturas:**
- abre como cartão embaixo da foto (`.photoInfoThumb`), em vez de quebrar palavra por palavra dentro de 90 px;
- links brancos e sublinhados.

### 02/12/2026 (3): pendências de BC, marca azul, navegação dos guias e Worker `roteirosc`

**Balneário Camboriú (pendências do `travel-critic`)**
- **Jantar com criança abaixo de 10 anos:** logo depois do pôr do sol, até as 20h (`anchorOf`, em `engine.ts`). Antes saía às 20h30 no verão.
- **Plano B de chuva:**
  - o aquário (`tourism=aquarium`) passa a contar como lugar coberto;
  - dia só de refeições (chegada à noite) fica sem plano de chuva;
  - com poucos lugares cobertos, um lugar pode voltar em outro dia, nunca no dia seguinte (`lastRain`). Em BC, os dias alternam entre o Oceanic Aquarium e o Classic Car Show.
- **Dica "esticar a noite":** um bar diferente a cada noite (`barsTipped`).
- **Baladas:** `amenity=nightclub` entrou no seletor de bares (`overpass.ts`), mas o OSM não tem balada com nome em BC hoje. A noite de festa de verdade (Barra Sul, casas noturnas) depende de dado com fonte: mapear no OSM ou importar do Overture e revisar.
- **Fotos de Penha e Itapema:** o Unsplash só tem fotos sem local confirmado (duas marcadas "Itapema" com a coordenada genérica da cidade, já descartadas antes). Pela regra de fotos, ficam sem foto.
- **Traslado até o Beto Carrero:** já coberto pela dica `parkNoCar`, que aparece quando a versão não tem carro.
- **Testes:** `src/prototype/day-rules.test.ts`.

**Marca azul (sugestão do `ux-critic`, a pedido do tech lead)**
- O teal `#0a7d87` virou azul-mar `#0b6fa4`:
  - `brand-strong` `#085681`, `brand-soft` `#e3f1f8`;
  - no escuro, `#5bb6e0` / `#8fd0ee` / `#12303f`, com `brand-ink` `#04202c`;
  - os neutros foram para cinza-azulado (`bg` `#f4f7f9`, `muted` `#566872`…).
- Todos os contrastes foram medidos e passam no AA. O laranja de acento fica, mas nunca como cor de texto sobre branco.
- **Arquivos alterados:** tokens em `prototipo.module.css`, `icon.svg`, `Logo.tsx`, `themeColor` e `DAY_COLORS` (o 1º dia usa a cor da marca, e os azuis parecidos saíram da lista).

**Menu dos guias, revisto pelo UX, pelo produto e pelo SEO: os três continuam contra um menu agora.**
- **No lugar do menu, entrou:**
  - uma linha "Guias:" no rodapé (conteúdo e app em pt), só com os hubs das cidades (`footerAreas`);
  - atalhos por cidade no topo de `/destinos`;
  - "Veja também" virou "Mais guias de {cidade}", com até 5 guias, mais até 2 do mesmo tema em outras cidades e os links para o hub e para `/destinos` (`relatedPages`). Antes listava todos os 24 guias.
- **Gatilho para reabrir:** 6 ou mais cidades com hub, ou 40 a 60 guias, ou dados de uso (cliques em "Guias", saída alta em `/destinos`). Se reabrir, será um único "Guias" em `<details>`, só com cidades, sem JS.

**Worker renomeado para `roteirosc`** (`wrangler.jsonc`, com `roteirosc.com.br` como custom domain na configuração). Publicado em 02/12/2026: o domínio passou para o Worker novo e o `workers.dev` saiu. O Worker antigo `planejai` pode ser apagado no painel.

### 02/12/2026 (2): Balneário Camboriú liberado

- **Revisão:** o `travel-critic` leu 4 roteiros reais (família em janeiro com Beto Carrero, casal em fevereiro, família com bebê em março, idosos em agosto). Veredito: "liberar com ajustes".
- **Regras novas no motor** (`engine.ts`), que valem para todos os destinos:
  - bebê (menos de 3 anos) não ganha dia de parque automático, só se pedir;
  - depois do parque, o jantar fica perto da base;
  - praia às 8h e às 15h30 com criança pequena de novembro a março (`strongSun`), não só na alta temporada;
  - praia de naturismo nunca escolhida pelo motor, só por pedido ou fixada;
  - dia de parque sem carro ganha o aviso `parkNoCar`;
  - mar abaixo de 20°: depois da primeira praia, as manhãs e tardes vão para atrações (`beachStops`).
- **Texto:**
  - "fica a 0,0 km" virou "fica ao lado do jantar";
  - a tela do roteiro tira a fonte do meio da frase (`stripSource`, `src/content/reason.ts`).
- **Liberação:** BC saiu do `listed: false` e entrou no formulário ("Praia urbana, Beto Carrero e Interpraias"), com 3 fotos do Unsplash para a prévia (Praia Central aérea, roda-gigante, Beto Carrero). As do Commons foram rejeitadas: data impressa, céu cinza ou lugar duvidoso.
- **Persona "quatro amigos, informal":** o texto cita "bombinhas ou balneario camboriu". Com as duas cidades cobertas, o esperado passou a ser "Me recomende".
- **Pendente em BC:**
  - curadoria de bares e baladas, para quem pede festa ter um programa de noite;
  - jantar mais cedo com crianças;
  - variar o plano B de chuva ("Classic Car Show" se repete; confirmar se serve);
  - traslado da rodoviária ao Beto Carrero;
  - Praias de Penha e Itapema ainda sem foto.
- **Checagens:** 420 testes, personas 184/184, QA 46/46 (`.cache/qa/2026-12-02T03-08-26`).

### 02/12/2026: Lote 2 de guias (Bombinhas, 3 e 5 dias, feriados 2027) e páginas "N dias" e de estado

- **Desenho aprovado e implementado** (`docs/desenho-paginas-publicas.md`, "Lote 2"):
  - bloco `roteiro`: o motor monta o roteiro no build, com a própria cidade como origem, sem chegada; o rótulo "para março" ou "entre março e abril" sai das datas reais, porque o motor foge da Semana Santa;
  - bloco `feriados`: tabela de `nationalHolidays` e lista de `longWeekends`;
  - destino `santa-catarina`, com páginas de estado, `lugares.destino` e CTA em "Me recomende";
  - `TouristTrip` no JSON-LD;
  - gate do "N dias": todos os dias com 2 ou mais paradas, e o roteiro maior com no máximo 60% de paradas repetidas do menor.
- **Publicadas:**
  - Bombinhas: praias, com-criancas, trilhas, onde-ficar e o-que-fazer, e a cidade ganhou hub;
  - Floripa: 3-dias (casal) e 5-dias (família);
  - Santa Catarina: feriados-2027.
  - Total de 25 guias (Floripa 11, Urubici 5, Bombinhas 5, SC 1, mais os hubs).
- **Revisão do `travel-critic` em Bombinhas, aplicada:**
  - TPA de 15/11 a 15/04, retomada em 15/11/2026, "a confirmar";
  - "único acesso", literal da LC 185/2013;
  - Arvoredo só na ponta sul, no farol;
  - Galheta de Bombinhas não é naturista;
  - avisos de lotação, correnteza e corais.
- **Texto dos lugares nos guias** (`src/content/reason.ts`): tira a citação de fonte no meio da frase ("segundo o OSM", "marcada no OSM como") e esconde motivos com dia ou horário de funcionamento, porque guia não imprime horário.
- **Para o tech lead conferir:**
  - o PL 0023/2026 (feriado estadual em 25/11) foi aprovado?
  - Data Magna de SC transferida para o domingo (Lei 18.531/2022): o texto diz isso sem a data.
- **Checagens:** 420 testes, QA 46/46 (`.cache/qa/2026-12-02T02-45-11`).

### 01/12/2026 (11): Fotos dos guias (Unsplash + Commons, escolhidas por agentes)

- **Regra do tech lead:** pontos turísticos dos guias com foto bonita; no roteiro, foto só se houver uma boa do próprio lugar. Sem foto é melhor que foto ruim ou genérica (nada de "foto da região"). Está na memória do Claude.
- **Unsplash** (`npm run data:photos:stock -- search|apply --dest=<id>`, `src/data/import/stock-photos.ts`):
  - chave em `.env.local` (`UNSPLASH_ACCESS_KEY`, modo demo, 50 buscas por hora);
  - a foto é servida pelo próprio Unsplash, com o crédito "Foto de X no Unsplash" com UTM e o evento de download registrado, como pede a API;
  - escolhas em `data/<dir>/photos-stock.json`, que vencem o Commons.
  - Pexels pausou a emissão de chaves; o Openverse depende de liberar `api.openverse.org` nas permissões.
- **Commons ampliado** (`npx tsx src/data/import/commons-review.ts --dest=<id> [--loose] [--apply]`): até 8 a 10 candidatas por lugar (perto + por nome), com miniaturas em `.cache/photo-review/`. A escolha vira `photo-overrides.json`; depois `data:photos` e `data:runtime`.
- **Revisão:** o `travel-critic` olhou as miniaturas, escolheu a foto só com certeza do lugar e retirou as fotos ruins (Jurerê com marca d'água, Armação, Campeche, mirante de Urubici).
- **Resultado nos guias:**
  - Floripa: 30 de 60 pontos com foto (era 14 visíveis), sendo 4 do Unsplash: ponte à noite, Matadeiro, canal da Barra da Lagoa e pôr do sol na Lagoa;
  - Urubici: 3 de 37 (Morro da Igreja, Avencal, Véu de Noiva).
  - Faltam museus do Centro, trilhas e a maioria das cachoeiras de Urubici: não há foto livre boa.
- **Tela:**
  - `src/prototype/photo-src.ts` gera `srcset`. O Commons só aceita 500, 960 e 1280 px (640 dá 400); o Unsplash aceita `&w=` livre.
  - Lugar sem foto ocupa a linha toda, sem caixa cinza.
  - O JSON-LD usa a foto em 1200 px.
- **Próximo:** fotos próprias do tech lead (ou de parceiros com autorização) para os lugares que faltam, e o Openverse (Flickr CC) se for liberado.

### 01/12/2026 (10): Previsão MET Norway + alertas do INMET, chip de reserva, Sobre e itens legais

- **Previsão:** saiu o Open-Meteo do navegador. Agora:
  - `GET /api/tempo?destino&lat&lng` (`src/app/api/tempo/route.ts`) busca o MET Norway Locationforecast (CC BY 4.0, ECMWF, ~9 dias, com User-Agent próprio) e os avisos ativos do INMET, filtrados pelo IBGE do destino (`ibge` em `destinations.ts`). Cache de borda de 30 min por destino e ponto, e só aceita pontos dentro da caixa do destino.
  - Parse em `src/prototype/forecast.ts` (`parseMet`, `parseInmet`, `alertsOn`), com fixtures reais em `__fixtures__/met-forecast.json` e `inmet-avisos.json`.
  - O MET não dá probabilidade de chuva: a tela mostra os mm.
  - Os alertas aparecem no dia ("Alerta do INMET: …") e no Resumo ("Alertas oficiais"), com a Defesa Civil (199).
  - É a primeira rota do Worker por requisição: acompanhar CPU e requisições no painel. O histórico climático continua do Open-Meteo, que segue pendente para uso comercial.
- **Chip "Já tenho passagem ou hospedagem"** no formulário (`planejar/BookedChip.tsx`):
  - fechado por padrão;
  - lê o e-mail colado e define `chegada`, `chega` e `parte` na URL;
  - o nome do hotel e os números de voo ficam no `sessionStorage` (`_ui/booking-store.ts`), e o "Já tenho reserva" do roteiro aplica isso uma vez (salva a viagem no aparelho e casa o hotel com o mapa).
- **Institucional:**
  - `/sobre` (quem faz, como montamos, política editorial, contato `contato@roteirosc.com.br`, negócios locais só com correções; `AboutPage`, `Organization` e `Person` por `@id`);
  - `/privacidade` (LGPD art. 9);
  - `/termos` (estimativas, segurança no mar e na trilha, ODbL), a revisar com advogado antes de monetizar.
  - A assinatura dos guias linka `/sobre#quem-faz`; o rodapé ganhou Sobre · Privacidade · Termos.
  - Menção à IA discreta no Sobre ("ferramentas de apoio na pesquisa e na redação, e cada texto é revisado").
- **Itens legais aplicados:**
  - dica única por viagem com criança e praia: "fiquem perto do guarda-vidas, respeitem a bandeira e confiram a balneabilidade do IMA" (`kidsSea`);
  - nenhum texto diz "seguro";
  - ODbL declarada para os arquivos de `/dados/` (créditos e termos);
  - o PDF já repete o aviso de estimativa.
- **Pendentes do tech lead:**
  - criar o e-mail `contato@roteirosc.com.br` (Cloudflare Email Routing, grátis) junto do DNS;
  - busca de anterioridade no INPI;
  - advogado antes de monetizar ou abrir CNPJ;
  - Open-Meteo do histórico (plano comercial ou outra fonte) antes do primeiro afiliado;
  - marcar "link de parceiro" quando houver afiliado.
- **Checagens:** 377 testes, QA 43/43 (`.cache/qa/2026-12-01T22-20-14`).

### 01/12/2026 (9): Lote 1 de guias, texto da home para SC e quatro consultas

- **Home:** o sobretítulo "Florianópolis · Bombinhas · Urubici" virou "Santa Catarina, do litoral à serra" (es: "de la costa a la sierra"); o título da home nas duas línguas também saiu das três cidades.
- **Plano de conteúdo:** growth, SEO e copywriter disseram que 6 guias não bastam; meta de 20–25 páginas antes de ligar a indexação. Lotes:
  1. verão (feito);
  2. Carnaval, até ~10/01: feriados 2027 em SC, 5 guias de Bombinhas (só Bombinhas, sem Porto Belo), Floripa 3 e 5 dias;
  3. estado e Onda 1: quando ir a SC, 7 dias por SC, BC, Garopaba antes das baleias.
  - "N dias" e páginas de estado pedem desenho antes (bloco de roteiro do motor no build; destino "santa-catarina").
  - Assinatura igual em todas as cidades (decisão do tech lead).
- **Lote 1 publicado (8 guias):**
  - Floripa: lado-da-ilha-vento, sem-carro, chuva, quando-ir;
  - Urubici: o-que-fazer, cachoeiras, onde-ficar, com-criancas; Urubici passou a ter hub (5 guias).
  - Bloco novo `clima` (`src/content/schema.ts`): tabela de 12 meses de `climate.json`, com o texto sem números e um teste da região.
  - A home mostra um cartão por cidade ("Guia de X — N guias…").
  - Revisão de fatos pelo `travel-critic` aplicada:
    - Urubici: ingresso nos parques de cachoeira, sem afirmar piso de estrada, SC-370 em obra, "não confirmamos Uber/99";
    - Floripa: praias da baía oeste com vento W/NW, app "Floripa no Ponto", avulsa sem integração, museus que não abrem todos os dias.
  - Morro da Igreja: frase mantida por decisão do tech lead.
- **Para o tech lead confirmar:** Pântano do Sul ruim com S/SW e baía sul neutra; Pix e cartão Turista na prática; o grupo de 7 quedas de Urubici é um parque só? `LocalRule` para vento W/NW na baía oeste?
- **Consultas (aguardam decisão):**
  - `/sobre` com contato e 2 linhas de parcerias, página de autor `/autor/kauan-barros` (assinatura linkada), privacidade;
  - previsão: MET Norway via Worker com cache + avisos do INMET (`/avisos/ativos`), ou Open-Meteo comercial (~US$ 29/mês, cobre também o histórico);
  - riscos legais (pesquisa, não substitui advogado):
    - Open-Meteo não comercial (alto ao monetizar);
    - recomendação que causa dano (médio: nunca "praia segura", bandeira do guarda-vidas e balneabilidade nos programas de mar com criança, fonte e data de cada regra);
    - privacidade simples e e-mail;
    - declarar ODbL nos arquivos de `/dados/`;
    - busca no INPI;
    - "link de parceiro" e aviso de estimativa no PDF;
  - reserva no início: UX propõe chip opcional no formulário ao lado de "Como chegar" (reaproveitando o MyBookings); produto preferia só destacar o "Já tenho reserva". Recomendação: o chip.
- **Checagens:** 374 testes, QA 39/39 (`.cache/qa/2026-12-01T21-31-02`).

### 01/12/2026 (8): Assinatura, guias mais largos, anúncios adiados e agente copywriter

- **Assinatura:** "Conteúdo revisado por Kauan Barros, morador de Florianópolis, em …". A página não cita IA nem dados abertos (pedido do tech lead). As fontes continuam no fim da página e em `/creditos` (ODbL). Os textos de abertura do hub e de `/destinos` também saíram de "dados do OpenStreetMap". 7 descrições de lugares deixaram de dizer "registrado no OSM". **Ainda falta:** 67 descrições de bares e restaurantes com "segundo o OSM" (horário), que aparecem no ⋯ do roteiro, não nos guias.
- **Layout:** texto em 44rem (~70 caracteres por linha). A partir de 1100 px, uma lateral fixa de 300 px com "Nesta página" e o cartão "Seu roteiro de {cidade}"; os chips e o convite ficam só no celular. O hub e `/destinos` ganharam 44rem.
- **AdSense:** growth, produto, SEO e UX foram contra ligar agora. A decisão está nas pendências do CLAUDE.md, com gatilho, requisitos e forma.
- **Agente `copywriter`** (`.claude/agents/copywriter.md`, opus, edita só `content/`). Revisou os 6 guias:
  - títulos com a busca ("praias, trilhas e passeios", "fáceis, moderadas e puxadas", "neve" em Urubici);
  - aberturas que respondem de cara, e links internos entre guias;
  - fatos corrigidos: Lagoinha do Leste (Pântano do Sul 1–1,5 h; Matadeiro 2 h ou mais, Komoot), SC-401 virou "principal acesso", Morro da Igreja "costuma exigir autorização";
  - o `travel-critic` conferiu e corrigi: cadeirinha "até 10 anos ou 1,45 m" (leitura mais segura do art. 64), Morro do Matadeiro "sobe do Matadeiro rumo à Lagoinha", Daniela "na baía norte depois de Jurerê".
  - O agente novo só fica disponível como tipo na próxima sessão; nesta, rodou como agente geral seguindo o arquivo.
- **Checagens:** QA 39/39 (`.cache/qa/2026-12-01T20-53-10`), com lateral fixa em 1440 px e assinatura sem "IA".

### 01/12/2026 (7) — Guias saem do rodapé; selo "Protótipo" sai do cabeçalho

- **Pedido do tech lead:** os guias estavam escondidos no rodapé. Ouvidos `ux-critic`, `product-critic` e `marketing-strategist`: todos contra menu (hambúrguer, mega-menu), todos a favor de links no corpo da home.
- **Feito:**
  - "Guias" (ícone de livro; texto a partir de 520 px) no cabeçalho do app, no lugar do selo "Protótipo", que saiu de vez (`chrome.guides` nos dois dicionários);
  - `/destinos` (nova, indexável, no sitemap): todas as cidades com guia; a cidade com hub tem o nome linkado, e um guia solto (Urubici) aparece direto;
  - home (pt): faixa "Guias para a viagem" com os 6 guias em cartões, abaixo dos roteiros prontos, e "Ver todos os guias";
  - páginas de conteúdo: cabeçalho com "Guias" (ícone em SVG inline, sem sprite) e "Montar roteiro" (texto curto para caber em 390 px); breadcrumb e JSON-LD com o degrau "Guias";
  - roteiro (pt): "Guia de Floripa" no fim do Resumo e "Guia de trilhas de Floripa" no ⋯ das trilhas, em nova aba. `guideLinks()` roda no servidor e chega por props (`GuidesContext`): o texto dos guias não entra no JS do roteiro;
  - rodapé: um link "Guias" no lugar de "Guia de Floripa".
- **Fora, de propósito:** sugestões e quiz (momento de decisão), banner fixo, guias no PDF (talvez depois).
- **Checagens:** 328 testes (novo `src/content/guides.test.ts`), typecheck, QA 38/38 (`.cache/qa/2026-12-01T19-13-29`), com checagem de que o cabeçalho das páginas de conteúdo cabe no celular.

### 02/12/2026 — BC completo, bug do enrich:apply, assinatura e o primeiro hub de conteúdo

- **Decisões do tech lead:**
  - páginas assinadas por "Kauan Barros, morador de Florianópolis", com `author` do tipo `Person`;
  - Beto Carrero: basta o aviso de confirmar dias e horários;
  - JS das páginas de conteúdo (cerca de 173 KB gzip) aceito; a meta vira Core Web Vitals em campo;
  - a medição do motor em celular fraco fica para as próximas fases.
- **BC, enriquecimento completo:** 266 rascunhos, todos revisados pelo `travel-critic` (221 aprovados, 29 corrigidos e 16 reprovados). Na última leva, o `rain_ok` foi tirado de lugares ao ar livre e a churrascaria da rodovia passou a exigir carro. Falta liberar BC (`listed`), depois de olhar roteiros reais.
- **Bug corrigido no `data:enrich:apply`:**
  - **o que acontecia:** cada execução regravava os rascunhos com o lote cru e apagava a revisão (`ai_review`, correções e reprovações);
  - **impacto:** aconteceu em BC; Floripa, Bombinhas e Urubici estavam íntegros;
  - **recuperação:** reaplicar os vereditos guardados em `.cache/review/`;
  - **correção:** `src/data/enrich/merge.ts`, com teste; um rascunho que já existe é preservado, e só `--force` substitui.
- **Conteúdo:**
  - 3 páginas novas de Floripa: `onde-ficar`, `com-criancas` e `trilhas`, com as trilhas agrupadas pelo esforço estimado do rascunho, sem prometer distância nem tempo;
  - `como-se-preparar` virou `dicas` (slug de busca) e passou a apontar para as páginas novas;
  - o hub `/destinos/florianopolis` existe com 5 guias ou mais (`HUB_MIN_PAGES`), com JSON-LD `TouristDestination`; o breadcrumb das filhas aponta para ele; sitemap atualizado; o rodapé do app e o das páginas de conteúdo trazem "Guia de Floripa";
  - o filtro de qualidade passou a contar também nomes de trilhas;
  - QA: 6 checagens novas de conteúdo, num total de 35/35.

### 01/12/2026 (6) — rotas novas, créditos discretos, dia de parque, BC curado e as primeiras páginas de conteúdo

Trabalho feito de madrugada, com pré-aprovação do tech lead (artigos em JSON, assinatura "Equipe Roteiro SC", mudança de rota e dia de parque como no [desenho](desenho-paginas-publicas.md)).

- **Rotas:**
  - telas da ferramenta em `src/app/(pt)/(app)/`, em `/`, `/planejar`, `/planejar/montando`, `/planejar/sugestoes`, `/roteiro`, `/viagens` e `/creditos`; o espanhol em `/es/...`, com o mesmo mapa;
  - `/prototipo/*` redireciona com 308 em `next.config.ts`; `src/app/routes.test.ts` barra `"/prototipo"` no código;
  - `src/app/site.ts` (`SITE.indexable = false` até o lançamento): tudo fica `noindex` e o sitemap vazio; as telas da ferramenta têm sempre `noindex, follow`; o `robots.txt` não bloqueia mais nada, porque página bloqueada nunca mostra o `noindex` ao Google.
- **Créditos discretos** (pedido do tech lead):
  - rodapé com uma linha só: "Dados © OpenStreetMap · Fontes e créditos";
  - a página `/creditos` lista todas as fontes e o autor e a licença de cada foto, por destino;
  - o crédito de foto virou um "i" no canto, que abre autor e licença; na impressão, sai por extenso;
  - o PDF tem uma linha curta que aponta para `roteirosc.com.br/creditos`;
  - base legal: a ODbL pede o crédito ao OSM (mantido, com link); as licenças CC BY e BY-SA aceitam crédito por link para uma página com as informações; o mapa mantém o crédito recolhível do MapLibre.
- **Pente-fino no celular** (iPhone 12, 390 px; script em `scratchpad/mobile.mjs`):
  - o modo Mapa do roteiro alargava a coluna para 470 px, porque a fileira de chips dos dias sem `min-width: 0` empurrava o grid; com isso também enquadrava o mundo inteiro;
  - o balão da barra do quiz saía da tela na última pergunta;
  - "Roteiro SC" quebrava em 2 linhas no cabeçalho;
  - correções: `min-width: 0` no mapa e nos dias; o mapa nasce com `bounds` da viagem; `.popLeft` no balão; logo com `nowrap`; o selo "Protótipo" sai abaixo de 420 px;
  - resultado: 16 telas sem nenhuma rolagem horizontal.
- **Balneário Camboriú:**
  - **descrições dos lugares:** 6 dos 11 lotes (150 lugares: praias, trilhas, atrações e parte dos restaurantes);
  - **revisão do `travel-critic`:** 109 aprovados, 25 corrigidos e 16 reprovados; o pôr do sol foi tirado da orla leste, praias de trilha ganharam restrições e a Interpraias passou a exigir carro;
  - **fotos:** 17 dos 134 lugares;
  - **fatos locais:** praias de trilha (Praia Grossa e as da trilha ecológica de Penha), Pinho naturista, praias que lotam;
  - **falta:** 5 lotes de restaurantes e bares, depois liberar (`listed`).
- **Dia de parque** (`fullDay` em `destinations.ts`, `parkDay` em `engine.ts`, `park.test.ts`):
  - **quando entra:** família com 3 dias ou mais (na versão Família, ou com "Praia agitada" ou ocasião "amigos"), ou quando a pessoa pede;
  - **como fica:** nunca no dia de chegada ou de volta; prefere dia útil e mais seco; uma parada das 9h30 às 17h, almoço no parque e, depois, jantar e noite;
  - **ingresso:** "confira no site oficial", sem faixa de exemplo.
- **Páginas de conteúdo:**
  - `content/<cidade>/<pagina>.json` com o schema em `src/content/schema.ts`, o índice em `src/content/pages.ts` (imports estáticos, sem fs no Worker) e o markdown mínimo em `src/content/markdown.tsx`;
  - rota SSG `/destinos/[cidade]/[pagina]` com `dynamicParams = false` e layout leve sem nada de cliente; JSON-LD com Breadcrumb, Article e ItemList;
  - filtro em `src/content/content.test.ts`: 350 palavras ou mais; sem frases genéricas, preço, telefone ou horário de funcionamento; só lugares nossos e revisados; pelo menos 3 nomes do destino no texto; `queryAlvo` única; trigramas entre cidades abaixo de 60%;
  - piloto: `/destinos/florianopolis/o-que-fazer`, `/destinos/florianopolis/como-se-preparar` e `/destinos/urubici/inverno`; o hub `/destinos/<cidade>` só entra com 5 filhos;
  - **JS medido no build de produção:** 173 KB gzip por página de conteúdo; cerca de 150 KB são React 19 com o runtime do Next 16, e a página soma menos de 15 KB. Abaixo de 100 KB, só gerando HTML puro fora do Next: decisão do tech lead.

### 01/12/2026 (5) — o app vira Roteiro SC

- **Decisão do tech lead:** o nome passa a ser **Roteiro SC**, no domínio `roteirosc.com.br`, escolhido pelos domínios livres, pela proposta e pela área de atuação (só SC). "Planejaí" sai. (Correção de 03/12/2026: `planejai.com.br` nunca foi nosso; não há redirect a fazer.)
- **Riscos discutidos e aceitos:** um teto geográfico (sair de SC exigiria outro domínio ou uma migração com 301); a leitura "roteiros c" (escrever sempre "Roteiro **SC**"); não imitar a identidade do governo de SC nem da Santur.
- **Trocado:** textos de interface pt/es (início, PDF, voz), títulos e Open Graph, `metadataBase`, sitemap e robots (`roteirosc.com.br`), user-agent das importações (`roteirosc-data-import`, fora da chave do cache), CLAUDE.md, especificação, agentes e skill. O slogan da home virou "Diz quem vai e quanto quer gastar. A gente monta o roteiro." (es: "Nosotros armamos el itinerario").
- **Logo novo** feito por um agente à parte (prancha com 3 conceitos).
- **Continuam `planejai`**, por não aparecerem para o usuário: pasta e repo, `package.json`, Worker de teste, chaves do `localStorage` (trocar apagaria as viagens salvas) e a tag `planejai=stroll`.

### 01/12/2026 (4) — card "Quando e por quanto tempo?"

- **Motivo:** um usuário não viu o número de dias, que era uma linha discreta acima dos meses. O tech lead aceitou as 4 recomendações.
- **O card (`WhenCard` em `planejar/Planner.tsx`), de cima para baixo:**
  - resumo em destaque ("**4 dias** 24 a 27 de dez (qui–dom)", ou "em janeiro · a gente escolhe as datas");
  - atalhos de duração (Fim de semana 3, Feriadão 4, 1 semana 7, Férias 10) e o −/+ para ajuste fino;
  - abas "Só sei o mês" e "Já tenho as datas"; com datas, ida e volta, e os dias saem da diferença entre elas;
  - os próximos 4 feriadões em um toque;
  - aviso de pico (Natal–Réveillon, Carnaval, Semana Santa, julho) assim que as datas caem nele.
- **Motor e dados:** `longWeekends`, `peaksOf` e `tripEnd` em `dates.ts`, com testes. Feriado na sexta ou na segunda dá 3 dias; na quinta ou na terça, 4 dias com 1 dia emendado; Carnaval vai de sábado a terça; Natal começa no dia 24; feriado no meio da semana ou no fim de semana fica de fora. Só feriados nacionais.
- **Transições:** o número de dias dá um pulinho ao mudar, as abas deslizam e o aviso entra suave; tudo desligado com movimento reduzido.
- **QA:** checagem nova "Quando: dias em destaque e feriadão em um toque". As esperas fixas que ainda falhavam (texto livre, deixar livre) viraram `until`. 29/29. Testes 292/292.

### 01/12/2026 (3) — decisões de conteúdo, BC importado, logo e ajustes do quiz

- **Decisões do tech lead (conteúdo):** cidades fora de Floripa publicadas com o tech lead como único revisor, dito na página; trocar a fonte de clima (o Open-Meteo gratuito proíbe uso comercial); a ferramenta sai de `/prototipo` para `/planejar`. Ainda falta desenhar a troca de fonte e de rota.
- **Balneário Camboriú (Onda 1), importado:**
  - BC, Itapema e Penha num destino só: `osmRelation` virou uma lista de `{ id, town }`;
  - com várias relações, os bairros vêm município por município, e o nome do município desempata o slug (`centro`, `centro-itapema`, `centro-penha`);
  - 7 regiões; Barra Sul fica junto do Centro, porque o OSM não tem esse bairro; Penha não tem vizinhas (dia de parque);
  - hubs: NVT e a rodoviária de BC; `theme_park`, `zoo` e `aquarium` entram como seletores extras (Beto Carrero, Unipraias);
  - importados: 37 bairros, 32 praias, 21 trilhas, 114 restaurantes, 18 bares, 88 atrações, 66 hospedagens;
  - 3 versões em `archetypes.ts` (Agito na Avenida, Família em Pioneiros, Sossego em Meia Praia), com textos em pt e es.
- **`listed: false`** em `destinations.ts`: a cidade em curadoria funciona pela URL (QA), mas fica fora do "Conte sua viagem", das saídas de orçamento e do mapa do "Me recomende" (`LISTED_IDS`). BC continua assim até passar por fotos, enriquecimento, `travel-critic`, regras locais e a regra do dia de parque.
- **Logo:** o pingo do "í" vira um pin laranja (`_ui/Logo.tsx`), mais `src/app/icon.svg` e `apple-icon.png`. Os conceitos B (rota em P) e C (coruja) estão na prancha do scratchpad da sessão.
- **Quiz:**
  - "E a noite?" aceita até 3 escolhas; `noite` virou lista na URL, e o link antigo `noite=party` continua valendo;
  - "Jantar e cama" é exclusiva (`exclusive` em `QuizOption`); a função `toggleOption` é usada pelo quiz e pelo "Personalizar";
  - opções que dependem de quem vai (`Party`): "Primeira viagem com bebê" só com criança de até 3 anos; lua de mel, pedido e viagem de amigos só com 2 adultos ou mais; "Balada" some com criança abaixo de 12 anos e até 2 adultos.
- **Formulário:**
  - o anel de foco do campo de preço não é mais cortado nas laterais (`overflow-clip-margin` no acordeão);
  - a prévia do destino no desktop tem a largura do mapa do roteiro (até 480 px), começa no topo do card "Para onde?" e fica parada ao rolar (posição fixa medida em `pinToCardTop`); o formulário não mudou de lugar.
- **QA:** as esperas fixas viraram `until` (quiz, trocar, mover, ideias). 28/28. Testes 289/289, personas 184/184.

### 01/12/2026 (2) — commit, deploy e preparo para várias cidades
- **Commit e deploy (pedido do tech lead):** `8af1340` no branch `feat/espanhol-imprescindiveis-previa` (criado a partir da `main`; o merge fica com o tech lead). Deploy no Workers: versão `67f5a957`. Rotas pt e es respondem 200 e o protótipo segue `noindex`.
- **Preparo para várias cidades (desenho aprovado em 01/12/2026), feito:**
  - `data.ts` carrega o runtime pelo id (`import(\`./runtime/${id}.json\`)`), sem lista escrita à mão; `npm run data:validate` sem argumentos valida todos os destinos de `destinations.ts` mais `data/br`;
  - fatos locais por destino (`LOCAL_FACTS` em `local-facts.ts`, notas de acesso por destino em `text/{pt,es}`), com teste de que cada id existe no próprio destino. **Bug corrigido:** a Galheta de Bombinhas herdava a regra de naturismo da Galheta de Floripa (mesmo id);
  - vários municípios por destino: `osmRelation` aceita uma lista (`areaSet` em `overpass.ts`). Com uma relação, a consulta continua idêntica, e cache e fixtures seguem valendo;
  - a troca de destino no orçamento considera todos os destinos configurados e mostra os 2 mais baratos que economizam de fato;
  - apelidos de destino na configuração (`aliases`); o "Conte sua viagem" monta os padrões a partir deles (personas 184/184).
- **Ficou de fora, de propósito:** os textos das 3 versões continuam em `archetypes.ts` e `text/{pt,es}` (3 lugares por destino, aceitável por ora). O tipo "parque" (dia inteiro no Beto Carrero) entra junto com Balneário Camboriú.
- **Decisão do tech lead:** Penha entra como dia de parque dentro do roteiro de "Balneário Camboriú + Penha", não como destino separado.
- **Páginas de conteúdo:** na fila, com plano em `docs/conteudo-plano.md` (pareceres de SEO, growth e viagem). O desenho vai ao tech lead antes do código.
- **Checagens:** testes 285/285, `data:validate` ok, personas 184/184.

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
- **Decisões do tech lead:** espanhol rioplatense (*vos*); preços em R$ (o US$ aproximado pela PTAX entra na E3); vídeo sem rosto; domínio próprio a definir (depois: `roteirosc.com.br`; `planejai.com.br` nunca foi nosso).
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
- **Datas e perfil (07/12/2026):**
  - `meses` (janela, lista de 1 a 12; o `mes` antigo continua valendo);
  - `feriado=1` (só feriadão);
  - `sol=1` (menos chuva pelo histórico);
  - `gest=1` (gestante: sensível, nunca no D1, no evento nem no link curto);
  - `inclui` (`brewery`, `colonial_cafe`, `winery`).
- **Ida e volta (08/12/2026):** `ida` (`madrugada|manha|tarde|noite|unknown` = Me recomende) e `volta` (`manha|tarde|noite|unknown`). Viram `chega`/`parte` estimados no motor (`travelTimes`); `chega`/`parte` de reserva sempre ganham.

---

## 12. Pendências e próximos passos

**Da revisão de arquitetura (26/12/2026):** os quatro pontos estão no ar (seção 4, 26/12/2026 (8)). Ficou em aberto: investigar as 6 falhas da `qa:journey`.

**Da sessão de 21/12/2026 (retomar por aqui):**
- **Decisões do tech lead sobre os passeios de Floripa** (`data/floripa/tours.json`): barco pirata longo (`barco-pirata-canasvieiras-full`) com 270 min, para contar como dia inteiro; idade mínima de 2 anos nele; e se o Campeche fica fora em maio e junho todo ano. Depois de decidir: editar, `data:validate`, `data:runtime`, testes.
- **Operadores locais (desenho aprovado, construir quando chegarem os primeiros cadastros aprovados de passeio ou transfer):** `data/<destino>/operators.json` (agência ↔ passeios, muitos para muitos), até 2 botões no roteiro na ordem pública (atende a rota → cadeirinha → reserva online → alfabética), Civitatis como reserva; e a sugestão de transfer no trecho de chegada com os gatilhos de 21/12 (4).
- **Afiliados de transfer:** o tech lead pede Kiwitaxi e GetTransfer na Travelpayouts; quando aprovar, ligar em `affiliates.ts` (só troca o link).
- **Radar:** podar `data/social/radar.json` para perfis de audiência grande (o número de seguidores só aparece pelo workflow).
- **Desempenho do roteiro:** desenhar primeiro Resumo e Dia 1 e o resto depois (precisa do ok do tech lead), e medir o tempo de cada etapa (ver 21/12 (1)).
- **Rotinas sob pedido:** "cadastra os negócios aprovados" (desenho do cadastro) e "atende o radar". O reel 10 ficou adiado.

**Instagram automático (17/12/2026):** no ar desde o carrossel de balneabilidade. Falta: conferir no app se o 3:4 saiu sem corte e confirmar o rótulo de IA (`is_ai_generated`) no primeiro reel (ver `docs/desenho-publicacao-instagram.md`).

**Search Console (12/12/2026):**
- ~~19/12: reler `npm run gsc` com o `seo-critic`.~~ Feito em 18/12: 66 de 68 indexadas, a cadência subiu para 5/semana (ver histórico de 18/12 (5)). Conferir os ≥ 90% a cada semana. Meta: de 27 para 45+ indexadas e o Google voltando a rastrear as páginas antigas. Se o "último rastreio: nunca" não cair, segurar a fila de guias.
- Quando `florianopolis/quando-ir` ou `santa-catarina/feriados-2027` estiverem indexados, o `copywriter` liga o inverno da ilha ao guia `urubici/inverno` (aceito pelo tech lead; hoje Urubici só recebe links do próprio hub, que ficou com 4).
- Title e description só com 28+ dias de dados, 200+ impressões por página e posição estável de 1 a 10 com CTR abaixo de 1%.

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
- Reconferir `airport-routes.json` com fonte oficial (ANAC VRA/HOTRAN); a passada de 06/12/2026 usou agregador.

**Da entrevista de 07/12/2026 (fora do plano, dependem de curadoria):**
- Shopping e padaria no "Incluir". A padaria hoje entra só na busca (Overture e Foursquare, regra `SWEETS`) e nunca como refeição. Para virar chip, precisa de uma lista curada por cidade em `experiences.json`, com `type` novo.
- Hospital ou banheiro perto, para gestante: não temos dado curado.
- "Sol" como previsão: só vale na janela de 16 dias, que já existe.
- Urubici sem café colonial confirmado, e as degustações estão finas em todas as cidades (o "Incluir" mostra pouco). Curar mais cervejarias com visita, vinícolas de São Joaquim e cafés coloniais da serra e do Vale.

**Ideias para próximas execuções (anotadas pelo tech lead):**
- **Vídeos longos no YouTube (5–8 min, adiado em 16/12/2026):** o objetivo é tráfego para o canal, os guias e o app, sem monetização no começo.
  - **Imagens:** quase não há drone de SC grátis. No Pixabay, filtrando pelo nome do lugar nas tags: Floripa 0 aéreos; BC, Penha e "Santa Catarina", 1–2 cada; as outras cidades, 0. O Pexels ficou sem conferir (API pausada) e o Commons sem resposta (bloqueou por excesso de requisições). O material bom está pago (Adobe, Pond5, Getty) ou com pilotos, pousadas e prefeituras. Caminho: parceria com autorização escrita para YouTube e redes.
  - **Pareceres de 16/12:**
    - `social-strategist`: gancho com o melhor drone e uma tensão; mapa do roteiro inteiro nos primeiros 30 s; um erro e uma correção por dia; custo resumido no começo; 5–6 min; um vídeo a cada 2 semanas; 3–4 Shorts recortados de cada um.
    - `marketing-strategist`: piloto só depois do Carnaval, com no máximo 6–8 h, sem tirar horas dos guias; link `/v/` com `via=yt-<slug>`; parar se, depois de 2 vídeos e 8 semanas, houver menos de 300 cliques ou menos de 1% das visualizações virar clique.
  - **Quando retomar:** primeiro buscar parceiros com clipes já gravados; depois um piloto de Floripa ("5 dias com família"), montado com ffmpeg e uma linha do tempo em JSON; Urubici no inverno no ar até abril. O Parna São Joaquim fica fora até o ICMBio responder.
- **Guias e artigos em espanhol (adiado em 06/12/2026):** nada agora. Quando retomar: preparar o código (rota `/es/destinos`, `lang` no schema, `LANG_PAIRS` derivado das páginas, cota de 3/semana conjunta pt + es, testes de SEO para es) e só publicar com sinal da Argentina/Uruguai no Search Console. Coorte inicial de 5 guias escritos para o argentino, não traduzidos ("Florianópolis en auto desde Buenos Aires", playas, qué hacer, cuánto cuesta, Bombinhas); guias com roteiro ou preço dependem da E2 e da E3. Parecer de `seo-critic` + `marketing-strategist` no histórico de 06/12/2026.
- **Cadastrar no Stay22 (05/12/2026):** plano B para a comissão da Booking, sem tráfego mínimo. Antes de ligar, conferir no painel o repasse (fontes de terceiros falam em 30%, a Stay22 fala em 4–25%), o saque mínimo (US$ 100?) e se aceita pessoa física no Brasil. Usar só o deep link no botão Booking (regra "o afiliado só troca o link"), nunca o script "Allez", que reescreve links e pesa no Core Web Vitals. Airbnb segue sem comissão (sem programa desde 2021).
- **QR code em hotéis (05/12/2026):** quando existir o QR para pôr em hotéis e pousadas, quem começa o roteiro pelo QR já está no hotel. O roteiro deve ignorar a ida e a volta para casa (sem chegada, sem "quando sair de casa", sem volta no último dia), usar o próprio hotel como base (como o `hosp` do "Já tenho reserva") e tirar transporte de chegada do orçamento. Desenho a propor: parâmetro na URL do QR (ex.: `hotel=<slug>`), estado "já estou no destino" e a contagem de dias começando hoje.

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

**Preferências acumuladas até 21/12/2026** (antes só nas memórias locais do Claude, que não vão pelo git)
- Trabalho direto na `main`, sem branch. O `publicar-guias.yml` publica o que estiver na `origin/main` nos dias de guia: avisar isso antes de um push com coisa não revisada.
- O app não foi lançado abertamente: links antigos de `/roteiro` podem mudar de resultado até ele anunciar o lançamento. Isso não afrouxa o guardrail de SEO.
- Lugar com fontes divergentes (horário, qualidade, aberto ou fechado): marcar `avoid` em `reputation.json`, sem investigar mais.
- Ele já entrevistou várias pessoas; bug que ele reporta é evidência de usuário. Não condicionar o plano a teste novo.
- Pedidos de indexação no Search Console: a lista fica em `docs/indexacao.md`; responder com um bloco copiável de até 10 URLs (pendentes primeiro) e atualizar o arquivo quando ele disser quais enviou.
- Ele testa o local pelo `npm run dev` e pede "rode local" antes de publicar. Ao pedir "publique", vale: migração no D1 remoto com backup antes, commit, push e `npm run deploy`, conferência em produção e `seo:snapshot`.

**Como ele testa**
- No celular pelo IP da rede local (`allowedDevOrigins` libera 192.168.* e 10.*). A voz exige HTTPS, então só funciona no link de teste (`workers.dev`).
- Ele valida ideias com pessoas reais (uma agência de viagens deu feedback) e pediu personas para simular usuários.

## 15. Estado ao fim da sessão de 21/12/2026

- **Tudo commitado e no ar:** `main` em dia com a `origin`, último deploy na versão `3cd1e283` (cadastro completo por tipo, transfer e passeios, favicon novo e métricas ao vivo com acessos). Migrações até a `0015` aplicadas no D1 remoto.
- **Checagens:** 1274 testes, typecheck limpo, `data:validate` ok, personas 190/190, `qa:layout` do cadastro 12/12 (só Chromium; WebKit indisponível neste PC).
- **Fica só neste PC:** os backups do D1 em `.cache/backup/` (`d1-2026-12-21-antes-*.sql`), os scripts de print em `.cache/qa/` e o `.dev.vars` (senha local do `/admin`; em PC novo, `npm run admin:secrets` gera de novo). O `.claude/hooks/require-personal-account.sh` tem uma alteração local que não vai para o git.
- **Teste de envio do formulário:** o Playwright sempre recebe 400 (o filtro de robôs barra "HeadlessChrome"). Para testar envio de verdade, use `curl` com o cabeçalho `origin`.
- **Próximos passos:** a lista "Da sessão de 21/12/2026" na seção 12.
