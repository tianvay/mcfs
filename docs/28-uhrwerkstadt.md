# Uhrwerkstadt (Änderung M29)

Stand: 2026-12-03 · Packs `mcportal_uhrwerk` 0.9.2 (Verhalten) + `mcportal_uhrwerk_rp` 0.9.2 (Grafik) ·
im Spiel: `/uhrwerk` · **erste Fassung, in Arbeit: läuft seit 3.12.2026 auf der Test-VM, noch nicht auf dem Familienserver**

> **Erst aktivieren:** Auf einem neu installierten Server ist die Uhrwerkstadt **bereits installiert, aber
> ausgeschaltet**. Einschalten: Portal → Tab „Funktionen“ → „Uhrwerkstadt“ → Schalter, dann der angebotene Neustart.
> Erst dann entsteht die Dimension. Sie lässt sich danach nicht mehr rückstandslos aus der Welt nehmen
> ([Installation](15-installation.md), [Funktionen schalten](16-funktionen-schalten.md#zusammenspiel-mit-den-scripts)).
>
> **Abhängigkeiten:** `mcportal_uhrwerk` braucht sein Grafik-Pack `mcportal_uhrwerk_rp` (im Manifest), dort liegen
> die Texturen und Namen der elf eigenen Blöcke und der Dunst der Stadt. Andere Packs braucht es nicht, und kein
> anderes Pack baut darauf auf – auch nicht die Himmelswelt (M27) oder die Grabsteine (M28); die drei haben nichts
> miteinander zu tun. **Einzeln entfernen geht nicht folgenlos:** Ohne das Pack löscht Minecraft die eigenen Blöcke
> der Stadt (Dampf, Messingplatten, Nietenblech, Zifferblätter, Zeiger, Zahnräder aus Messing und Kupfer, Sockel, Uhrteile, Rohrpost-Röhren),
> sobald es die Chunks lädt; alles aus Blöcken des Spiels bleibt stehen. Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

## Was

Eine zweite eigene Dimension `mcfs:uhrwerk`: eine Stadt, die von oben wie ein Zifferblatt aussieht, auf Platten über
einem Meer aus Dampf. Durchmesser rund 1.500 Blöcke (Radius 768).

- In der Mitte der **Große Uhrturm** mit dem Uhrenraum und sechs leeren Sockeln, darum die Altstadt.
- Sechs **Viertel**, wo auf der Uhr 1, 3, 5, 7, 9 und 11 stünden: Wetterwerk, Gießerei, Kanalviertel,
  Glashaus-Garten, Luftschiffhafen, Erfinderviertel. Jedes hat ein Wahrzeichen und den Fundort eines Uhrteils
  (Sturmfeder, Großes Zahnrad, Ankerhemmung, Uhrglas, Zeiger, Pendel).
- Sechs **Alleen** führen wie Zeiger vom Turm in die Viertel, mit Rastplatz auf halbem Weg.
- Eine **Hochbahn**: die Ringbahn durch alle sechs Bahnhöfe und sechs Zeigerbahnen vom Turm hinaus.
- Rund 1.100 Häuser entlang der Straßen, Tür zum Gehweg – weniger dicht als zuerst, dafür jedes mit Eingang,
  Gesims und überstehendem Dach.
- **Zahnräder aus Kupfer:** an den Häusern (Türsturz, Ladenschild, Attika), paarweise in den Höfen und sechs
  Riesenzahnräder (Radius 24, mit kleinem Partner) neben den Brücken. Sie stehen still und ruhen auf Lagerböcken,
  die aus dem Dampf aufragen.
- Die **Gießerei** ist eine große Schmelze: zwei Hochöfen mit Schrägaufzug und Winderhitzern, glühende Gießrinnen
  zur Gießgrube unter einem Kran, drei hohe Schlote, Halden aus Kohle und Erz, dazu kleine rauchende Schlote in den
  Höfen des ganzen Viertels.
- **Jedes Viertel hat eigene Bauten in den Höfen**, je zwei Sorten: Wetterwerk – Windräder und Sturmkugeln;
  Gießerei – Schlote; Kanalviertel – Wasserbecken und Ladekräne mit Fässern; Glashaus-Garten – Bäume und Beete
  mit Glasglocke; Luftschiffhafen – Fesselballons und Windsäcke über Frachtstapeln; Erfinderviertel – Spulentürme
  und kleine Sternwarten.
- **Auch die Häuser gehören zu ihrem Viertel:** Wetterwerk – Windmesser und Blitzfänger auf jedem Dach, viele
  Flachdächer mit Regenmesser; Gießerei – vergitterte Fenster, Kohle an der Tür, jedes Haus raucht, Schlote auf
  den Flachdächern; Kanalviertel – schmale, hohe Häuser mit Treppengiebel und Lastbalken; Glashaus-Garten –
  Gewächshäuser auf den Flachdächern, Ranken an den Ecken; Luftschiffhafen – Ausguck mit Flagge auf dem Dach,
  Fässer an der Tür; Erfinderviertel – Apparat mit Zahnrädern auf dem First, Kupferleitung quer über die Front.
- **Alles ist zu Fuß erreichbar**, ohne Elytra – das prüft ein Test bei jeder Änderung (siehe unten).

**Das Uhrwerktor (seit 0.6.0): der Weg hinein für alle.** Jeder baut sich sein Tor selbst, wie beim Himmelstor:

1. **Uhrwerktor-Rahmen** an der Werkbank: 8 Kupferbarren rundum, 1 Goldbarren in die Mitte – ergibt 4 Steine,
   gebraucht werden 10 (altes Kupfer mit einem Schlüsselloch in jedem Stein).
2. Daraus einen Rahmen um eine freie Öffnung bauen, **2 breit und 3 hoch**, in beliebiger Richtung; die Ecken
   dürfen fehlen.
3. **Aufziehschlüssel** an der Werkbank: Kupferbarren, Goldbarren und eine Uhr (ohne feste Anordnung).
4. Mit dem Schlüssel in der Hand einen Rahmenstein benutzen: Der Schlüssel dreht sich dreimal, eine Glocke
   schlägt, und in der Öffnung steht ein **bewegtes Bild der Stadt in der Abenddämmerung** – Uhrturm mit
   leuchtendem Zifferblatt, rauchende Schlote, ein Luftschiff, und über die Hochbahn fährt ein Zug. Der
   Schlüssel ist danach verbraucht.
5. Zwei Sekunden im Tor stehen bleiben: Es bringt in die Stadt, auf den Platz vor dem Großen Uhrturm.

Hinter dem Ankunftsplatz steht das **Tor nach Hause**, ein Kupferbogen mit einer kleinen Uhr darüber. Es ist
immer offen und bringt jeden dorthin zurück, wo er aufgebrochen ist; wird sein Rahmen abgebaut, wächst er nach.
Auch in der Stadt lässt sich ein eigenes Tor bauen, es führt ebenfalls zurück. Ein offenes Tor tickt leise und
wirft ab und zu einen Funken. Bricht jemand einen Rahmenstein heraus, erlischt das Tor; zum Wiederöffnen braucht
es einen neuen Schlüssel. Beide Rezepte kennt jeder, sobald er einen Kupferbarren in der Hand hatte. Beim ersten
Betreten des Servers nach dem Einschalten bekommt jeder Spieler einmal die Bauanleitung in den Chat, `/uhrwerk tor`
zeigt sie wieder.

**Befehle:** `/uhrwerk tor` zeigt die Bauanleitung, `/uhrwerk heim` bringt jeden zurück an den Ort des
Aufbruchs, `/uhrwerk info` zeigt Viertel und Koordinaten. `/uhrwerk` ohne Zusatz bringt Operatoren direkt in die
Stadt, allen anderen zeigt es die Bauanleitung. Beim Betreten
eines Viertels erscheint sein Name. Wer in den Dampf fällt, steht wieder dort, wo er zuletzt festen Boden hatte.

**Uhrteile und schlafende Viertel (seit 0.5.0).** Die Große Uhr steht, weil ihr sechs Teile fehlen. Solange das
Teil eines Viertels fehlt, **schläft** das Viertel: kein Licht, kalte Feuer – nachts ist es
schwarz, und nur das Uhrteil selbst leuchtet und funkelt an seinem Fundort. Wer das leuchtende Teil benutzt
(Rechtsklick), bekommt es als Gegenstand; oben in der Uhrstube des Turms setzt ein Rechtsklick auf einen leeren
Sockel es ein. Dann **erwacht** das Viertel, für alle sichtbar und hörbar, und das Licht breitet sich vom
Wahrzeichen aus über das Viertel aus (auf der Test-VM 21 bis 23 Sekunden). Der Uhrturm selbst wird mit jedem Teil ein
Stück höher hell; mit dem sechsten leuchtet die Laterne in der Turmspitze, die Glocke schlägt sechsmal.

| Viertel | Uhrteil | schläft | erwacht |
|---|---|---|---|
| Wetterwerk | Sturmfeder | Sturmkugeln dunkel | Licht, Funken an den Sturmkugeln, ab und zu ferner Donner |
| Gießerei | Großes Zahnrad | Öfen und Gießrinnen kalt (Basalt), kein Rauch | Glut und Pilzlicht, Rauch aus allen Schloten, Funkenflug, Knistern |
| Kanalviertel | Ankerhemmung | Kanäle und Becken verschlammt | Wasser in Kanälen und Becken, Spritzer an den Brunnen |
| Glashaus-Garten | Uhrglas | kahle Bäume, nackte Erde | Laub, Blüten und Moos, grünes Glitzern in den Kronen |
| Luftschiffhafen | Zeiger | nur die Ankermasten | die beiden Luftschiffe liegen an, Lichtpunkte an den Windsäcken |
| Erfinderviertel | Pendel | Spulentürme und Apparate dunkel | Licht, Funken an den Spulentürmen, Lampen klicken |

Die Altstadt, die Alleen bis zu den Brücken und der Ring der Hochbahn bleiben immer beleuchtet. Ein Teil geht
nicht verloren: Es bleibt beim Tod im Inventar, lässt sich nicht als Block setzen, und der Fundort gibt es neu
heraus, solange das Viertel schläft. `/uhrwerk info` zeigt, welche Viertel schon wach sind.

**Was noch fehlt** (kommt in späteren Fassungen, die Blöcke dafür sind schon da):
Rohrpost als Schnellreise (je Viertel erst nach dem Einsetzen des
Uhrteils), fahrende Loren und Halt am Bahnhof, Elytra-Sperre bis das Wetterwerk repariert ist, Aufzüge, Innenräume,
Erfolge, Zurücksetzen im Portal.

**Die Wesen der Stadt (seit 0.8.0).** In den eigenen Dimensionen erscheint von selbst nichts; die Stadt hat ihre
eigenen 23 Wesen, jedes mit eigenem Modell und eigener Textur. **Solange ein Viertel schläft, gehen dort Feinde um;
sobald sein Uhrteil im Uhrturm sitzt, verschwinden sie und friedliche Bewohner ziehen ein.** Die Altstadt um den
Uhrturm ist immer friedlich, auf den Brücken zwischen den Vierteln erscheint nichts.

| Gebiet | solange es schläft (feindlich) | sobald es wach ist (friedlich) |
|---|---|---|
| Altstadt | – | Aufziehmaus, Laternenwärter |
| Wetterwerk | Sturmgeist, Blitzkobold | Sturmkrähe, Wetterhahn |
| Gießerei | Schlackenkriecher, Rostgeist | Glutkater, Schmiedegolem |
| Kanalviertel | Schlammschleicher, Rostgeist | Kupferfrosch, Kanalotter |
| Glashaus-Garten | Dornenkriecher, Uhrwerk-Kobold | Messingbiene, Gärtnergolem |
| Luftschiffhafen | Nebelschwinge, Uhrwerk-Kobold | Hafenmöwe, Lastenlama |
| Erfinderviertel | Wilder Funkenkäfer, Uhrwerk-Kobold | Blechkatze, Funkenkäfer |

Aussehen: Modell und Textur entstehen Kasten für Kasten in `tools/make_uhrwerk_models.py` (Kobold mit drehendem
Aufziehschlüssel, Rostgeist als durchgerostete Rüstung, Laternenwärter mit dem Kopf eines Dorfbewohners, Zylinder und Laterne, Schmiedegolem mit
glühender Ofentür …). **Vom Spieltier kommt nur das Verhalten** (laufen, angreifen, fliegen, sich zähmen lassen):

| Wesen | verhält sich wie | Wesen | verhält sich wie |
|---|---|---|---|
| Sturmgeist | Plagegeist | Aufziehmaus | Kaninchen |
| Blitzkobold, Uhrwerk-Kobold | Zombie (schneller, verwandelt sich nie) | Laternenwärter | Fahrender Händler ohne Handel |
| Schlackenkriecher | Magmawürfel | Sturmkrähe, Hafenmöwe | Papagei |
| Rostgeist | Skelett ohne Bogen, schlägt zu | Wetterhahn | Huhn |
| Schlammschleicher | Ertrunkener | Glutkater, Blechkatze | Katze (zähmbar) |
| Dornenkriecher | Spinne | Schmiedegolem | Eisengolem (greift Feinde an) |
| Nebelschwinge | Phantom | Kupferfrosch | Frosch |
| Wilder Funkenkäfer | Endermilbe | Kanalotter | Axolotl (erscheint nur im Wasser) |
| | | Messingbiene | Biene |
| | | Gärtnergolem | Kupfergolem |
| | | Lastenlama | Lama |
| | | Funkenkäfer | Silberfischchen, das nicht angreift |

Kein Wesen brennt am Tag. Feinde lassen Kleinkram der Stadt fallen (Kupferbarren, Eisen- und Goldklumpen, Redstone,
selten eine Uhr). Zahme oder benannte Tiere bleiben, auch wenn sie in ein schlafendes Viertel geraten.

**Wie sie erscheinen – und was es kostet.** Das Pack hat keine Spawn-Regeln (das Spiel kennt weder die Viertel noch
eine feste Obergrenze). Stattdessen sieht ein Script alle zehn Sekunden nach, und nur solange jemand in der Stadt
ist: höchstens 8 Wesen im Umkreis von 48 Blöcken um einen Spieler, höchstens 32 in der ganzen Stadt, neue 18 bis 40
Blöcke entfernt und nie näher als 14 Blöcke an irgendeinem Spieler. Weit weg von allen Spielern entfernt das Spiel
sie von selbst. Wacht ein Viertel auf, verschwinden seine Feinde sofort mit einem Funken. Zum Ausprobieren gibt es
im Kreativ-Inventar für jedes Wesen ein Spawn-Ei.

**Dunst über schlafenden Vierteln (seit 0.9.0).** Wer ein schlafendes Viertel betritt, steht in dichtem Dunst: Die
Sicht reicht nur 38 bis 46 Blöcke, dahinter verschwinden Häuser und Wahrzeichen. Sitzt das Uhrteil im Turm, reißt der
Dunst auf und das Viertel hat die weite Sicht der Altstadt. Auf den Brücken zwischen den Vierteln liegt kein Dunst.
Kosten für den Server: ein Befehl je Spieler beim Wechsel des Gebiets (`fog @s push …`), sonst nichts – gezeichnet
wird beim Spieler.

Die Farbe hängt von der Grafik-Einstellung des Spielers ab:

- **Ohne Lebendige Grafik** hat jedes Viertel seine eigene Dunstfarbe: Wetterwerk blaugrau, Gießerei rußig,
  Kanalviertel grünlich-trüb, Glashaus-Garten fahl, Luftschiffhafen grau, Erfinderviertel violett
  (`scripts/haze.js`; daraus die Dateien `fogs/mcfs_uhrwerk_<viertel>_fog_setting.json`).
- **Mit Lebendiger Grafik** nimmt das Spiel die Dunstfarbe nicht aus der Nebel-Datei, sondern vom Horizont der
  Atmosphäre: Der Dunst ist dann in allen schlafenden Vierteln gleich gefärbt und wechselt mit der Tageszeit
  (mittags stahlgrau, nachmittags sandfarben, nachts fast schwarz). Eine eigene Farbe je Viertel geht dort nicht –
  die Atmosphäre gilt je Biom, und die Stadt ist ein einziges Biom.

**Eigene Atmosphäre (seit 0.9.1).** Der Horizont des Spiels ist mittags weiß; über der Stadt blich das den Himmel aus
und machte dichten Dunst zu einer weißen Wand (so in 0.5.0 und in der ersten Fassung von 0.9.0 gesehen). Die Stadt
bringt deshalb `atmospherics/mcfs_uhrwerk_atmospherics.json` mit (stahlgrauer Horizont am Mittag, dunkleres Blau im
Zenit) und nennt sie in `biomes/uhrwerk.client_biome.json` (`minecraft:atmosphere_identifier`). Das wirkt nur mit
Lebendiger Grafik und nur in dieser Dimension.

## Warum

Die Familie wollte nach der Himmelswelt eine zweite, ganz andere Welt: gebaut statt gewachsen, zum Laufen und
Bahnfahren statt zum Fliegen. Bedrock kann in einer eigenen Dimension kein Gelände erzeugen, deshalb plant ein
Script die Stadt und setzt sie einmal, Region für Region.

## Welche Dateien

Verhaltenspack `mcportal/minecraft-pack/mcportal_uhrwerk/`:

| Datei | Inhalt |
|---|---|
| `dimensions/uhrwerk.json`, `biomes/uhrwerk.biome.json` | die leere Dimension `mcfs:uhrwerk` und ihr Biom |
| `blocks/*.json` | dreizehn eigene Blöcke (erzeugt von `tools/make_uhrwerk.py`), darunter Uhrwerktor-Rahmen (`gate_frame`) und das versteckte Torbild (`gate_sheet`) |
| `items/aufziehschluessel.json`, `recipes/*.json` | der Aufziehschlüssel; Rezepte für Schlüssel und Rahmenstein |
| `scripts/gateplan.js` | die Form eines Tors: Rahmen, Öffnung, Tor zu einem Block finden (ohne Spiel prüfbar) |
| `scripts/core.js` | Maße, Blockliste, Puffer einer Region → Quader, Schienenformen |
| `scripts/gen.js` | der Stadtplan: `planCity(seed)` (in Schritten), `regions(city)`, `regionJob(city, rx, rz)` |
| `scripts/parts.js`, `scripts/landmarks.js` | Platten, Straßen, Brücken, Hochbahn, Bahnhöfe, Häuser; Uhrturm und Wahrzeichen |
| `scripts/main.js` | Aufbau im Hintergrund, Uhrteile, Tore, `/uhrwerk`, Viertel-Namen, Schutz vor dem Sturz in den Dampf |
| `entities/uw_*.json`, `loot_tables/entities/mcfs_uw_foe.json` | die 23 Wesen (erzeugt von `tools/make_uhrwerk_fauna.py` aus Mojangs `bedrock-samples`: Verhalten des Spieltiers, eigene Größe, Familien `mcfs_uw`, `mcfs_uw_foe`/`mcfs_uw_friend`); was Feinde fallen lassen |
| `scripts/haze.js` | welcher Dunst wo liegt, Farbe und Reichweite je Viertel (ohne Spiel prüfbar) |
| `scripts/fauna.js`, `scripts/fauna_game.js` | wer wo lebt und wie viele (ohne Spiel prüfbar); das Bevölkern und Wegräumen im Spiel |
| `tests/gen.test.mjs`, `tests/survey.js` | sechzehn Tests; `survey.js` baut die Stadt im Speicher und läuft sie ab |

Grafik-Pack `mcportal/minecraft-pack/mcportal_uhrwerk_rp/` (für die Wesen: `entity/uw_*.entity.json`, `models/entity/mcfs_uw_*.geo.json`, `textures/entity/mcfs_uw_*.png`, `animations/mcfs_uw_fauna.animation.json`, `render_controllers/mcfs_uw_fauna.render_controllers.json` – alles erzeugt, nichts von Hand): `textures/blocks/mcfs_uw_*.png`, `blocks.json`,
`textures/terrain_texture.json`, `texts/`, `biomes/uhrwerk.client_biome.json` (Himmelsfarbe),
`fogs/mcfs_uhrwerk_fog_setting.json` (warmer Dunst), sechs `fogs/mcfs_uhrwerk_<viertel>_fog_setting.json` (Dunst der schlafenden Viertel), `atmospherics/mcfs_uhrwerk_atmospherics.json` (Himmel und Dunstfarbe mit Lebendiger Grafik); für das Tor `textures/blocks/mcfs_uw_gate_0…5.png` (je Kachel
64 Bilder untereinander), `textures/flipbook_textures.json`, `models/blocks/mcfs_uw_gate_sheet.geo.json`,
`textures/items/mcfs_aufziehschluessel.png`, `textures/item_texture.json`.

Werkzeuge: `mcportal/tools/make_uhrwerk.py` zeichnet die elf Texturen und schreibt die Blockdefinitionen (keine
fremde Grafik); `mcportal/tools/uhrwerk_preview.mjs` malt die Stadt als Bilder, ohne dass ein Server läuft.

Die elf Blöcke: Dampf (`mcfs:steam`, ohne Kollision), Messingplatte, Nietenblech, Zifferblatt (leuchtet schwach),
Uhrzeiger, Zahnrad, Kupferzahnrad und Kupferzahnrad (versetzt) – beide durchsichtig zwischen den Speichen; die
sieben nach dem Dampf stehen im Baumenü und lassen sich abbauen. Leerer Uhrsockel, Uhrteil und
Rohrpost-Röhre gehören zur Spielmechanik: unzerstörbar und nicht im Baumenü (damit auch nicht im Tab „Spenden“).

```bash
python mcportal/tools/make_uhrwerk.py example/uhrwerk_blocks.png example/uhrwerk_tor/torbild.gif   # Texturen, Blöcke, Tor neu schreiben
node mcportal/tools/uhrwerk_preview.mjs example/uhrwerk               # 19 Bilder der Stadt
node --test mcportal/minecraft-pack/mcportal_uhrwerk/tests/gen.test.mjs
```

Der Test „ON FOOT“ läuft vom Startpunkt aus alle rund 2.350 Prüfpunkte ab (jede Haustür, jeder Bahnhof, jeder
Sockel, jeder Fundort, die Piers), einmal mit und einmal ohne die Decks der Hochbahn. **Nach jeder Änderung am
Generator laufen lassen.**

## Aufbau im Spiel

Nach dem Start plant das Script die Stadt (in Node 0,4 s; im Spiel über viele Ticks verteilt, höchstens 12 ms je
Tick) und setzt dann 420 Regionen von je 64 × 64 Blöcken, die dem Turm nächsten zuerst – zusammen rund 4,6 Mio.
Blöcke. Betretbar ist die Stadt, sobald die neun Regionen um den Turm stehen. Der Fortschritt steht in der
Welt-Eigenschaft `uw:built`; nach einem Neustart geht es dort weiter. Gemessen auf der Test-VM am 3.12.2026: Plan in 6 s, betretbar 5 s danach, alle 420 Regionen (609.747 Quader) in
**191 s**, kein unbekannter Block. Auf dem Familien-Laptop (Blöcke setzen etwa 2-mal, Rechnen etwa 3,7-mal langsamer)
ist mit rund 7 bis 12 Minuten zu rechnen – **dort noch nicht gemessen**.

Im Spiel angesehen (VM, 3.12.2026): Uhrturm, Galerie, Alleen, Häuser, das Zahnrad der Gießerei, Straßenlaternen
(hängende Kupferlaternen sitzen richtig) und Rauch aus den Schornsteinen stehen. Aufgefallen: Der Dunst färbt alles
ab etwa 100 Blöcken lachsfarben und der Himmel ist fast weiß – Dunst und Himmelsfarbe müssen nachgestellt werden.


**0.2.x (3.12.2026, nach der ersten Rückmeldung „Häuser müssen viel besser aussehen, der Turm wirkt flach“):**
Häuser in drei Fassaden mit Tiefe – Fachwerk mit vorkragenden Obergeschossen, Steinpfeiler mit Gesimsen, Fensterbänken
und Blumenkästen, Erker über der Tür mit kleinen Balkonen – dazu Glasscheiben statt Glasblöcken, Ecksteine statt
Kupferraster und vier Dachformen (Giebel, Treppengiebel, Traufdach mit Gauben, Flachdach mit Attika). Der Uhrturm hat
einen gestuften Sockel, Strebepfeiler, hohe Fenster in Steinrahmen, einen auskragenden Uhrenraum mit Balkon, zurückgesetzte
Zifferblätter und eine steile Kupferspitze mit Laterne. **Schienen:** In 0.1.0 lagen an einer Stelle Schienen als
Gegenstände herum – sie waren einen Tick vor ihrem Unterbau gesetzt worden. Seitdem setzt `Buf.boxes()` alles, was Halt
braucht (Schienen, Laternen, Scheiben, Zäune), nach den festen Blöcken. Dunst jetzt himmelblau ab 200 Blöcken; direkt
über dem Kopf bleibt der Himmel mittags weiß (offen). `GEN_VERSION` 2: eine Stadt aus 0.1.0 wird geleert und neu gesetzt.

**0.3.0 (3.12.2026, nach der zweiten Rückmeldung „Dächer fehlen, Dach bündig mit der Fassade, Eingang fehlt,
Zahnräder aus Kupfer, lieber weniger und dafür detailreichere Häuser“):** Häuser neu gezeichnet – vier Fassaden
(Fachwerk mit Vorkragung, Pfeiler, Erker, schlicht), jede Decke geschlossen, echte Türen unter einem Zahnrad-Sturz,
Vordach auf Mauerpfosten mit Kupferdach und Kupferlampe (die hängende Laterne an der Tür war in 0.2.1 als Gegenstand
ins Haus gefallen), Ladenschilder, Gesims, und alle Dächer stehen einen Block über (Giebel, Treppengiebel, Traufdach
mit Gauben, Kuppel mit kleiner Uhr, Flachdach mit Attika und Zahnrädern), Kaminzug an der Seitenwand. Die
Grundstücke sind breiter: 1.081 statt 1.555 Häuser. Neu sind zwei Kupferzahnrad-Blöcke, Zahnradpaare in den Höfen
und sechs Riesenzahnräder neben den Brücken (`bigGear` in `landmarks.js`, Orte in `meta.gears`). `GEN_VERSION` 3:
eine ältere Stadt wird geleert und neu gesetzt. Gemessen auf der Test-VM: Plan 7,5 s, Leeren und alle 420 Regionen
(557.854 Quader) in 326 s, kein unbekannter Block.
Im Spiel angesehen (VM): Platz und Uhrturm mit Spitze, die Straße südlich des Platzes (Fassaden, Türen, Vordächer,
Dachüberstand, geschlossene Dächer von oben), zwei der sechs Riesenzahnräder. Offen: Der Himmel ist mittags weiter
weiß. Noch nicht angesehen: ob die Schienenstelle jetzt hält, Bahnhöfe, Schienenformen, Treppenrichtungen, die
Wahrzeichen der Viertel, die Zahnradpaare in den Höfen, die Stadt bei Nacht.

**0.3.1 (3.12.2026, Rückmeldung „das Zahnrad sollte nicht frei in der Luft schweben; die Gießerei braucht mehr
den Look einer riesigen industriellen Schmelze“):** Jedes Riesenzahnrad steht auf zwei A-förmigen Lagerböcken
(`gearStand` in `landmarks.js`, vom Dampf bis zur Nabe, Achse durch beide). Das Wahrzeichen der Gießerei ist neu
(`foundry`): Hochöfen mit Glut hinter Gittern, Schrägaufzüge, Winderhitzer, Gasleitung zu den Schloten, Gießrinnen
und Gießgrube aus Pilzlicht (leuchtet, tut nicht weh, brennt nichts an – kein Lava), Kran mit Gießpfanne, Halden;
das Große Zahnrad steht auf einem Bock in der Mitte. In den Höfen des Viertels stehen Schlote (`smokestack`,
Lagerfeuer auf Heuballen für hohen Rauch) statt der Hälfte der Tanks. Sechs Blöcke des Spiels kamen dazu (Magma,
Pilzlicht, Heuballen, Kohle-, Roheisen-, Rohkupferblock). `GEN_VERSION` 4.

**0.3.2 (3.12.2026, Rückmeldung „die anderen Gebiete brauchen mehr Varianz, sie sollten mehr in die Richtung
gehen, wie sie heißen“):** `yardProp` in `landmarks.js` setzt in die Höfe von fünf Vierteln, was der Name
verspricht (Liste oben); die Gießerei behält ihre Schlote. In den Vierteln wird fünfmal so oft nach einem freien
Hof gesucht wie bisher: 40 bis 113 solcher Bauten je Viertel statt einer Handvoll Kupfertanks (Zahlen in
`meta.yards`). Ein Block des Spiels kam dazu (Fass). `GEN_VERSION` 5.

**0.4.0 (3.12.2026, „Ja, Häuser je Viertel“):** Jedes Haus kennt sein Viertel (`lot.q`, 0 = Altstadt). `house()`
in `parts.js` wählt danach die Dachform (Kanal: Treppengiebel oder Giebel; Garten, Gießerei, Wetterwerk: mehr
Flachdächer) und setzt am Ende die Eigenheiten des Viertels (Liste oben). Im Kanalviertel sind die Häuser schmaler
(halbe Breite 3, selten 4) und 3 bis 5 Stockwerke hoch. Die Altstadt bleibt, wie sie war. 1.095 Häuser.
`GEN_VERSION` 6.

**0.5.0 (3.12.2026, Uhrteile und schlafende Viertel):** Der Generator malt die Stadt wie bisher wach; danach
dunkelt `sleepPass` in `gen.js` ab, was im Umkreis von 184 Blöcken um ein Viertel ohne Uhrteil liegt (Kupferlampe →
dunkle Redstone-Lampe, Laternen weg, Seelaterne → getöntes Glas, Lagerfeuer gelöscht, Magma und Pilzlicht → Basalt;
Garten: Laub weg, Moos → Erde; Kanal: Wasser → Schlamm), und im Uhrturm alles Licht oberhalb der Höhe, die der
Zahl der Teile entspricht. Luftschiffe und die Sockel im Turm hängen direkt am Zustand. Der Zustand steht in der
Welt-Eigenschaft `uw:parts` (Bit je Viertel). Beim Einsetzen rechnet `diffJob` für die rund 50 betroffenen Regionen
nur den **Unterschied** zwischen vorher und nachher aus (1.000 bis 8.000 Quader, etwa 0,3 s Rechenzeit auf dem
Entwicklungsrechner, in Scheiben über die Ticks verteilt) und setzt nur ihn – was Spieler gebaut haben, bleibt
stehen. Ein Block kam dafür dazu, der im Unterschied „Luft setzen“ bedeutet. Eine ausgeschaltete Kupferlampe
(`lit:false`) ging auf dem Server von selbst an, deshalb die Redstone-Lampe.
Eine laufende Umstellung steht in `uw:relight` und wird nach einem Neustart zu Ende geführt (auf der VM mit einem
Neuladen mitten im Aufwachen geprüft).
Die Lebenszeichen wacher Viertel sind Partikel und Klänge an festen Orten (`meta.fx`, 23 bis 116 je Viertel),
einmal je Sekunde an höchstens sechs Orten nahe jedem Spieler: nichts wird gesetzt oder bewegt.
Ein Dunst über schlafenden Vierteln war versucht und ist wieder heraus: bei Tag wurde das Bild davon weiß.
`GEN_VERSION` 7: Eine Stadt aus 0.4.x wird geleert und schlafend neu gesetzt.

Geprüft am 3.12.2026 auf der Test-VM: Aufbau schlafend (320 s), alle sechs Viertel nacheinander über die Konsole
geweckt (`insert`), bei Nacht vorher und nachher angesehen, wieder schlafen gelegt (`sleep all`), Uhrteil als
Gegenstand ausgehändigt (`give`). **Nicht geprüft:** das Nehmen und Einsetzen per Rechtsklick (lässt sich bei der
Fernsteuerung des Spiels nicht auslösen), die Klänge, die Dauer auf dem Familien-Laptop (er ist zwei- bis knapp
viermal langsamer als die VM). Bei Tag ist der Unterschied zwischen schlafend und wach deutlich schwächer als
bei Nacht (kein Rauch, kein Laub, kein Wasser, keine Luftschiffe – aber kein anderes Licht).

**0.5.1 und 0.5.2 (3.12.2026, Zifferblätter):** Wunsch nach einem Bild des Uhrturms bei Nacht: die Zeiger sollen
vor dem Zifferblatt stehen, und durch das Zifferblatt soll man von innen hinaussehen können. Die beiden Zeiger und
ihre Nabe stehen jetzt einen Block vor der Wand (`dialFace` in `landmarks.js`), die Stundenmarken bleiben in der
Scheibe. Der Block Zifferblatt ist milchiges Glas (`render_method` `blend`, Deckkraft 120 von 255, `light_dampening`
0, leuchtet weiter mit 7) mit einem dünnen Messingrand je Scheibe; die schwarzen Striche auf jedem Block sind seit
0.5.2 weg, weil sie durch das Glas unruhig wirkten. Das gilt auch für die kleinen Hausuhren. Im Spiel angesehen:
von außen bei Tag und Nacht, von innen aus der Uhrstube. `GEN_VERSION` 8.

**0.6.0 (3.12.2026, das Uhrwerktor):** Aus fünf Entwürfen für das Bild, drei für den Rahmenstein und drei für den
Schlüssel gewählt: Abenddämmerung, altes Kupfer mit Schlüsselloch, Kupferschlüssel mit Uhr. Aufbau wie beim
Himmelstor (M27): Die Öffnung füllen sechs versteckte Blöcke `mcfs:gate_sheet` (Zustände `mcfs:tile` 0–5 und
`mcfs:axis`), die zusammen ein Bild von 64 × 96 Pixeln zeigen; von hinten ist es als Ganzes gespiegelt. Das Bild
ist ein Film aus 64 Bildern zu je 3 Ticks (9,6 s, ohne Sprung am Ende), gezeichnet von `gate_picture` in
`tools/make_uhrwerk.py` – das Abspielen macht das Spiel beim Spieler, den Server kostet es nichts. Die Tore der Welt
stehen in der Welt-Eigenschaft `uw:gates` (die letzten 60), der Ort des Aufbruchs je Spieler in `uw:return`, die
einmalige Bauanleitung in `uw:told`. Alle zwei Sekunden sieht das Script nach den geladenen Toren (Rahmen ganz?
ein Klick, ab und zu ein Funke), fünfmal je Sekunde, ob ein Spieler in einem Tor steht (zwei Blockabfragen je
Spieler). Das Tor nach Hause zeichnet der Generator als Teil des Platzes (`HOME_GATE` in `landmarks.js`), das Bild
setzt `main.js` hinein, sobald die Mitte steht. `GEN_VERSION` 9: Eine Stadt aus 0.5.x wird geleert und neu gesetzt.
Die Entwürfe liegen (unversioniert) unter `example/uhrwerk_tor/`.

Geprüft am 3.12.2026 auf der Test-VM, im Spiel angesehen: das Tor nach Hause steht offen auf dem Platz (Selbsttest:
10 Rahmensteine, 6 Bildkacheln), ein eigenes Tor in einer anderen Dimension (über die Konsole gebaut und geöffnet)
zeigt das bewegte Bild, die Reise durch das Tor hinein und durch das Tor nach Hause zurück an den Ort des Aufbruchs.
**Nicht geprüft:** das Aufziehen mit dem Schlüssel per Rechtsklick und die beiden Rezepte an der Werkbank (bei der
Fernsteuerung des Spiels nicht auslösbar), die Klänge, das Erlöschen eines Tors mit gebrochenem Rahmen.

**0.8.0 (3.12.2026, die Wesen):** Erste Fassung (0.7.0, nie ausgeliefert) nahm Modell und Textur der Spieltiere und
färbte sie nur um – im Spiel sah das nach gewöhnlichen Mobs aus. Seit 0.8.0 hat jedes Wesen ein eigenes Modell, gebaut
wie die Tiere der Himmelswelt (`tools/make_sky_fauna.py`); die Behavior-Dateien tragen deshalb keine Größenänderung
(`minecraft:scale`) mehr, sondern die Maße des Modells. Neu erzeugen (nach `tools/make_uhrwerk.py`, das die
Namensdateien neu schreibt):

```
python -I tools/make_uhrwerk_fauna.py <Pfad zu bedrock-samples> [Ordner für das Vorschaublatt wesen.png]
```

Auf der Test-VM im Spiel angesehen: alle neun Feinde und die friedlichen Wesen in einer Reihe (`fauna row`), Modelle,
Texturen, Leuchten und Laufbewegung stimmen; der Schmiedegolem greift Feinde von sich aus an. **Nicht geprüft:** das
Erscheinen von selbst in einem schlafenden und einem wachen Viertel über längere Zeit, das Verschwinden beim
Aufwachen im Spiel (nur als Test ohne Spiel), Zähmen der Katzen, Kanalotter im Wasser, Flügelschlag der Vögel im Flug,
die Kosten auf dem schwachen Familien-Laptop. Bekannte Grenzen: Jungtiere sehen aus wie ausgewachsene; eine
gezähmte Katze sitzt nicht sichtbar; was ein Zombie-artiges Wesen in der Hand oder als Rüstung trägt, wird nicht
gezeichnet; es gibt keine Angriffsbewegung.

**0.9.2 (3.12.2026, Dunst und Atmosphäre):** Die erste Fassung (0.9.0) war mittags mit Lebendiger Grafik eine weiße
Wand, auch mit dunkler Farbe und sogar mit dem dunkelroten Nether-Dunst des Spiels – so zeigte sich, dass die Farbe
dort vom Horizont der Atmosphäre kommt. Mit eigener Atmosphäre auf der Test-VM angesehen (Lebendige Grafik an):
schlafendes Wetterwerk von oben bei Mittag und Nachmittag, von der Straße bei Mittag und Nacht, Kanalviertel von der
Straße, Altstadt bei Mittag (Himmel jetzt stahlblau statt weiß). Ohne Lebendige Grafik war der Dunst mit 52 bis 64 Blöcken Reichweite (0.9.0/0.9.1) kaum als Nebel zu erkennen
(Rückmeldung: „ohne vibrant visuals sehe ich keinen nebel“); seit 0.9.2 reicht er 38 bis 46 Blöcke. So ohne Lebendige
Grafik bei Mittag angesehen: Wetterwerk (blaugrau) und Erfinderviertel (violett, Häuser nur noch als Schatten).
**Nicht geprüft:** die übrigen vier Farben ohne Lebendige Grafik, der dichtere Dunst (0.9.2) mit Lebendiger Grafik,
das Aufreißen beim Einsetzen eines Uhrteils im Spiel (nur als Test ohne Spiel), Regen, die
Übergänge an der Viertelgrenze zu Fuß, Sonnenauf- und -untergang.

An der Konsole:

```
scriptevent mcfs:uhrwerk fauna                         wie viele Wesen welcher Art geladen sind
scriptevent mcfs:uhrwerk fauna on|off                  das Script bevölkert die Stadt / lässt sie in Ruhe
scriptevent mcfs:uhrwerk fauna row foes|friends <Spieler>   je eines in einer Reihe vor einem Spieler (bleiben stehen, bis `clear`)
scriptevent mcfs:uhrwerk fauna herd <art> <Spieler>    eine Gruppe einer Art vor einem Spieler, z. B. uhrwerk_kobold
scriptevent mcfs:uhrwerk fauna clear                   entfernt alle Wesen, die nicht zahm sind
scriptevent mcfs:uhrwerk selftest                      Boden am Startpunkt, eigene Blöcke, Zahlen des Plans
scriptevent mcfs:uhrwerk rebuild                       alle Regionen leeren und neu setzen (nach Änderung am Generator)
scriptevent mcfs:uhrwerk tp <Spieler> <x> <y> <z>      einen Spieler in die Stadt setzen (zum Ansehen)
scriptevent mcfs:uhrwerk give <Spieler> <1-6>          das Uhrteil eines Viertels aushändigen
scriptevent mcfs:uhrwerk insert <1-6>                  das Teil eines Viertels einsetzen: das Viertel erwacht
scriptevent mcfs:uhrwerk sleep <1-6|all>               ein Viertel schläft wieder ein (zum Ausprobieren)
scriptevent mcfs:uhrwerk fx <Spieler> <Partikel>       einen Partikel vor einem Spieler zeigen
scriptevent mcfs:uhrwerk gate <Spieler>                ein Tor vor einen Spieler bauen und öffnen (zum Ansehen)
```

Log-Zeilen: `[mcportal-uhrwerk] {"v":1,…}` – `started`, `city: planned`, `build: start|progress|done|retry|error`,
`travel`, `caught`, `part: taken|set`, `relight: done|error`, `gate: open|out|built`.

## Installation

Über `provision/packs.list` kommen beide Packs mit, **ausgeschaltet** (drittes Wort `off`). Keine Spielregel, kein
`server.properties`-Wert, kein Systempaket, kein Experimente-Schalter, nur `@minecraft/server` (stabil).
Auf einem bestehenden Server:

```bash
sudo NO_RESTART=1 bash ~/mcportal-src/deploy/world-pack.sh mcportal_uhrwerk_rp apply
sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_uhrwerk apply
```

Danach im Portal einschalten (oder `ENABLE=1` vor beide Befehle setzen).

## Sicherung

`world-pack.sh` sichert `world_behavior_packs.json` und `world_resource_packs.json` nach `mcportal-backups/`.
Vor dem **ersten Einschalten** auf dem Familienserver zusätzlich die ganze Welt sichern, weil eine neue Dimension
nicht rückstandslos zurückgeht (Server gestoppt):

```bash
sudo tar -C /opt/minecraft/bedrock -czf /opt/minecraft/mcportal-backups/vor-uhrwerkstadt.tar.gz worlds
```

## Rückweg

- Ausschalten: Portal → „Funktionen“ → „Uhrwerkstadt“ aus, Neustart. Die Dimension bleibt in der Welt liegen, ist
  aber nicht mehr erreichbar; die Oberwelt ist nicht berührt.
- Von Hand: `sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_uhrwerk rollback`, dann dasselbe mit
  `mcportal_uhrwerk_rp`.
- Ganz weg, einschließlich der Dimension: die Sicherung der Welt von vor dem ersten Einschalten zurückspielen.
