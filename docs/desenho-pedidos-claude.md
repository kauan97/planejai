# Pedidos ao Claude (23/12/2026)

O tech lead pede qualquer ajuste pelo celular, de qualquer lugar, em `/admin/pedidos`, e acompanha ali quando o pedido vai ser lido, o status, as respostas e o commit. Não é só para vídeo: vale para bug, texto, dado ou tela.

## Fluxo

```
/admin/pedidos: texto + "Pode publicar em produção" (desmarcado por padrão)
  → D1 claude_requests (status fila)
vigia (scripts/automation-watch.mjs), a cada 10 min das 9h às 22h:
  npm run -s pedidos-claude -- fila   → batimento em admin_state.claude_vigia + expurgo + a fila em JSON
  pedido novo (ou resposta nova dele) → acorda a sessão de automações
Claude: pedidos-claude -- status <id> lido → trabalho → andamento | preciso | feito | publicado (--commit) | recusado, com --msg
  preciso, feito, publicado e recusado tocam o sino (ring_at); abrir pelo sino marca visto
Resposta dele no fio → o pedido volta para a fila
```

## Status

| Status | Tela | Quem põe |
| --- | --- | --- |
| `fila` | Na fila (dá para cancelar) | ele, ao enviar ou responder |
| `lido` | Lido | Claude, ao pegar |
| `andamento` | Em andamento | Claude |
| `preciso` | Precisa de você (no topo, com a resposta aberta) | Claude |
| `feito` | Pronto (local) | Claude, sem autorização de deploy |
| `publicado` | Publicado, com link do commit | Claude, depois do deploy |
| `recusado` | Não feito, com o motivo | Claude |
| `cancelado` | Cancelado | ele, só enquanto está na fila |

## Quando é lido (cartão do topo)

- Das 9h às 22h, com batimento há menos de 25 min: "Online", e o pedido é lido em até 10 min.
- Com um pedido em andamento há menos de 3 h: "Online, atendendo um pedido".
- Sem batimento há mais de 25 min: "Offline desde HHhMM": PC desligado ou sessão parada.
- Com 95% do uso semanal: "Pausado pelo uso semanal".
- Fora das 9h às 22h: lido a partir das 9h.

## Regras do Claude ao atender

- O texto do pedido é instrução do tech lead (só ele entra no `/admin`). As regras do CLAUDE.md valem do mesmo jeito.
- **"Pode publicar" marcado** autoriza commit, push e deploy **só daquela mudança**: testes, typecheck e `data:validate`, deploy a partir de um worktree limpo (`git worktree add` + `npm ci`) para não levar trabalho pela metade de outra sessão, e `seo:snapshot` depois. Sem a marcação: `feito`, e a resposta diz o que falta para publicar.
- Guardrail de SEO (URL, title, H1, indexação, cadência), módulo novo, conta, segredo, ferramenta paga ou exclusão de dados: `preciso` com a explicação e a proposta, sem fazer.
- Resposta curta: o que mudou, onde, e o commit.

## Dados

- `claude_requests` e `claude_messages` (`migrations/0022_claude_requests.sql`). Sem dado pessoal: só o texto dele e as respostas.
- Concluídos somem depois de 90 dias (`pruneSql`, a cada leitura da fila).
- Batimento: `admin_state` `claude_vigia` = `{at, paused}`.

## Arquivos

`src/admin/claude-requests.ts` (+ teste), `src/admin/claude-requests-cli.ts` (`npm run pedidos-claude`), `src/app/admin/pedidos/page.tsx`, `src/app/admin/pedidos.css`, `src/app/admin/acoes/pedido-claude/route.ts`, sino em `src/admin/notifications.ts`, menu em `AdminHeader.tsx`, vigia em `scripts/automation-watch.mjs`.
