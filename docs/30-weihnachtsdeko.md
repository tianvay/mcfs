# Weihnachtsdeko (Änderung M31)

Stand: 2026-12-05 · Packs `mcportal_xmas` 1.0.1 (Verhalten) + `mcportal_xmas_rp` 1.0.1 (Grafik) · Funktion
„Weihnachtsdeko“ im Tab „Funktionen“

> **Abhängigkeiten:** Das Verhaltenspack braucht sein Grafik-Pack (fest, `manifest.json`). Auf kein anderes Pack
> baut es auf, und keines baut auf ihm auf; es ist ein eigenes Pack und nicht Teil der Feiertage, damit das
> Ausschalten einer Funktion nichts von der anderen löscht.
> **Beim Ausschalten werden alle gesetzten Lichterketten und Kränze gelöscht** – ohne das Pack kennt Minecraft
> diese Blöcke nicht mehr.

## Was

Drei Arten Deko, alle an der Werkbank gebaut:

| Deko | Rezept | Verhalten |
|---|---|---|
| **Lichterkette** (warmweiß) | Faden, Glowstone-Staub, Faden in einer Reihe → 4 Stück | haftet wie Leuchtflechte an jeder Blockseite (Wand, Decke, Boden), leuchtet dauerhaft mit Stufe 10, keine Kollision |
| **Farbige Lichterkette** | irgendeine Lichterkette + Farbstoff (Anordnung egal) → 1 in dieser Farbe | alle 16 Wollfarben; eine schon gefärbte lässt sich umfärben, wie Wolle |
| **Bunte Lichterkette** | 4 Lichterketten + roter, gelber, grüner und blauer Farbstoff → 4 | Lämpchen rot, gelb, grün, blau im Wechsel |
| **Blinkende Lichterkette** | Lichterkette + Redstone → 1 blinkende derselben Farbe | die Lämpchen leuchten abwechselnd; das Licht in der Umgebung bleibt immer gleich (Stufe 10). Färben geht genauso; zurück zur dauerhaften geht nicht |
| **Adventskranz** | 4 Kerzen in die Ecken, 4 Fichtenlaub dazwischen, Mitte frei | nur oben auf einen Block; Kerzen nach dem echten Datum (s. u.); gibt **immer** Licht Stufe 12, auch wenn keine Kerze brennt |
| **Türkranz** | 7 Fichtenlaub im Ring, oben in der Mitte roter Farbstoff (Schleife), Mitte frei | nur an Wände; Ring aus Tanne mit Beeren, goldenen Kugeln und roter Schleife, kein Licht |

Zusammen sind das 38 Blöcke (18 Farben × dauerhaft/blinkend, zwei Kränze) und 55 Rezepte. Im Tab „Funktionen“
zeigt das Portal die Rezepte, die sich nur in einer Zutat unterscheiden, als eine Karte, auf der Farbstoff und
Ergebnis durchwechseln (8 Karten statt 55).

**Die Kerzen des Adventskranzes** zünden sich nach dem Datum in Deutschland an (Wechsel um Mitternacht):

| Zeitraum | Kerzen |
|---|---|
| 1. November bis Samstag vor dem 1. Advent | 0 |
| ab dem 1. Advent | 1, an jedem Adventssonntag eine mehr |
| ab dem 4. Advent bis 31. Oktober | alle 4 |

Der Kranz gibt das ganze Jahr dasselbe Licht. Eine dunkle Stube wird also nicht plötzlich zum Ort, an dem Monster
erscheinen, nur weil die Kerzen aus sind. Das Pack kann deshalb das ganze Jahr eingeschaltet bleiben; außerhalb
der Adventszeit tut es nichts.

Zum Ausprobieren eines anderen Tages (nur über die Server-Konsole, bis zum nächsten Neustart):

```text
scriptevent mcfs:xmas date 2026-12-20
scriptevent mcfs:xmas date off
```

## Warum

Weihnachtsdeko zum Selberbauen: Lichterketten, die man wie Leuchtflechte überall anbringen und wie Wolle färben
kann, und ein Adventskranz, der von selbst richtig brennt.

## Wie es funktioniert

- Fast alles sind Daten: Blöcke, Gegenstände und Rezepte im Verhaltenspack, Modelle, Texturen und Namen im
  Grafik-Pack. Alles erzeugt `mcportal/tools/make_xmas.py` (`python -I mcportal/tools/make_xmas.py`), auch die
  Bilder – keine fremden Grafiken.
- **Lichterkette:** Ein Block mit flachem Modell an der Rückwand, das je nach angeklickter Seite gedreht wird
  (`minecraft:placement_position`, Zustand `minecraft:block_face`). Zum Platzieren dient ein Gegenstand mit
  `minecraft:block_placer`; er trägt den Tag `mcfs:lichterkette` bzw. `mcfs:lichterkette_blink`, und die
  Färbe-Rezepte nehmen „irgendeinen Gegenstand mit diesem Tag“ (ein Rezept je Farbstoff).
- **Blinken und Flackern** sind Bildfolgen der Textur (`flipbook_textures.json`: zwei Bilder für das Blinken, vier
  für die Kerzenflammen). Das zeichnet nur das Spiel auf dem Gerät; der Server tut dafür nichts.
- **Kerzen:** Der Kranz hat den Zustand `mcfs:kerzen` (0–4); die Flammen sind Teile des Modells, die je nach Zustand
  sichtbar sind. Das Script (`scripts/main.js`, Regeln in `scripts/kranz.js`) schaut beim Setzen und danach einmal
  pro Minute nach dem Datum – nur für Kränze in geladenen Chunks, und es ändert den Block nur, wenn sich die Zahl
  ändert. Das kostet praktisch nichts.
- Alle Modelle sind auf Z-Fighting geprüft ([M32](31-z-fighting.md)).

## Welche Dateien

- `mcportal/minecraft-pack/mcportal_xmas/` – Verhaltenspack: `manifest.json`, `blocks/` (38), `items/` (38),
  `recipes/` (55), `scripts/main.js`, `scripts/kranz.js`, `scripts/calendar.js` (deutsches Datum, wie bei den
  Feiertagen), `tests/kranz.test.mjs`.
- `mcportal/minecraft-pack/mcportal_xmas_rp/` – Grafik-Pack: Modelle, Texturen, Bildfolgen, Namen (`texts/`),
  Klänge der Blöcke.
- `mcportal/tools/make_xmas.py` – erzeugt beide Packs.
- `mcportal/provision/packs.list` – beide Packs, eingeschaltet.
- Portal (`app/services/packs.py`, `app/web/packs.js`, `app/services/donate.py`, `app/map/png.py`): Rezepte mit
  Tag-Zutat zeigen das Bild des gleichnamigen Gegenstands („Lichterkette (beliebig)“); gleichartige Rezepte werden
  zu einer wechselnden Karte zusammengefasst; graue Laub- und Grasbilder von Mojang werden in der Farbe des
  Inventars eingefärbt (auch im Tab „Spenden“).

## Geprüft

- `node --test mcportal/minecraft-pack/mcportal_xmas/tests/kranz.test.mjs`: 1. Advent der Jahre 2026–2033 (auch
  wenn der 24. ein Sonntag ist), Kerzen im Advent 2026, alle vier bis 31. Oktober, aus ab 1. November, Wechsel um
  Mitternacht deutscher Zeit, Konsolenbefehl.
- Portal-Tests (`python -m unittest discover -s tests -t .` in `mcportal/`), darunter: die 55 Rezepte werden zu
  8 Karten ohne Verlust, die Tag-Zutat hat Bild und Namen, Einfärben der Bilder, alle Modelle ohne Z-Fighting.
- Auf einem Testserver: Pack lädt ohne Fehler zu Blöcken, Rezepten oder Script, Startzeile kommt, der Kranz zeigt am
  5.12.2026 eine Kerze. Im Spiel angesehen: Lichterketten an Wänden, Farben und Blinken; Flackern der ersten Fassung
  gefunden und behoben (1.0.1).
- Im Portal angesehen: Rezeptkarten wechseln ohne leere Bilder, Fichtenlaub grün.

## Installation

Kommt mit der Ein-Zeilen-Installation aus der README (`provision/packs.list`) und läuft vom ersten Start an. Kein
Systempaket, keine Spielregel, kein `server.properties`-Wert, kein Rechte-Schritt; braucht nur `@minecraft/server`.

Auf einem laufenden Server (niemand online; erst das Portal, dann das Grafik-Pack ohne Neustart, dann das
Verhaltenspack mit einem Neustart):

```bash
sudo bash ~/mcfs/mcportal/deploy/install.sh
sudo NO_RESTART=1 bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_xmas_rp apply
sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_xmas apply
```

## Sicherung

`world-pack.sh` sichert `world_behavior_packs.json` und `world_resource_packs.json` nach
`mcportal-backups/<Zeit>_pre_<pack>/`. Die Welt selbst ändert sich erst, wenn jemand Deko baut.

## Rückweg

Im Portal die Funktion „Weihnachtsdeko“ ausschalten (Neustart) – gesetzte Lichterketten und Kränze verschwinden
dabei. Von Hand: erst `sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_xmas rollback`, dann
`… mcportal_xmas_rp rollback`.
