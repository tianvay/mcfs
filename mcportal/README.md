# Minecraft Family Portal

Kleines Web-Portal für den Bedrock-Server im Heimnetz: `http://<server-ip>:8080`

Phase 1: Dashboard (Status, Version, Laufzeit, letzter Start, letztes Update, Spieler online live),
Start/Stop/Restart, Whitelist anzeigen/hinzufügen/entfernen (mit Sicherung), Aktionsprotokoll.

Analyse und Architektur: [`../docs/01-analyse-und-architektur.md`](../docs/01-analyse-und-architektur.md)

## Aufbau

```text
app/
├── main.py                  API (FastAPI) + Auslieferung der Web-UI, SSE unter /api/events
├── services/minecraft.py    Status, Spieler, Versionen, start/stop/restart
├── services/allowlist.py    Whitelist mit Sicherung vor jeder Änderung
├── audit.py                 Aktionsprotokoll (/var/lib/mcportal/audit.jsonl)
├── adapters/base.py         Schnittstelle zum Minecraft-Server
├── adapters/bedrock/        einzige Stelle mit Bedrock-/systemd-Wissen
└── web/                     HTML/CSS/JS ohne Build-Schritt (skin.js: Skins und Kopf-Deko, M20)
deploy/
├── install.sh               Installation S1–S5, M1, M3 (kein Minecraft-Neustart)
├── m2-console.sh            M2: Konsole + sauberer Stop (apply | rollback | status)
└── uninstall.sh             vollständige Entfernung
```

## Installation (auf dem Server)

Code liegt unter `~/mcfs/mcportal` (`git clone` wie in der [README](../README.md#installation)). Ein frischer
Server wird am einfachsten mit `provision/setup.sh --install` eingerichtet; die Schritte hier sind für einen
schon vorhandenen Bedrock-Server unter systemd.

```bash
sudo bash ~/mcfs/mcportal/deploy/install.sh
```

Danach, **wenn niemand spielt**, einmalig (Minecraft ist ca. 30 s weg):

```bash
sudo bash ~/mcfs/mcportal/deploy/m2-console.sh apply
```

## Wo liegt was

| Pfad | Inhalt |
|---|---|
| `/opt/mcportal` | Programm + Python-venv (root, nur lesbar) |
| `/etc/mcportal/config.toml` | Konfiguration, u. a. `password_hash` (Admin-Passwort, nur als Hash) |
| `/var/lib/mcportal/audit.jsonl` | Aktionsprotokoll |
| `/var/lib/mcportal/backups/` | Sicherungen (`*_pre_portal_install`, `*_pre_m2_console`, `*_pre_allowlist_*`) |
| `/var/lib/mcportal/item-icons/` | Item-Bilder für den Tab „Spenden“ (vom Portal einmalig geladen) |
| `/var/lib/mcportal/backups/packs/` | Pack-Listen der Welt vor jedem Ein-/Ausschalten (die letzten 20) |

Logs des Portals: `journalctl -u mcportal -f`

## Whitelist-Logik

- Server läuft + Konsole (M2) vorhanden → Änderung über die Server-Konsole (`allowlist add/remove`),
  der Server schreibt seine Datei selbst; das Portal prüft danach die Datei.
- Server gestoppt → das Portal schreibt `allowlist.json` direkt (an Ort und Stelle, Besitzer/Rechte bleiben).
- Server läuft ohne Konsole (vor M2) → Änderungen gesperrt, damit der Server sie nicht überschreibt.
- Vor jeder Änderung: Kopie nach `/var/lib/mcportal/backups/<zeit>_pre_allowlist_<add|remove>/`
  (die letzten 30 werden behalten). Wiederherstellen: Datei bei gestopptem Server zurückkopieren.

## Operator-Status

Knopf ★/☆ je Spieler in der Whitelist. Das Portal sichert `permissions.json`, schreibt sie im
Server-Format und schickt bei laufendem Server `permission reload`. Erst möglich, nachdem ein
Spieler einmal verbunden war (der Server braucht seine XUID).

Wird einem Spieler der Operator-Status entzogen, setzt das Portal seinen Spielmodus auf **Überleben**:
sofort, wenn er online ist (`gamemode survival <Name>` über die Konsole), sonst beim nächsten Betreten
(Log-Zeile „Player Spawned“; vorgemerkt in `/var/lib/mcportal/pending_operator.json`, übersteht Neustarts).

Bei jedem Vergeben/Entziehen bekommt der Spieler eine kurze Chat-Nachricht: „Du bist jetzt Operator.“ bzw.
„Du bist nicht mehr Operator.“ (`tellraw`, ebenfalls sofort oder beim nächsten Betreten).

## Server-Update

Tab „Server“ → „Server-Update“. Ablauf, Schutz von Welt/Whitelist/Operatoren, Rollback und
Speicherbedarf: [`../docs/02-update-per-knopfdruck.md`](../docs/02-update-per-knopfdruck.md)


## Portal und Packs aktuell halten

Tab „Server“ → „Portal und Packs“: vergleicht den installierten Stand und die Packs der Welt mit GitHub, zeigt
die Neuerungen und die Befehle zum Aktualisieren. Installiert wird dabei nichts:
[`../docs/24-portal-und-packs-pruefen.md`](../docs/24-portal-und-packs-pruefen.md)

## Spenden

Tab „Spenden“ (nur Admin): Spieler wählen (nur wer online ist, oder „Alle online“), Item wählen
(Suche oder Kategorien), Menge wählen, „Spenden“. Das Portal schickt `give <Spieler> <item> <Menge>`
und eine Chat-Nachricht („Geschenk vom Admin: 16x Diamond“) über die Server-Konsole. Danach wartet es
kurz auf die Antwort des Servers im Log: Lehnt Minecraft das Item ab, meldet der Tab einen Fehler (und
es geht keine Chat-Nachricht raus). Jede Spende steht im Protokoll (`DONATE`).

- **Katalog:** `app/services/items.json`, rund 1500 Items mit englischen Namen, Kategorie und
  Stapelgröße, auch alle Spawn-Eier. Ohne technische Blöcke (Kommandoblock, Barriere, Strukturblock …)
  und ohne experimentelle Items. Höchstens 999 Stück bzw. ein volles Inventar (36 Stapel).
- **Nach einem Minecraft-Update:** in `app/services/donate.py` `SAMPLES_TAG` auf das neue Release von
  [`Mojang/bedrock-samples`](https://github.com/Mojang/bedrock-samples) setzen und
  `python tools/make_item_catalog.py` laufen lassen (holt Item-Liste, Namen und Texturzuordnung von dort).
- **Bilder:** Mojangs Original-Texturen aus demselben Repository. Sie liegen **nicht** in diesem
  öffentlichen Repository: Das Portal lädt jedes Bild beim ersten Anschauen nach
  `/var/lib/mcportal/item-icons/<release>/`. Ohne Internet oder ohne passende Textur zeigt der Tab einen
  Platzhalter. Laub und Gras sind grau, weil Minecraft sie erst im Spiel einfärbt.

## Aussehen (Skins)

Die Übersicht zeigt oben die Spieler, die gerade online sind, als laufende Figuren und darunter eine Kachel je
Bereich. Unten auf jeder Seite wählt man den Skin: **Wiese** (Minecraft-Look, hell und dunkel nach Gerät) oder
**Mocha** (Catppuccin Mocha, dunkel). Jedes Gerät merkt sich seine Wahl, die Funktionen sind dieselben. Details und
wie man einen Skin ergänzt: [`../docs/19-portal-skins.md`](../docs/19-portal-skins.md).

Läuft ein Event, steht es als Pille unter dem Status, und der Kopf zeigt ein Bild dazu: Zombies, den Boss beim
Kopfgeld, den fallenden Meteoriten und seinen Krater, Regen, Blutmond … Das ist für alle sichtbar, auch ohne
Anmeldung (Statusfeld `scene`, ohne Koordinaten). Details: [`../docs/20-events-im-kopf.md`](../docs/20-events-im-kopf.md).

Sonne und Mond im Kopf folgen der Uhrzeit **in Minecraft**, mit echter Mondphase, und rechts oben steht
„☀️ 14:30 in Minecraft“. Die Tageszeit meldet das Statistik-Pack ab 2.1.1 (Statusfeld `sky`). Ohne das Pack gilt die
Uhr des Geräts. Mocha zeigt statt der Pixel-Sonne einen Lichtpunkt auf einer Umlaufbahn. Details:
[`../docs/21-tageszeit.md`](../docs/21-tageszeit.md).

## Adventskalender (Feiertage)

Vom 1. Dezember bis 6. Januar gibt es die Kachel „Adventskalender“: 24 Türchen mit den Köpfen aller, die sie schon
geöffnet haben, für alle sichtbar. Was drin war, zeigt das Portal erst, wenn der Tag vorbei ist oder jemand das
Türchen geöffnet hat. Der Admin kann ein Türchen für einen Spieler wieder schließen. Geöffnet wird im Spiel mit
`/advent`. Das Pack `mcportal_holidays` führt die Türchen in der Welt, das Portal liest sie aus dem Log
(`/var/lib/mcportal/holidays.json`). Details: [docs/22-adventskalender.md](../docs/22-adventskalender.md).

## Tagesaufgaben

Kachel „Tagesaufgaben“: Jeder Spieler bekommt jeden Tag drei eigene Aufgaben (leicht, mittel, schwer, z. B.
„32 Holzstämme fällen“, „10 Zombies besiegen“, „3 Creeper besiegen“). Das Portal zeigt für alle, wer wie weit ist,
die Serien und was zuletzt geschafft wurde. Der Admin kann für einen Spieler neue Aufgaben würfeln oder eine
Aufgabe als geschafft markieren. Im Spiel zeigt `/aufgaben` den Stand, dort darf man einmal am Tag tauschen.
Belohnung: 2, 3 und 5 Sterntaler, alle drei +5. Das Pack `mcportal_daily` führt die Aufgaben in der Welt, das Portal
liest sie aus dem Log (`/var/lib/mcportal/daily.json`). Details: [docs/23-tagesaufgaben.md](../docs/23-tagesaufgaben.md).

## Grabsteine

Tab „Karte“: Stirbt ein Spieler, steht an der Stelle ein Grabstein mit seinen Sachen. Die Karte zeichnet die Steine
ein (golden = die Sachen liegen noch drin, grau = leer), darunter die Liste mit Spieler, Zeitpunkt und Koordinaten;
Schalter „Grabsteine zeigen“. Das Pack `mcportal_graves` führt die Steine in der Welt, das Portal liest die Liste aus
dem Log (`/var/lib/mcportal/graves.json`). Schaltet man die Funktion aus, nimmt das Portal die Spielregel
`keepinventory` mit demselben Klick zurück. Details: [docs/27-grabsteine.md](../docs/27-grabsteine.md).

## Sterntaler

Tab „Sterntaler“: Kontostände aller Spieler, das Angebot des Shops und wofür es Sterntaler gibt – für alle. Der
Admin sieht dazu das Kontobuch und kann Sterntaler gutschreiben oder abziehen. Verdient wird bei den Events
und mit den Tagesaufgaben, gekauft im Spiel mit `/shop`. Die Konten führt das Pack `mcportal_shop` in der Welt; das Portal liest sie aus dem
Log (`/var/lib/mcportal/sterntaler.json`). Details: [docs/18-sterntaler-shop.md](../docs/18-sterntaler-shop.md).

## Funktionen ein- und ausschalten

Tab „Funktionen“: Ohne Anmeldung sieht man, welche Erweiterungen laufen, bei eigenen Gegenständen mit dem Rezept
(Werkbank-Raster mit Bildern; Rezepte, die sich nur in einer Zutat unterscheiden, etwa die 16 Farben einer
Lichterkette, stehen auf einer Karte, die durchwechselt). Der Admin sieht alle und hat einen Schalter pro Erweiterung (Statistik, Erfolge,
Wegpunkte, Events, Spawnfackel, Blaupause, Sterntaler, Feiertage, Tagesaufgaben, Grabsteine, Weihnachtsdeko, Himmelswelt, Uhrwerkstadt, Nordpol, Hexenmoor). Alles aus heißt reines Minecraft. Welche Erweiterungen aufeinander aufbauen und welche Packs nur zusammen gehen, steht
in [docs/16-funktionen-schalten.md](../docs/16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen). Statistik und Erfolge allein bringen keine eigenen
Gegenstände mit. Das Portal ändert nur `world_behavior_packs.json`/`world_resource_packs.json` der Welt (vorher
gesichert), die Pack-Ordner bleiben liegen. Wirksam wird das nach dem nächsten Neustart. Vor dem Ausschalten von
Wegpunkten, Spawnfackel, Blaupause und Sterntalern warnt das Portal: Minecraft löscht deren Gegenstände dauerhaft. Details:
[docs/16-funktionen-schalten.md](../docs/16-funktionen-schalten.md).

## Wer was sieht (Admin-Anmeldung)

| Bereich | Ohne Anmeldung (Kinder, Gäste im WLAN) | Admin (angemeldet) |
|---|---|---|
| Übersicht: Status, wer online ist, Version, Laufzeit | ✅ | ✅ |
| Statistik, Erfolge | ✅ | ✅ |
| Karte mit Wegpunkten | ✅ | ✅ |
| Seed, „Karte neu zeichnen“ | – | ✅ |
| Whitelist und Operatoren | – | ✅ |
| Funktionen: was läuft, mit Rezepten | ✅ | ✅ |
| Funktionen ein-/ausschalten (auch ausgeschaltete sehen) | – | ✅ |
| Laufendes Event im Kopf (Name und Bild, ohne Koordinaten) | ✅ | ✅ |
| Uhrzeit und Mondphase in Minecraft (Kopf) | ✅ | ✅ |
| Events (ansehen, starten, Abstand 1–4 Std. einstellen, Hinweis auf der Übersicht; Tab fehlt, wenn das Events-Pack aus ist) | – | ✅ |
| Welt: Wetter und Tageszeit | – | ✅ |
| Server: Start/Stop/Neustart/Update, Protokoll | – | ✅ |

Der Schutz sitzt im Server, nicht nur in der Oberfläche: Ohne Anmeldung liefert die API diese
Daten gar nicht aus (401), und der Live-Status enthält nur die freigegebenen Felder
(`PUBLIC_STATUS` in `app/main.py` – neue Felder bleiben verborgen, bis sie dort stehen).

Passwort setzen oder ändern (fragt zweimal, speichert nur einen scrypt-Hash, startet nur das Portal neu):

```bash
sudo bash ~/mcfs/mcportal/deploy/set-password.sh
```

- Ohne Passwort sind die Admin-Bereiche für alle gesperrt.
- Anmeldung unten auf der Seite („🔒 Anmelden“), gilt 30 Tage pro Browser, auch über einen
  Portal-Neustart hinweg (`/var/lib/mcportal/sessions.json`, nur Hashes).
- Nach 5 falschen Passwörtern ist das Gerät 15 Minuten gesperrt; jeder Versuch steht im Protokoll.
- Ein neues Passwort meldet alle Browser ab.
- iPads: Safari → `http://<server-ip>:8080` → Teilen → „Zum Home-Bildschirm“. Kein Konto nötig.

## Rückgängig machen

```bash
sudo bash ~/mcfs/mcportal/deploy/m2-console.sh rollback   # nur M2
sudo bash ~/mcfs/mcportal/deploy/uninstall.sh              # Portal komplett (vorher M2-Rollback)
```

## Entwicklung (lokal, ohne echten Server)

```bash
pip install -r requirements.txt
MCPORTAL_CONFIG=dev-config.toml python -m app     # mit adapter = "fake" in der Konfiguration
python -m unittest discover -s tests -t .
```
