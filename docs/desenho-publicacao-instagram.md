# Publicação automática no Instagram (17/12/2026)

O tech lead só revisa e aprova. O Claude prepara o post, e o GitHub Actions publica no horário.

> **Desde 17/12/2026 (4):** a aprovação também é feita no painel `/admin`. O `stage` sobe a mídia ainda como pendente, e depois da publicação o `cleanup` apaga essa mídia do release. Ver [desenho-painel-admin.md](desenho-painel-admin.md).

## Fluxo

1. **Claude gera o post** como `pendente`: o kit de sempre (`kit.md`, mídia, capa) e um `post.json` na mesma pasta, em `docs/marketing/posts/<reels|carrosseis>/<id>/`. A revisão continua pela folha de contato.
2. **O tech lead diz "post X aprovado"** no chat. O Claude roda `npm run social -- approve X`:
   - confere a mídia contra os limites da API;
   - converte o áudio do reel para AAC a 48 kHz, porque os nossos renders saem a 96 kHz e a API aceita até 48 kHz, e põe o `moov` no começo do arquivo, sem mexer na imagem;
   - sobe os arquivos como assets da release `social-media` do repositório, que é público, e grava as URLs;
   - marca o post como `aprovado`.

   Depois o Claude faz o commit e o push **só desse `post.json`**. É uma autorização permanente, restrita a isso.
3. **`publicar-social.yml`**, a cada 15 minutos (o GitHub atrasa horas; para hora exata sem o PC ligado, `gh workflow run esperar-post.yml -f ate=<hora com fuso>`):
   - publica o que está `aprovado` e com o `publishAt` vencido;
   - grava `publicado` (com `mediaId` e `permalink`) ou `erro`, e faz o commit;
   - em caso de erro, abre uma issue.

   Para sair de novo, corrija a causa e volte o post para `aprovado`.
4. **Stories:** quando o `post.json` tem `stories`, cada um sai sozinho `delayMinutes` depois do post, por padrão 120 (decisão do tech lead em 17/12). A rodada seguinte do cron publica, e o estado de cada story fica gravado à parte. Se um story falhar, o post continua publicado, o story fica com `erro` e não é repetido.
   - São só Stories simples, de imagem JPEG ou vídeo 9:16: a API não tem figurinha de link, enquete ou local, nem o "compartilhar post no Story". Story com figurinha continua à mão. Eu gero a arte com espaço para a figurinha.
   - A arte 9:16 é gerada junto com o kit, a partir da capa, e passa pela mesma revisão.
5. **`saude-token-ig.yml`**, às segundas: confere se o token ainda alcança a conta e abre uma issue se ele parou.

## Peças

- `src/social/`:
  - `schema.ts`: o Zod do `post.json`;
  - `graph.ts`: o cliente da Graph API;
  - `publish.ts`: a orquestração e a deduplicação;
  - `media.ts`: a checagem e a conversão com o ffmpeg do `.cache/video`;
  - `queue.ts` e `cli.ts`.
- `scripts/social-due.mjs`: o portão barato do workflow, que roda sem `npm ci`.

## Credenciais

- **Portfólio empresarial "Roteiro SC"**, no login pessoal do Facebook:
  - é dono do @roteiro_sc (ID `17841438914195150`) e do app "Roteiro SC Publisher", que está em modo de desenvolvimento;
  - o portfólio automático "Roteiro SC | Viagem em SC" soltou a conta em 17/12.
- **Usuário do sistema `roteirosc-publisher`** (Funcionário):
  - o token não expira;
  - só tem `instagram_basic` e `instagram_content_publish`, e `instagram_manage_comments` se a conta usar o primeiro comentário.
- **No GitHub:** o secret `IG_ACCESS_TOKEN` e a variável `IG_USER_ID`.
- **Para revogar:** Usuários do sistema → Anular tokens.
- **API usada:** o login unificado, em `graph.facebook.com`. A "API com login do Instagram" não existe para apps novos, e a com login do Facebook está obsoleta.

## Decisões e limites

- **Mídia em release do GitHub**, e não no Worker (limite de 25 MiB por arquivo; os reels têm de 50 a 70 MB) nem no R2 (pede cartão). Ela fica fora do git. A URL de download redireciona, e a Meta segue o redirect (confirmado em 17/12). O nome do asset leva o hash do conteúdo, porque o GitHub guarda em cache o 404 de uma URL consultada antes do upload.
- **Post aprovado fica público na release antes da hora.** Aceitável para o nosso conteúdo.
- **Rótulo de IA:** `aiLabel` vira `is_ai_generated`, só na criação (Meta, changelog de 2026). No carrossel, só no container principal.
- **Carrossel 3:4:** a documentação oficial diz de 4:5 a 1,91:1. A checagem só avisa. A API aceitou o carrossel de balneabilidade em 3:4 (17/12); falta conferir no app se não houve corte.
- **Publicação dupla:** antes de criar o container, o script compara a legenda com os 50 posts mais recentes. Isso cobre a rodada que publicou e caiu antes do commit.
- **Cópia local atrasada (19/12/2026):** o painel aprova e o publicador marca `publicado` direto no GitHub. Por isso, os comandos locais (`stage`, `approve`, `reschedule`, `unapprove`) comparam com o `origin/main` e recusam se o post já andou lá. O `list` mostra ⚠.
- **Fica à mão:**
  - fixar o comentário (a API não fixa);
  - trocar o link 2 da bio (a API não edita a bio);
  - Stories com sticker de link;
  - áudio da biblioteca do Instagram.
- **Horários** em Brasília, com fuso no `publishAt`. O GitHub atrasa os crons, então conte com até uns 30 a 60 minutos de folga.

## Outras redes (27/12/2026)

Uma aprovação no `/admin` vale para todas as redes do post. Teste de 4 semanas; a rede sem visualizações nem visitas sai.

| Rede | Estado | Caminho |
| --- | --- | --- |
| YouTube Shorts | No ar desde 27/12/2026 (reel 21); capa própria desde 28/12/2026, com o canal verificado por telefone | API oficial, grátis (`src/social/youtube.ts`) |
| TikTok | No ar desde 27/12/2026 (reel 21) | Buffer grátis (`src/social/buffer.ts`): a API própria do TikTok só publica como privado sem auditoria |
| Facebook | No ar desde 27/12/2026 (reel 21) | Reels da Página pela Graph API, com o app que já existe (`src/social/facebook.ts`) |

**Como funciona:**
- **Um vídeo só para todas as redes (tech lead, 27/12/2026):** reel novo traz `@roteiro_sc` sem ícone de rede. Vale para os que ainda não foram criados; os prontos ficam como estão.
- `post.json` do reel ganha `targets.youtube`, `targets.facebook` e/ou `targets.tiktok`, cada um com `title` (até 100 caracteres) e `description`. O texto não pode ter `roteirosc.com.br/ig` nem `@roteiro_sc`: o `stage` barra.
- Cada rede tem estado próprio (`publicado` ou `erro`). A falha de uma não bloqueia nem repete as outras. Para tentar de novo: `npm run social -- retry <id> youtube` (ou `facebook`, `tiktok`), com commit e push do `post.json`.
- **Só a capa do YouTube (28/12/2026):** `gh workflow run capa-youtube.yml -f post=<id>` reenvia a capa sem mexer no vídeo. O jpg da capa precisa estar no git, na pasta do post, porque a cópia do release é apagada depois de publicar. Para conferir, veja `https://i.ytimg.com/vi/<id do vídeo>/sardefault.jpg`, a imagem da aba Shorts; a `oardefault.jpg` continua com o quadro automático.
- **Horário próprio por rede (28/12/2026):** `targets.<rede>.publishAt` é opcional; vale o maior entre ele e o `publishAt` do post, então nenhuma rede sai antes do Instagram. Sem ele, a rede sai junto com o post.
- **Fila das outras redes:** enquanto houver rede esperando com horário próprio, o `approve` põe o reel novo no próximo horário livre (11h45 ou 17h45) depois do último (`src/social/target-queue.ts`). O Instagram segue a data dele. Para voltar a sair junto, tire o `publishAt` das redes.
- **Repostar um reel antigo:** renderize a versão sem a chamada do dia seguinte nem o ícone, envie ao release, ponha em `neutralVideo` e `uploaded.neutral`, tire o `mediaRemovedAt` e preencha `targets` com o horário.
- A mídia do release só é apagada quando todas as redes terminam; uma rede com erro segura os arquivos por 7 dias.
- Sem os secrets, a rede sai com erro e abre uma issue (o Instagram publica normalmente).
- `neutralVideo` é opcional e serve só ao reel antigo que tem o logo do Instagram na imagem: é a versão sem ele, enviada às outras redes no lugar do vídeo principal. Reel novo não usa. O motor de vídeo (`.cache/video/anim/engine.mjs`, fora do git) já esconde o ícone.

**Ligar o YouTube:** no Google Cloud, projeto com a YouTube Data API v3, tela de consentimento externa e **em produção** (em teste, o acesso cai em 7 dias) e um cliente OAuth do tipo "app para computador". Depois, `npm run youtube:login -- --client <json>` grava `YT_CLIENT_ID`, `YT_CLIENT_SECRET` e `YT_REFRESH_TOKEN` nos secrets do GitHub, sem mostrar na tela. O `saude-token-ig.yml` confere o acesso às segundas.

**Ligar o Facebook:** a Página "Roteiro SC" (ID `1645528471980775`) está no portfólio, e o usuário do sistema `roteirosc-publisher` tem acesso total a ela. O app "Roteiro SC Publisher" está publicado: em modo de desenvolvimento, o que ele cria só aparece para quem tem função no app. O token fica no secret `FB_ACCESS_TOKEN`, separado do `IG_ACCESS_TOKEN`. Nunca use "Anular tokens" no usuário do sistema: derruba os dois. O `saude-token-ig.yml` confere o acesso à Página e a listagem de reels.

**Ligar o TikTok:** no Buffer (plano grátis: 3 canais, 1 chave), o canal `roteiro_sc` conectado e uma chave de https://publish.buffer.com/settings/api com `posts:read`, `posts:write`, `assets:read`, `assets:write` e `account:read`, no secret `BUFFER_API_KEY`. As permissões não mudam depois de criada a chave. O `saude-token-ig.yml` confere o canal e a listagem de posts.
- Só a `description` aparece no TikTok, com até 2.200 caracteres; o `title` fica só no nosso registro.
- O Buffer não aceita imagem de capa: vale um quadro do vídeo.
- O `mediaId` é o id do post no Buffer, e o `permalink` é o link do vídeo (ou o do perfil, se o Buffer não devolver).

**Facebook, pela documentação lida em 27/12/2026:**
- `/{page-id}/video_reels` com token da Página e as permissões `pages_show_list`, `pages_read_engagement` e `pages_manage_posts`. Só publica em Página, nunca em perfil pessoal.
- Reel de 3 a 90 s, 9:16, no máximo 30 por dia. Tem rótulo de IA (`is_ai_generated`).
- Antes de publicar, o código procura a mesma descrição nos reels recentes da Página. Se a listagem falhar, ele para com erro em vez de arriscar repetir o post.
- O 1º envio (reel 21) confirmou token, listagem, capa e o link `facebook.com/reel/<id>`.

## Exemplo de `post.json`

```json
{
  "id": "video-03-exemplo",
  "type": "reel",
  "caption": "Primeira linha com o que as pessoas buscam…",
  "publishAt": "2026-12-22T18:00:00-03:00",
  "aiLabel": true,
  "firstComment": "📍 Guia completo e roteiro grátis: roteirosc.com.br/ig\n\nQual dos 3 você não sabia? Responde 1, 2 ou 3 👇",
  "link": { "path": "/destinos/florianopolis/dicas", "label": "Dicas de Floripa" },
  "video": "video-03-exemplo.mp4",
  "cover": "video-03-exemplo-capa.jpg",
  "shareToFeed": true,
  "status": "pendente"
}
```

Desde 21/12/2026, o `firstComment` com `roteirosc.com.br/ig` e o `link` são obrigatórios em post novo: o `social stage` barra sem eles (`firstCommentProblem` em `src/social/schema.ts`), e um teste confere a fila. Link em comentário não é clicável no Instagram, então o comentário aponta para a bio e escreve o endereço por extenso.

Para um story 2 h depois, acrescente `"stories": [{ "file": "story.jpg" }]`. Para outro atraso, use `"delayMinutes": 60`.

O carrossel usa `"type": "carousel"` e `"images": ["01-capa.jpg", …]`, com 2 a 10 imagens JPEG na ordem.
