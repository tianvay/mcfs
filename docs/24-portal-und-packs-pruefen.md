# Neue Stände von Portal und Packs erkennen (Änderung M25)

Stand: 2026-12-01

Das Portal zeigt im Tab „Server“ in der Karte **„Portal und Packs“**, ob es auf GitHub einen neueren Stand von
mcfs gibt: was neu ist, welche Packs eine neuere Version haben und mit welchen Befehlen man aktualisiert. Das Portal
schaut nur nach. Es lädt nichts herunter und installiert nichts.

Das ist etwas anderes als die Karte „Server-Update“ darüber: Die kümmert sich um Mojangs Bedrock-Server
([Update per Knopfdruck](02-update-per-knopfdruck.md)).

## Was die Karte zeigt

| Zeile | Bedeutung |
|---|---|
| Installiert | Der Commit, den `deploy/install.sh` beim Installieren festgehalten hat, mit Zeitpunkt der Installation. „mit eigenen Änderungen“ heißt: Im Quellordner lagen beim Installieren Änderungen, die in keinem Commit stehen. |
| Auf GitHub | Der neueste Commit auf `main`, oder „gleicher Stand“. |
| Was ist neu | Die Titel der Commits seit dem installierten Stand, neueste zuerst (höchstens 20). |
| Packs | Packs aus `provision/packs.list`, die auf GitHub eine höhere Version haben als in der Welt (`1.2.0 → 1.3.0`), und Packs, die in der Welt noch fehlen („neu“). |
| So aktualisieren | Die Befehle für diesen Server, mit Knopf „Befehle kopieren“. |

Ist etwas neu, steht auf der Übersicht ein Hinweis „Portal und Packs: … verfügbar“, und die Kachel „Server“ trägt
das Zeichen „Update da“. Beides sieht nur, wer als Admin angemeldet ist.

Geprüft wird 20 Sekunden nach dem Start des Portals, danach alle 6 Stunden und mit dem Knopf „Jetzt prüfen“.

## Die zwei Vergleiche

1. **Commits:** Das Portal fragt GitHub, wie weit `main` dem installierten Commit voraus ist
   (`api.github.com/repos/<repo>/compare/<commit>...main`). Das erfasst alles, auch Änderungen am Portal und an der
   Installation, die keine Pack-Version erhöhen.
2. **Packs:** Das Portal liest `provision/packs.list` und die `manifest.json` jedes Packs von `main`
   (`raw.githubusercontent.com`) und vergleicht die Versionen mit den Pack-Ordnern in der Welt. Dieser Vergleich
   braucht den installierten Commit nicht. Er meldet deshalb auch Packs, die nach einer Portal-Aktualisierung noch
   auf dem alten Stand sind: `setup.sh --install` lässt die Packs einer bestehenden Welt unverändert.

Beide Abfragen sind öffentlich und brauchen keine Zugangsdaten. Übertragen wird nur der installierte Commit.
GitHub erlaubt ohne Anmeldung 60 Abfragen pro Stunde je Internetanschluss. Das reicht weit; ist die Grenze doch
einmal erreicht, steht das als Meldung in der Karte.

## Die Befehle

Die Karte zeigt die Befehle passend zum Server. Beispiel:

```bash
git -C /home/admin/mcfs/mcportal pull
sudo bash /home/admin/mcfs/mcportal/provision/setup.sh --install
sudo env NO_RESTART=1 bash /home/admin/mcfs/mcportal/deploy/world-pack.sh mcportal_waypoints_rp apply
sudo bash /home/admin/mcfs/mcportal/deploy/world-pack.sh mcportal_waypoints apply
```

- Zeile 1 holt den neuen Stand.
- Zeile 2 erscheint nur, wenn es neue Commits gibt. Wurde der Server mit `setup.sh --install` aufgebaut, steht
  dort `setup.sh --install`, sonst `deploy/install.sh`. Minecraft wird dabei nicht neu gestartet.
- Für jedes Pack mit neuer Version kommt eine Zeile mit `world-pack.sh … apply`: zuerst die Grafik-Packs, dann die
  Verhaltenspacks. Nur die letzte Zeile startet Minecraft neu (`NO_RESTART=1` bei den anderen). Deshalb: ausführen,
  wenn niemand spielt.

Nach dem Aktualisieren hält `install.sh` den neuen Commit fest, das Portal startet neu und prüft von selbst.

## Server mit kopiertem Stand

Ein Server kann seinen Stand auch als Kopie vom Entwicklungsrechner bekommen (`scp` nach `~/mcfs/mcportal`),
nicht über git. Damit das Portal trotzdem vergleichen kann, schreibt `deploy/stamp-copy.sh` den Commit vor dem
Kopieren in die Datei `mcportal/.mcfs-commit` (steht in `.gitignore`). Auf dem Entwicklungsrechner (Git-Bash),
direkt vor dem `scp`:

```bash
bash mcportal/deploy/stamp-copy.sh
```

Das Script gehört nur zu solchen Servern und kommt in der Installation aus der README nicht vor.

`install.sh` liest die Datei, wenn der Quellordner kein git-Checkout ist. Die Karte zeigt dann Stand, Neuerungen
und Packs wie überall, aber **keine Befehle**. Dort steht stattdessen, dass dieser Server seinen Stand als Kopie
bekommt. Fehlt die Datei, heißt es „Installiert: unbekannt“, und nur die Packs werden verglichen.

Wird kopiert, bevor der Stand auf GitHub liegt, meldet die Karte: „Der installierte Stand ist auf GitHub (noch)
nicht veröffentlicht“. Nach dem Push und der nächsten Prüfung stimmt die Anzeige wieder.

## Änderung M25 am System

1. **Was wird geändert?**
   - `deploy/install.sh` schreibt `/opt/mcportal/installed.json` (root, 644): Commit, Quelle (`git` oder `copy`),
     GitHub-Repo, Quellordner, Installationsweg, Zeitpunkt.
   - `provision/setup.sh --install` gibt `install.sh` den Weg mit (`MCFS_VIA=setup`).
   - Portal: neuer Dienst `app/services/selfupdate.py`, Adresse `POST /api/mcfs/check` (nur Admin), Karte im Tab
     „Server“.
   - `provision/verify.sh` meldet, ob der installierte Stand bekannt ist (nur ein Hinweis, kein Fehler).
2. **Warum?** Seit mcfs öffentlich ist, laufen Server, die niemand vom Entwicklungsrechner aus pflegt. Ihre Admins
   sollen im Portal sehen, dass es etwas Neues gibt, ohne auf GitHub nachzusehen.
3. **Betroffene Dateien:** nur `/opt/mcportal/installed.json` und der Code des Portals unter `/opt/mcportal/app`.
   An der Minecraft-Installation, an Units, polkit und Rechten ändert sich nichts. Es kommt kein Systempaket dazu;
   `git` installiert schon die Installationszeile aus der README.
4. **Backup:** nicht nötig. `install.sh` sichert wie immer nach
   `/var/lib/mcportal/backups/<zeit>_pre_portal_install/`.
5. **Rückgängig:** `/opt/mcportal/installed.json` löschen und das Portal neu starten
   (`sudo systemctl restart mcportal`): Die Karte zeigt dann „unbekannt“ und vergleicht nur die Packs. Ganz weg ist
   die Karte mit dem vorherigen Stand des Portals (`git checkout <alter Commit>`, dann `deploy/install.sh`).

## Sicherheit

- Das Portal ruft nur `https://api.github.com` und `https://raw.githubusercontent.com` auf. Antworten über 4 MB
  werden verworfen.
- Aus den Antworten kommen nur Texte in die Seite (Commit-Titel, Pack-Namen, Versionen). Sie werden als Text
  eingesetzt, nie als HTML.
- Die Befehle baut das Portal aus `installed.json` (gehört root) und aus Pack-Namen, die auf `[a-z0-9_]` geprüft
  sind. Pfad und Repo werden vor der Verwendung geprüft; passt etwas nicht, zeigt die Karte keine Befehle.
- Das Portal führt keinen dieser Befehle aus.

## Getestet

- 11 Unit-Tests (`tests/test_selfupdate.py`): neue Commits und Packs mit Befehlen in der richtigen Reihenfolge,
  alles aktuell, Server mit kopiertem Stand (keine Befehle), Server nur mit `install.sh`, kein festgehaltener Stand,
  Commit nicht auf GitHub, Netzfehler, viele Commits, kaputte oder böswillige `installed.json`, fremde Adressen.
- Abfrage gegen das echte GitHub-Repo mit einem drei Commits alten Stand: 3 Neuerungen mit Titel und Datum.
- Karte im Portal mit simuliertem Server (Entwicklungsrechner): Hinweis auf der Übersicht, Liste, Befehle, Kopieren.
- Der Schritt in `install.sh` einzeln in der Git-Bash: git-Checkout, Kopie mit `.mcfs-commit`, Kopie ohne Datei.
- **Noch nicht getestet:** `install.sh` als Ganzes auf einem Linux-Server (Aufruf von git als root in einem
  Checkout, der dem Admin gehört).
