#!/usr/bin/env bash
# Daily checklist (tech lead, 19/12/2026): on the first prompt of each day (Brasília time), tells Claude to open the
# reply with the routine. Once a day: the stamp in .cache/ (gitignored) holds the last date it fired.
set -euo pipefail
dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
stamp="$dir/.cache/daily-reminder"
today="$(TZ=America/Sao_Paulo date +%F)"
[ "$(cat "$stamp" 2>/dev/null || true)" = "$today" ] && exit 0
mkdir -p "$dir/.cache"
printf '%s\n' "$today" > "$stamp"
context="Primeira mensagem do dia ($today). Antes de responder ao pedido, abra a resposta com o checklist diário, curto, em português:
1. \"atende o radar\": só as respostas aos comentários dos nossos posts (npm run social -- inbox; rascunhos com social drafts push; depois /admin/comentarios). Nada de comentário em post de outro perfil (encerrado em 31/12/2026).
2. Reel do dia (um por dia, 11h45): diga qual é o próximo da fila (npm run social -- list) e o formato da vez, alternando o mapa 3D (modelo: reel 32) e o ilustrado (modelo: reel 30), conforme docs/marketing/padrao-reels.md.
3. Aprovar no /admin os posts pendentes (liste os da fila com status pendente e a data).
Depois do checklist, atenda o pedido normalmente."
jq -n --arg c "$context" '{hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: $c}}'
