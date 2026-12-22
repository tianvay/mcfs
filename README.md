# mcfs – Minecraft Family Server

Self-hosted Minecraft-Bedrock-Server fürs Heimnetz mit einem kleinen Webportal
(`http://<server>:8080`): Status, Spieler online, Start/Stop, Whitelist mit Operator-Status,
Update per Knopfdruck mit Backup und Rollback, Hinweis auf neue Stände von Portal und Packs, Block-Statistik pro Spieler, Weltkarte, Events mit
Sterntalern und Shop, Tagesaufgaben, Adventskalender im Dezember. Das Portal ist für Handy und iPad gemacht und hat zwei Skins zur Wahl: Wiese und Mocha. Läuft ein Event, zeigt der Kopf des Portals es allen
(Zombies, Bosse, Meteorit …), und Sonne und Mond folgen der Uhrzeit im Spiel.

> Ein frischer Ubuntu-Server lässt sich mit einem Befehl einrichten (siehe [Installation](#installation)).

## Inhalt

| Pfad | Was |
|---|---|
| [`mcportal/`](mcportal/) | Webportal (Python/FastAPI), Installations- und Änderungs-Scripts, Tests – [README](mcportal/README.md) |
| [`mcportal/minecraft-pack/`](mcportal/minecraft-pack/) | Behavior Packs: Statistik, Erfolge, Wegpunkte, Events, Spawnfackel, Blaupause, Sterntaler-Shop, Feiertage, Tagesaufgaben, Grabsteine, Weihnachtsdeko, Himmelswelt, Uhrwerkstadt, Nordpol, Hexenmoor (+ Grafik-Packs) |
| [`docs/`](docs/) | Analyse, Architektur, Änderungen M1–M26, Installation |
| [`analyse/inspect.sh`](analyse/inspect.sh) | Read-only Bestandsaufnahme eines Servers |
| [`.claude/skills/bedrock-behavior-pack/`](.claude/skills/bedrock-behavior-pack/) | Skill für Claude Code: Behavior Packs für diesen Server bauen, testen, installieren und ans Portal anbinden |

## Installation

Auf einem frischen **Ubuntu 24.04** (oder neuer, auch Linux Mint 22+, 64 Bit x86) im Terminal diese eine Zeile
ausführen:

```bash
sudo apt-get update && sudo apt-get install -y git && { git clone https://github.com/tianvay/mcfs.git ~/mcfs || git -C ~/mcfs pull; } && sudo bash ~/mcfs/mcportal/provision/setup.sh --install
```

Das Script fragt nach **Servername**, **Weltname**, **Seed** und der **Höchstzahl Spieler**. Mit Enter gilt der
Vorschlag: „Family and Friends“, „FAF“, ein zufälliger Seed und 10 Spieler. Am Ende fragt es nach dem **Admin-Passwort** fürs Portal.

Danach läuft der neueste Bedrock-Server als Benutzer `minecraft` mit allen Packs (Statistik, Wegpunkte, Events,
Erfolge, Spawnfackel, Blaupause, Sterntaler-Shop, Feiertage mit Adventskalender, Tagesaufgaben, Grabsteine, Weihnachtsdeko), dazu das Portal unter `http://<IP des Servers>:8080`.
**Eigene Dimensionen wie die Himmelswelt sind bereits installiert, aber ausgeschaltet:** Wer sie möchte, schaltet
sie im Portal im Tab „Funktionen“ mit einem Klick ein (Admin-Anmeldung, danach Neustart über das Portal). Jede laufende Dimension stellt das Portal auf der Startseite mit einer Bildkarte vor, mehrere im Wechsel. Erst dann
legt der Server die Dimension an und baut sie im Hintergrund auf. Das lässt sich nicht rückstandslos zurücknehmen,
deshalb entscheidet das jeder selbst. Beide Dienste starten beim
Hochfahren von selbst. Im Portal lassen sich die Erweiterungen einzeln abschalten (Tab „Funktionen“), bis hin
zu reinem Vanilla-Minecraft mit Statistik und Erfolgen.

Die Whitelist ist von Anfang an eingeschaltet (`allow-list=true`): Mitspielen kann nur, wer im Portal unter
„Whitelist“ eingetragen ist.

**Aktuell bleiben:** Im Portal zeigt der Tab „Server“ unter „Portal und Packs“, ob es auf GitHub einen neueren
Stand gibt, was neu ist und mit welchen Befehlen man aktualisiert
([Neue Stände erkennen](docs/24-portal-und-packs-pruefen.md)).

Details und Optionen: [Installation auf einem frischen Server](docs/15-installation.md).

## Dokumentation

1. [Architektur & Rechtekonzept](docs/01-analyse-und-architektur.md) – wie Portal und Server zusammenspielen, Rechte, M1–M3
2. [Update per Knopfdruck](docs/02-update-per-knopfdruck.md) – Ablauf, geschützte Dateien, M4
3. [Statistik](docs/03-block-statistik.md) – Behavior Pack, M5/M6
4. [Reproduzierbarer Aufbau](docs/04-reproduzierbarer-aufbau.md) – Aufbau unter `/opt/minecraft`, setup.sh, verify.sh, Ablösen eines vorhandenen Servers
5. [Erfolge](docs/05-erfolge.md) – eigene Achievements mit Nachricht im Spiel; Titel als Belohnung (`/titel`), Übersicht für Admins im Portal; andere Packs können eigene Erfolge mitbringen, M7
6. [Zuverlässiger Start & Cheats](docs/06-zuverlaessiger-start.md) – Startprüfung M8
7. [Wegpunkte](docs/07-wegpunkte.md) – craften, bauen, `/warp`, M9
8. [Weltkarte](docs/08-karte.md) – eigener Renderer, Kacheln, Tab „Karte“, M10
9. [Timed Events](docs/09-events.md) – Paket 1: Mining Rush, Unwetter, Glückstag, M11
10. [Timed Events Paket 2](docs/10-events-paket2.md) – Nachtgefahren: Zombie-Invasion, Blutmond, Kopfgeld-Boss, M12
11. [Timed Events Paket 3](docs/11-events-paket3.md) – Meteorit, Sternschnuppen, Schatzsuche, Spukort, Meta-Erfolge, M13
12. [Zugang von außen](docs/12-zugang-von-aussen.md) – NetherNet, Portfreigaben, öffentliche IPv4
13. [Spawnfackel](docs/13-spawnfackel.md) – roter Schleier, wo nachts Monster spawnen können, M14
14. [Blaupause](docs/14-blaupause.md) – Bereiche speichern und einmal einsetzen, M15
15. [Installation auf einem frischen Server](docs/15-installation.md) – ein Befehl, eigener Seed, M16
16. [Funktionen ein- und ausschalten](docs/16-funktionen-schalten.md) – Packs im Portal, auch reines Vanilla, M17
17. [Wie oft kommen Events?](docs/17-event-haeufigkeit.md) – Schieberegler 1–4 Stunden gemeinsamer Spielzeit, M18
18. [Sterntaler und Shop](docs/18-sterntaler-shop.md) – bei Events verdienen, mit `/shop` Werkzeuge und den Taucherhelm kaufen, M19
19. [Portal-Design mit Skins](docs/19-portal-skins.md) – Kacheln, laufende Spielerfiguren, Skins Wiese und Mocha, M20
20. [Laufende Events im Portal-Kopf](docs/20-events-im-kopf.md) – Zombies, Bosse, Meteorit … für alle sichtbar, M21
21. [Tageszeit aus Minecraft im Portal-Kopf](docs/21-tageszeit.md) – Sonne, Mond mit Phase, Uhrzeit im Spiel, M22
22. [Adventskalender und Feiertage](docs/22-adventskalender.md) – jeden Tag ein Türchen mit `/advent`, Kachel im Portal, M23
23. [Tagesaufgaben](docs/23-tagesaufgaben.md) – jeden Tag drei eigene Aufgaben mit Sterntalern, `/aufgaben`, Kachel im Portal, M24
24. [Neue Stände von Portal und Packs erkennen](docs/24-portal-und-packs-pruefen.md) – Karte im Tab „Server“ mit Neuerungen und den Befehlen zum Aktualisieren, M25
25. [Taucherhelm](docs/25-taucherhelm.md) – Kupferhelm aus dem Shop: unter Wasser Meereskraft und klare Sicht, dafür enges Sichtfeld und keine Rüstung, M26
26. [Himmelswelt](docs/26-himmelswelt.md) – eigene Dimension: sechs Reiche aus schwebenden Inseln über einem Wolkenmeer, Himmelstor zum Selberbauen. Der Regenbogen ist zerbrochen: sechs Fundstücke für sechs Säulen bringen dem fahlen Himmel seine Farben zurück, bis der Regenbogen wieder steht. Aus Himmelsherz und Elytra wird die Regenbogenelytra (nutzt sich nie ab). Elf eigene Erfolge, Himmelsbrief als Wegweiser, im Portal zurücksetzbar, M27 (in Arbeit)
27. [Grabsteine](docs/27-grabsteine.md) – wer stirbt, findet seine Sachen und die halbe Erfahrung in einem unzerstörbaren Grabstein am Todesort; Inschrift mit Name und Zeitpunkt, je Spieler bleiben die fünf neuesten Steine, auf der Portal-Karte eingezeichnet, M28
28. [Uhrwerkstadt](docs/28-uhrwerkstadt.md) – zweite eigene Dimension: eine Stadt wie ein Zifferblatt über einem Meer aus Dampf, Großer Uhrturm, sechs Viertel, Hochbahn, rund 1.100 Häuser, alles zu Fuß erreichbar. Die Viertel schlafen dunkel, bis ihr Uhrteil gefunden und im Uhrturm eingesetzt ist; dann erwachen sie mit Licht, Rauch, Wasser, Laub und Luftschiffen. Hinein führt ein Tor zum Selberbauen: Rahmen aus Uhrwerktor-Rahmen, geöffnet mit einem Aufziehschlüssel (`/uhrwerk tor` zeigt die Bauanleitung). 23 eigene Wesen mit eigenen Modellen: Feinde wie Rostgeist und Uhrwerk-Kobold, solange ein Viertel schläft, danach friedliche Bewohner. Über schlafenden Vierteln liegt dichter Dunst, der beim Erwachen aufreißt. Belohnung der befreiten Stadt: die Federwerk-Stiefel, zu holen am Uhrwerk in der Uhrstube des Uhrturms (zweiter Sprung in der Luft, Schub beim Abheben mit Elytra, halber Fallschaden, gehen nie kaputt). 13 eigene Erfolge mit sechs Titeln; im Portal lässt sich die Stadt im Tab „Welt“ zurücksetzen (Geschichte, Stadt oder beides); installiert, aber ausgeschaltet, M29 (in Arbeit)
29. [Lebendige Grafik](docs/29-lebendige-grafik.md) – alle Grafik-Packs sind für „Lebendige Grafik“ (Vibrant Visuals) gekennzeichnet, der Schalter in den Video-Einstellungen ist damit frei
30. [Weihnachtsdeko](docs/30-weihnachtsdeko.md) – Lichterketten, die wie Leuchtflechte an jeder Blockseite haften, in allen 16 Wollfarben, bunt und blinkend (Lichterkette + Farbstoff färbt, + Redstone blinkt); Adventskranz, dessen Kerzen sich nach dem echten Datum anzünden (eine mehr an jedem Adventssonntag, aus ab 1. November), mit immer gleichem Licht; Türkranz. Eigenes Pack, das ganze Jahr einschaltbar; M31
33. [Hexenmoor](docs/33-hexenmoor.md) – vierte eigene Dimension: ein Moor in ewiger Dämmerung mit der Hütte der Oberhexe über dem Schwarzen See – Wurzelbeine, Großer Kessel, Braustube, Bibliothek, Sternwarte und Kammer unter einem riesigen Hexenhut. Hin mit dem Hexenflug-Trank, der am Braustand in sieben Schritten aus Zutaten vieler Biome entsteht; die fünf Sude auf dem Weg sind selbst starke Tränke mit eigenen Partikeln. Im Moor leben 21 Wesen mit eigenen Modellen (Gegner nur abseits der Wege, im Portal mit einem Klick abschaltbar); die Hexenprüfung mit fünf Aufgaben führt zu Hexenbesen und Hexenhut, dazu 15 Erfolge. Installiert, aber ausgeschaltet, M34
32. [Nordpol](docs/32-nordpol.md) – dritte eigene Dimension: das Dorf des Weihnachtsmanns im Schneesturm, seit seine Regenbogenkuppel zerbrochen ist – großer Baum, Werkstatt, Elfen, Rentierstall, Schneehasen, Polarfüchse und Eisbären. Hin mit einer Schneekugel; Rentiere zähmt man mit Karotten, mit dem Rentiersattel tragen sie ihren Reiter durch die Luft. Fünf Aufgaben lassen die Lichterringe am Baum leuchten; wer dann den Stern vom Sternengipfel zur Baumspitze fliegt, lässt die Kuppel neu entstehen und bekommt vom Weihnachtsmann dessen Hose (schnell auf Schnee und Eis, jeden Tag eine Kleinigkeit in der Tasche). Zwölf Erfolge. Installiert, aber ausgeschaltet, M33
31. [Kein Flackern in eigenen Modellen](docs/31-z-fighting.md) – ein Prüfprogramm und ein Test finden Flächen, die in einer Ebene liegen und im Spiel flackern (Z-Fighting); behoben bei Lichtstrahl, Federwerk-Stiefeln, Kobolden, Messingbiene, Gärtnergolem und Wetterhahn, M32

## Grundsätze

- Das Portal läuft als eigener Benutzer `mcportal`, ohne sudo und ohne Shell-Aufrufe aus Benutzereingaben.
- Privilegierte Aktionen nur über polkit für genau benannte systemd-Units.
- Welt, `allowlist.json`, `permissions.json`, `server.properties` werden nie blind überschrieben;
  jede Änderung wird vorher gesichert.
- Jede Änderung an der Minecraft-Installation (M1–M32) ist dokumentiert: was, warum, welche Dateien,
  Sicherung, Rückweg.

## Lizenz

[MIT](LICENSE): frei nutzen, ändern und weitergeben, auch für den eigenen Server.

Kein offizielles Produkt von Mojang oder Microsoft. Die Bedrock-Serversoftware ist nicht im Repo enthalten; das
Installations-Script lädt sie direkt von minecraft.net, und für sie gelten die
[Minecraft-EULA](https://www.minecraft.net/eula) und die Nutzungsbedingungen von Mojang.
