# Publicação automática no Instagram (17/12/2026)

O tech lead só revisa e aprova. O Claude prepara o post, e o GitHub Actions publica no horário.

## Fluxo

1. **Claude gera o post** como `pendente`: o kit de sempre (`kit.md`, mídia, capa) e um `post.json` na mesma pasta, em `docs/marketing/posts/<reels|carrosseis>/<id>/`. A revisão continua pela folha de contato.
2. **O tech lead diz "post X aprovado"** no chat. O Claude roda `npm run social -- approve X`:
   - confere a mídia contra os limites da API;
   - converte o áudio do reel para AAC a 48 kHz, porque os nossos renders saem a 96 kHz e a API aceita até 48 kHz, e põe o `moov` no começo do arquivo, sem mexer na imagem;
   - sobe os arquivos como assets da release `social-media` do repositório, que é público, e grava as URLs;
   - marca o post como `aprovado`.

   Depois o Claude faz o commit e o push **só desse `post.json`**. É uma autorização permanente, restrita a isso.
3. **`publicar-social.yml`**, a cada 30 minutos:
   - publica o que está `aprovado` e com o `publishAt` vencido;
   - grava `publicado` (com `mediaId` e `permalink`) ou `erro`, e faz o commit;
   - em caso de erro, abre uma issue.

   Para sair de novo, corrija a causa e volte o post para `aprovado`.
4. **`saude-token-ig.yml`**, às segundas: confere se o token ainda alcança a conta e abre uma issue se ele parou.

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

- **Mídia em release do GitHub**, e não no Worker (limite de 25 MiB por arquivo; os reels têm de 50 a 70 MB) nem no R2 (pede cartão). Ela fica fora do git. A URL de download redireciona, e **o primeiro post confirma que a Meta segue o redirect**. Se não seguir, o plano B é reencodar para no máximo 24 MB e servir pelo Worker.
- **Post aprovado fica público na release antes da hora.** Aceitável para o nosso conteúdo.
- **Rótulo de IA:** `aiLabel` vira `is_ai_generated`, só na criação (Meta, changelog de 2026). No carrossel, só no container principal.
- **Carrossel 3:4:** a documentação oficial diz de 4:5 a 1,91:1. A checagem só avisa, e **o primeiro carrossel confirma**. Se a Meta recusar, renderizar em 4:5.
- **Publicação dupla:** antes de criar o container, o script compara a legenda com os 12 posts mais recentes. Isso cobre a rodada que publicou e caiu antes do commit.
- **Fica à mão:**
  - fixar o comentário (a API não fixa);
  - trocar o link 2 da bio (a API não edita a bio);
  - Stories com sticker de link;
  - áudio da biblioteca do Instagram.
- **Horários** em Brasília, com fuso no `publishAt`. O GitHub atrasa os crons, então conte com até uns 30 a 60 minutos de folga.

## Exemplo de `post.json`

```json
{
  "id": "video-03-exemplo",
  "type": "reel",
  "caption": "Primeira linha com o que as pessoas buscam…",
  "publishAt": "2026-12-22T18:00:00-03:00",
  "aiLabel": true,
  "firstComment": "Qual dos 3 você não sabia? Responde 1, 2 ou 3 👇",
  "video": "video-03-exemplo.mp4",
  "cover": "video-03-exemplo-capa.jpg",
  "shareToFeed": true,
  "status": "pendente"
}
```

O carrossel usa `"type": "carousel"` e `"images": ["01-capa.jpg", …]`, com 2 a 10 imagens JPEG na ordem.
