# Desenho: painel admin (`/admin`)

Proposta de 17/12/2026, aprovada no mesmo dia. O painel junta a fila do Instagram, as métricas, as avaliações e os lugares que mais aparecem nos roteiros. A publicação continua como em [desenho-publicacao-instagram.md](desenho-publicacao-instagram.md); o painel só substitui o "post X aprovado" do chat (que continua valendo).

## Decisões do tech lead (17/12/2026)

- Roda no site, em `/admin`, com usuário `kauan97` e senha guardada como hash (não Cloudflare Access).
- O post pendente e a mídia dele ficam públicos no GitHub antes da aprovação (o repo já é público).
- Ranking de lugares: gravar a lista de paradas junto com o roteiro (opção b), contando à parte os que viraram PDF.
- Depois de publicado (post e stories), a mídia sai do release.

## Limite que define o fluxo

O painel não aciona o Claude: não há IA em execução. "Pedir alteração" grava o pedido no D1; o tech lead abre o Claude Code e diz "atende o painel"; o Claude lê os pedidos (`npm run social -- pedidos`), refaz as peças e sobe a versão nova (`revision` + 1), que fecha os pedidos da versão anterior.

## Fluxo

```
Claude gera o post → social stage <id>: confere, ajusta o áudio, sobe no release, revision N, status pendente
                   → commit e push do post.json (autorização de 17/12/2026)
/admin/post/<id>: prévia real (swipe, player, legenda, 1º comentário, Story)
   ├─ "Pedir alteração" → D1 social_reviews (kind alteracao, revision N)
   └─ "Aprovar"         → Worker dispara aprovar-social.yml (id, revision N) e grava kind aprovacao
                          → Action: social approve <id> --revision N → commit "aprovado"
publicar-social.yml (cron) publica no horário; stories 2 h depois
                          → social cleanup: apaga do release a mídia de post publicado e com stories resolvidos
```

- A Action recusa aprovar uma revisão que não é mais a do `post.json` (o tech lead aprovou a v1 e o Claude já subiu a v2).
- `stage` de uma versão nova apaga do release os assets antigos do mesmo post.
- Os arquivos originais ficam na pasta do post, fora do git.

## Status, histórico e notificações (17/12/2026, pedidos do tech lead)

- **Status na tela:**
  - "Aguardando sua revisão", "Em ajuste pelo Claude" (pedido aberto), "Aprovando…", "Aguardando publicação" (com a previsão), "Voltando para revisão…", "Publicado" e "Erro".
  - Previsão = a primeira rodada do publicador (a cada 15 min) a partir do horário marcado, até 30 minutos depois, por causa do atraso do GitHub (`src/admin/status.ts`; um teste confere o cron).
- **Horário escolhido na aprovação (18/12/2026, pedido do tech lead):** o diálogo "Aprovar" tem um campo de data e hora (Brasília, de agora até 60 dias; `readSchedule` em `src/admin/actions.ts`) e a opção "Publicar agora" (checkbox, opcional). O horário vai como `quando` para o `aprovar-social.yml`, que roda `social approve --at` e grava o `publishAt` sem abrir revisão nova (foi o tech lead quem escolheu; o `contentHash` acompanha). Se o horário já chegou, o workflow chama o `publicar-social.yml` na hora, sem esperar o cron. O histórico mostra "Para sair …" na aprovação. Post já aprovado: "Mudar horário" no cartão "Sai …" (`aprovar-social.yml` com `acao: reagendar` → `social reschedule --at`; status "Mudando o horário…" até o commit). No D1, a mudança é uma `aprovacao` com `target` "Horário".
- **Voltar para revisão:** um post aprovado e ainda não publicado sai da fila (`aprovar-social.yml` com `acao: voltar` → `social unapprove`). O workflow usa o mesmo grupo de concorrência do publicador, então nunca corre junto com uma publicação.
- **Histórico estilo Jira** (`src/admin/timeline.ts`), do mais novo para o mais velho. Junta:
  - os pedidos e as aprovações do tech lead;
  - as entregas do Claude: revisão, o que mudou (`changedParts`), a nota (`--nota`) e quais pedidos ela atende;
  - os passos do publicador, tirados do `post.json`.
- **Sino:** entregas do Claude ainda não abertas (`social_activity.seen_at`) e, desde a fase 2, as interações do site (abaixo). Cada item abre por `/admin/ir/<chave>`, que marca como visto e leva à tela certa; abrir o post marca as entregas dele como vistas.
- **Revisão:** toda mudança no que o tech lead revisa (legenda, horário, mídia etc.; `reviewHash`) vira revisão nova no `stage`. Post editado sem `stage` novo não pode ser aprovado.
- **Teste local:** com `ADMIN_QUEUE_LOCAL` no `.dev.vars`, a fila vem do disco, a mídia é servida do disco (`/admin/midia`, só em dev) e aprovar ou voltar só registra. As entregas de teste são feitas com `SOCIAL_POSTS_ROOT=… npm run social -- revisar <id> --local --nota "…"`.

## Peças

| Peça | Arquivo |
| --- | --- |
| Senha e sessão | `src/admin/auth.ts` (PBKDF2-SHA256 e HMAC pela WebCrypto) |
| Leitura da fila no GitHub, disparo da aprovação | `src/admin/github.ts` (GraphQL: 2 requisições lêem todos os `post.json` de `main`) |
| Histórico (`social_activity`) e tentativas de login no D1 | `src/admin/store.ts`, `migrations/0008_admin.sql` |
| Telas | `src/app/admin/**` (raiz própria, só servidor, zero JS no navegador) |
| Ícones e paginação | `src/app/admin/icons.tsx` (SVG decorativo), `pager.ts` e `Pager.tsx` (`?p=N` no servidor) |
| Ações (POST de formulário, 303) | `src/app/admin/acoes/*/route.ts` |
| Segredos | `src/admin/secrets-cli.ts` (`npm run admin:secrets`) |
| Métricas e sino | `src/admin/metrics.ts`, `src/admin/notifications.ts`, `migrations/0009_metrics.sql` |
| Gravação por roteiro | `src/app/api/evento/trips.ts`, `src/app/api/feed.ts`, `track.ts` (`trackItinerary`) |
| Aprovação | `.github/workflows/aprovar-social.yml` |

## Segurança

- **Senha fixa** (pedido do tech lead): `ADMIN_PASSWORD` no `.dev.vars`, que fica fora do git. No local, o painel aceita a senha em texto. O `npm run admin:secrets` lê essa senha e grava no Worker só o hash.
- **Hash:** PBKDF2-SHA256 com sal aleatório, no formato `pbkdf2-sha256$<iterações>$<sal>$<hash>`. 10 mil iterações (~5 ms): 100 mil custam ~47 ms, acima dos 10 ms de CPU do plano grátis. A defesa principal é o limite de tentativas; o hash só vaza com a conta da Cloudflare. A senha tem no mínimo 12 caracteres (o script recusa menos).
- **Tentativas (24/12/2026):** 10 erros por aparelho numa janela de 15 minutos travam aquele aparelho, e 100 no total travam todos (`admin_login_fail`). O aparelho é um HMAC do IP com a chave da sessão; o IP não é guardado, e a linha some em um dia. A senha errada também apaga a sessão que o aparelho tinha.
- **Sessão (24/12/2026):** cookie `__Host-admin` (HttpOnly, Secure, SameSite=Strict, Path=/), com assinatura HMAC. Com "Mantenha-me conectado", vale 24 h; sem, é cookie de sessão com validade assinada de 2 h. Trocar `ADMIN_SESSION_KEY` derruba todas as sessões.
- **Sair dos outros aparelhos (26/12/2026):** `src/admin/session-gen.ts`, tabela `admin_meta` (migração 0030). A chave da sessão é `ADMIN_SESSION_KEY` mais uma geração guardada no D1; o botão em `/admin/acesso` sobe a geração e assina de novo só a sessão de quem clicou. Remover um aparelho do Face ID faz o mesmo. Erro no D1 recusa a sessão (falha fechada). Custo: uma leitura no D1 por pedido do admin, inclusive no proxy de vídeo.
- **Face ID (passkeys, 24/12/2026):** `src/admin/passkey.ts`, tabelas `admin_passkeys` e `admin_challenges` (migração 0025). Cadastro em `/admin/acesso` só com sessão; o login exige verificação biométrica (UV), a origem e o rpId exatos e um desafio de uso único. Só a chave pública fica no D1. Desde 26/12/2026, com um Face ID cadastrado, produção não aceita senha (`passwordLoginOn` em `src/admin/recovery.ts`); no `npm run dev`, a senha do `.dev.vars` continua valendo.
- **Recuperação sem o aparelho (26/12/2026):** `npm run admin:recuperar` (ou `-- --local`), no computador do tech lead, grava pelo wrangler o SHA-256 de um token de uso único (15 min, tabela `admin_recovery`, migração 0031) e imprime o link `/admin/recuperar#t=…`. O token vai no fragmento (nunca numa URL que o servidor registra) e segue por POST; erro conta na trava de tentativas. A sessão aberta é a de 2 h, para cadastrar o aparelho novo. A força do link é o login do wrangler na conta Cloudflare, que já controla o Worker e os segredos. O segredo `ADMIN_PASSWORD_HASH` saiu de produção; o `npm run admin:secrets` o grava de novo, mas ele só vale enquanto não houver Face ID.
- **Ações:** só POST, com `Origin` do próprio site, além do SameSite.
- **Token do GitHub no Worker:** fine-grained, só este repo, Actions read and write e Contents read-only. Não escreve código.
- **Segredos do Worker** (`wrangler secret put`, nunca no `.env.local`): `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_KEY`, `ADMIN_GITHUB_TOKEN`.
- **SEO:** `X-Robots-Tag: noindex, nofollow` e `<meta robots>`, `Disallow: /admin` e nenhum link a partir do site.

## Fase 2: métricas e sino (18/12/2026)

Pedido do tech lead: ver se o produto cresce sem rodar comandos. Desenho e conclusões dos agentes pré-aprovados por ele.

- **`trips`:** uma linha por roteiro (aba × destino × dias; trocar de versão soma em `versoes`).
  - O navegador manda um resumo em whitelist (`tripSummary`/`readSummary`): dias, versão, mês, adultos, nº de crianças, categoria, ocasião, faixa de orçamento, UF de origem.
  - Nunca `gest`, idades, cozinha ou a query.
  - Hora e minuto desde 24/12/2026 (antes, só a hora), código aleatório por aba (sessionStorage), 12 meses (31/12/2026; antes, 90 dias).
  - PDF, compartilhar, salvar e reserva gravam só a primeira vez (`WHERE col IS NULL`). A nota vem da avaliação com o mesmo código.
- **`place_hits`:** agregado diário lugar × (roteiro | PDF), 13 meses. É um agregado, e não lista por roteiro, porque a lista seria um rastro quase único.
- **`admin_feed`:** o sino das interações.
  - Toda avaliação.
  - Curtida, "não gostei" e compartilhamento de guia, agrupados por guia, tipo e dia.
  - Reporte de lugar.
  - Marcos: 1, 10, 25, 50… roteiros; o 1º PDF por cidade.
  - Fica 90 dias.
  - Junto com ele, o sino mostra "Ontem: N roteiros, M PDFs" (uma vez por dia, `admin_state`) e um alerta quando o site passa 2 dias sem evento.
- **Telas:** Métricas, Roteiros criados e Avaliações e interações, pelo menu.
  - Métricas tem metas da fase 1 (40% chegam ao roteiro, 15% baixam ou compartilham, nota 4,5), KPIs de 7 dias com variação ("n pequeno" abaixo de 30), barras por dia com tabela, canal, destino, top 5 lugares por destino e CWV p75.
- **Revisão do resultado (ux-critic e product-critic, 18/12), aplicada:**
  - **Veredito no topo:** "N roteiros em 7 dias (subiu X%) · M baixaram ou compartilharam".
  - **Janelas:** só dias fechados, até ontem. O dia corrente nunca entra num delta.
  - **KPIs:** entrou o de Inícios.
  - **Por canal:** conversão em %, com o canal abaixo de 15% em vermelho e escrito.
  - **Rótulos:** "por evento" em Métricas e "cada roteiro uma vez" em Roteiros, porque as fontes diferem.
  - **Metas:** escritas por extenso ("Meta atingida"); a cor não é o único sinal.
  - **Nota:** "amostra pequena" abaixo de 30, como nos demais.
  - **Sino:**
    - mostra até 8 itens, mais um "ver as outras";
    - nota de 1 a 3 vai para o topo, com destaque;
    - o selo ficou maior e com mais contraste.
  - **Roteiros criados:** agrupados por dia (Brasília), em páginas de 30, e "reserva" em laranja.
  - **Reportes:** agrupados por lugar.
  - **Guias:** legenda de ♥ ✗ ↗.
  - **Menu:** "Abrir o site sem contar" (`/?interno=1`) marca o aparelho do tech lead como interno.
- **Ficou de fora:**
  - gravar o nome do lugar junto com o evento: seria texto livre vindo do navegador, que o servidor não tem como validar sem os dados;
  - página "Metas" separada.
- **Limitação:** o nome do lugar vem do slug, sem acento. O nome real exigiria ~220 KB a mais no Worker.
- **Testes:** `src/admin/metrics.test.ts` roda o SQL num SQLite de verdade com todas as migrações (`src/admin/test-d1.ts`, `node:sqlite`).
- **Bot:** o `/api/evento` descarta user agents headless. Para testar a gravação com Playwright, use um user agent de celular.

## Pessoas, gráfico de linhas e filtro por data (23/12/2026)

Pedido do tech lead: a mesma pessoa monta vários roteiros e infla os números; ver roteiros e pessoas, por hora, com filtro por data, e uma tela de Roteiros mais rica. Opção A aprovada por ele (código de visitante), com as metas por pessoa.

- **Código de visitante** (`visitorId` em `track.ts`, `migrations/0017_trip_visitor.sql`):
  - 12 caracteres aleatórios no `localStorage` (`planejai:visitante`), trocados a cada 30 dias;
  - vai só no beacon "roteiro" e fica só em `trips.visitante` (apagado com o roteiro, 12 meses); nunca em `events`, link curto ou avaliação (testes);
  - pessoa = `COALESCE(visitante, id)`: roteiro antigo ou de navegador sem storage conta como uma pessoa. O erro é para mais pessoas (troca de aparelho, aba anônima, Safari apagando o storage), o lado seguro;
  - `/privacidade` ganhou o parágrafo "Código do aparelho".
- **Filtro** (`src/admin/period.ts`, `PeriodFilter.tsx`): Hoje, Ontem, 7, 28 e 90 dias, 12 meses, ou De/Até, Destino (e Canal em Roteiros), tudo na URL (GET, sem JS). Dias de Brasília; nada antes dos 12 meses guardados. Compara com o período anterior de mesmo tamanho.
- **Métricas:**
  - KPIs: roteiros, pessoas, roteiros por pessoa (delta neutro), pessoas com PDF ou compart.; o resto no "Resumo do período";
  - gráfico de linhas (`LineChart.tsx`, SVG sem biblioteca): por hora até 2 dias, por dia acima; roteiros, pessoas e pessoas com PDF, mais o período anterior tracejado (só quando ele tem dados guardados); a legenda mostra o valor do ponto escolhido e liga/desliga a linha; mira, setas do teclado, tabela; o ponto em andamento é oco e tracejado, para não parecer queda. Cores validadas pelo validador do dataviz (`--serie-1..3`);
  - mapa de calor dia da semana × hora (a partir de 3 dias e 20 roteiros), acessos e inícios por dia, canal e destino com pessoas, "Quem monta" (grupo, duração, orçamento, UF, mês, ocasião, por pessoa);
  - metas: "baixam ou compartilham" por pessoa, com a taxa por roteiro ao lado; "chegam ao roteiro" continua por formulário (o início não leva código, de propósito). Deltas de pessoas cujo período anterior começa antes do código mostram "sem código de pessoa".
- **Roteiros criados:** "Cada roteiro" ou "Por pessoa", "Só com PDF ou compartilhamento"; o selo da pessoa (4 primeiros caracteres) mostra "2º de 3" (entre os roteiros guardados dela) e filtra os roteiros dela; o cabeçalho do dia diz "n roteiros de m pessoas".
- **Início do formulário por pessoa (decisão do tech lead, 23/12):** o beacon "inicio" leva o mesmo código; `starts` (`0018_form_starts.sql`) guarda só dia × código, 12 meses. "Chegam ao roteiro" passa a ser por pessoa (quem abriu o formulário e montou um roteiro no período), com a taxa por formulário ao lado; sem dados em `starts`, volta a ser por formulário.
- **Passado (decisão do tech lead, 23/12):** conta a partir de agora; o que veio antes do código conta como uma pessoa por roteiro, sem reescrever nada. Os deltas de pessoas comparam normalmente.
- **Guias mais lidos (23/12, aprovado pelo tech lead, com o meio do texto):**
  - `guide_reads` (`0019_guide_reads.sql`): dia × página (guia ou lugar publicado) × `visita | meio | fim | cta`, só contagem, 13 meses;
  - `GuideReads.tsx`: marcador de altura zero logo depois do texto (antes de "Este guia ajudou?"); conta a visita, a metade (`readMarks`), o fim e o clique em qualquer link para `/planejar`, cada um uma vez por página e aba, via `/api/guia`. Ouvinte de rolagem passivo, uma conta por quadro, retirado quando metade e fim já foram. Aparelho interno não conta;
  - `trips.guia`: o último guia aberto na aba antes do roteiro (`planejai:guia-origem`), validado contra as páginas publicadas;
  - Métricas, card "Guias mais lidos": visitas, % metade, % fim, cliques, roteiros na mesma visita e curtidas; selo "gatilho?" no guia com ≥ 20 visitas, ≥ 50% no fim e ≤ 5% de clique (`needsTrigger`).
- **Testes:** `period.test.ts`, `chart-points.test.ts`, `metrics.test.ts` (pessoas, série por hora, lista e pessoas no SQLite real) e `track.test.ts` (rotação e só no "roteiro").


## Funil por pessoa e cliques de reserva (23/12/2026, local)

- **Funil por pessoa** (migração `0021_form_steps.sql`, tabela `steps`): cada etapa entre o formulário e o PDF (pergunta 1–4, sugestões, escolha, roteiro, PDF, compartilhar) leva o código do aparelho e os segundos desde o formulário (`secondsSinceForm`, sessionStorage `planejai:etapas-em`). Uma linha por pessoa, etapa e dia (vale a primeira), apagada em 12 meses. Card "Onde as pessoas param": % sobre quem abriu o formulário no período (link compartilhado fica de fora), mediana do tempo desde o formulário, selo "maior perda" (com o número) e "mais lenta" (maior salto). PDF e Compartilhar são saídas paralelas, com a % sobre quem viu o roteiro. Não filtra por destino (as etapas não o levam).
- **Cliques de reserva**: card por segmento e empresa a partir de `clicks` (`<segmento>-<programa>[-sem][-lista]`), com ★ = pelo link de parceiro; uma escala só para todas as barras. Corrigido: clique de seguro viagem era descartado pelo servidor (faltava `seguro` no formato aceito).
- Revisão (ux-critic, prints com dados de teste locais já apagados): selo na linha da etapa e com número, PDF/compartilhar paralelos, duas linhas por etapa no celular, colunas fixas nas reservas.
- `/privacidade`: o código do aparelho agora vai também com cada etapa (dia, etapa, código e segundos); não vai nos cliques de reserva.
## Fases

1. Login, fila do Instagram (lista, prévia, pedir alteração, aprovar), workflow de aprovação e limpeza do release.
2. Feita em 18/12/2026 (acima): métricas, roteiros, interações, ranking de lugares e sino.
3. Depois: moderação do `aprovado` das avaliações (depoimentos) e o nome real dos lugares.

## Tela de Jornadas refeita (31/12/2026, no ar)

- **Pedido do tech lead:** saber o que a pessoa fez depois de abrir o roteiro. Desenho aprovado em imagem (celular e desktop).
- **Lista** (`src/app/admin/jornada/page.tsx`, contas puras em `src/admin/journey-view.ts`): período e destino na URL, o quadro "Onde cada pessoa parou" (cinco etapas; o toque filtra) e as pessoas por dia. Quem só olhou o site fica fora da lista e entra por um link.
- **Pessoa:** etapas, respostas, "O que fez dentro do roteiro" (quanto leu de cada dia, fim da página, trocas, PDF, reserva e ingresso com o nome), quiz, o caminho em quatro momentos e o roteiro inicial e final. No desktop, lista e pessoa lado a lado.
- **Visita antiga**, sem os registros `leu` e `fim`, mostra "apareceu na tela" em azul-claro nos dias vistos, "sem registro" no fim e uma nota de que é anterior ao registro de leitura; nunca aparece como "não leu".
- **Navegação:** abas Métricas, Roteiros e Jornadas no cabeçalho.

## Métricas e Roteiros criados no mesmo layout (31/12/2026, no ar)

Substitui o topo das duas telas descrito nas seções de 18 e 23/12. As consultas e os cartões antigos de Métricas continuam em "Ver mais".

- **Duas bases, sempre escritas na tela:**
  - "Chegam ao roteiro", "Até onde as pessoas chegam" e "De onde vieram" vêm das jornadas (`src/admin/usage.ts`, desde 24/12/2026). Quem só abriu um roteiro pronto por link fica fora e é contado à parte.
  - "Baixam ou enviam" e "O que fizeram" vêm dos roteiros criados (`tripTotals`).
  - "Até onde leram" conta quem abriu um roteiro, inclusive por link, desde 31/12/2026.
- **Metas:** 40 em 100, 15% e 4,5. Abaixo de 30 pessoas ou notas, a tela diz a amostra em vez de julgar.
- **Cliques em reserva** (`src/admin/booking-summary.ts`): toques, não pessoas nem reservas feitas. O ingresso tocado no roteiro conta uma vez.
- **Período vazio:** só o aviso, sem cartões zerados.
- **Roteiros criados:** os quatro números são do período; os filtros de ação mudam só a lista ("Mostrando X de Y"). Uma tabela só, com um `tbody` por dia; no celular as linhas viram cartões, e os `role` mantêm a leitura de tabela.
- **Arquivos:** `metricas/Summary.tsx`, `metricas.css` e `roteiros/page.tsx`.
