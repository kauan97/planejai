# Agendador no Cloudflare (`roteirosc-cron`)

29/12/2026. O reel 29, aprovado para as 18h00, só saiu às 18h11, porque o disparo foi feito à mão.

## Problema

- **O agendamento do GitHub falha.** O `publicar-social.yml` tem `cron: "15,45 * * * *"`, ou seja, 48 execuções por dia. Entre 24 e 29/12, o GitHub rodou de 3 a 4 por dia, com buracos de até 7 h.
- **O vigia local também falha.** O `scripts/automation-watch.mjs` (`publishDue`) cobria esses buracos, mas só funciona com o notebook ligado e o vigia armado. Em 28/12, às 11h55, ele parou e ninguém o religou.

## Solução

Um Worker separado e pequeno, o `roteirosc-cron`, em `workers/cron/`. Ele usa um **Cron Trigger** do Cloudflare, que é grátis e não depende do notebook ligado.

Só nas janelas de postagem (tech lead, 30/12/2026): das 11h45 às 12h45 e das 17h45 às 18h45 em Brasília, ou seja, a janela de 30 min mais 30 min para tentar de novo. Dentro delas, a cada 15 minutos, ele chama `POST /repos/kauan97/planejai/actions/workflows/publicar-social.yml/dispatches` no `main`.

- **Ele só diz "rode agora".** Quem decide o que está vencido continua sendo o workflow (`scripts/social-due.mjs`). Uma execução sem nada a fazer para em cerca de 15 s, e o repositório é público, então os minutos do Actions não custam nada.
- **O atraso máximo cai de horas para 15 min** dentro da janela. Story ou outra rede vencida fora dela espera a janela seguinte, e o `schedule` do GitHub e o vigia continuam como reserva. O `concurrency: social` do workflow impede duas publicações ao mesmo tempo.
- **Ele fica separado do site.** Tem deploy próprio (`npm run cron:deploy`), sem rota e sem `workers_dev`. Mexer nele não refaz o deploy do site nem passa pelo `build-worker`.
- **Para mais workflows, basta uma linha.** O `JOBS`, em `workers/cron/index.ts`, recebe a linha nova, e o mesmo cron entra em `wrangler.jsonc`. O teste confere as duas listas. No plano grátis, a conta toda tem até 5 crons.
- **O vigia local e o `schedule` do GitHub continuam como reserva.**

## Segredo

O Worker usa o segredo `GITHUB_TOKEN`, um token *fine-grained* do GitHub com estas características:

- **Repositório:** só o `kauan97/planejai`.
- **Permissão:** só "Actions: Read and write".
- **Validade:** 1 ano. A troca está marcada nas Pendências do `docs/CONTEXTO.md`.

O tech lead grava o token com `npm run cron:token`, e o valor nunca passa pelo chat.

## Operação

- **Deploy:** `npm run cron:deploy`.
- **Logs ao vivo:** `npm run cron:logs`. Os logs também ficam em Observability, no painel do Cloudflare.
- **Falha:** o log mostra `roteirosc-cron: <workflow> falhou (status)`. Um 401 quer dizer que o token venceu ou foi revogado.
