# Minecraft Family Portal – Architektur & Rechtekonzept

Diese Seite beschreibt, wie Portal und Minecraft-Server zusammenspielen, welche Rechte das Portal bekommt und
welche Änderungen die Installation dafür macht (M1–M3, S1–S5).

---

## 1. Ausgangslage

Das Portal ist für einen Bedrock Dedicated Server unter Linux gebaut, der als **systemd-Dienst**
`minecraft-bedrock.service` läuft. Auf demselben Rechner dürfen andere Dienste laufen, etwa eine Webanwendung auf
Port 80 oder eine Datenbank. Das Portal darf sie weder stören noch Zugriff auf ihre Dateien bekommen.

Ein frischer Server wird mit `provision/setup.sh --install` komplett eingerichtet
([Installation](15-installation.md)). Die Scripts unter `deploy/` funktionieren aber auch mit einem schon
vorhandenen Server: Sie lesen Ordner und Benutzer aus der Unit, statt sie vorauszusetzen.

### Was Bedrock mitbringt und was fehlt

| Punkt | Befund |
|---|---|
| Steuerung von außen | Bedrock hat **kein RCON**. Das UDP-Query-Protokoll fällt mit `transport=nethernet` praktisch weg. |
| Konsole | Befehle nimmt der Server nur über **stdin** an. Eine einfache systemd-Unit hängt stdin an `/dev/null`: dann gibt es weder `list` noch `save` noch ein sauberes `stop`. |
| Log | Der Server schreibt nach stdout, systemd legt es im Journal ab (`journalctl -u minecraft-bedrock`). |
| Spieler online | `Player connected: <Name>, xuid: …` / `Player disconnected: …` im Log als Echtzeit-Ereignisse; der Konsolenbefehl `list` als maßgebliche Gegenprobe (braucht die Konsole, siehe M2). |
| Allowlist, Operatoren | `allowlist.json` und `permissions.json` im Serverordner. Der Server muss `allowlist.json` selbst schreiben können, sonst gehen `allowlist add/remove` beim Neustart verloren (siehe M1). |

### Folgen für das Portal

Keine Konflikte mit anderen Diensten, wenn das Portal
- einen eigenen Prozess auf Port 8080 nutzt (kein Apache-vHost, kein Reverse-Proxy),
- **nicht** PHP, Composer oder Node verwendet (keine gemeinsamen Abhängigkeiten),
- **keine** Datenbank braucht,
- unter einem **eigenen Linux-Benutzer** läuft. Liefe es unter dem Benutzer, dem auch andere Projekte gehören,
  hätte es automatisch Schreibrechte darauf.

---

## 2. Architektur

### Technik
- **Python 3 (System) + venv** – kein Eingriff in andere Laufzeitumgebungen.
- **FastAPI + Uvicorn** (im venv, nicht global): API + Auslieferung der Web-UI.
- **Server-Sent Events (SSE)** für Live-Status, Spielerliste und Konsole (einfacher und robuster als WebSocket, ideal für „Server → Browser“).
- **Frontend:** reines HTML/CSS/JavaScript, kein Build-Schritt, mobil-first.
- **Keine Datenbank:** Konfiguration als TOML, Aktionsprotokoll als JSON-Lines-Datei.

### Komponenten

```text
mcportal (eigener systemd-Dienst, User "mcportal", Port 8080)
│
├── web/                   UI (Übersicht, Whitelist, Server, Konsole, Sicherungen …)
├── api/                   FastAPI-Routen, SSE-Stream, Eingabevalidierung
├── services/
│   ├── MinecraftService   Status, Spieler, start/stop/restart, sendCommand (nur Allowlist an Befehlen)
│   ├── AllowlistService   lesen, hinzufügen, entfernen (Backup + atomares Schreiben)
│   ├── BackupService
│   └── UpdateService      siehe Update per Knopfdruck
├── adapters/bedrock/      ← einzige Stelle mit Bedrock-Wissen
│   ├── systemd.py         systemctl start/stop/restart/show (feste Argumente, kein Shell)
│   ├── journal.py         Log lesen & folgen, Player connected/disconnected, Version
│   ├── console.py         Schreiben in die Konsolen-FIFO
│   └── files.py           allowlist.json, permissions.json, server.properties
└── audit.py               Aktionsprotokoll (/var/lib/mcportal/audit.jsonl)
```

Ändert sich später Pfad, Version oder Startmechanismus, wird nur `adapters/bedrock` bzw. die Konfiguration angepasst.

### Verzeichnisse (außerhalb des Minecraft-Ordners und fremder Projekte)

```text
/opt/mcportal/            Programmcode + venv          (root:root, nur lesbar für mcportal)
/etc/mcportal/config.toml Konfiguration                (root:mcportal, 640)
/var/lib/mcportal/        Daten: audit.jsonl, backups/ (mcportal)
    └── backups/<Zeit>_pre_allowlist/ …
```

### Sicherheit & Rechte

| Was | Wie | Warum so |
|---|---|---|
| Portal-Prozess | System-User `mcportal`, ohne Login-Shell, ohne sudo | minimale Rechte, kein Zugriff auf andere Projekte |
| Start/Stop/Restart | **polkit-Regel**: `mcportal` darf *ausschließlich* `start/stop/restart` von `minecraft-bedrock.service` (und den eigenen Helfer-Units) | kein `sudo`, kein Shell-Aufruf, genau benannte Units |
| Logs lesen | `mcportal` in Gruppe `systemd-journal` | offizieller Weg zum Journal-Lesen (Nebenwirkung: darf das gesamte System-Journal lesen, nicht schreiben) |
| Dateizugriff Minecraft | **ACLs** nur auf den Minecraft-Ordner + „Durchgangsrecht“ (x) auf die Ordner darüber, wo es fehlt | `mcportal` sieht keine anderen Dateien in diesen Ordnern |
| Konsolenbefehle | nur feste Befehlsliste (`list`, `save hold/query/resume`, `say <Text>`, `allowlist …`), Spielernamen per Regex geprüft | keine beliebigen Befehle aus User-Input |
| Prozessaufrufe | immer `subprocess` mit Argumentliste, nie `shell=True` | keine Shell-Injection |
| Zugang | nur aus dem lokalen Netz: ist ufw aktiv, gibt eine Regel Port 8080 nur für das Netz der Standardroute frei (`LAN_CIDR`, z. B. `192.168.1.0/24`) | |
| Schreibende Aktionen | Admin-Anmeldung mit Passwort; lesender Zugriff (Übersicht) ohne Login | niemand im WLAN stoppt den Server aus Versehen |

---

## 3. Änderungen bei der Installation

### 3a. Am Minecraft-Server (M1–M3)

**M1 – Besitzer von `allowlist.json` korrigieren**
1. *Was:* Gehört `allowlist.json` nicht dem Benutzer der Unit (etwa `root`, weil die Datei von Hand angelegt
   wurde), wird der Besitzer auf diesen Benutzer gesetzt. Der Inhalt bleibt unverändert. Bei einer Installation mit
   `setup.sh --install` passt der Besitzer schon, dann passiert nichts.
2. *Warum:* Der Server muss die Datei bei `allowlist add/remove` speichern können.
3. *Dateien:* `…/allowlist.json`
4. *Backup:* `install.sh` hält den bisherigen Besitzer in `/var/lib/mcportal/backups/<Zeit>_pre_portal_install/allowlist-owner-before.txt` fest (plus Gesamtsicherung, s. u.).
5. *Rückgängig:* `sudo chown <alter Besitzer> allowlist.json` (der Befehl steht in der Ausgabe von `install.sh`).

**M2 – Konsole & sauberes Stoppen (systemd-Ergänzung, Haupt-Unit bleibt unverändert)**
1. *Was:* Neue Datei `minecraft-bedrock.socket` stellt eine Befehls-FIFO `/run/minecraft-bedrock/console` bereit. Eine Ergänzungsdatei (Drop-in) verbindet diese FIFO mit stdin des Servers und setzt `ExecStop`, das `stop` in die Konsole schreibt und auf das saubere Beenden wartet (Timeout 60 s, danach normales SIGTERM durch systemd – **kein kill -9**).
2. *Warum:* Ohne stdin gibt es weder `list` (Spielerliste), `save`-Befehle für Backups, eine Web-Konsole noch einen garantiert sauberen Stop mit Welt-Speicherung.
3. *Dateien (neu):* `/etc/systemd/system/minecraft-bedrock.socket`, `/etc/systemd/system/minecraft-bedrock.service.d/10-portal.conf`. **`minecraft-bedrock.service` selbst wird nicht verändert.**
4. *Backup:* Kopie der Haupt-Unit + Sicherung von Welt, Allowlist, permissions.json und server.properties vor dem Neustart.
5. *Rückgängig:* `sudo bash ~/mcfs/mcportal/deploy/m2-console.sh rollback` (löscht beide Dateien, `daemon-reload`, Neustart).
- Bei einem vorhandenen Server **einmaliger Neustart von Minecraft (~10 s Ausfall)**, zu einem Zeitpunkt, an dem niemand spielt. `setup.sh --install` richtet die Konsole gleich mit ein.

**M3 – Zugriffsrechte für das Portal (ACL)**
1. *Was:* `setfacl`: `mcportal` erhält Lesen/Schreiben auf `allowlist.json`, `permissions.json` und die Pack-Listen der Welt, Lesezugriff auf den Serverordner (rekursiv mit Default-ACL für neue Dateien, nur wo er fehlt) und nur `x` (Durchgang, kein Auflisten) auf die Ordner darüber, wo es fehlt.
2. *Warum:* Whitelist bearbeiten, Funktionen schalten, Karte und Seed lesen, Sicherung vor einem Update – ohne dem Portal Zugriff auf andere Dateien zu geben.
3. *Dateien:* nur ACL-Metadaten, keine Inhalte. Jeder gesetzte Eintrag wird in `/var/lib/mcportal/acl-added.txt` festgehalten.
4. *Backup:* `getfacl` vorher in die Installations-Sicherung.
5. *Rückgängig:* `uninstall.sh` entfernt genau die Einträge aus `acl-added.txt`.

### 3b. System (S1–S5) – kein Einfluss auf andere Dienste

| # | Änderung | Auswirkung auf andere Dienste | Rückgängig |
|---|---|---|---|
| S1 | `apt install python3-venv` (Ubuntu-Paket, nur Python-Zusatz) | keine | `apt remove python3-venv` |
| S2 | System-User `mcportal` anlegen (+ Gruppe `systemd-journal`) | keine | `userdel mcportal` |
| S3 | polkit-Regel `/etc/polkit-1/rules.d/50-mcportal.rules` | keine | Datei löschen |
| S4 | Dienst `/etc/systemd/system/mcportal.service`, Code in `/opt/mcportal`, Daten in `/var/lib/mcportal`, Konfig in `/etc/mcportal` | keine (eigener Prozess, eigener Port) | Dienst stoppen/deaktivieren, Verzeichnisse löschen |
| S5 | nur wenn ufw aktiv ist: `ufw allow from <LAN_CIDR> to any port 8080 proto tcp` | keine | `ufw delete …` |

Python-Pakete (`fastapi`, `uvicorn`) landen ausschließlich im venv unter `/opt/mcportal/venv`.
Alles zusammen entfernt `sudo bash ~/mcfs/mcportal/deploy/uninstall.sh` (vorher den M2-Rollback).

---

## 4. Ablauf von `deploy/install.sh`

```text
1. Prüfen     – Unit gefunden, Minecraft-Ordner und allowlist.json gültig, Port 8080 frei.
                Antwortet auf Port 80 schon ein Webserver, wird seine Antwort für den Vergleich am Ende gemerkt.
2. Sichern    – /var/lib/mcportal/backups/<Zeit>_pre_portal_install/
                (Welt, allowlist.json, permissions.json, server.properties, Unit-Datei, ACLs)
3. Ändern     – S1–S5, M1, M3 (alles ohne Minecraft-Neustart)
4. Prüfen     – Portal antwortet, Status lädt, Minecraft lief ohne Neustart weiter,
                ein vorhandener Webserver auf Port 80 antwortet wie vorher
```

M2 ist ein eigenes Script (`deploy/m2-console.sh apply`), weil es einen Neustart von Minecraft braucht.
`install.sh` kann beliebig oft laufen; Code und Dienstdatei werden dabei aktualisiert.

## 5. Weiter

- Update per Knopfdruck mit Sicherung und Rückweg: [02-update-per-knopfdruck.md](02-update-per-knopfdruck.md)
- Aufbau unter `/opt/minecraft` mit eigenem Benutzer: [04-reproduzierbarer-aufbau.md](04-reproduzierbarer-aufbau.md)
- Installation auf einem frischen Server: [15-installation.md](15-installation.md)
