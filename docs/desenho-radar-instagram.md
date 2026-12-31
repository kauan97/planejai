# Radar e comentários do Instagram (19/12/2026)

Pedido do tech lead: ver o que viraliza no nicho e interagir, sem skill de terceiros e sem arriscar a conta.
Decisões dele em 19/12/2026: (1) o texto do comentário pode ficar no D1, sem o nome de usuário, até 14 dias e apagado
quando respondido; (2) a resposta sai por workflow, com o token só no GitHub; (3) o Claude escolhe os perfis do radar.

## Limites que definem o desenho

- **A API oficial não curte nem comenta em post de outra conta.** Comentário em post alheio é sempre à mão: o Claude
  escreve, o tech lead cola no app. Automação não oficial (navegador, `instagrapi`, serviço com senha) viola os termos
  e arrisca bloqueio: fora de questão.
- **Sem IA em execução:** os rascunhos saem do Claude Code ("atende o radar"), nunca do Worker nem do Action.
- **O token do Instagram só existe no GitHub** (`IG_ACCESS_TOKEN`). Tudo que fala com o Meta roda em workflow.
- **O repo e os logs do Actions são públicos:** nenhum texto de comentário ou rascunho vai para input de workflow, log
  ou arquivo versionado. O workflow recebe só o id do rascunho e lê o texto do D1.
- **@menções em legenda ou comentário de terceiros** só chegam por webhook, que exige app publicado (App Review). Ficam de
  fora; o radar vê só as **marcações** (`/tags`).
- **Radar não vê visualizações** de conta alheia, só curtidas e comentários, e só de contas comerciais ou de criador.

## Fluxo

```
radar-social.yml (diário ~7h + manual)          → D1 ig_inbox + ig_radar (expurga o vencido)
  ├─ comentários dos nossos posts (30 dias) sem resposta nossa, com até 14 dias
  └─ radar: perfis (Business Discovery), hashtags (top_media), marcações
Claude Code: "atende o radar"
  npm run social -- inbox                       → o que ainda não tem rascunho (JSON, só local)
  npm run social -- drafts push <arquivo.json>  → Zod → D1 ig_drafts
/admin/comentarios
  ├─ Responder: texto editável → "Copiar e responder no Instagram" (abre o comentário, /c/<id>/; no app o Responder põe o @ da pessoa) → "Já respondi no app" (fecha e apaga o comentário do D1)
  │            ou "Enviar sem marcar" → responder-social.yml (social reply <id>) → enviado | falhou
  └─ Comentar: "Copiar e abrir no Instagram" → cola no app → "Já comentei" | "Descartar"
Sino: "Instagram: N respostas para enviar, M comentários para postar" (some quando tudo for tratado)
```

## Regras

- **Fora da curva** (`src/social/radar.ts`):
  - curtidas + comentários ≥ 2× a mediana dos 25 últimos posts do perfil, em post com menos de 72 h;
  - pelo menos 30 interações, para a mediana de conta pequena não gerar ruído;
  - mínimo de 6 posts no perfil;
  - Reel é comparado com Reel e o resto com o resto, quando cada lado tem 6 posts;
  - perfil que esconde curtidas em algum post é comparado só por comentários.
- **Hashtag:** os 3 melhores do `top_media` com menos de 72 h, sem os nossos. Cada hashtag nova conta no limite de 30
  hashtags únicas por 7 dias; a lista tem no máximo 10.
- **Marcações:** as dos últimos 14 dias, sem guardar quem marcou.
- **Envio:** "Enviar" marca `enviando` e dispara o workflow; ele confere se já há resposta nossa antes de responder,
  então repetir nunca responde duas vezes. Um `enviando` com mais de 30 min pode ser reenviado. Descartar uma resposta
  apaga o comentário do D1.
- **Rascunho que perdeu o alvo:** comentário respondido no app ou apagado sai do inbox no run seguinte, e o rascunho
  dele vira `descartado`.

## Voz dos rascunhos

**O Zod barra** (`src/social/drafts.ts`):
- link ou domínio;
- "segue a gente", "link na bio" e "@roteiro_sc";
- hashtag;
- preço (`R$`) e horário ("abre às 8h"). Duração ("2h de estrada") pode;
- caixa alta corrida;
- elogio genérico sozinho ("Lindo!", "Amei");
- mais de 1 emoji;
- tamanho: resposta até 400 caracteres e comentário até 280;
- lote: mais de 5 comentários ou a mesma abertura duas vezes.

**Guia de estilo** (revisto pelo `social-strategist` em 19/12/2026; regras do tech lead em 21/12/2026 valem por cima):
- **Tom:** de morador de SC, amigável e humano, com humor leve quando couber. Português correto e "você", sem gíria
  forçada. Tem que soar como gente: frase natural, sem estrutura de manual ("Para X: Y"), sem fórmula repetida.
- **Resposta no nosso post** (21/12/2026):
  - responde ao que a pessoa disse, com fato dos nossos dados, guias ou da legenda, em 1 a 3 frases;
  - sem fonte, diz "não tenho essa informação confirmada" ou "depende de X";
  - **sempre termina com uma pergunta** simpática e fácil de responder, ligada ao assunto (puxa conversa e alcance),
    nunca genérica ("e você, o que acha?");
  - comentário só de emoji ou piada ganha resposta no mesmo clima, divertida, e a pergunta no fim.
- **Comentário em post alheio: encerrado em 31/12/2026** (tech lead: "não ficou bom"). O Claude não rascunha mais comentário para post de outro perfil, e o watcher só acorda com resposta nos nossos posts. As regras abaixo ficam como histórico.
- **Comentário em post alheio** (21/12/2026):
  - só em **perfis de audiência grande** (o comentário precisa ser visto); perfil pequeno fica só para observar;
  - escrito por quem entende de viagem em SC: acrescenta algo que o criador ou o público ainda não sabem (vento, maré,
    época, plano B de chuva, logística, uma combinação de lugares), ou faz uma pergunta de quem conhece o assunto;
  - **nunca pergunta de leigo** (o que qualquer um descobre sozinho, como "e a mala de mão?") e nunca texto
    robotizado; se o post não dá gancho para um comentário com conhecimento, não comenta;
  - 1 a 2 frases e faz sentido sem o nosso perfil;
  - sem inventar vivência ("fui ontem", "peguei esse voo"): a conta é sem rosto e a IA não inventa fato.
- **Volume:**
  - 3 a 5 comentários alheios por dia (3 nas primeiras 4 semanas), no máximo 1 por perfil por dia;
  - respostas: todas, em até 24 h;
  - marcações (quem marcou o @roteiro_sc) vêm primeiro.
- **Nunca:**
  - o mesmo texto em dois lugares;
  - criticar o lugar ou o criador;
  - comentar para desviar audiência de concorrente;
  - política, polêmica ou segurança sem fonte;
  - defender um lugar criticado (agradecer e corrigir o fato, se for nosso);
  - pedir ou dar dado pessoal.

**Personalidade do tech lead** (26/12/2026, pedido dele: os rascunhos devem soar como ele). Aprendido comparando
os 19 rascunhos enviados ou feitos e os 13 descartados com o que de fato saiu. A amostra é pequena e isto vale como
hipótese, a revisar a cada lote:
- **Curto e caloroso antes de informativo.** A única resposta que ele reescreveu trocou 3 frases de fatos (tags,
  pontos de atendimento, prazo) por "Ótimo ponto! Nosso trabalho aqui também é avisar as pessoas para que evitem multas
  e dor de cabeça, obrigado pelo comentário!". Ou seja: reconhece quem comentou, agradece e diz para que serve a conta.
  O fato só entra quando a pessoa perguntou.
- **Fala como "a gente" ou "nosso trabalho"**, um perfil de pessoas que ajudam quem viaja, não como manual.
- **Humor curto e cúmplice** no comentário de piada ("Ri porque já pagou duas vezes ou porque nunca pagou? 😂"), com um
  emoji, no máximo.
- **"Pra", "tá" e frase de conversa**, como ele escreve no painel. Sem formalidade ("Entendemos", "Segundo a imprensa").
- **Em post alheio, ele descarta dica despejada** ("Quem vai à Nugali pode emendar…", "Quem não aguenta esse calor tem
  a serra…"), palpite de adivinhação ("Meu palpite é a Ilha do Marajó") e elogio vazio ("Que lugar!"). Ele manteve os
  que somam uma observação de quem conhece o lugar, ligada ao que o post mostra (o vento em Bombinhas, a tainha em
  Garopaba, a serra do Grão-Pará).
- **A pergunta do fim continua**, mas curta e de conversa. Agradecimento sozinho também serve, quando a pessoa só fez
  um alerta ou deu uma informação.
- **Para aprender mais:** o texto que ele digita direto no Instagram não volta para nós, porque o `comments-fetch`
  descarta os comentários da nossa conta (`dumpRows` em `src/social/comments.ts`). Quando ele editar um rascunho antes
  de enviar, o texto editado fica no `ig_drafts` e entra na próxima revisão desta lista.

**Perfis do radar:** a lista atual tem candidatos, que o primeiro run confirma. O alvo é ~25 perfis:
- criadores e páginas de viagem com **bastante seguidores e engajamento** (21/12/2026: antes era 5 a 80 mil; o tech lead
  quer foco em audiência grande), de preferência sobre SC ou o Sul;
- pilotos de drone de SC (formato 1 e possível collab);
- pousadas, guias, restaurantes e cafés conhecidos das cidades, só para observar;
- 2 ou 3 contas de turismo oficiais, só para estudar, sem imitar a identidade;
- contas de dica de viagem fora de SC com formato forte, para estudar ganchos.

## Dados (migrations/0010_ig_radar.sql)

| Tabela | Conteúdo | Prazo |
| --- | --- | --- |
| `ig_inbox` | id e texto do comentário, nosso post (link e trecho da legenda) | 14 dias da data do comentário, ou até ser respondido |
| `ig_radar` | post alheio: link, trecho da legenda, números, fonte, `owner` só para conta comercial do radar | 14 dias |
| `ig_drafts` | nosso texto, alvo, estado | 30 dias |
| `ig_comment_dump` (`0011`) | id e texto de **todos** os comentários de um post, inclusive os já respondidos | apagado ao ser lido; sem leitura, 48 h |

### Comentários de um post (20/12/2026)

Pedido do tech lead quando o reel 06 (TPA) viralizou: ler todos os comentários de um post sem prints, para agrupar as
dúvidas e escolher o reel de resposta. O `ig_inbox` não serve, porque guarda só os comentários sem resposta.

```
gh workflow run comentarios-social.yml -f post=<id do post>   → social comments-fetch: todos os comentários (paginado) → D1
npm run social -- comments <id do post> [--keep]              → imprime só texto e data, depois apaga do D1
```

A decisão de 19/12 era guardar o texto só até a resposta. Aqui o comentário já respondido também entra, por no
máximo 48 h e apagado na leitura: o mínimo para ler, sem guardar. Respostas dentro de um comentário ficam de fora.

## Peças

| O quê | Onde |
| --- | --- |
| Chamadas da Graph API | `src/social/graph.ts` (`ownMedia`, `mediaComments`, `reply`, `repliedByUs`, `businessDiscovery`, `hashtagId`, `hashtagTopMedia`, `taggedMedia`) |
| Coleta, fora da curva, SQL | `src/social/radar.ts` |
| Rascunhos (Zod, SQL) | `src/social/drafts.ts` |
| Comandos | `src/social/cli.ts`: `radar`, `inbox`, `drafts push`, `reply` |
| Perfis e hashtags | `data/social/radar.json` |
| Painel | `src/admin/ig-comments.ts`, `src/app/admin/comentarios/`, `src/app/admin/acoes/comentario/route.ts`, item no sino |
| Workflows | `.github/workflows/radar-social.yml`, `.github/workflows/responder-social.yml` |
| Testes | `src/social/radar.test.ts`, `src/admin/ig-comments.test.ts` (SQL num SQLite de verdade) |

## Próximo passo (fase 3, sem código ainda)

Lista **"Estudar"**, separada da "Comentar": posts dos últimos 30 dias com 3× ou mais a mediana. Toda semana, uma
folha de contato com os melhores posts e a análise do `social-strategist` (gancho, formato, tema), gravada fora do git.
Hashtags só para estudar (por exemplo, `dicasdeviagem`) entram aí, sem pesar na lista de comentar.

## Para ligar (uma vez)

Estado em 19/12/2026, depois da 1ª rodada em produção:
- comentários dos nossos posts: funcionam com o token atual;
- perfis (Business Discovery): erro 10. Falta acrescentar `instagram_manage_insights` e `pages_read_engagement` ao token do usuário do sistema;
- hashtags: erro 10. Pedem o recurso "Instagram Public Content Access" e a revisão do app (App Review). Até lá, o radar segue com perfis e marcações.
- 20/12: com o token novo (Página "Roteiro SC" ligada ao @roteiro_sc, mais `instagram_manage_insights` e `pages_read_engagement`), a busca de perfis funciona e achou 3 posts fora da curva. Saíram 5 perfis que não são contas comerciais (@floripacomcriancas, @urubici, @bombinhas_sc, @pomerode, @balneariocamboriu). A lista de hashtags ficou vazia até a revisão do app.


1. Token do Instagram com `instagram_manage_comments` (Usuários do sistema → `roteirosc-publisher` → gerar token com a
   permissão; `gh secret set IG_ACCESS_TOKEN`).
2. `CLOUDFLARE_API_TOKEN` do GitHub com **D1 Edit**; o modelo "Edit Cloudflare Workers" pode não trazer.
3. `npx wrangler d1 migrations apply roteirosc --remote` (0010) e deploy do painel.
4. Rodar o "Radar do Instagram" à mão uma vez: o resumo lista os @ que não são conta comercial e as hashtags barradas
   (a busca por hashtag pode exigir o recurso "Instagram Public Content Access").
