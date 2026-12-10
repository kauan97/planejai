# #!/usr/bin/env bash
# # Account lock (tech lead, 09/12/2026): Claude Code only works in this repository with the personal account.
# # Wired in .claude/settings.json on SessionStart, UserPromptSubmit and PreToolUse. Exit 2 blocks the prompt or
# # the tool and shows the message below. Fails closed: API key, no login or an unreadable config also block.
# # Only the allowed account is listed here, on purpose.
# set -u

# ALLOWED="orlandokauan.barros@gmail.com"

# # The hook payload (JSON on stdin) is not needed; drain it so the writer never blocks.
# cat >/dev/null 2>&1 || true

# email="${ROTEIRO_ACCOUNT_EMAIL_OVERRIDE:-}" # tests only
# if [ -z "$email" ]; then
#   config_dir="${CLAUDE_CONFIG_DIR:-$HOME}"
#   cache="/tmp/roteirosc-claude-account-$(id -u)-$(printf '%s' "$config_dir" | cksum | cut -d' ' -f1)"
#   # Cache for 10 minutes so PreToolUse does not call the CLI on every tool.
#   if [ -f "$cache" ] && [ -n "$(find "$cache" -mmin -10 2>/dev/null)" ]; then
#     email="$(cat "$cache")"
#   else
#     if command -v claude >/dev/null 2>&1; then
#       email="$(claude auth status --json 2>/dev/null | python3 -c 'import json,sys
# try:
#     d = json.load(sys.stdin)
#     print(d.get("email", "") if d.get("loggedIn") and d.get("authMethod") != "api_key" else "")
# except Exception:
#     print("")' 2>/dev/null)"
#     fi
#     if [ -z "$email" ]; then
#       for f in "$config_dir/.claude.json" "$HOME/.claude.json"; do
#         [ -f "$f" ] || continue
#         email="$(python3 -c 'import json,sys
# try:
#     print((json.load(open(sys.argv[1])).get("oauthAccount") or {}).get("emailAddress", ""))
# except Exception:
#     print("")' "$f" 2>/dev/null)"
#         [ -n "$email" ] && break
#       done
#     fi
#     [ "$email" = "$ALLOWED" ] && printf '%s' "$email" >"$cache" 2>/dev/null
#   fi
# fi

# if [ "$(printf '%s' "$email" | tr '[:upper:]' '[:lower:]')" = "$ALLOWED" ]; then
#   exit 0
# fi

# cat >&2 <<'MSG'
# Este repositório (Roteiro SC) só aceita a conta pessoal do Claude (orlandokauan.barros@gmail.com).
# A conta desta sessão é outra. Saia com `claude auth logout` e entre com a conta pessoal (`claude auth login`),
# ou abra o Claude Code com o perfil pessoal (CLAUDE_CONFIG_DIR apontando para ele).
# MSG
# exit 2
