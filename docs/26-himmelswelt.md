# Himmelswelt (Änderung M27)

Stand: 2026-12-01 · Packs `mcportal_skybound` 1.4.0 (Verhalten) + `mcportal_skybound_rp` 1.2.0 (Grafik) ·
im Spiel: `/skybound` · **in Arbeit auf dem Branch `skybound`, noch nicht auf dem Familienserver**

> **Abhängigkeiten:** `mcportal_skybound` braucht sein Grafik-Pack `mcportal_skybound_rp` (im Manifest), dort liegen
> die Texturen der eigenen Blöcke. Andere Packs braucht es nicht, und kein anderes Pack baut darauf auf.
> **Einzeln entfernen geht nicht folgenlos:** Ohne das Pack löscht Minecraft die eigenen Blöcke der Inseln, sobald
> es die Chunks lädt. Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Eine eigene Dimension `mcfs:skybound`: schwebende Inseln über einem Wolkenmeer, mit geschichtetem Fels, Kirsch- und
Eichenhainen, Kristallen an den Unterseiten und Wasserfällen. Geplant sind dazu ein Portal, ein Himmelswal aus
Blöcken und ein Weg, ihn zu befreien und zu reiten. Diese Seite beschreibt, was schon steht.

## Was es kann

| Was | Wie |
|---|---|
| **Hinreisen** | `/skybound` (für alle). Der Spieler landet mitten auf der Startinsel. Sein Platz in der Oberwelt wird gemerkt. |
| **Zurück** | `/skybound heim` bringt ihn an den gemerkten Platz, sonst zum Weltspawn. |
| **Absturz** | Wer durch die Wolken fällt, wird unter der Wolkendecke aufgefangen und auf die Startinsel gesetzt. Niemand geht verloren. |
| **Tod** | Wer in der Himmelswelt stirbt, wacht wie üblich in der Oberwelt auf (Bett oder Weltspawn). |
| **Tag und Nacht** | laufen wie in der Oberwelt, die Tageszeit gilt für die ganze Welt. |
| **Auskunft** | `/skybound info` zeigt Dimension, Position, Tageszeit und wie weit die Welt gebaut ist. |

## Warum so gebaut

Geprüft am 1.12.2026 auf einer Test-VM mit Bedrock 1.26.66.1:

- **Eigene Dimensionen gehen ohne Experimente-Schalter**, über `dimensions/skybound.json` (Format 1.26.50). Die
  Familienwelt muss dafür nichts Unumkehrbares einschalten.
- **Bedrock erzeugt dort nichts.** Es gibt nur den Typ „leer“. Deshalb berechnet das Pack die Inseln selbst
  (`scripts/gen.js`) und setzt sie beim ersten Start einmalig in die Welt.
- **Wesen sieht man nur aus der Nähe.** Test-Würfel waren ab 96 Blöcken unsichtbar, auch mit der Technik des
  Enderdrachen. Der Himmelswal wird deshalb aus Blöcken gebaut, die sieht man so weit wie die Welt.
- **Eigene Shader gibt es in Bedrock nicht.** Die Stimmung kommt über Blöcke, Farben und später Nebel.

## Wie es funktioniert

- `mcportal_skybound/dimensions/skybound.json`: die Dimension, Höhe −64 bis 320, leer, Biom `mcfs:skybound`.
- `mcportal_skybound/biomes/skybound.biome.json` und `mcportal_skybound_rp/biomes/skybound.client_biome.json`: ein
  eigenes Biom nur für diese Dimension (lädt auf 1.26.66 ohne Experimente-Schalter). Es regnet dort nicht. Das
  Grafik-Pack gibt ihm einen violettblauen Himmel und den Dunst `mcfs:skybound`
  (`fogs/mcfs_skybound_fog_setting.json`): ab 100 Blöcken zart, ab 420 dicht, in hellem Violettblau. Der Dunst versteckt
  auch den Rand des Wolkenmeers. Weil er vor der Sichtweite endet, färbt er auch den Himmel: Seine Farbe ist die
  Himmelsfarbe bei Tag (ein Rosé-Weiß machte den Himmel weiß), Abend und Nacht tönt das Spiel selbst.
- `mcportal_skybound/scripts/gen.js`: der Generator, ohne Minecraft-Importe, läuft im Spiel und in Node. Aus einem
  Seed entstehen 87 Inseln (eine Startinsel, drei große, viele mittlere und kleine, dazu schwebende Brocken) im
  Umkreis von 320 Blöcken und das Wolkenmeer um Höhe 44. Er liefert die Welt in Regionen von 64 × 64 Blöcken als
  Quader, zusammen rund 270.000 Quader und 1,9 Millionen Blöcke.
- `mcportal_skybound/scripts/main.js`: setzt die Regionen nacheinander. Für jede Region lädt es den Bereich, wartet,
  bis alle 16 Chunks antworten, setzt 1.500 Quader pro Tick und wiederholt, was nicht ging. Der Fortschritt steht in
  der Welt (`sky:built`), ein Neustart macht dort weiter. Auf der Test-VM (2 Kerne, 4 GB) dauert der Aufbau etwa
  vier Minuten. Reisen geht, sobald die neun Regionen um die Startinsel stehen.
- `mcportal_skybound/blocks/`: sechs eigene Blöcke – Himmelsstein, dunkler, heller und bemooster Himmelsstein,
  Himmelskristall (leuchtet, Licht 10) und Wolke (ohne Kollision, man fällt hindurch).
- **Bäume:** Jede Insel hat eine Sorte – Eichen, Kirschen oder Herbstbäume aus Pappelstamm mit rotem, orangem und
  gelbem Pappellaub (die Bäume des Ahornwalds; Bedrock nennt die Blöcke `poplar`). Kennt ein älterer Server sie
  nicht, setzt das Script Eiche und Kirsche ein und nennt die fehlenden Blöcke in der Zeile `build: done`.
- **Neuer Generator-Stand (`GEN_VERSION`):** Das Script leert jede Region, bevor es sie neu baut. Das entfernt auch,
  was Spieler dort gebaut haben. Nach dem Einbau auf dem Familienserver bleibt `GEN_VERSION` deshalb unverändert.
- **Wasserfälle** setzt der Generator zwei bis drei Blöcke breit als feste Wassersäulen vom Inselrand bis in die Wolken oder auf eine Insel
  darunter, durch ein Loch in der Wolkendecke (auf den Wolken liefe das Wasser zu Pfützen aus). Eine einzelne Quelle fließt erst los, wenn ein Spieler in der Nähe ist, und wäre von weitem unsichtbar.
- `mcportal_skybound_rp/`: die Texturen (16 × 16), Blocknamen deutsch und englisch, Klänge der Blöcke.
- `mcportal/tools/make_skybound.py` zeichnet die Texturen und schreibt die Block-Dateien. Keine fremde Grafik.
- `mcportal/tools/skybound_preview.mjs` zeichnet die Welt als Bilder (von oben, von Süden, Startinsel), weil ein
  Server ohne Bildschirm das Aussehen nicht zeigen kann: `node mcportal/tools/skybound_preview.mjs <Ordner>`.

Im Log meldet sich das Pack mit `[mcportal-skybound]`: Startzeile, Baufortschritt (`build`), Reisen (`travel`),
aufgefangene Spieler (`caught`). Das Portal wertet davon noch nichts aus.

Für den Admin an der Konsole:

```text
scriptevent mcfs:skybound selftest                    prüft Boden und Wolken an der Startinsel
scriptevent mcfs:skybound rebuild                     setzt alle Regionen noch einmal (nach Änderung am Generator)
scriptevent mcfs:skybound clear x0 y0 z0 x1 y1 z1     füllt einen Quader mit Luft
```

## Installation

Frische Server bekommen beide Packs über `provision/packs.list`. Kein Systempaket, keine Spielregel, kein
`server.properties`-Wert, kein Rechte-Schritt. Der erste Start baut die Himmelswelt im Hintergrund auf.

Auf einem laufenden Server, wenn niemand spielt:

```bash
cd ~/mcfs && sudo NO_RESTART=1 bash mcportal/deploy/world-pack.sh mcportal_skybound_rp apply && sudo bash mcportal/deploy/world-pack.sh mcportal_skybound apply
```

## Sicherung und Rückweg

- **Sicherung:** `world-pack.sh` sichert die Pack-Listen der Welt nach `<Home des Minecraft-Benutzers>/mcportal-backups/`.
  Vor dem Einbau in die Familienwelt zusätzlich die ganze Welt sichern, denn die Dimension legt neue Daten in der
  Welt an.
- **Rückweg:** erst das Verhaltenspack, dann das Grafik-Pack zurückrollen:

```bash
cd ~/mcfs && sudo NO_RESTART=1 bash mcportal/deploy/world-pack.sh mcportal_skybound rollback && sudo bash mcportal/deploy/world-pack.sh mcportal_skybound_rp rollback
```

  Die Oberwelt bleibt davon unberührt. Die Daten der Himmelsdimension bleiben in der Welt liegen. Ob Bedrock sie
  ohne das Pack sauber ignoriert, ist **noch nicht geprüft**; bis dahin gilt die Welt-Sicherung als Rückweg.
  Spieler, die beim Entfernen noch in der Himmelswelt stehen, vorher mit `/skybound heim` zurückholen.

## Getestet

- Wegwerf-Server in der VM: Pack lädt ohne Script-Fehler, Aufbau aller 90 Regionen in etwa 230 Sekunden, Boden
  der Startinsel ist Gras.
- Im Spiel (Probe-Stand): Hinreise, Absturzschutz, Tod (Aufwachen in der Oberwelt), wandernde Sonne.
- Portal-Tests: `python -m unittest discover -s tests` (147 Tests), darunter die zehnte Funktion im Tab „Funktionen“.

## Stolperstein: Das Biom steht im Chunk

Minecraft speichert das Biom eines Chunks, wenn er zum ersten Mal entsteht, und Bedrock kann es danach nicht mehr
ändern. Chunks der Himmelswelt, die vor Fassung 1.1.0 entstanden sind, bleiben „Ebene“ und bekommen weder die
Himmelsfarbe noch den Dunst des eigenen Bioms (so geschehen auf der Test-VM, dort wurde die Welt neu aufgesetzt).
**Das Biom der Dimension deshalb nie mehr umbenennen oder wechseln**, sobald das Pack auf dem Familienserver läuft.
`scriptevent mcfs:skybound selftest` zeigt das Biom an der Startinsel.

Den Dunst legt `main.js` zusätzlich per Befehl auf jeden Spieler in der Dimension (`fog @s push mcfs:skybound`),
wie beim Taucherhelm. Er wirkt damit unabhängig vom Biom.

## Stolperstein: Version des Grafik-Packs

Minecraft-Clients behalten ein Grafik-Pack unter UUID und Version im Zwischenspeicher. Ändert sich der Inhalt ohne
neue Version, zeigen sie den alten Stand, bei neuen Blöcken das schwarz-magentafarbene Schachbrett. **Jede Änderung
am Grafik-Pack braucht eine neue Version** (und die passende Abhängigkeit im Verhaltenspack).

## Offen

Portal mit Rahmen aus eigenen Blöcken, Nebel und Lichtstimmung, Ruinen und Brücken, Wesen der Inseln, der Wal aus
Blöcken mit Parasit und Kristallen, Reiten, Ziele auf dem Bildschirm, Vibrant Visuals als Zugabe.
