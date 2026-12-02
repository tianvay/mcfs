#!/usr/bin/env bash
# Puts packs (and, with --portal, the portal) from this checkout onto the test VM and shows what the server said.
#
#   bash .claude/skills/mcfs-test-vm/scripts/vm-apply.sh [--portal] <pack> [<pack> ...]
#   bash .claude/skills/mcfs-test-vm/scripts/vm-apply.sh mcportal_skybound_rp mcportal_achievements mcportal_skybound
#
# Order matters: resource packs first, then behavior packs; a pack that another one reports to (achievements) before
# the one that reports. Only the last pack restarts Minecraft (one restart: the service allows 4 starts in 15 minutes).
# Refuses while somebody is online. Other VM: MCFS_VM=user@host.
set -euo pipefail
VM="${MCFS_VM:-mcfs@192.168.178.130}"
ROOT="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"
PORTAL=0
PACKS=()
for a in "$@"; do
  case "$a" in
    --portal) PORTAL=1 ;;
    -*) echo "unknown option $a" >&2; exit 2 ;;
    *) PACKS+=("$a") ;;
  esac
done
if [[ ${#PACKS[@]} -eq 0 && $PORTAL -eq 0 ]]; then
  sed -n '2,5p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 2
fi
for p in "${PACKS[@]}"; do
  [[ -f "$ROOT/mcportal/minecraft-pack/$p/manifest.json" ]] || { echo "no such pack: $p" >&2; exit 2; }
done

online="$(ssh "$VM" 'curl -s localhost:8080/api/status' | grep -o '"players":\[[^]]*\]' || true)"
if [[ "$online" != '"players":[]' ]]; then
  echo "Somebody is online on the VM (or the portal does not answer): ${online:-no answer}" >&2; exit 1
fi

if [[ $PORTAL -eq 1 ]]; then
  # tar instead of scp -r: the VM's __pycache__ belongs to root and makes scp fail
  tar -C "$ROOT/mcportal" --exclude=__pycache__ -cf - app deploy provision | ssh "$VM" 'tar -C ~/mcfs/mcportal -xf -'
  ssh "$VM" 'cd ~/mcfs && sudo bash mcportal/deploy/install.sh 2>&1 | tail -1'
fi

if [[ ${#PACKS[@]} -gt 0 ]]; then
  ssh "$VM" "cd ~/mcfs/mcportal/minecraft-pack && rm -rf ${PACKS[*]}"
  tar -C "$ROOT/mcportal/minecraft-pack" -cf - "${PACKS[@]}" | ssh "$VM" 'tar -C ~/mcfs/mcportal/minecraft-pack -xf -'
  last="${PACKS[-1]}"
  ssh "$VM" "cd ~/mcfs && START=\$(date +%H:%M:%S) && for p in ${PACKS[*]}; do
      if [ \"\$p\" = \"$last\" ]; then sudo bash mcportal/deploy/world-pack.sh \$p apply 2>&1 | tail -3
      else sudo NO_RESTART=1 bash mcportal/deploy/world-pack.sh \$p apply 2>&1 | tail -1; fi
    done; sleep 6
    echo '--- server log since the restart (pack stack, script errors)'
    sudo journalctl -u minecraft-bedrock --since \"\$START\" --no-pager -o cat | grep -E 'Pack Stack - \[|\[Scripting\].*([Ee]rror|\"started\")|\[(Blocks|Item|Json|Recipes|Molang|FogDefinition)\]' | grep -v 'errorMessage=(null)' | cut -c1-200 | tail -30"
fi
