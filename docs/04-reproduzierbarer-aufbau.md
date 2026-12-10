# Reproduzierbarer Aufbau unter `/opt/minecraft`

Ein Ablauf richtet den kompletten Server aus dem Repo ein: auf einem frischen Ubuntu/Linux Mint
(`setup.sh --install`, siehe [Installation](15-installation.md)) oder als Ablösung eines schon vorhandenen
Bedrock-Servers (`--prepare`, `--switch`). Alles Wissen steckt in Scripts, nicht in Handarbeit.

## Ziel-Aufbau

```text
/opt/minecraft/                      Benutzer "minecraft" (Systembenutzer, keine Anmeldung)
└── bedrock/                         Serverprogramm + Welt + Konfiguration (750, nur minecraft)
    ├── worlds/<Weltname>/           alle Packs von Anfang an drin
    ├── server.properties            Mojang-Standard + provision/server.properties.overrides
    ├── allowlist.json, permissions.json   (personenbezogen – nie im Repo)
/etc/systemd/system/minecraft-bedrock.service   aus dem Repo (User=minecraft, Sandbox)
            + .socket, .service.d/10-portal.conf (Konsole, M2), 20-startcheck.conf (Startprüfung, M8)
/opt/mcportal, /var/lib/mcportal, /etc/mcportal  Portal
```

Warum so:

| Alternative | Problem |
|---|---|
| Server in einem Ordner unter `/home`, für alle schreibbar | Rechte geraten durcheinander, ein Update kann scheitern |
| Minecraft läuft als normaler Anmelde-Benutzer | hätte Zugriff auf alles dieses Benutzers |
| Haupt-Unit von Hand geschrieben | geht beim Neuaufsetzen verloren |
| Packs nacheinander mit Neustarts eingesetzt | Reihenfolge und Versionen stünden nur in der Doku |

Der Unit-Name ist immer `minecraft-bedrock.service` – Portal, polkit-Regel, Startprüfung und Scripts lesen Ordner
und Benutzer aus der Unit.

## Dateien

```text
mcportal/provision/
├── server.conf.example          Einstellungen: Weltname, Servername, Seed, Schwierigkeit, max. Spieler, Ports
├── server.properties.overrides  feste Abweichungen vom Mojang-Standard + Werte aus server.conf
├── minecraft-bedrock.service.in Haupt-Unit (User=minecraft, Sandbox, Restart=on-failure)
├── packs.list                   welche Packs in die Welt kommen (Reihenfolge!); Versionen aus den Manifests
├── gamerules.list               Spielregeln der Welt, z. B. pvp false
├── properties.py                prüft server.conf streng, setzt die Overrides, füllt Vorlagen
├── fetch_server.py              lädt die neueste offizielle Version (dieselben Prüfungen wie der Update-Knopf)
├── lib.sh                       Gemeinsames: Einstellungen laden, packs.list lesen, erwartete Log-Zeilen, Fehlerfilter
├── setup.sh                     alles in einem, idempotent (mehrfach ausführbar)
├── import-players.sh            Whitelist + Operatoren aus einem anderen Serverordner übernehmen
└── verify.sh                    Abnahmetest, ändert nichts
```

**`server.conf`:** `/etc/mcportal/server.conf`, sonst `provision/server.conf.example`. Jeder Wert landet in einer
Unit oder in `server.properties` und wird deshalb streng geprüft; unbekannte Platzhalter sind ein Fehler.

```text
SERVER_NAME=<Name in der Serverliste>
WORLD_NAME=<Weltname = Ordner worlds/<Weltname>>
LEVEL_SEED=<Seed, leer = zufällig>
GAMEMODE=survival
DIFFICULTY=normal
MAX_PLAYERS=10
VIEW_DISTANCE=32
TICK_DISTANCE=4
PORT_V4=19132
PORT_V6=19133
LAN_VISIBILITY=true
MC_USER=minecraft
MC_DIR=/opt/minecraft/bedrock
```

Der Seed wirkt nur beim Anlegen der Welt; danach ändert ihn nichts mehr.

## `setup.sh`

### `--install` – frischer Server

Siehe [Installation auf einem frischen Server](15-installation.md): Pakete, Einstellungen (fragt Name, Welt, Seed,
Spieler), dann die Schritte unten, Portal, Firewall, erster Start, Spielregeln, Abnahme.

### Gemeinsame Schritte (auch `--prepare`)

1. **Prüfen:** Werkzeuge, ≥ 2 GB frei, Probe-Ports frei. Antwortet auf Port 80 schon ein Webserver, wird seine
   Antwort gemerkt und am Ende verglichen.
2. **Benutzer und Ordner:** `minecraft`, `/opt/minecraft/bedrock` mit sauberen Rechten (nichts 777, nichts root).
3. **Serverprogramm:** neueste offizielle Version (nur minecraft.net, Zip-Prüfung, keine `../`-Pfade). Ein nur
   vorbereiteter, nie gestarteter Ordner bekommt bei jedem Lauf die neueste Version; mit einer Welt bleibt das
   Programm, wie es ist (Updates dann per Knopf im Portal).
4. **Konfiguration:** `server.properties` aus dem Zip + Overrides.
5. **Alle Packs** aus `packs.list` in die Welt, **bevor sie das erste Mal startet** (kein Neustart je Pack);
   `world_behavior_packs.json` / `world_resource_packs.json` mit den exakten Manifest-Versionen.

### `--prepare` – Probelauf neben einem laufenden Server

Schritte 1–5, dann ein **Probestart** einer Wegwerf-Kopie `/opt/minecraft/probe` auf anderen Ports (ohne LAN) mit
der echten Haupt-Unit, Konsole und Startprüfung als Laufzeit-Units `mcportal-probe.*` in `/run`. Bedingungen:
Die Startprüfung besteht, jedes Pack meldet sich mit seiner Version, keine Script-/Inhaltsfehler, sauberer Stopp
über `stop`, Spielregeln gesetzt. Danach wird die Kopie gelöscht.

Fasst **nicht** an: die Units des laufenden Servers, das Portal, andere Dienste.
Rückgängig: `sudo rm -rf /opt/minecraft` und `sudo userdel minecraft`.

### `--switch` – vorhandenen Server ablösen (ca. 5 Minuten ohne Minecraft)

Voraussetzungen: eine echte `/etc/mcportal/server.conf` (nicht das Beispiel), niemand online, die neue Welt gibt
es noch nicht, die Unit zeigt noch auf den alten Ordner.

1. Schritte 1–5 und Probestart mit den endgültigen Einstellungen (noch ohne Ausfall).
2. **Wiederherstellungspunkt** in `/var/backups/mcportal-switch/<Zeit>/` (nur root): alte Unit, Socket,
   Portal-Konfiguration.
3. Alten Server stoppen. Mit `--import-players` Whitelist und Operatoren übernehmen, mit `--import-allowlist`
   nur die Whitelist.
4. Portal-Daten der alten Welt nach `/var/lib/mcportal/archive/<Zeit>_testphase/` verschieben: Statistik, Erfolge,
   Events, Wegpunkte, Karte **und die Update-Sicherungen** (sonst spielte der Rollback-Knopf den alten Server in
   den neuen Ordner zurück). Ohne übernommene Operatoren auch die offenen Operator-Aufträge, sonst würde jemand
   beim ersten Beitreten doch Operator.
5. Haupt-Unit und Socket für `minecraft` schreiben; `deploy/install.sh` richtet das Portal auf den neuen Ordner
   aus (ACLs, Konfiguration, Helfer-Units, Startprüfung).
6. Start – die Welt entsteht jetzt mit dem Seed aus `server.conf`; Spielregeln aus `gamerules.list`; `verify.sh`.

Bei einem Fehler ab dem Stopp stellt das Script automatisch zurück. Der alte Serverordner wird nie angefasst.
Bleiben: Versionshistorie, Protokoll, Admin-Passwort und Anmeldungen.

```text
Vorher (ohne Ausfall):
  sudo bash ~/mcfs/mcportal/deploy/install.sh
  sudo bash ~/mcfs/mcportal/provision/setup.sh --prepare
  /etc/mcportal/server.conf anlegen (aus provision/server.conf.example)

Umstieg (ca. 5 Minuten Ausfall, niemand online):
  sudo bash ~/mcfs/mcportal/provision/setup.sh --switch --import-allowlist
  danach: Kartenlauf im Portal
```

### `--switch-back`

Nimmt den neuesten unbenutzten Wiederherstellungspunkt und stellt Unit und Socket zurück, holt die Portal-Daten
der alten Welt zurück (die der neuen kommen nach `…_after-switch/`), dann `install.sh`, Start und `verify.sh`.

## `import-players.sh`

`sudo bash ~/mcfs/mcportal/provision/import-players.sh --from <alter Ordner> [--allowlist-only]` übernimmt
Whitelist und Operatoren in `MC_DIR`.
- Läuft nur, wenn dort kein Minecraft läuft. Vorher sichert er die Zieldateien nach
  `/opt/minecraft/mcportal-backups/<Zeit>_pre_import-players/`.
- Einträge im Ziel bleiben, beim selben Spieler (XUID, sonst Name) gewinnt die Quelle.
- Prüft streng: Namen, XUIDs nur Ziffern, Rechte nur operator/member/visitor. Er schreibt im Format des Servers
  und gibt **nur Anzahlen** aus. Die Logik steckt in `provision/players.py`.

## `verify.sh`

`sudo bash ~/mcfs/mcportal/provision/verify.sh [--conf DATEI] [--web HTTP-CODE]` prüft die Installation, auf die die
Unit zeigt, und **ändert nichts**:
- **Dienste:** beide Dienste und die Konsole aktiv, Spieler-Port offen (Bedrock lauscht per TCP und UDP).
- **Packs:** Jedes Pack aus `packs.list` hat in der Welt die Repo-Version, steht in `world_*_packs.json` und hat
  sich beim **letzten Start** gemeldet (Log genau dieses Laufs, `_SYSTEMD_INVOCATION_ID`).
- **Fehler:** Script- und Pack-Fehler zählen als FEHLER. Meldungen von Minecraft selbst über eine alte Welt
  erscheinen nur als HINWEIS.
- **Spielregeln:** jede Regel aus `gamerules.list`; eine Abweichung ist ein FEHLER mit dem passenden Befehl.
- **Portal:** antwortet, die Update-Prüfung geht. Mit `--web CODE` muss ein anderer Webserver auf Port 80 wie
  vorher antworten (`setup.sh` übergibt den Wert selbst).
- **Rechte:** nichts unter dem Ordner ist für alle schreibbar, nichts gehört root. Mit sudo zusätzlich: Das
  Portal darf `allowlist.json` und `permissions.json` schreiben und die Welt lesen (Karte, Seed).
- Mit `--conf` muss die Unit außerdem auf `MC_DIR` und `MC_USER` zeigen.

## Spielregeln: `provision/gamerules.list`

Spielregeln wie `pvp` stehen in der Welt (`level.dat`), nicht in `server.properties`, und können erst gesetzt
werden, wenn die Welt existiert. `gamerules.list` hat eine Regel pro Zeile, `<Regel> <Wert>`; die Einträge werden
streng geprüft, weil sie als Konsolenbefehl laufen. `setup.sh` setzt sie über die Konsole (`gamerule pvp false`)
und fragt sie danach ab – beim Probestart und direkt nach dem ersten Start der echten Welt.

## Packs installieren

`deploy/world-pack.sh` läuft als Benutzer der Unit oder mit sudo. Unter `/opt/minecraft` braucht es sudo, weil
`minecraft` das Repo im Home-Ordner nicht lesen kann; alles, was es schreibt, gehört danach `minecraft`.
Sicherungen liegen unter `/opt/minecraft/mcportal-backups`.

## Tests

`python -m unittest discover -s provision/tests` in `mcportal/`: Einstellungen, Zusammenführen der Overrides,
Unit, Übernahme der Spieler.
