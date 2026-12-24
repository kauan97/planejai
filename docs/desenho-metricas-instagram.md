# Desempenho dos reels no admin (24/12/2026)

Pedido do tech lead: medir os reels pelo `/admin` (visualizações, curtidas, seguidores, conversão), em vez de prints do app. Desenho aprovado em 24/12/2026.

## O que a API dá (Meta, Instagram Media Insights, conferido em 24/12/2026)

- **Por reel (`GET /{media}/insights`):** `views`, `reach`, `likes`, `comments`, `saved`, `shares`, `ig_reels_avg_watch_time` e `reels_skip_rate`. Alguns estão marcados como "em desenvolvimento". `follows` e `profile_visits` **não** existem para reels, só para feed e stories.
- **Conta:** o ganho diário de seguidores (`follower_count`, `follows_and_unfollows`) só aparece a partir de 100 seguidores. Por isso guardamos todo dia o `followers_count` da conta, e o ganho é a diferença entre dois dias. `profile_views` e `profile_links_taps` vêm por dia (`period=day`, `metric_type=total_value`).
- Os números podem atrasar até 48 h. Quando um número não está pronto, a API devolve lista vazia, não zero.
- **Permissão:** `instagram_manage_insights`, além do `instagram_basic` que o token do usuário do sistema já tem.

## Coleta

- `insights-social.yml`, todo dia por volta das 6h40, roda `npm run social -- insights` (`src/social/insights.ts`). Ele lê:
  - a conta: seguidores agora, e as visitas ao perfil e os toques no link de ontem;
  - cada reel publicado nos últimos 60 dias: os números acumulados.
- Uma métrica recusada pela versão da API é pulada e vira uma linha em "Problemas"; o resto é gravado. Sem a permissão, os seguidores continuam vindo e o problema aparece no resumo do workflow.
- No D1 (`0027_ig_insights.sql`), guardados por 2 anos:
  - `ig_media`: reel, pasta do post e 1ª linha da legenda;
  - `ig_media_daily`: uma foto por dia e por reel;
  - `ig_account_daily`: uma linha por dia.
- Só contagens dos nossos posts, nada sobre pessoas.

## Tela `/admin/reels`

- **Topo:**
  - seguidores, com o ganho em 7 e 28 dias;
  - visualizações dos reels publicados nos últimos 7 dias;
  - visitas ao perfil e toques no link do último dia lido.
- **Gráfico** de seguidores por dia; o rótulo de cada ponto diz se houve reel naquele dia.
- **Cada reel:**
  - visualizações agora, e em ~1 dia e ~7 dias: a 1ª foto a partir de 20 h e de 6 dias e 20 h depois do post, para comparar reels de idades diferentes;
  - alcance, curtidas, comentários, salvos, compartilhamentos, tempo médio e % que pulam no início;
  - "Seguidores ±1 dia": o ganho da conta do dia anterior ao dia seguinte ao post. É aproximado, porque a API não dá seguidores por reel;
  - no site: visitas ao guia (evento `guia`) e roteiros com o `via=ig-bio-<post>` do `/ig`.

## Para ligar

1. Gerar um token novo do usuário do sistema `roteirosc-publisher` com `instagram_manage_insights`, mantendo as permissões atuais. Trocar o secret `IG_ACCESS_TOKEN` no GitHub.
2. Rodar "Métricas do Instagram" à mão uma vez (`gh workflow run insights-social.yml`) e conferir o resumo.
