#!/usr/bin/env bash
# Minecraft Family Portal - Installation Phase 1 (S1-S5, M1, M3)
#
#   sudo bash ~/mcfs/mcportal/deploy/install.sh
#
# Does NOT restart Minecraft and does NOT touch other web servers. If something answers on port 80 (another
# web application on the same machine), its answer is compared before and after; on a fresh server nothing
# is shown.
# The console change (M2) is a separate script: deploy/m2-console.sh
# Re-running is safe (idempotent); code and service file are updated.
set -euo pipefail

UNIT=minecraft-bedrock.service
PORT=8080
APP=/opt/mcportal
DATA=/var/lib/mcportal
ETC=/etc/mcportal
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TS="$(date +%Y-%m-%d_%H-%M-%S)"
BK="$DATA/backups/${TS}_pre_portal_install"

step() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
info() { printf '    %s\n' "$*"; }
fail() { printf '\n\033[1;31mABBRUCH: %s\033[0m\n' "$*" >&2; exit 1; }
confirm() { read -r -p "    $1 [j/N] " a; [[ "$a" =~ ^[jJyY]$ ]]; }

[[ $EUID -eq 0 ]] || fail "Bitte mit sudo ausführen."

# home network of the default route, e.g. 192.168.1.0/24 (only there the portal is reachable through ufw);
# setup.sh passes it as LAN_CIDR
if [[ -z "${LAN_CIDR:-}" ]]; then
  dev="$(ip -4 route show default | awk '{for (i = 1; i < NF; i++) if ($i == "dev") {print $(i + 1); exit}}')"
  [[ -n "$dev" ]] && LAN_CIDR="$(ip -4 -o addr show dev "$dev" | awk '{print $4; exit}' \
    | python3 -I -c 'import ipaddress,sys; print(ipaddress.ip_interface(sys.stdin.read().strip()).network)' 2>/dev/null || true)"
fi

# ---------------------------------------------------------------- 1. Inspect
step "1/9 Prüfungen"
MC_DIR="$(systemctl show -p WorkingDirectory --value "$UNIT")"
MC_USER="$(systemctl show -p User --value "$UNIT")"
[[ -n "$MC_DIR" && -x "$MC_DIR/bedrock_server" ]] || fail "Minecraft-Verzeichnis nicht gefunden ($MC_DIR)"
[[ -f "$MC_DIR/allowlist.json" ]] || fail "allowlist.json fehlt"
[[ -n "$MC_USER" && "$MC_USER" != root ]] || fail "Minecraft läuft nicht unter einem normalen Benutzer"
python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$MC_DIR/allowlist.json" || fail "allowlist.json ist kein gültiges JSON"
if ss -Hltn "sport = :$PORT" | grep -q . && ! systemctl is-active -q mcportal; then
  fail "Port $PORT ist belegt"
fi
WEB_BEFORE="$(curl -s -o /dev/null -m 10 -w '%{http_code}' http://127.0.0.1/ || true)"
info "Minecraft:  $MC_DIR (User $MC_USER, $(systemctl is-active "$UNIT"))"
[[ "$WEB_BEFORE" == 000 ]] || info "Webserver:  HTTP $WEB_BEFORE auf Port 80 (wird am Ende verglichen)"
info "Portal:     Port $PORT, LAN ${LAN_CIDR:-nicht erkannt}"

# ---------------------------------------------------------------- 2. Backup
step "2/9 Sicherung nach $BK"
install -d -m 750 "$DATA" "$DATA/backups"
mkdir -p "$BK"
cp -a "$MC_DIR/allowlist.json" "$MC_DIR/permissions.json" "$MC_DIR/server.properties" "$BK/"
cp -a "/etc/systemd/system/$UNIT" "$BK/"
stat -c '%U:%G %a %n' "$MC_DIR/allowlist.json" > "$BK/allowlist-owner-before.txt"
getfacl -p "$MC_DIR/allowlist.json" "$MC_DIR/permissions.json" "$(dirname "$MC_DIR")" "$MC_DIR" /home/"$MC_USER" > "$BK/acl-before.txt" 2>/dev/null || true
info "Welt-Kopie (Server läuft, daher nur eine Sicherheitskopie) ..."
# exit code 1 = "file changed as we read it" (server is writing) - acceptable here
tar -czf "$BK/world.tar.gz" -C "$MC_DIR" worlds || [[ $? -eq 1 ]]
info "$(du -sh "$BK" | cut -f1) gesichert"
# keep only the two newest install backups (space on this machine is limited)
find "$DATA/backups" -maxdepth 1 -type d -name '*_pre_portal_install' | sort | head -n -2 | while read -r old; do
  rm -rf "$old"; info "alte Installations-Sicherung entfernt: $(basename "$old")"
done

# ---------------------------------------------------------------- S1
step "3/9 python3-venv"
if dpkg -s python3-venv >/dev/null 2>&1; then
  info "bereits installiert"
else
  info "apt würde Folgendes tun:"
  apt-get -s install --no-install-recommends python3-venv | grep -E '^(Inst|Remv)' | sed 's/^/      /' || true
  confirm "python3-venv installieren?" || fail "abgebrochen"
  apt-get install -y --no-install-recommends python3-venv
fi

# ---------------------------------------------------------------- S2
step "4/9 Benutzer mcportal"
if id mcportal >/dev/null 2>&1; then
  info "existiert bereits"
else
  useradd --system --user-group --home-dir "$DATA" --no-create-home --shell /usr/sbin/nologin mcportal
  info "angelegt (System-User, keine Login-Shell, kein sudo)"
fi
chown mcportal:mcportal "$DATA" "$DATA/backups"

# ---------------------------------------------------------------- S3
step "5/9 polkit-Regel (nur start/stop/restart von $UNIT)"
install -m 644 -o root -g root "$SRC/deploy/50-mcportal.rules" /etc/polkit-1/rules.d/50-mcportal.rules
info "/etc/polkit-1/rules.d/50-mcportal.rules"

# ---------------------------------------------------------------- M1
step "6/9 Besitzer allowlist.json"
OWNER="$(stat -c %U "$MC_DIR/allowlist.json")"
if [[ "$OWNER" != "$MC_USER" ]]; then
  chown "$MC_USER:$MC_USER" "$MC_DIR/allowlist.json"
  info "$OWNER -> $MC_USER (Rückgängig: chown $(cut -d' ' -f1 "$BK/allowlist-owner-before.txt") '$MC_DIR/allowlist.json')"
else
  info "gehört bereits $MC_USER"
fi

# ---------------------------------------------------------------- M3
step "7/9 Zugriffsrechte (ACL) für mcportal"
ACL_LOG="$DATA/acl-added.txt"
touch "$ACL_LOG"
d="$MC_DIR"
dirs=()
while [[ "$d" != "/" ]]; do d="$(dirname "$d")"; dirs+=("$d"); done
for d in "${dirs[@]}"; do
  if ! runuser -u mcportal -- test -x "$d"; then
    setfacl -m u:mcportal:x "$d"
    grep -qxF "$d" "$ACL_LOG" || echo "$d" >> "$ACL_LOG"
    info "Durchgangsrecht (x) auf $d"
  fi
done
# read access to the whole server folder (map snapshot, seed, update backup) - only where it is missing,
# e.g. /opt/minecraft/bedrock (750, server UMask 0027). The default ACL makes files the server creates later
# readable too; "other" keeps no access. The test install (readable for all) is left as it is.
if [[ -n "$(runuser -u mcportal -- find "$MC_DIR" ! -readable -print -quit 2>/dev/null)" ]]; then
  setfacl -R -m u:mcportal:rX "$MC_DIR"
  find "$MC_DIR" -type d -exec setfacl -d -m u:mcportal:rX {} +
  grep -qxF -- "-R $MC_DIR" "$ACL_LOG" || echo "-R $MC_DIR" >> "$ACL_LOG"
  info "Lesen (rekursiv, auch für künftige Dateien) auf $MC_DIR"
fi
for f in allowlist.json permissions.json; do
  setfacl -m u:mcportal:rw "$MC_DIR/$f"
  grep -qxF "$MC_DIR/$f" "$ACL_LOG" || echo "$MC_DIR/$f" >> "$ACL_LOG"
  info "Lesen/Schreiben auf $f"
done
# M17: the portal switches features on/off = edits the pack lists of the world (in place, owner stays $MC_USER).
# Missing lists are created empty for $MC_USER; a world that does not exist yet gets them from setup.sh/Bedrock -
# then simply run install.sh again.
LEVEL="$(sed -n 's/^level-name=//p' "$MC_DIR/server.properties")"
WORLD_DIR="$MC_DIR/worlds/$LEVEL"
if [[ -n "$LEVEL" && -d "$WORLD_DIR" ]]; then
  for kind in behavior resource; do
    f="$WORLD_DIR/world_${kind}_packs.json"
    if [[ ! -f "$f" ]]; then
      printf '[]\n' > "$f"; chown "$MC_USER:$MC_USER" "$f"; chmod 644 "$f"
      info "$(basename "$f") angelegt (leer)"
    fi
    setfacl -m u:mcportal:rw "$f"
    grep -qxF "$f" "$ACL_LOG" || echo "$f" >> "$ACL_LOG"
    info "Lesen/Schreiben auf $(basename "$f") (Funktionen ein/aus)"
  done
  runuser -u mcportal -- test -w "$WORLD_DIR/world_behavior_packs.json" || fail "mcportal kann world_behavior_packs.json nicht schreiben"
else
  info "Welt $LEVEL gibt es noch nicht – Rechte für die Pack-Listen beim nächsten install.sh"
fi
runuser -u mcportal -- test -r "$MC_DIR/server.properties" || fail "mcportal kann server.properties nicht lesen"
runuser -u mcportal -- test -w "$MC_DIR/allowlist.json" || fail "mcportal kann allowlist.json nicht schreiben"
runuser -u mcportal -- test -w "$MC_DIR/permissions.json" || fail "mcportal kann permissions.json nicht schreiben"
[[ -z "$(runuser -u mcportal -- find "$MC_DIR" ! -readable -print -quit 2>/dev/null)" ]] \
  || fail "mcportal kann nicht alles unter $MC_DIR lesen (Karte, Update-Sicherung)"

# ---------------------------------------------------------------- S4
step "8/9 Portal installieren ($APP) und Dienst starten"
install -d -m 755 -o root -g root "$APP"
rm -rf "$APP/app.new"
cp -r "$SRC/app" "$APP/app.new"
find "$APP/app.new" -name __pycache__ -prune -exec rm -rf {} +
rm -rf "$APP/app" && mv "$APP/app.new" "$APP/app"
install -m 644 "$SRC/requirements.txt" "$APP/requirements.txt"
[[ -x "$APP/venv/bin/python" ]] || python3 -m venv "$APP/venv"
"$APP/venv/bin/pip" install --disable-pip-version-check -q -r "$APP/requirements.txt"
install -d -m 755 "$APP/bin"
install -m 755 "$SRC/deploy/mcportal-update-helper" "$APP/bin/mcportal-update-helper"
install -m 755 "$SRC/deploy/mc-start-check" "$APP/bin/mc-start-check"
install -m 755 "$SRC/deploy/mc-public-ip" "$APP/bin/mc-public-ip"
# M25: note which state of mcfs this is, so the portal can tell when GitHub has a newer one. From git when this is a
# checkout; a plain copy (family server: scp from the development PC) brings the commit along in .mcfs-commit.
STAMP_DIRTY=0 STAMP_SOURCE=copy STAMP_REPO="" STAMP_COMMIT=""
sgit() { git -c safe.directory='*' -C "$SRC" "$@" 2>/dev/null; }   # root reads a checkout that belongs to the admin
if STAMP_COMMIT="$(sgit rev-parse --verify -q HEAD)"; then
  STAMP_SOURCE=git
  [[ -z "$(sgit status --porcelain || true)" ]] || STAMP_DIRTY=1
  STAMP_REPO="$(sgit remote get-url origin | sed -nE 's#^(https://github[.]com/|git@github[.]com:)([^/]+/[^/]+)$#\2#p' | sed 's/[.]git$//')" || true
elif [[ -f "$SRC/.mcfs-commit" ]]; then
  STAMP_COMMIT="$(tr -d '[:space:]' < "$SRC/.mcfs-commit")"
  [[ "$STAMP_COMMIT" == *-dirty ]] && { STAMP_DIRTY=1; STAMP_COMMIT="${STAMP_COMMIT%-dirty}"; }
fi
python3 - "$STAMP_COMMIT" "$STAMP_DIRTY" "$STAMP_SOURCE" "$STAMP_REPO" "$SRC" "${MCFS_VIA:-install}" > "$APP/installed.json" <<'PY'
import json, sys, time
commit, dirty, source, repo, src, via = sys.argv[1:7]
print(json.dumps({"commit": commit, "dirty": dirty == "1", "source": source, "repo": repo, "src": src, "via": via,
                  "installed_at": int(time.time())}, indent=2))
PY
chmod 644 "$APP/installed.json"
if [[ "$STAMP_COMMIT" =~ ^[0-9a-f]{40}$ ]]; then
  info "Stand: ${STAMP_COMMIT:0:7} ($STAMP_SOURCE$( ((STAMP_DIRTY)) && echo ', mit eigenen Änderungen')) -> $APP/installed.json"
else
  info "Stand unbekannt (kein git-Checkout, keine .mcfs-commit) – das Portal vergleicht dann nur die Packs"
fi
chown -R root:root "$APP"
chmod -R go-w "$APP"

# M4: update helper units (run as $MC_USER, started by the portal via polkit)
for action in apply rollback; do
  sed -e "s#@ACTION@#$action#g" -e "s#@MC_USER@#$MC_USER#" -e "s#@MC_DIR@#$MC_DIR#" \
      -e "s#@MC_PARENT@#$(dirname "$MC_DIR")#" \
      "$SRC/deploy/mcportal-update.service.in" > "/etc/systemd/system/mcportal-update-$action.service"
  info "/etc/systemd/system/mcportal-update-$action.service"
done

install -d -m 750 -o root -g mcportal "$ETC"
if [[ ! -f "$ETC/config.toml" ]]; then
  sed "s#@SERVER_DIR@#$MC_DIR#" "$SRC/config.example.toml" > "$ETC/config.toml"
  info "Konfiguration angelegt: $ETC/config.toml"
elif ! grep -qxF "server_dir = \"$MC_DIR\"" "$ETC/config.toml"; then
  # the portal follows the unit (e.g. after provision/setup.sh --switch); everything else (PIN ...) stays
  cp -a "$ETC/config.toml" "$BK/config.toml"
  sed -i "s#^server_dir = .*#server_dir = \"$MC_DIR\"#" "$ETC/config.toml"
  info "Konfiguration: server_dir -> $MC_DIR (vorher gesichert: $BK/config.toml)"
else
  info "Konfiguration vorhanden, unverändert: $ETC/config.toml"
fi
chown root:mcportal "$ETC/config.toml"; chmod 640 "$ETC/config.toml"

# M8: a Minecraft start only counts once players can join (applies from the next start)
install -d -m 755 "/etc/systemd/system/$UNIT.d"
install -m 644 "$SRC/deploy/20-startcheck.conf" "/etc/systemd/system/$UNIT.d/20-startcheck.conf"
info "/etc/systemd/system/$UNIT.d/20-startcheck.conf (wirksam ab dem nächsten Minecraft-Start)"
# external access: public IPv4 from the router into server-udp-ports before every start (NetherNet)
install -m 644 "$SRC/deploy/30-public-ip.conf" "/etc/systemd/system/$UNIT.d/30-public-ip.conf"
info "/etc/systemd/system/$UNIT.d/30-public-ip.conf (öffentliche IPv4 vor jedem Start)"

sed "s#@MC_DIR@#$MC_DIR#" "$SRC/deploy/mcportal.service.in" > /etc/systemd/system/mcportal.service
systemd-analyze verify /etc/systemd/system/mcportal.service /etc/systemd/system/mcportal-update-apply.service \
  /etc/systemd/system/mcportal-update-rollback.service 2>&1 | grep -v -e '^$' | sed 's/^/      /' || true
systemctl daemon-reload
systemctl enable mcportal.service >/dev/null 2>&1
systemctl restart mcportal.service

# ---------------------------------------------------------------- S5
step "9/9 Firewall"
if ufw status 2>/dev/null | grep -q '^Status: active' && [[ -z "${LAN_CIDR:-}" ]]; then
  info "ufw aktiv, aber Heimnetz nicht erkannt - Regel fehlt: erneut mit LAN_CIDR=<netz>/<maske> ausfuehren"
elif ufw status 2>/dev/null | grep -q '^Status: active'; then
  ufw allow from "$LAN_CIDR" to any port "$PORT" proto tcp comment 'mcportal' >/dev/null
  info "ufw: Port $PORT/tcp aus $LAN_CIDR erlaubt"
else
  info "ufw nicht aktiv – nichts zu tun"
fi

# ---------------------------------------------------------------- Validate
step "Überprüfung"
ok=""
for i in $(seq 1 60); do
  if curl -s -m 2 -o /dev/null "http://127.0.0.1:$PORT/api/auth"; then ok=1; break; fi
  sleep 1
done
[[ -n "$ok" ]] || { journalctl -u mcportal -n 30 --no-pager; fail "Portal antwortet nicht (Log oben)"; }
# only the fields everyone may see (whitelist, console ... need the admin login since 30.10.)
info "Portal: $(curl -s "http://127.0.0.1:$PORT/api/status" | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d["status"], "| Version", d["version"], "| Spieler", len(d["players"]))')"
WEB_AFTER="$(curl -s -o /dev/null -m 10 -w '%{http_code}' http://127.0.0.1/ || true)"
if [[ "$WEB_BEFORE" != 000 ]]; then
  info "Webserver: HTTP $WEB_AFTER auf Port 80 (vorher $WEB_BEFORE)"
  [[ "$WEB_AFTER" == "$WEB_BEFORE" ]] || printf '    \033[1;33mWARNUNG: Antwort auf Port 80 hat sich geändert!\033[0m\n'
fi
info "Minecraft: $(systemctl is-active "$UNIT") (unverändert, kein Neustart)"

IP="$(hostname -I | awk '{print $1}')"
printf '\n\033[1;32mFertig.\033[0m  Portal: http://%s:%s\n' "$IP" "$PORT"
# the console (M2) only has to be set up once; on a server that has it (and after setup.sh) nothing is left to do
if [[ ! -f /etc/systemd/system/minecraft-bedrock.socket || ! -f "/etc/systemd/system/$UNIT.d/10-portal.conf" ]]; then
  printf 'Nächster Schritt (wenn niemand spielt): sudo bash %s/deploy/m2-console.sh apply\n' "$SRC"
fi
