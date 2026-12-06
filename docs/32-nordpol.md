# Nordpol (Änderung M33)

Stand: 2026-12-06 · Packs `mcportal_nordpol` 0.2.1 (Verhalten) + `mcportal_nordpol_rp` 0.2.1 (Grafik) · Funktion
„Nordpol“ im Tab „Funktionen“ · **zweite Stufe: die Dimension mit Dorf, Elfen, Tieren und Sturm; die Geschichte
folgt**

> **Installiert, aber ausgeschaltet.** Wie jede eigene Dimension kommt der Nordpol mit der Installation auf den
> Server, läuft aber erst, wenn ihn jemand im Portal einschaltet: Tab „Funktionen“ → Nordpol → Schalter, dann der
> angebotene Neustart. Eine Dimension lässt sich nicht rückstandslos wieder aus einer Welt nehmen.
> **Abhängigkeiten:** Das Verhaltenspack braucht sein Grafik-Pack (fest, `manifest.json`). Auf kein anderes Pack
> baut es auf, und keines baut auf ihm auf.
> **Beim Ausschalten verschwinden alle Rentiere** (auch gezähmte und gesattelte), alle Elfen und Polarfüchse, alle Rentiersättel und
> Schneekugeln – ohne das Pack kennt Minecraft sie nicht mehr. Das Land selbst und alles dort Gebaute bleibt in der
> Welt liegen, ist aber nicht mehr erreichbar. Wer beim Ausschalten am Nordpol steht, den setzt Minecraft beim
> nächsten Betreten in die Oberwelt.

## Was

Die dritte eigene Dimension: das Dorf des Weihnachtsmanns in einem Kessel aus Eisbergen. Über dem Dorf stand eine
Kuppel aus Regenbogenglas. Sie ist zerbrochen, und seitdem tobt ein Schneesturm. Die Spieler sollen das Dorf wieder
in Gang bringen, bis der Stern auf dem großen Baum sitzt und die Kuppel sich neu aufbaut.

Gebaut wird in Stufen:

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | Rentier und Rentiersattel: zähmen, satteln, fliegen | fertig (0.1.x) |
| 2 | die Dimension: Land, Dorf, großer Baum, Kuppelreste, Stall, Elfen, Tiere, Sturm, Schneekugel, Zurücksetzen im Portal | **diese Version** |
| 3 | die Geschichte: Aufgaben der Elfen, Rentiere in den Stall bringen (dafür gibt es den Sattel), Stern und Lichter am Baum, die Kuppel baut sich neu auf, Erfolge, die Hose als Belohnung | offen |

### Hinkommen: die Schneekugel

An der Werkbank: oben und an den Seiten fünf Glas, in die Mitte ein Schneeball, unten drei Fichtenbretter. Das
Rezept erscheint im Rezeptbuch, sobald man einen Schneeball besitzt. Die Kugel in die Hand nehmen und benutzen – man steht am Pol. Noch
einmal benutzen bringt einen dorthin zurück, wo man aufgebrochen ist (auch in den Nether oder eine andere eigene
Dimension). Die Kugel verbraucht sich nicht.

Wer das erste Mal nach dem Einschalten den Server betritt, bekommt einen Hinweis mit dem Rezept.

| Befehl | Wirkung |
|---|---|
| `/nordpol kugel` | zeigt das Rezept und wie die Kugel benutzt wird |
| `/nordpol heim` | zurück an den Ort, von dem man aufgebrochen ist (falls die Kugel verloren ging) |
| `/nordpol info` | wo man gerade ist, ob der Sturm tobt, Baufortschritt |
| `/nordpol` | für Operatoren: direkt hin, ohne Kugel |

### Das Land

Ein runder Kessel von 480 Blöcken Durchmesser, ringsum Eisberge, über die niemand zu Fuß kommt. Wer dahinter in die
Leere fällt, steht wieder dort, wo er zuletzt festen Boden hatte.

| Ort | Was dort ist |
|---|---|
| **Der Pol** | Ankunft: der rot-weiß geringelte Pfahl mit goldener Kugel, südlich vor dem Dorf |
| **Weihnachtsdorf** | Werkstatt, Postamt, Backstube und acht Elfenhäuser um den Dorfplatz; Schneemänner, Laternen |
| **Großer Baum** | 46 Blöcke hoch, mitten im Dorf, fünf Ringe mit Lichtern – dunkel, solange der Sturm tobt |
| **Regenbogenkuppel** | überspannt das ganze Dorf (108 Blöcke breit). Am Anfang stehen nur Reste am Boden und einzelne Rippen; Scherben liegen im Schnee |
| **Rentierstall** | östlich des Dorfs, mit acht Boxen, Koppel und einer Startbahn für die ersten Flüge |
| **Zugefrorener See** | im Westen; hier leben die Eisbären |
| **Kristallhöhle** | im Nordwesten, blaues Eis und Amethyst |
| **Sternengipfel** | der Berg im Norden, 64 Blöcke über dem Dorf, zu steil zum Hinaufsteigen – ein Ziel für Rentierreiter |
| **Tannenwald** | zwischen den Orten, mit Zuckerstangen im Schnee |

Betritt man einen Ort, erscheint sein Name kurz als Titel.

### Der Sturm

Solange die Kuppel zerbrochen ist, sieht man am Nordpol nur etwa 30 Blöcke weit, und um jeden Spieler wirbeln
Schneeflocken (nicht in der Kristallhöhle). Das ist Dunst je Spieler, keine Wetteränderung: In den anderen Welten ändert sich nichts. Feinde
gibt es am Nordpol nicht.

### Elfen

Sechs Elfen stehen an festen Plätzen und sagen einen Satz, wenn man sie anspricht: Oberelf Flocke am großen Baum,
Werkmeister Span in der Werkstatt, Postelfe Siegel im Postamt, Bäckerin Zimt in der Backstube, Stallmeister Huf am
Stall und Elfe Glöckchen am Dorfplatz. Sie sind unverwundbar und laufen nicht davon. Fehlt einer, steht er nach
wenigen Sekunden wieder an seinem Platz. Aufgaben vergeben sie in Stufe 3.

### Tiere

Ein Script füllt die Umgebung der Spieler in Maßen auf (höchstens acht Tiere in der Nähe eines Spielers, 28
insgesamt) und räumt wilde Tiere fern von allen Spielern wieder ab. Gezähmte Rentiere zählen nicht dazu und bleiben.

| Tier | Wo |
|---|---|
| **Rentier** (eigenes Wesen) | im Wald und auf den freien Flächen |
| **Schneehase** | überall außerhalb des Dorfs |
| **Polarfuchs** (eigenes Wesen) | freie Flächen und am See |
| **Eisbär** | nur am See |

Hase und Eisbär sind die Tiere des Spiels; der Hase bekommt sein weißes Fell vom Script. Der Polarfuchs
(`mcfs:polarfuchs`) ist der Fuchs des Spiels unter eigenem Namen, mit festem weißem Fell: In einer eigenen
Dimension erkennt das Spiel keine Schneedecke und würde jeden Fuchs rot machen. Er verhält sich in allem wie ein
Fuchs (`runtime_identifier`).

### Rentiere

| | |
|---|---|
| **Wild** | kommt zu Karotten (auch goldenen), läuft bei Schlägen davon |
| **Zähmen** | mit Karotten füttern; im Schnitt klappt jeder dritte Versuch. Ein zahmes Rentier bleibt für immer |
| **Satteln** | Rentiersattel in der Hand, das zahme Rentier benutzen. Eine Schere nimmt den Sattel wieder ab |
| **Reiten und Fliegen** | nur mit Sattel. Sobald jemand aufsitzt, fliegt das Rentier: Es bewegt sich dorthin, wohin der Reiter schaut, die Sprungtaste lässt es steigen, ohne Eingabe schwebt es. Schleichen steigt ab |
| **Absteigen in der Luft** | der Reiter schwebt langsam zu Boden (12 Sekunden „Sanfter Fall“), das Rentier sinkt ohne Schaden hinterher |
| **Rotnase** | etwa jedes zwölfte Rentier: leuchtende rote Nase, fliegt ein Viertel schneller |

Ein gezähmtes Rentier lässt sich an der Leine oder im Flug nicht in eine andere Welt mitnehmen; die Schneekugel
trägt nur den Spieler. **Den Rentiersattel gibt es in dieser Stufe nur im Kreativ-Inventar, per
`give <spieler> mcfs:rentiersattel` oder als Spende im Portal.** Mit Stufe 3 verdient man ihn sich beim
Stallmeister.

## Warum

Zu Weihnachten eine Welt, in der nichts kämpft: ansehen, Tiere zähmen, fliegen. Die Stufen halten jede Änderung
klein genug, um sie im Spiel anzusehen, bevor die nächste darauf baut.

## Wie es funktioniert

**Dimension.** `dimensions/nordpol.json` legt `mcfs:nordpol` als leere Welt an (Generator „void“), mit eigenem Biom
(`mcfs:nordpol`: kalt, Schnee) und eigenem Dunst im Grafik-Pack. Alles Sichtbare setzt das Script.

**Bauplan.** `scripts/plan.js` beschreibt das Land ohne Bezug zum Spiel: Höhen, Orte, Häuser, Baum, Kuppel. Es
zerlegt die Welt in 60 Regionen von 64 × 64 Blöcken und liefert je Region eine Liste von Quadern (zusammen rund
107.000). Weil der Plan ohne Spiel läuft, prüfen ihn Tests (`node --test`), und `tools/nordpol_preview.mjs` zeichnet
ihn als Bilder. Der Plan kennt zwei Zustände, die Stufe 3 schalten wird: wie viele Ringe des Baums leuchten und ob
die Kuppel ganz ist.

**Aufbau.** Beim ersten Start mit eingeschaltetem Pack setzt `scripts/main.js` die Regionen von innen nach außen,
jede über einen kurzzeitig geladenen Bereich. Nach den ersten zwölf Regionen (Dorf und Umgebung, wenige Sekunden)
darf man hin; der Rest folgt im Hintergrund. Auf einem Testserver dauerte der ganze Aufbau 25 Sekunden; ein
schwacher Server (2 Kerne) braucht ein Mehrfaches. Der Fortschritt steht in der Welt, ein Neustart mitten im
Aufbau setzt dort fort. Ändert eine neue Version den Bauplan, wird das Land beim nächsten Start geleert und neu
gesetzt – dafür gibt es die Sicherung unten.

**Laufende Arbeit.** Klein gehalten: Dunst und Flocken je Spieler am Nordpol, alle fünf Sekunden ein Blick auf die
sechs Elfen, alle zehn Sekunden auf die Tiere – und nur, wenn jemand am Nordpol ist. Nichts bewegt Blöcke.

**Rentier.** Alles Daten, kein Script rechnet mit. Das Rentier hat zu jeder Zeit genau eine von drei Gruppen:
`mcfs:ground` (Schwerkraft, läuft) oder `mcfs:fly` bzw. `mcfs:fly_fast` (keine Schwerkraft; gesteuert wie der Happy
Ghast des Spiels mit `minecraft:free_camera_controlled` und `minecraft:vertical_movement_action`). Das Aufsitzen
schaltet auf Fliegen, das Absteigen zurück. Ein Sensor schaltet zusätzlich zurück, wenn ein fliegendes Rentier
keinen Reiter mehr hat. Ob es gesattelt ist, steht in der Eigenschaft `mcfs:saddled`; das Grafik-Pack zeigt danach
Sattel und Halsband. Kein Modell hat zwei Flächen in einer Ebene ([Kein Flackern](31-z-fighting.md)).

## Von vorn beginnen

Solange die Funktion läuft, haben Admins im Portal im Tab **„Welt“** die Karte „Nordpol zurücksetzen“ mit zwei
Schaltern und dem Knopf „Ausführen“ (erst nach einer Rückfrage):

| Schalter | Wirkung | Dauer |
|---|---|---|
| **Geschichte neu starten** | Sturm, zerbrochene Kuppel, dunkler Baum – der Zustand des Anfangs. Land und Gebautes bleiben | Sekunden |
| **Nordpol neu aufbauen** | Das ganze Land wird geleert und neu gesetzt; was Spieler dort gebaut oder in Truhen gelegt haben, ist weg. Wer dort ist, wird zurückgeholt | wenige Minuten; betreten nach Sekunden |

Schneekugeln, Rentiersättel und Tiere bleiben. Das Portal schickt nur einen von drei festen Befehlen
(`scriptevent mcfs:nordpol reset story|world|all`, `POST /api/nordpol/reset`), prüft vorher, dass die Funktion
läuft und die Konsole erreichbar ist, und schreibt den Vorgang ins Protokoll (`NORDPOL_RESET`).

Auf der Startseite stellt das Portal den Nordpol mit einer Karte vor, sobald er läuft (im Wechsel mit den anderen
eigenen Welten).

## Welche Dateien

| Datei | Inhalt |
|---|---|
| `mcportal/tools/make_nordpol.py` | erzeugt Wesen (Rentier, Elf, Polarfuchs – dieser als Kopie des Fuchses aus Mojangs `bedrock-samples`, nach einem Minecraft-Update mit geändertem Fuchs neu erzeugen), Gegenstände (Rentiersattel, Schneekugel), Rezept, Dimension, Biom, Dunst, Modelle, Texturen, Namen; hier stehen Fluggeschwindigkeit, Steigrate und der Anteil der Rotnasen |
| `mcportal_nordpol/scripts/core.js` | Blöcke, Puffer einer Region, Zusammenfassen zu Quadern |
| `mcportal_nordpol/scripts/plan.js` | der Bauplan: Orte, Höhen, Häuser, Baum, Kuppel, Plätze der Elfen, Zonen der Tiere |
| `mcportal_nordpol/scripts/main.js` | Aufbau, Reise, Schneekugel, `/nordpol`, Sturm, Elfen, Tiere, Zurücksetzen, Startzeile `[mcportal-nordpol]` |
| `mcportal_nordpol/tests/plan.test.mjs` | Tests des Bauplans (`node --test`) |
| `mcportal_nordpol/dimensions/`, `biomes/`, `entities/`, `items/`, `recipes/`, `loot_tables/` | Daten des Verhaltenspacks |
| `mcportal_nordpol_rp/` | Modelle, Texturen, Bewegungen, Biom-Farben, Dunst (`mcfs:nordpol`, `mcfs:nordpol_sturm`), Namen (de, en) |
| `mcportal/tools/nordpol_preview.mjs`, `nordpol_card.mjs` | zeichnen Land und Dorf aus dem Bauplan; das zweite das Bild der Karte im Portal (`app/web/nordpol-dorf.png`) |
| `mcportal/app/` | `adapters/bedrock/commands.py` (`nordpol_reset`), Adapter, `main.py` (`/api/nordpol/reset`), `web/index.html`, `web/packs.js`, `web/worlds.js` |
| `mcportal/provision/packs.list` | beide Packs mit `off` |

## Geprüft

- Bauplan: sieben Tests (Boden am Ankunftsort, Plätze der Elfen, Bergwand, Kuppel in beiden Zuständen, Zonen der
  Tiere, Größe der Regionen). Portal: Tests der drei Befehle, der Karte auf der Startseite und der Pack-Liste.
- `python -I tools/check_zfight.py` findet in den Modellen keine Flächen in einer Ebene.
- Auf einem Testserver: Das Pack startet ohne Fehler, die Dimension entsteht mit dem Biom `mcfs:nordpol`, alle 60
  Regionen werden gesetzt, kein Block des Plans ist dem Server unbekannt.
- Rentier (Stufe 1) im Spiel: mit und ohne Sattel sichtbar; Aufsitzen, Steigen (rund 5 Blöcke je Sekunde), Flug in
  Blickrichtung (rund 10 Blöcke je Sekunde), Schweben; Absteigen in 20 Blöcken Höhe ohne Schaden.
- Im Spiel angesehen (0.2.0, mittags): Ankunft am Pol, Dorf mit Baum und Kuppelresten, Oberelf Flocke an seinem
  Platz, Titel der Orte, Stall mit Startbahn, See, Kristallhöhle, Blick vom Sternengipfel; Rentiere im Wald,
  Schneehasen, ein Eisbär am See. Dabei aufgefallen und in 0.2.1 geändert: Füchse waren rot (jetzt eigener
  Polarfuchs), der Sturm-Dunst war mittags fast weiß (jetzt dunkler), Flocken fielen auch in der Höhle.
- 0.2.1 im Spiel angesehen: Der Sturm ist mittags graublau, Baum und Kuppelreste stehen als Schemen darin; der
  Polarfuchs ist weiß. **Nicht geprüft:** die Schneekugel
  und das Ansprechen der Elfen (brauchen einen Rechtsklick), Zähmen, Satteln und Absatteln per Rechtsklick, die
  Rotnase im Spiel, ein Neustart mitten im Flug, das Zurücksetzen über das Portal auf einem laufenden Server.

## Installation

Neue Server bekommen beide Packs über die Ein-Zeilen-Installation, ausgeschaltet. Eingeschaltet wird im Portal:
Tab „Funktionen“ → Nordpol → Schalter → Neustart. Auf einem laufenden Server, der die Packs noch nicht hat:

```bash
sudo NO_RESTART=1 bash ~/mcportal-src/deploy/world-pack.sh mcportal_nordpol_rp apply
sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_nordpol apply
```

Kein Systempaket, keine Spielregel, kein `server.properties`-Wert, kein Rechte-Schritt.

## Sicherung

**Vor dem ersten Einschalten die ganze Welt sichern** – eine Dimension lässt sich nicht wieder herausnehmen. Bei
gestopptem Server:

```bash
sudo tar -C /opt/minecraft/bedrock -czf /opt/minecraft/mcportal-backups/vor-nordpol_$(date +%F).tar.gz worlds
```

`world-pack.sh` sichert außerdem vor jeder Änderung die Pack-Listen der Welt nach
`mcportal-backups/<Zeit>_pre_…/`.

## Rückweg

Im Portal die Funktion „Nordpol“ ausschalten (Neustart): Rentiere, Elfen, Sättel und Schneekugeln verschwinden,
das Land bleibt unerreichbar in der Welt liegen. Von Hand: erst
`sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_nordpol rollback`, dann `… mcportal_nordpol_rp rollback`.
Ganz ohne Spuren geht es nur mit der Sicherung von vor dem ersten Einschalten.
