# Nordpol (Änderung M33)

Stand: 2026-12-06 · Packs `mcportal_nordpol` 0.3.4 (Verhalten) + `mcportal_nordpol_rp` 0.3.4 (Grafik) · Funktion
„Nordpol“ im Tab „Funktionen“ · **dritte Stufe: die Geschichte mit Aufgaben, Stern, Kuppel, Rentiersattel und Hose**

> **Installiert, aber ausgeschaltet.** Wie jede eigene Dimension kommt der Nordpol mit der Installation auf den
> Server, läuft aber erst, wenn ihn jemand im Portal einschaltet: Tab „Funktionen“ → Nordpol → Schalter, dann der
> angebotene Neustart. Eine Dimension lässt sich nicht rückstandslos wieder aus einer Welt nehmen.
> **Abhängigkeiten:** Das Verhaltenspack braucht sein Grafik-Pack (fest, `manifest.json`). Seine zwölf Erfolge
> meldet es lose beim Erfolgs-Pack an (`mcportal_achievements` ab 1.5.0, Nachrichten `mcfs:ach_ext` /
> `mcfs:ach_hello`): Ohne das Erfolgs-Pack läuft alles, nur werden keine Erfolge angezeigt – gezählt wird trotzdem
> und nachgereicht, sobald es läuft. Kein Pack baut auf dem Nordpol auf.
> **Beim Ausschalten verschwinden alle Rentiere** (auch gezähmte und gesattelte), alle Elfen und Polarfüchse, alle Fundstücke, der Weihnachtsmann, alle Rentiersättel,
> Weihnachtsmannhosen und Schneekugeln – ohne das Pack kennt Minecraft sie nicht mehr. Das Land selbst und alles dort Gebaute bleibt in der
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
| 2 | die Dimension: Land, Dorf, großer Baum, Kuppelreste, Stall, Elfen, Tiere, Sturm, Schneekugel, Zurücksetzen im Portal | fertig (0.2.x) |
| 3 | die Geschichte: fünf Aufgaben, Lichterringe am Baum, Rentiersattel, Stern, die Kuppel baut sich neu auf, Weihnachtsmann, Hose, Erfolge | **diese Version** |
| später | eine Schlittenfahrt, bei der man Geschenke austrägt | offen |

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

### Die Geschichte

Die Geschichte gehört allen gemeinsam: Was einer schafft, zählt für den ganzen Server. Fünf Aufgaben, in
beliebiger Reihenfolge; jede erledigte lässt einen weiteren der fünf Lichterringe am großen Baum leuchten. Oberelf
Flocke sagt jederzeit, was noch fehlt.

| Aufgabe | Was zu tun ist |
|---|---|
| **Verlorene Post** | Acht Wunschzettel liegen rund um das Dorf im Schnee (ein Umschlag mit rot-grünem Rand, der in Handhöhe schwebt und sich dreht). Hingehen genügt |
| **Die Werkstatt läuft wieder** | Werkmeister Span braucht 16 Baumstämme (jede Sorte), 8 Wolle (jede Farbe) und 8 Kohle oder Holzkohle. Mit den Sachen im Inventar ansprechen; er nimmt, was noch fehlt, auch in mehreren Gängen und von mehreren Spielern |
| **Plätzchenzeit** | Bäckerin Zimt braucht Gebäck im Wert von 16 Keksen: ein Keks zählt 1, ein Brot 2, ein Kürbiskuchen 4, ein Kuchen 8 |
| **Geschenke bergen** | Zehn Pakete liegen am zugefrorenen See und in der Kristallhöhle. Hingehen genügt |
| **Der Stall ist voll** | Acht gezähmte Rentiere zum Rentierstall bringen (an der Leine oder mit einer Karotte in der Hand). Jedes zählt einmal, sobald es in Stall oder Koppel steht; sie müssen nicht gleichzeitig dort sein |

Ist der Stall voll, gibt Stallmeister Huf jedem Spieler, der bei ihm vorbeikommt, einmal einen **Rentiersattel**.

Leuchten alle fünf Ringe, liegt auf dem **Sternengipfel** der Stern des Baums. Dorthin kommt nur, wer auf einem
gesattelten Rentier fliegt. Wer zum Stern hingeht, birgt ihn; danach muss jemand zur **Spitze des großen Baums**
fliegen (wer, ist gleich). Dort setzt sich der Stern auf den Baum, die Regenbogenkuppel baut sich über dem Dorf neu
auf, die Scherben im Dorf verschwinden, und der Sturm endet. Oben in der Kuppel bleibt eine Öffnung von zwölf Blöcken, durch die Rentierreiter hinein
und hinaus fliegen; zu Fuß geht es durch das Tor zum Pol.

Am Baum steht von da an der **Weihnachtsmann**. Jeder Spieler, der zu ihm kommt, bekommt einmal die
**Weihnachtsmannhose**.

### Die Weihnachtsmannhose

Ein Rüstungsteil für die Beine (Schutz 3, verzauberbar), rot mit schwarzem Gürtel und Pelzsaum. Zwei Wirkungen,
in allen Welten:

- **Schnell auf Schnee und Eis:** Wer sie trägt und auf Schnee, Pulverschnee, Eis, Packeis oder Blaueis steht,
  läuft mit Tempo II.
- **Tiefe Taschen:** An jedem Spieltag steckt einmal eine Kleinigkeit in der Tasche – meist Kekse, Beeren,
  Schneebälle, Ofenkartoffeln oder Karotten, selten goldene Karotten, ein Smaragd oder ein Diamant.

**Nicht gebaut:** Schutz vor dem Einsinken und Erfrieren in Pulverschnee. Das Einsinken verhindern im Spiel
nur Lederstiefel; gegen das Erfrieren wäre ein Umweg per Script denkbar (Resistenz, solange man im Pulverschnee
steckt), er würde dort aber auch vor Monstern schützen und ist bewusst nicht gebaut. Lederstiefel dazu tragen hilft
wie gewohnt.

Die Hose und der Rentiersattel sind an niemanden gebunden: Man kann sie weitergeben.

**Verloren?** Wer Sattel oder Hose schon einmal bekommen hat und keine mehr besitzt, bekommt Ersatz, frühestens
einen Spieltag nach dem letzten Geschenk: den Sattel bei Stallmeister Huf, die Hose beim Weihnachtsmann – und
solange der nicht da ist (nach einem Zurücksetzen der Geschichte), bei Oberelf Flocke. Hingehen genügt. Als
„besitzt“ zählt: im Inventar, angezogen oder in der Zweithand; beim Sattel außerdem ein gesatteltes Rentier im
Umkreis von 48 Blöcken. Was in einer Truhe liegt, sieht das Script nicht – so lässt sich höchstens ein
zusätzliches Stück je Spieltag holen. Das erste Geschenk gibt es nur einmal, auch nach einem Zurücksetzen.

### Erfolge

Zwölf Erfolge mit sechzehn Stufen im Bereich „Nordpol“, sechs davon mit Titel. Sie gehören diesem Pack; das
Erfolgs-Pack zeigt sie an, wenn es läuft ([Erfolge](05-erfolge.md)).

| Erfolg | Wofür | Titel |
|---|---|---|
| Am Nordpol | den Nordpol betreten | |
| Elfenfreund | mit allen sechs Elfen gesprochen | Elfenfreund |
| Post für den Weihnachtsmann · Eilzusteller | 1 · 4 Wunschzettel gefunden | Eilzusteller |
| Schön verpackt · Geschenkejäger | 1 · 5 Geschenke geborgen | Geschenkejäger |
| Fleißiger Wichtel | der Werkstatt oder der Backstube etwas gebracht | |
| Rentierfreund · Rentierflüsterer | 1 · 4 Rentiere gezähmt | Rentierflüsterer |
| Der Stall ist voll | am Nordpol gewesen, als das achte Rentier ankam | |
| Erster Flug | auf einem gesattelten Rentier abgehoben | |
| Über allen Gipfeln | auf dem Sternengipfel gestanden | |
| Sternträger | den Stern geborgen | Sternträger |
| Frohe Weihnachten | am Nordpol gewesen, als der Stern aufgesetzt wurde | Weihnachtsretter |
| Tiefe Taschen · Immer etwas dabei | 1 · 12 Geschenke in der Hose gefunden | |

### Der Sturm

Solange die Kuppel zerbrochen ist, sieht man am Nordpol nur etwa 30 Blöcke weit, und um jeden Spieler wirbeln
Schneeflocken (nicht in der Kristallhöhle). Das ist Dunst je Spieler, keine Wetteränderung: In den anderen Welten ändert sich nichts. Feinde
gibt es am Nordpol nicht.

### Elfen

Sechs Elfen stehen an festen Plätzen und sagen einen Satz, wenn man sie anspricht: Oberelf Flocke am großen Baum,
Werkmeister Span in der Werkstatt, Postelfe Siegel im Postamt, Bäckerin Zimt in der Backstube, Stallmeister Huf am
Stall und Elfe Glöckchen am Dorfplatz. Sie sind unverwundbar und laufen nicht davon. Fehlt einer, steht er nach
wenigen Sekunden wieder an seinem Platz. Was sie sagen, richtet sich nach dem Stand der Geschichte; Span und Zimt
nehmen beim Ansprechen, was sie brauchen.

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
trägt nur den Spieler. Den Rentiersattel verdient man sich beim Stallmeister (siehe „Die Geschichte“); Admins
können ihn außerdem im Portal spenden oder per `give <spieler> mcfs:rentiersattel` vergeben.

## Warum

Zu Weihnachten eine Welt, in der nichts kämpft: ansehen, Tiere zähmen, fliegen. Die Stufen halten jede Änderung
klein genug, um sie im Spiel anzusehen, bevor die nächste darauf baut.

## Wie es funktioniert

**Dimension.** `dimensions/nordpol.json` legt `mcfs:nordpol` als leere Welt an (Generator „void“), mit eigenem Biom
(`mcfs:nordpol`: kalt, Schnee) und eigenem Dunst im Grafik-Pack. Alles Sichtbare setzt das Script.

**Bauplan.** `scripts/plan.js` beschreibt das Land ohne Bezug zum Spiel: Höhen, Orte, Häuser, Baum, Kuppel. Es
zerlegt die Welt in 60 Regionen von 64 × 64 Blöcken und liefert je Region eine Liste von Quadern (zusammen rund
107.000). Weil der Plan ohne Spiel läuft, prüfen ihn Tests (`node --test`), und `tools/nordpol_preview.mjs` zeichnet
ihn als Bilder. Der Plan kennt drei Zustände, die die Geschichte schaltet: wie viele Ringe des Baums leuchten, ob
der Stern auf dem Baum sitzt und ob die Kuppel ganz ist.

**Geschichte.** `scripts/tasks.js` enthält die Regeln ohne Bezug zum Spiel (was zählt, was die Elfen sagen, die
Erfolge, der Inhalt der Taschen) und ist mit Tests abgedeckt; `scripts/quest.js` spielt sie. Der Stand steht in
der Welt (`np:story`), Zähler und einmalige Geschenke stehen beim Spieler. Ändert die Geschichte das Aussehen,
setzt das Script nur die Blöcke, die sich unterscheiden: ein Lichterring sind 4 bis 52 Quader (eine Sekunde auf
einem Testserver), die Kuppel rund 6.200 (gut eine Sekunde). Fundstücke und der Weihnachtsmann sind Wesen, die das Script in
der Nähe von Spielern hinstellt und wieder wegnimmt.

**Aufbau.** Beim ersten Start mit eingeschaltetem Pack setzt `scripts/main.js` die Regionen von innen nach außen,
jede über einen kurzzeitig geladenen Bereich. Nach den ersten zwölf Regionen (Dorf und Umgebung, wenige Sekunden)
darf man hin; der Rest folgt im Hintergrund. Auf einem Testserver dauerte der ganze Aufbau 25 Sekunden; ein
schwacher Server (2 Kerne) braucht ein Mehrfaches. Der Fortschritt steht in der Welt, ein Neustart mitten im
Aufbau setzt dort fort. Ändert eine neue Version den Bauplan, wird das Land beim nächsten Start geleert und neu
gesetzt – dafür gibt es die Sicherung unten.

**Laufende Arbeit.** Klein gehalten: Dunst und Flocken je Spieler am Nordpol, einmal je Sekunde ein Blick auf
Fundstücke in zwei Blöcken Umkreis, alle fünf Sekunden auf Elfen, Fundstücke und Stall, alle zehn Sekunden auf die
Tiere – und nur, wenn jemand am Nordpol ist. Für alle Spieler in allen Welten: einmal je Sekunde ein Blick, ob
jemand die Hose trägt. Nichts bewegt Blöcke dauerhaft.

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
| **Geschichte neu starten** | Sturm, zerbrochene Kuppel, dunkler Baum ohne Stern, alle fünf Aufgaben offen, Wunschzettel und Geschenke liegen wieder im Schnee, der Weihnachtsmann geht. Land und Gebautes bleiben | Sekunden |
| **Nordpol neu aufbauen** | Das ganze Land wird geleert und neu gesetzt; was Spieler dort gebaut oder in Truhen gelegt haben, ist weg. Wer dort ist, wird zurückgeholt | wenige Minuten; betreten nach Sekunden |

Schneekugeln, Rentiersättel, Hosen, Erfolge und Tiere bleiben; wer Sattel oder Hose schon hatte, bekommt bei
Verlust weiter Ersatz. Das Portal schickt nur einen von drei festen Befehlen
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
| `mcportal_nordpol/scripts/tasks.js`, `quest.js` | die Geschichte: Regeln (ohne Spiel) und ihr Ablauf im Spiel, Erfolge, Hose |
| `mcportal_nordpol/tests/plan.test.mjs`, `tasks.test.mjs` | Tests des Bauplans und der Regeln (`node --test`, jede Datei einzeln angeben) |
| `mcportal/tools/make_nordpol_story.py` | von `make_nordpol.py` aufgerufen: Fundstück (`mcfs:fund`: Wunschzettel, Geschenk, Stern), Weihnachtsmann, Hose mit getragenem Modell |
| `mcportal_nordpol/dimensions/`, `biomes/`, `entities/`, `items/`, `recipes/`, `loot_tables/` | Daten des Verhaltenspacks |
| `mcportal_nordpol_rp/` | Modelle, Texturen, Bewegungen, Biom-Farben, Dunst (`mcfs:nordpol`, `mcfs:nordpol_sturm`), Namen (de, en) |
| `mcportal/tools/nordpol_preview.mjs`, `nordpol_card.mjs` | zeichnen Land und Dorf aus dem Bauplan; das zweite das Bild der Karte im Portal (`app/web/nordpol-dorf.png`) |
| `mcportal/app/` | `adapters/bedrock/commands.py` (`nordpol_reset`), Adapter, `main.py` (`/api/nordpol/reset`), `web/index.html`, `web/packs.js`, `web/worlds.js` |
| `mcportal/provision/packs.list` | beide Packs mit `off` |

## Geprüft

- Bauplan: acht Tests (Boden am Ankunftsort, Plätze der Elfen und der Fundstücke, Bergwand, Kuppel in beiden
  Zuständen, Zonen der Tiere, Größe der Regionen). Regeln der Geschichte: acht Tests (Abgaben, Ringe, Stern,
  alte Spielstände, Sätze der Elfen, Ersatz für Verlorenes, Hose, Erfolge, Wechsel des Aussehens hin und zurück). Portal: Tests der drei Befehle, der Karte auf der Startseite und der Pack-Liste.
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
- 0.3.2 auf einem Testserver, die Schritte der Geschichte über die Konsole ausgelöst und im Spiel angesehen:
  Wunschzettel und Geschenk erscheinen in der Nähe des Spielers und werden beim Hingehen eingesammelt (Meldung,
  Zähler, Erfolg); die fünf Lichterringe leuchten; der Stern liegt auf dem Sockel des Sternengipfels, wird beim
  Hingehen geborgen und setzt sich an der Baumspitze auf den Baum; die Kuppel baut sich auf (rund 6.200 Quader in
  gut einer Sekunde), der Sturm endet, die Scherben im Dorf verschwinden; der Weihnachtsmann steht am Baum und
  gibt die Hose; getragen ist sie rot zu sehen, die Tasche füllt sich, der Erfolg dazu kommt. Ersatz: Huf gibt den
  Sattel, am selben Spieltag keinen zweiten, einen Spieltag später einen neuen. „Geschichte neu starten“ nimmt
  Kuppel, Stern und Ringe in gut einer Sekunde wieder weg.
  **Aufgefallen:** Der Wunschzettel war klein und weiß auf Schnee; seit 0.3.3 ist er größer, hat einen
  rot-grünen Rand und schwebt in Handhöhe (aus vier Blöcken gut zu erkennen, im Wald verdecken ihn die Bäume). Ein versteckter Gegenstand
  wie die Hose lässt sich nicht per `give`, `clear` oder `replaceitem` ansprechen; zum Ansehen gibt es
  `scriptevent mcfs:nordpol story <spieler> wear`.
  **Nicht geprüft:** alles, was einen Rechtsklick braucht (Abgeben bei Span und Zimt, Elfen ansprechen), das Zählen
  echter Rentiere im Stall, der Flug durch die Öffnung der Kuppel, das Tempo der Hose auf Schnee, Ersatz der Hose
  bei Weihnachtsmann und Oberelf, mehrere Spieler zugleich.

## Installation

Neue Server bekommen beide Packs über die Ein-Zeilen-Installation, ausgeschaltet. Eingeschaltet wird im Portal:
Tab „Funktionen“ → Nordpol → Schalter → Neustart. Auf einem laufenden Server, der die Packs noch nicht hat:

```bash
sudo NO_RESTART=1 bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_nordpol_rp apply
sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_nordpol apply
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
`sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_nordpol rollback`, dann `… mcportal_nordpol_rp rollback`.
Ganz ohne Spuren geht es nur mit der Sicherung von vor dem ersten Einschalten.
