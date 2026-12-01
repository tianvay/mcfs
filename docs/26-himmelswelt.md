# Himmelswelt (Änderung M27)

Stand: 2026-12-01 · Packs `mcportal_skybound` 2.2.0 (Verhalten) + `mcportal_skybound_rp` 2.2.0 (Grafik) ·
im Spiel: `/skybound` · **in Arbeit auf dem Branch `skybound`, noch nicht auf dem Familienserver**

> **Abhängigkeiten:** `mcportal_skybound` braucht sein Grafik-Pack `mcportal_skybound_rp` (im Manifest), dort liegen
> die Texturen der eigenen Blöcke und Gegenstände, die Namen und der Dunst der Reiche. Andere Packs braucht es
> nicht, und kein anderes Pack baut darauf auf.
> **Einzeln entfernen geht nicht folgenlos:** Ohne das Pack löscht Minecraft die eigenen Blöcke der Inseln, sobald
> es die Chunks lädt, und die Fundstücke und Himmelsherzen aus Inventaren und Truhen. Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Eine eigene Dimension `mcfs:skybound`: eine Scheibe von 2.000 Blöcken Durchmesser aus rund 600 begehbaren Inseln
über einem Wolkenmeer. In der Mitte liegen die Himmelswiesen mit der Startinsel, darum sechs Reiche wie
Tortenstücke. Jedes Reich hat eigene Inselformen, eigenes Gestein, eigene Pflanzen, eigenen Dunst und ein
Wahrzeichen mit einem Lichtstrahl, an dem man ein Fundstück bekommt. Die Fundstücke setzt man in die sechs Säulen
der Startinsel ein. Leuchten alle sechs, erwacht der Altar in der Mitte und gibt das **Himmelsherz**.

Geplant sind dazu ein Portal, ein Himmelswal aus Blöcken, den man mit dem Himmelsherz befreit, und das Reiten auf
ihm. Diese Seite beschreibt, was schon steht.

## Die Reiche

| Reich | Richtung | So sieht es aus | Wahrzeichen | Fundstück |
|---|---|---|---|---|
| Himmelswiesen | Mitte | sanfte Wieseninseln, Eichen und Birken, Wasserfälle | Startinsel mit sechs Säulen und dem Altar | – |
| Kristallriff | Nordwesten | dunkler, zerklüfteter Fels, Kristallnadeln oben und unten, violetter Dunst | die Krone: elf Riesennadeln im Ring, über der Mulde in der Mitte schwebt ein großer Kristall | Kristallkern |
| Sturmklippen | Norden | hohe schmale Felsnadeln aus Sturmschiefer, dichter grauer Dunst, Donner, Brücken mit fehlenden Planken | der Horst: die höchste Nadel der Welt (fast 100 Blöcke), eine Treppe windet sich hinauf zu einem großen Nest | Sturmfeder |
| Wolkenbänke | Nordosten | Inseln aus fester Wolke, hoch gelegen, sehr hell, gewölbte Wolkenbrücken | der Wolkendom: eine Halle mit vier Toren und offenem Auge im Dach, vier Türme, darüber ein schwebender Ring | Wolkenseide |
| Kirschgärten | Südosten | Terrassen mit Teichen, Kirschbäume, rosa Blütenteppich, rosa Dunst | die Pagode: drei Dächer übereinander, in einem Wasserring mit vier Stegen | Blütenperle |
| Herbsthain | Süden | Pappeln in Rot, Orange und Gelb, Podsol, Kürbisse, warmer Dunst | der Glutbaum: 40 Blöcke hoch, Krone 34 breit, hohler Stamm, Lichter unter dem Laub | Glutblatt |
| Versunkene Ruinen | Südwesten | bemooste Inseln mit Mauerresten und Säulen, Steinbrücken, grüngrauer Dunst | die Sternwarte: zwölf Säulen im Ring, darüber zwei schwebende, gekippte Steinringe | Runenstein |

Über jedem Wahrzeichen steht ein **Lichtstrahl** in der Farbe des Reichs, bis in Höhe 236. Die sechs Säulen auf
der Startinsel stehen im Kreis und zeigen in die sechs Richtungen. Jede trägt einen Sockel mit dem Zeichen ihres
Fundstücks, erst grau, nach dem Einsetzen leuchtend und mit eigenem Strahl.

## Was es kann

| Was | Wie |
|---|---|
| **Hinreisen** | `/skybound` (für alle). Der Spieler landet mitten auf der Startinsel. Sein Platz in der Oberwelt wird gemerkt. |
| **Zurück** | `/skybound heim` bringt ihn an den gemerkten Platz, sonst zum Weltspawn. |
| **Wege** | Rund 500 Brücken und einige Trittstein-Pfade verbinden die Inseln, im Stil des jeweiligen Reichs. Von der Startinsel führt ein Weg in jedes der sechs Reiche. |
| **Reich betreten** | Der Name des Reichs erscheint groß auf dem Bildschirm, darunter „Folge dem Lichtstrahl“ mit dem Fundstück, solange es noch gebraucht wird. Der Dunst wechselt. |
| **Fundstück holen** | Am Wahrzeichen leuchtet ein Block (Licht 13, unzerstörbar). Rechtsklick darauf gibt das Fundstück. Jeder Spieler kann es holen, es ist nie „weg“. Wer es verloren hat, bekommt es dort wieder. |
| **Säule wecken** | Auf der Startinsel mit dem Fundstück im Inventar den Sockel der passenden Säule anklicken. Das Fundstück wird verbraucht, die Säule leuchtet und schickt einen Strahl in den Himmel. Alle in der Himmelswelt sehen die Meldung. **Der Stand gilt für den ganzen Server**, die Familie sammelt gemeinsam. |
| **Himmelsherz** | Leuchten alle sechs Säulen, erwacht der Altar in der Mitte (goldener Strahl). Rechtsklick gibt jedem Spieler ein Himmelsherz. Es hat noch keine Wirkung, der Wal kommt später. Ein Rezept gibt es nicht. |
| **Stand** | `/skybound info` zeigt das Reich, in dem man steht, welche Säulen leuchten, welche Fundstücke man trägt und in welcher Richtung der Rest liegt. |
| **Absturz** | Wer durch die Wolken fällt, landet dort, wo er zuletzt festen Boden hatte. Niemand geht verloren. |
| **Tod** | Wer in der Himmelswelt stirbt, wacht wie üblich in der Oberwelt auf (Bett oder Weltspawn). |
| **Tag und Nacht** | laufen wie in der Oberwelt, die Tageszeit gilt für die ganze Welt. |

## Warum so gebaut

Geprüft am 1.12.2026 auf einer Test-VM mit Bedrock 1.26.66.1:

- **Eigene Dimensionen gehen ohne Experimente-Schalter**, über `dimensions/skybound.json` (Format 1.26.50). Die
  Familienwelt muss dafür nichts Unumkehrbares einschalten.
- **Bedrock erzeugt dort nichts.** Es gibt nur den Typ „leer“. Deshalb berechnet das Pack die Welt selbst
  (`scripts/gen.js`) und setzt sie beim ersten Start einmalig in die Welt. Die Größe ist damit frei wählbar; die
  Grenze ist der Inhalt, nicht die Technik.
- **Eine große Welt mit Reichen statt mehrerer Dimensionen:** Man sieht das nächste Ziel am Horizont, der Wal
  bekommt eine Heimat, und es gibt nur ein Portal, einen Rückweg und einen Absturzschutz.
- **Wesen sieht man nur aus der Nähe.** Test-Würfel waren ab 96 Blöcken unsichtbar, auch mit der Technik des
  Enderdrachen. Der Himmelswal wird deshalb aus Blöcken gebaut, die sieht man so weit wie die Welt.
- **Eigene Shader gibt es in Bedrock nicht.** Die Stimmung kommt über Blöcke, Farben und Dunst.

## Wie es funktioniert

- `mcportal_skybound/dimensions/skybound.json`: die Dimension, Höhe −64 bis 320, leer, Biom `mcfs:skybound`.
- `mcportal_skybound/biomes/skybound.biome.json` und `mcportal_skybound_rp/biomes/skybound.client_biome.json`: ein
  eigenes Biom nur für diese Dimension (lädt auf 1.26.66 ohne Experimente-Schalter). Es regnet dort nicht.
- `mcportal_skybound/scripts/gen.js`: der Generator, ohne Minecraft-Importe, läuft im Spiel und in Node.
  - `makeWorld(seed)` legt 1.091 Inseln fest (603 begehbar, der Rest schwebende Brocken): Startinsel, sechs
    Wahrzeichen-Inseln 620 Blöcke von der Mitte, dann große, mittlere und kleine Inseln. Die Höhe folgt einer
    langsamen Welle über die ganze Welt, damit Nachbarn ähnlich hoch liegen und Brücken sie verbinden können.
  - `realmAt(x, z)` sagt, zu welchem Reich eine Stelle gehört. Die Grenzen sind leicht verwackelt.
  - Die Form einer Insel hängt am Reich: Hügel, Zacken, Nadel, Wolke, Terrasse. Ebenso Gestein und Bewuchs.
  - Verbindungen: ein Spannbaum über alle begehbaren Inseln, dazu der nächste Nachbar für Rundwege. Bis 56 Blöcke
    wird es eine Brücke (Hängebrücke mit Geländer, in den Wolkenbänken ein Bogen aus fester Wolke, in den
    Sturmklippen fehlen Planken), bis 230 Blöcke ein Pfad aus Trittsteinen.
  - `genRegionJob` liefert eine Region von 64 × 64 Blöcken als Quader, in kleinen Schritten, damit der Server
    beim Bauen nicht stockt. Zusammen rund 2,5 Millionen Quader und 19,6 Millionen Blöcke, davon der größte Teil
    Wolkenmeer.
- `mcportal_skybound/scripts/main.js`:
  - **Aufbau:** Region für Region. Es lädt den Bereich, wartet, bis alle 16 Chunks antworten, setzt 1.500 Quader
    pro Tick und wiederholt, was nicht ging. Der Fortschritt steht in der Welt (`sky:built`), ein Neustart macht
    dort weiter. Auf der Test-VM (2 Kerne, 4 GB) dauert die ganze Welt etwa zwölf Minuten; reisen kann man nach
    den neun Regionen um die Startinsel, das sind zehn Sekunden.
  - **Reiche:** einmal pro Sekunde prüft es für jeden Spieler das Reich, wechselt den Dunst, zeigt den Namen und
    lässt es in den Sturmklippen donnern. Dabei merkt es sich den letzten festen Boden für den Absturzschutz.
  - **Fundstücke, Säulen, Altar:** `playerInteractWithBlock` auf `mcfs:source_*` (Fundstück nehmen),
    `mcfs:socket_*` (einsetzen) und `mcfs:source_herz` (Himmelsherz nehmen). Welche Säulen leuchten, steht in der
    Welt (`sky:lit`, Bits 1–6). Nach einem Neubau der Welt setzt das Script leuchtende Säulen und ihre Strahlen
    wieder ein.
- `mcportal_skybound/blocks/`: 36 eigene Blöcke – Himmelsstein in vier Sorten, Himmelskristall (Licht 10), Wolke
  (ohne Kollision), feste Wolke, Sturmschiefer, Runenstein-Block (Licht 6), sechs Fundstück-Blöcke, je sechs
  schlafende und leuchtende Säulensockel, der Altar schlafend und erwacht, sieben Lichtstrahlen.
- **Lichtstrahlen sind Blöcke**, keine Leuchtfeuer, sehen aber so aus: ein heller Kern (6 Pixel) in einem
  durchscheinenden Schein (10 Pixel), ohne Kollision (`mcportal_skybound_rp/models/blocks/mcfs_beam.geo.json`),
  übereinander gestapelt. Helle Bänder wandern nach oben (`textures/flipbook_textures.json`, acht Bilder). Blöcke sieht man so weit wie
  die Inseln; ein echtes Leuchtfeuer bräuchte einen Sockel aus Erzblöcken, und sein Strahl wird wie ein Wesen
  nur aus der Nähe gezeichnet.
- `mcportal_skybound/items/`: die sechs Fundstücke und das Himmelsherz.
- `mcportal_skybound_rp/`: Texturen (16 × 16), Namen deutsch und englisch, Klänge der Blöcke, sieben Dunst-Dateien
  (`fogs/mcfs_sky_<reich>_fog_setting.json`).
- `mcportal/tools/make_skybound.py` zeichnet alle Texturen und schreibt Block-, Gegenstands-, Rezept- und
  Dunst-Dateien. Keine fremde Grafik.
- `mcportal/tools/skybound_preview.mjs` zeichnet eine Karte der Welt und eine Ansicht der Startinsel und jedes
  Wahrzeichens, weil ein Server ohne Bildschirm das Aussehen nicht zeigen kann:
  `node mcportal/tools/skybound_preview.mjs <Ordner>`.

Im Log meldet sich das Pack mit `[mcportal-skybound]`: Startzeile, berechnete Welt (`world`), Baufortschritt
(`build`), Reisen (`travel`), Fundstücke (`found`), aufgefangene Spieler (`caught`). Das Portal wertet davon noch
nichts aus.

Für den Admin an der Konsole:

```text
scriptevent mcfs:skybound selftest                    Boden, Wolken und Biom an der Startinsel, Orte der Fundstücke
scriptevent mcfs:skybound wake <reich>|all            weckt eine Säule ohne Fundstück (kristall, sturm, wolken, kirsch, herbst, ruinen)
scriptevent mcfs:skybound sleep                       alle Säulen schlafen wieder; die Strahlen verschwinden beim nächsten rebuild
scriptevent mcfs:skybound rebuild                     leert und setzt alle Regionen noch einmal (nach Änderung am Generator)
scriptevent mcfs:skybound clear x0 y0 z0 x1 y1 z1     füllt einen Quader mit Luft
```

## Stolpersteine

**Der Dunst färbt den Himmel.** Er endet vor der Sichtweite, damit er den Rand der Welt versteckt. Dadurch
bestimmt seine Farbe auch den Himmel bei Tag. Ein Rosé-Weiß machte den Himmel weiß; die Farben in
`make_skybound.py` (`FOGS`) sind deshalb Himmelsfarben. Abend und Nacht tönt das Spiel selbst.

**Das Biom steht im Chunk.** Minecraft speichert das Biom eines Chunks, wenn er zum ersten Mal entsteht, und
Bedrock kann es danach nicht mehr ändern. **Das Biom der Dimension deshalb nie mehr umbenennen oder wechseln**,
sobald das Pack auf dem Familienserver läuft. `selftest` zeigt das Biom an der Startinsel. Den Dunst legt
`main.js` per Befehl auf jeden Spieler (`fog @s push`), er wirkt damit unabhängig vom Biom.

**Version des Grafik-Packs.** Minecraft-Clients behalten ein Grafik-Pack unter UUID und Version im
Zwischenspeicher. Ändert sich der Inhalt ohne neue Version, zeigen sie den alten Stand, bei neuen Blöcken das
schwarz-magentafarbene Schachbrett. **Jede Änderung am Grafik-Pack braucht eine neue Version** (und die passende
Abhängigkeit im Verhaltenspack).

**Geladene Bereiche nicht sofort freigeben.** Gibt das Script den Ladebereich einer fertigen Region sofort frei,
entlädt der Server Rand-Chunks der Nachbarregion mit, und die laden dann eine halbe Minute lang nicht. Das Script
hält deshalb die letzten vier Bereiche geladen. Ohne das dauerte der Aufbau sechsmal so lang.

**Neuer Generator-Stand (`GEN_VERSION`).** Das Script leert jede Region, bevor es sie neu baut. Das entfernt auch,
was Spieler dort gebaut haben. Nach dem Einbau auf dem Familienserver bleibt `GEN_VERSION` deshalb unverändert.

**Schlüsselblöcke heilen von selbst.** Fundstück-Blöcke, Sockel und Altar lassen sich im Überlebensmodus nicht
abbauen, im Kreativmodus schon. Alle zehn Sekunden setzt `heal()` in `main.js` fehlende wieder ein, soweit ihr
Ort geladen ist, und meldet `healed` im Log.

**Ladebereiche mit vorhandenem Namen.** `createTickingArea` wirft sofort einen Fehler, wenn es den Namen schon
gibt, statt ein abgelehntes Versprechen zu liefern. Alle Aufrufe gehen deshalb über `loadArea` in `main.js`.

**Wasserfälle** sind feste Wassersäulen durch ein Loch in der Wolkendecke. Eine einzelne Quelle fließt erst los,
wenn ein Spieler in der Nähe ist, und auf den Wolken liefe das Wasser zu Pfützen aus.

**Pappeln.** Die Herbstbäume des Ahornwalds heißen in Bedrock `poplar`. Kennt ein älterer Server einen Block
nicht, setzt das Script einen ähnlichen ein und nennt die fehlenden in der Zeile `build: done`.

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

- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/gen.test.mjs` (8 Tests, auch: Säulen, Altar,
  Strahl über jedem Fundstück, sechs Wege von der Startinsel): gleiche Welt bei gleichem
  Seed, Ankunft auf Gras, alle Quader in ihrer Region und in der Bauhöhe, keine Überschneidungen, sechs Reiche mit
  Wahrzeichen und Fundstück-Block an der gemeldeten Stelle, Himmelsrichtungen, Verbindungen.
- Wegwerf-Server in der VM: Pack lädt ohne Script-Fehler, Welt in 0,9 Sekunden berechnet, 138 Regionen in zwei
  Minuten ohne Hänger, alle sieben Gegenstände bekannt, Biom `mcfs:skybound`. `wake all`: alle sechs Sockel
  leuchten, der Altar ist erwacht, in Höhe 200 steht ein Strahl-Block.
- Im Spiel (frühere Fassungen): Hinreise, Absturzschutz, Tod, wandernde Sonne, Texturen, Herbstbäume, Dunst,
  Name und Dunstwechsel beim Betreten der Reiche, Rechtsklick auf alle sechs Fundstück-Blöcke.
- Portal-Tests: `python -m unittest discover -s tests` (147 Tests), darunter die zehnte Funktion im Tab „Funktionen“.

## Offen

Im Spiel noch nicht gesehen: die größeren Wahrzeichen, die Lichtstrahlen, das Einsetzen in die Säulen und der
erwachte Altar.
Danach: Portal mit Rahmen aus eigenen Blöcken, Wesen der Inseln, der Wal aus Blöcken mit Parasit, Befreien mit dem
Himmelsherz, Reiten, Vibrant Visuals als Zugabe.
