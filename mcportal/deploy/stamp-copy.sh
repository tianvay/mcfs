#!/usr/bin/env bash
# Minecraft Family Portal - note the commit of this checkout for a server that gets the code as a plain copy (M25)
#
#   bash mcportal/deploy/stamp-copy.sh        on the development PC, right before copying mcportal/ to the server
#
# Only for the family server (scp to ~/mcportal-src, no git there). Writes mcportal/.mcfs-commit (in .gitignore):
# the commit, with "-dirty" when there are changes that are in no commit. deploy/install.sh on the server reads it,
# and the portal compares that state with GitHub (tab "Server", card "Portal und Packs").
# Servers installed with the line from the README do not need this - install.sh asks git there.
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMMIT="$(git -C "$SRC" rev-parse --verify HEAD)"
[[ -z "$(git -C "$SRC" status --porcelain)" ]] || COMMIT="$COMMIT-dirty"
printf '%s\n' "$COMMIT" > "$SRC/.mcfs-commit"
echo "$SRC/.mcfs-commit: $COMMIT"
