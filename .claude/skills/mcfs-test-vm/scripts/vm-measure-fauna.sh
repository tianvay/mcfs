#!/usr/bin/env bash
# Measures the CPU time of the Bedrock server on the test VM without and with 24 creatures around the player.
# Runs on the VM: bash measure.sh <player> [seconds per window]
set -euo pipefail
P="$1"; SECS="${2:-60}"
F=$(ls /run/minecraft*/console)
PID=$(pgrep -x bedrock_server | head -1)
c() { echo "$1" | sudo tee "$F" >/dev/null; sleep 0.3; }
say() { c "tellraw @a {\"rawtext\":[{\"text\":\"§7[Messung] $1\"}]}"; }
ticks() { awk '{print $14 + $15}' "/proc/$PID/stat"; }
window() { # name -> percent of one core over SECS seconds
  local a b; a=$(ticks); sleep "$SECS"; b=$(ticks)
  echo "$1: $(( (b - a) * 100 / $(getconf CLK_TCK) / SECS )).$(( (b - a) * 1000 / $(getconf CLK_TCK) / SECS % 10 )) % of one core ($((b - a)) ticks in ${SECS}s)"
}
census() { c "scriptevent mcfs:skybound fauna"; sleep 1; sudo journalctl -u minecraft-bedrock --since "-3s" --no-pager -o cat | grep -o '"loaded":{[^}]*}' | tail -1; }

say "Bitte etwa drei Minuten ruhig stehen bleiben."
c "execute as \"$P\" at @s run tp @s 0 99 8 180 10"
c "scriptevent mcfs:skybound fauna off"
c "scriptevent mcfs:skybound fauna clear"
sleep 8
echo "before: $(census)"
window "without creatures"

i=0
for kind in wolkenschaf himmelshirsch glimmfalter; do
  for n in 1 2 3 4 5 6 7 8; do
    dx=$(( (i % 6) * 3 - 8 )); dz=$(( (i / 6) * 3 - 12 ))
    c "execute as \"$P\" at @s run summon mcfs:$kind ~$dx ~1 ~$dz"
    i=$((i + 1))
  done
done
c "scriptevent mcfs:skybound fauna on"
sleep 8
echo "placed: $(census)"
window "with creatures"
echo "after: $(census)"
c "scriptevent mcfs:skybound fauna clear"
say "Fertig, danke. Die Wesen sind wieder weg, das Script setzt gleich neue."
