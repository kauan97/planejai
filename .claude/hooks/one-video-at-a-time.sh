#!/usr/bin/env bash
# One video at a time on this PC (tech lead, 30/12/2026): two reel renders at once (Chromium + ffmpeg each)
# overload the machine. PreToolUse hook on Bash: if the command starts a video script (.cache/video/anim/*.mjs,
# photo-reel, map3d) while another one is already running, in any session, the call is denied with the name
# of the running video. Wait for it to finish (Monitor with an until-loop on pgrep) and run again.
set -euo pipefail
input=$(cat)
cmd=$(jq -r '.tool_input.command // ""' <<<"$input")
cwd=$(jq -r '.cwd // ""' <<<"$input")

# Does this command start a video script?
is_video() {
  local c="$1" d="$2"
  [[ "$c" =~ node[^\|\;\&]*(\.cache/video/anim/[A-Za-z0-9._-]+\.mjs|photo-reel\.mjs|map3d[A-Za-z0-9._-]*\.mjs) ]] && return 0
  # run from inside .cache/video/anim with a bare file name
  [[ "$d" == */.cache/video/anim* && "$c" =~ node[[:space:]]+[^[:space:]]*\.mjs ]] && return 0
  return 1
}
is_video "$cmd" "$cwd" || exit 0

running=""
for pid in $(pgrep -x node 2>/dev/null || true); do
  [[ -r /proc/$pid/cmdline ]] || continue
  pc=$(tr '\0' ' ' </proc/"$pid"/cmdline 2>/dev/null || true)
  pd=$(readlink /proc/"$pid"/cwd 2>/dev/null || true)
  if is_video "$pc" "$pd"; then running="$pid: $pc"; break; fi
done
[[ -z "$running" ]] && exit 0

reason="Um vídeo por vez neste PC (regra do tech lead, 30/12/2026). Já está rodando: ${running}. Espere esse processo terminar (Monitor com until-loop em 'pgrep -f .cache/video') e rode de novo; não pare o processo de outra sessão."
jq -n --arg r "$reason" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
