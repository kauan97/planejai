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
1. \"atende o radar\": comentários dos nossos posts e posts do nicho para comentar (npm run social -- inbox; rascunhos com social drafts push; depois /admin/comentarios).
2. Vídeo do dia: diga qual é o próximo reel da pauta (docs/marketing/pauta-reels-animados.md e a fila em npm run social -- list) e ofereça produzi-lo no modelo do reel 05 (vento sul).
3. Aprovar no /admin os posts pendentes (liste os da fila com status pendente e a data).
Depois do checklist, atenda o pedido normalmente."
jq -n --arg c "$context" '{hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: $c}}'
