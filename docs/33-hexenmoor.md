# Hexenmoor (Änderung M34)

Stand: 2026-12-14 · Packs `mcportal_hexenmoor` 0.2.2 (Verhalten) + `mcportal_hexenmoor_rp` 0.2.2 (Grafik) · Funktion
„Hexenmoor“ im Tab „Funktionen“ · **der Weg dorthin (Brauen), das Land, die Hütte der Oberhexe, 21 Wesen und die
Hexenprüfung**

> **Installiert, aber ausgeschaltet.** Wie jede eigene Dimension kommt das Hexenmoor mit der Installation auf den
> Server, läuft aber erst, wenn es jemand im Portal einschaltet: Tab „Funktionen“ → Hexenmoor → Schalter, dann der
> angebotene Neustart. Eine Dimension lässt sich nicht rückstandslos wieder aus einer Welt nehmen.
> **Abhängigkeiten:** Das Verhaltenspack braucht sein Grafik-Pack (fest, `manifest.json`). Seit 0.2.0 meldet es
> seine Erfolge lose an das Erfolgs-Pack (ab 1.5.0, Nachrichten `mcfs:ach_ext` / `mcfs:ach_hello`): Ohne das
> Erfolgs-Pack läuft das Hexenmoor unverändert, zählt für sich weiter und übergibt den Stand, sobald die Erfolge
> laufen. Kein Pack baut auf dem Hexenmoor auf.
> **Beim Ausschalten verschwinden alle fünf Sude, alle Hexenflug-Tränke, Hexenbesen, Übungsbesen und Hexenhüte** aus
> Inventaren, Truhen und Brauständen, ebenso alle Wesen des Moors –
> ohne das Pack kennt Minecraft sie nicht mehr. Das Land selbst und alles dort Gebaute bleibt in der Welt liegen, ist
> aber nicht mehr erreichbar. Wer beim Ausschalten im Moor steht, den setzt Minecraft beim nächsten Betreten in die
> Oberwelt.

## Was

Die vierte eigene Dimension: ein Moor in ewiger Dämmerung. In seiner Mitte liegt der Schwarze See, und über dem See
steht auf krummen Wurzelbeinen die Hütte der Oberhexe aller Hexen – drei Stockwerke unter einem riesigen Hexenhut.

Gebaut wird in Stufen:

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | der Weg: Hexenflug-Trank in sieben Brauschritten, fünf Sude mit eigener Wirkung und eigenen Partikeln | **diese Version** |
| 2 | die Dimension: Moor, Schwarzer See, Steg, Hütte der Oberhexe, sieben Orte ringsum, Zurücksetzen im Portal | **diese Version** |
| 3 | Bewohner: 21 Wesen mit eigenen Modellen, Schalter „Gegner im Moor“ | **diese Version** |
| 4 | die Geschichte: fünf Prüfungen, Runen im Steinkreis, Hexenbesen, Hexenhut, 15 Erfolge | **diese Version** |

### Hinkommen: der Hexenflug-Trank

Gebraut wird am gewöhnlichen Braustand, in sieben Schritten. Jeder Schritt nimmt die Flasche aus dem Schritt davor:

| Schritt | Zutat | woher | ergibt |
|---|---|---|---|
| 1 | Netherwarze | Netherfestung | Seltsamer Trank (wie im Spiel üblich) |
| 2 | Brauner Pilz | Sumpf, dunkler Wald | Modriger Sud |
| 3 | Süßbeeren | Taiga | Dornensud |
| 4 | Kakaobohnen | Dschungel | Bitterer Sud |
| 5 | Glühbeeren | üppige Höhlen | Glimmender Sud |
| 6 | Glowstonestaub | Nether | Leuchtender Sud |
| 7 | Endstab | Endstadt | **Hexenflug-Trank** |

Wer den Hexenflug-Trank trinkt, schwebt drei Sekunden in violettem Dunst und steht dann im Hexenring des Moors. Der
Trank ist damit verbraucht; die leere Flasche bleibt. Zurück geht es ohne Trank: Der Kessel im Hexenring bringt jeden
dorthin, wo er aufgebrochen ist (benutzen oder hineinsteigen; auch `/hexenmoor heim`). Im Moor getrunken, führt der
Trank ebenfalls heim. Ist das Moor nach dem Einschalten noch nicht weit genug gebaut, bekommt man den Trank zurück.

Wer das erste Mal nach dem Einschalten den Server betritt, bekommt einen Hinweis mit dem Rezept; `/hexenmoor rezept`
zeigt es jederzeit. Operatoren kommen mit `/hexenmoor` auch ohne Trank hin.

### Die Sude

Jeder Sud auf dem Weg ist selbst ein guter Trank, jeder stärker und länger als der davor. Wer ihn trinkt, hat die
Flasche verbraucht und braut mit ihr nicht weiter.

| Sud | Dauer | Wirkung | zu sehen |
|---|---|---|---|
| Modriger Sud | 3 min | Regeneration I, Hunger gestillt | Sporenwirbel, ein Ring aus Sporen läuft über den Boden |
| Dornensud | 5 min | Resistenz I, Dornenhaut: wer den Trinker im Nahkampf trifft, nimmt selbst Schaden | rote Funkenranke, Stachelring bei jedem Treffer |
| Bitterer Sud | 8 min | Eile II, Tempo I | Funken, beim Laufen eine Glutspur |
| Glimmender Sud | 10 min | Feuerschutz, Nachtsicht, Wasseratmung | Flammenspirale, danach ein Schwarm Glühwürmchen |
| Leuchtender Sud | 15 min | Stärke I, Tempo II, Sprungkraft II, vier Extra-Herzen | Lichtsäule in den Himmel, goldener Schein, Sternenspur im Sprung |

Die Wirkungen sind die des Spiels (Milch und Tod beenden sie); die Dornenhaut und die Partikel enden mit der
angegebenen Zeit oder mit dem Tod. Die Partikel zeichnen die Geräte der Spieler; der Server nennt nur die Orte.

### Das Land

Eine runde Scheibe von 200 Blöcken Radius, umschlossen von einer Dornenhecke. Wer doch hinausfällt, steht wieder
dort, wo er zuletzt festen Boden hatte.

- Dichter Nebel liegt über allem: Vom Hexenring sieht man die Laternen des Stegs und nicht weiter; die Hütte taucht erst am
  See aus dem Dunst auf. Im Moor stehen Trauerweiden, deren Laub bis fast auf den Boden hängt, und knorrige kahle Bäume
  mit verzweigten Ästen.
- Der Boden ist nicht eben: flache Buckel (Bülten) bis drei Blöcke hoch, auf denen die Bäume stehen, dazwischen
  Senken mit Schlamm und Tümpeln voller Seerosen. Die Orte selbst liegen eben.
- **Hexenring** (Süden): Ankunft in einem Kreis aus Pilzen, mit dem Kessel für den Heimweg.
- **Steg**: von dort über das Moor und den See bis unter die Hütte, mit blauen Seelenlaternen. Er bleibt auf einer
  Höhe: Über den Senken steht er auf Pfählen, durch die Bülten ist er eingeschnitten.
- **Schwarzer See** mit der **Hütte der Oberhexe** in der Mitte.
- Ringsum: **Krähenwald**, **Kürbisacker**, **Riesenpilzhain**, **Steinkreis** (fünf Runensteine, noch dunkel),
  **Besenwiese** und **Krötenteich**. Der Name eines Ortes erscheint, wenn man ihn betritt.

### Die Hütte

Etwa 100 Blöcke hoch, 22 Blöcke über dem Wasser. Von unten nach oben:

- **Wurzelbeine und der Große Kessel**: Vier krumme Beine aus dunklem Holz tragen das Deck. Zwischen ihnen hängt an
  Ketten ein Kessel von zehn Blöcken Breite, in dem es grün leuchtet und dampft. Eine Wendeltreppe um einen Stamm
  führt vom Ende des Stegs hinauf.
- **Deck**: umlaufend, mit Geländer, Laternen, Kräuterfässern und Kürbissen. Über der Wendeltreppe wächst der Stamm
  zu einem **Treppenturm** mit Laternenstube und eigenem kleinen Hexenhut weiter.
- **Fachwerk an allen Wänden**: Pfosten und Balken stehen einen Block vor der Wand, die Gefache aus gemischtem Holz
  liegen dahinter, die Fenster sitzen in Nischen mit Läden, Fensterbank und kleinem Dach. Jedes Stockwerk hat seinen
  Ton (Fichte, Schwarzeiche, Fichte mit hellen Stämmen). Läden, Schleppdächer, das Vordach über der Tür, das Dach
  über dem Balkon und der Saum der Hutkrempe sind aus weinviolettem Karmesinholz.
- **Braustube** (1. Stock): durch ein Kupfergitter im Boden sieht man in den Großen Kessel. Brautisch mit
  Brauständen, Kamin, grüne Fenster. An der Nordwand liegt auf halber Höhe der **Kräuterboden**, den man von der
  fünften Stufe der Treppe betritt; darunter drei niedrige Nischen.
- **Bibliothek** (2. Stock, zwei Geschosse hoch): Bücherwände, Regalreihen als Gänge, zwei Lesenischen unter der
  Galerie, Zaubertisch, eine Galerie auf halber Höhe. Das runde violette **Auge** wölbt sich als Erker aus der
  Südwand und blickt zum Hexenring; darunter steht der Schreibtisch. An der Ostseite hängt ein **Vorratserker**.
- **Sternwarte** (3. Stock): Sternensaal mit Kristallkugel und Sternendecke; nach Osten ein Gang zum Balkon mit
  Blick über das Moor, links davon die Besenkammer, rechts das Kartenzimmer. Außen an der Nordwand der **Rabenschlag**.
- **Der Hut**: eine geschwungene Krempe, auf die man hinaustreten kann, darüber der Kegel mit orangefarbenem Band
  und goldener Schnalle, geflickt in mehreren Violett, mit drei Gauben. Im Hut liegt die Kammer der Oberhexe mit
  Thron und Truhen; das Bett steht auf einer eigenen Empore. Die Spitze knickt zur Seite und trägt eine
  Seelenlaterne.
- **Das Große Fernrohr**: Eine Leiter führt aus der Kammer auf eine Plattform hoch im Hut. Dort steht ein Fernrohr
  aus Kupfer mit goldenen Ringen, zwei Blöcke dick, das schräg nach Süden durch den Hutstoff ins Freie ragt; von
  seiner Linse steigen Funken zu den Sternen.
- Außen ein schiefer **Schornstein**, aus dem grüner Rauch steigt, und ein zweiter, schmaler an der Nordseite.
- **Im See** um die Hütte: drei Inselchen mit kahlen Bäumen, Pfähle mit Laternen, treibende Fässer, am Fuß der
  Wendeltreppe ein Bootssteg mit einem Kahn. Aus einer Tülle am Großen Kessel tropft der Sud in den See.

Alle Stockwerke sind zu Fuß erreichbar; das prüft ein Test (unten).

### Wer im Moor lebt

Jedes Wesen hat ein eigenes Modell und eine eigene Textur. Beute sind nur Gegenstände des Spiels (eine Nebelhexe
lässt selten einen Modrigen Sud fallen).

| Art | Wesen | Wo | Was sie tun |
|---|---|---|---|
| friedlich | Schwarze Katze | an Wegen, Hütte, Kürbisacker | lässt sich mit Kabeljau oder Lachs anfüttern und folgt dann |
| friedlich | Moorkröte | Ufer, Tümpel, Schlamm | hüpft, verliert ab und zu einen Schleimball |
| friedlich | Moorfledermaus, Rabe | Krähenwald, Ufer, Acker | fliegen umher |
| friedlich | Irrlicht (blaugrün) | Schlamm, offenes Moor, Ufer | weicht aus; wer es berührt, fängt es |
| friedlich | Kehrbesen, Flatterbuch, Kater Grimm | Plattform, Bibliothek, Kammer der Hütte | fegt · liest im Vorbeigehen Hexensprüche vor · faucht kurz, wenn man ihn schlägt |
| friedlich | Kräuterhexe Salbei, Kesselmeisterin Brodel, Katzenmutter Mau, Besenbinderin Reisig, Oberhexe Griselda | Pilzhain, Braustube, Plattform, Besenwiese, Sternwarte | die Hexen der Geschichte: ansprechen (benutzen), unverwundbar |
| neutral | Moorhexe | offenes Moor, Krähenwald | wer sie schlägt, wird verlangsamt, und sie löst sich in Sporen auf |
| neutral | Ochsenunke | Krötenteich und Tümpel | federt jeden in die Luft, der auf ihren Rücken springt; spuckt Schlamm, wenn man sie schlägt |
| neutral | Vogelscheuche | Kürbisacker | erwacht 20 Sekunden, wenn man sie schlägt oder neben ihr einen Kürbis nimmt |
| neutral | Alraune | Kräuterbeet im Pilzhain | wer sie schlägt, zieht sie heraus: Schrei, Schwindel, sie rennt davon; Knochenmehl beruhigt sie |
| feindlich | Moorschrat | Schlamm | langsam, macht langsam |
| feindlich | Dornling | am Rand, vor der Dornenhecke | klein, schnell, zu dritt |
| feindlich | Irrwisch (gelb) | Schlamm, offenes Moor | sieht aus wie ein Irrlicht; wer es berührt, ist drei Sekunden blind |
| feindlich | Nebelhexe | Krähenwald, Rand | wirft Tränke der Langsamkeit und Schwäche, kommt mit einer Schattenkatze, Giftkröte oder Blutfledermaus |

**Regeln für die Gegner:** Sie tauchen nur abseits auf – nie an einem Ort mit Namen (außer im Krähenwald), nie am
See, nie näher als zwölf Blöcke an Bohlenweg und Steg. Wer sich dorthin rettet, ist sie los: Ein Gegner, der folgt,
löst sich auf. Die Schwierigkeit „Friedlich“ hält sie fern, und im Portal lassen sie sich mit einem Klick ganz
ausschalten (siehe [Im Portal](#im-portal)).

**Obergrenzen:** um einen Spieler höchstens 10 friedliche, 3 neutrale und 3 feindliche Wesen, im ganzen Moor
höchstens 36 (ohne die mit festem Platz). Nichts erscheint von selbst: Alle zehn Sekunden füllt das Script die
Umgebung der Spieler auf und nimmt weg, wer weiter als 100 Blöcke von allen entfernt ist. Ohne Spieler im Moor
geschieht nichts.

### Die Geschichte: die Hexenprüfung

Wer Hexenlehrling werden will, legt fünf Prüfungen ab. Die ersten vier schaffen alle Spieler gemeinsam; für jede
leuchtet an den Zirkelsteinen im Nordwesten eine Rune auf. Katzenmutter Mau auf der Plattform der Hütte erklärt den
Anfang, jede Hexe sagt auf Ansprache, was ihr noch fehlt.

| Prüfung | Hexe | Aufgabe |
|---|---|---|
| Kräuterkunde | Kräuterhexe Salbei (Pilzhain) | sieben Moorkräuter finden, die weit verstreut im offenen Moor schweben – hingehen genügt |
| Katzenjammer | Katzenmutter Mau (Plattform) | sieben Schwarze Katzen mit Fisch anfüttern und auf die Plattform der Hütte bringen |
| Irrlichterfang | – | zwölf Irrlichter fangen (berühren); Irrwische zählen nicht |
| Der große Sud | Kesselmeisterin Brodel (Braustube) | 8 Spinnenaugen, 8 Zucker, 4 Kürbisse, 8 Redstone, 4 Schleimbälle bringen: mit den Sachen im Inventar ansprechen, sie nimmt nur, was noch fehlt |
| Flugprüfung | Besenbinderin Reisig (Besenwiese) | **jeder für sich:** mit dem Übungsbesen durch zwölf Ringe fliegen – von der Besenwiese in einer Spirale um den See bis über die Spitze des Hutes |

Nach drei Runen zeigt sich Oberhexe Griselda in der Sternwarte. Nach vier Runen verleiht Reisig jedem einen
**Übungsbesen**. Wer den zwölften Ring durchfliegt, ist Hexenlehrling: Titel, Funkenregen über dem Großen Kessel,
und beim ersten Lehrling leuchtet die fünfte Rune, und der Dunst über dem Moor wird dünner. Griselda hat dann für
jeden Lehrling zwei Geschenke:

- **Hexenbesen:** in die Hand nehmen und benutzen. Im Moor sitzt man auf und fliegt, wohin man schaut (Sprungtaste
  steigt). Anderswo bringt er einen ins Hexenmoor – der Trank ist dann nicht mehr nötig –, und geduckt benutzt bringt
  er einen aus dem Moor wieder heim. **Geflogen wird nur im Hexenmoor.** Wer in der Luft absteigt, sinkt langsam.
- **Hexenhut:** auf dem Kopf getragen hebt er Gift auf und gibt Nachtsicht.

Wer Besen oder Hut verliert, bekommt bei Griselda (Übungsbesen: bei Reisig) frühestens einen Spieltag später Ersatz.
Die Hütte ist von Anfang an ganz zugänglich; die Prüfungen sperren nichts.

### Erfolge

15 Erfolge mit 19 Stufen im Bereich „Hexenmoor“ (Quelle `hexenmoor`), sichtbar im Portal und im Spiel, sobald das
Erfolgs-Pack (ab 1.5.0) läuft: Im Hexenmoor · Hexenbekanntschaft (Titel Hexenfreund) · Vorkoster (alle fünf Sude
getrunken) · Moorkraut / Kräuterhexe · Miez, miez / Katzenflüsterer · Gefangen! / Irrlichtfänger · Zutatenbote ·
Vier Runen · Geblendet · Hoch hinaus · Ohrenbetäubend · Kürbisdieb · Abgehoben · Erster Ring / Besenpilot ·
Hexenlehrling. Gezählt wird je Spieler in der Eigenschaft `hm:ach`, auch ohne Erfolgs-Pack.

### Im Portal

- Tab **„Welt“**: Karte „Hexenmoor zurücksetzen“ mit den Schaltern „Geschichte neu starten“ und „Hexenmoor neu
  aufbauen“ – solange die Funktion läuft. Siehe [Von vorn beginnen](#von-vorn-beginnen).
- Dieselbe Karte, Abschnitt **„Gegner im Moor“**: „Gegner ausschalten“ nimmt alle feindlichen Wesen sofort weg und
  lässt keine neuen kommen, „Gegner einschalten“ holt sie zurück – ein Klick, kein Neustart; die Einstellung bleibt
  über Neustarts erhalten (Welt-Eigenschaft `hm:foes_off`). Das Spiel meldet die Änderung im Chat.
- Startseite: Karte „Neu: das Hexenmoor“, sobald die Funktion läuft.
- Tab „Funktionen“: der Schalter. Die Brau-Rezepte zeigt das Portal dort nicht (es kennt nur Werkbank-Rezepte);
  sie stehen im Spiel unter `/hexenmoor rezept`.

## Warum

Ein Ziel, für das man die ganze Welt bereisen muss: Die Zutaten liegen in Sumpf, Taiga, Dschungel, Höhlen, Nether
und End. Damit sich der lange Weg schon unterwegs lohnt, ist jeder Zwischenschritt ein eigener Trank.

## Technik

- **Brauen:** sechs Rezepte `minecraft:recipe_brewing_mix` (`recipes/brew_*.json`), Eingang ist jeweils der Sud davor,
  beim ersten der Seltsame Trank (`minecraft:potion_type:awkward`). Der Braustand nimmt eigene Gegenstände als
  Eingang und Ausgang an; `scriptevent mcfs:hexenmoor brewtest` braut die ganze Kette in einem echten Braustand und
  meldet jeden Schritt ins Log.
- **Sude und Trank** sind eigene Gegenstände mit `minecraft:food` (`can_always_eat`, `using_converts_to` Glasflasche)
  und Trink-Animation. Die Wirkung gibt das Script bei `itemCompleteUse`; welcher Sud wirkt, steht bis zu seinem Ende
  in der Spieler-Eigenschaft `hm:brew`.
- **Land:** leere Dimension (`generator_type: void`); `scripts/plan.js` plant das Moor, `scripts/hut.js` die Hütte,
  `scripts/main.js` setzt beides beim ersten Start in 44 Regionen (rund 86 000 Quader, auf einem Testserver 35
  Sekunden; auf einem schwachen Server mit zwei Kernen entsprechend länger). Nur Blöcke des Spiels, keine eigenen.
- **Wesen:** `tools/make_hexenmoor_fauna.py` erzeugt Modelle, Texturen, Verhalten, Bewegungen, Beute und Namen.
  Keine `spawn_rules` (sie kennen in einer eigenen Dimension keine Obergrenze): `scripts/fauna.js` besiedelt die
  Umgebung der Spieler nach Zonen (Ufer, Schlamm, Krähenwald, Acker, Rand, offenes Moor, sichere Wege);
  `scripts/quest.js` hält alle mit festem Platz, solange ein Spieler in der Nähe ist. Der fliegende Besen ist ein
  eigenes Wesen, das beim Benutzen des Gegenstands entsteht und verschwindet, sobald niemand mehr darauf sitzt.
- **Geschichte:** die Regeln ohne Spiel in `scripts/tasks.js` (mit `node --test` geprüft), das Spiel dazu in
  `scripts/quest.js`. Der Stand liegt in der Welt-Eigenschaft `hm:story`; eine leuchtende Rune ist ein
  ausgetauschter Block (`changeBoxes`), sonst ändert die Geschichte keine Blöcke.
- **Dauerlast:** einmal pro Sekunde je Spieler im Moor rund ein Dutzend Partikel-Aufrufe (Glühwürmchen,
  Nebelschwaden), ein Ortsvergleich und vier kurze Suchen nach Wesen in zwei bis drei Blöcken Umkreis (Kraut,
  Irrlicht, Irrwisch, Flatterbuch); viermal pro Sekunde je Spieler ein Blick, ob er auf einem Besen sitzt oder auf
  eine Ochsenunke fällt; alle fünf Sekunden die Wesen mit festem Platz, alle zehn die Besiedlung; zweimal pro
  Sekunde je Spieler mit aktivem Sud zwei bis sechs Partikel-Aufrufe. Keine Block-Scans, nichts, das ohne Spieler im
  Moor läuft – bis auf den Hexenhut: alle zwei Sekunden ein Blick auf den Helmplatz jedes Spielers.
- **Eigenschaften:** Welt `hm:built` (Baufortschritt), `hm:story` (Geschichte), `hm:foes_off`, `hm:fauna_off`;
  Spieler `hm:return` (Rückweg), `hm:brew` (wirkender Sud), `hm:told` (Hinweis gezeigt), `hm:me` (Ringe, Lehrling),
  `hm:ach` (Erfolge), `hm:pbroom`, `hm:broom`, `hm:hat` (wann es wieder Ersatz gibt).
- **Log:** `[mcportal-hexenmoor] {"v":1,...}`.

### Befehle

| Wer | Befehl | Wirkung |
|---|---|---|
| alle | `/hexenmoor rezept` | die sieben Brauschritte |
| alle | `/hexenmoor heim` | zurück an den Ort des Aufbruchs |
| alle | `/hexenmoor info` | Ort, wirkender Sud, Baufortschritt |
| Operatoren | `/hexenmoor` | ohne Trank ins Moor |
| Konsole | `scriptevent mcfs:hexenmoor selftest` | Boden am Hexenring, Biom, unbekannte Blöcke |
| Konsole | `scriptevent mcfs:hexenmoor brewtest` | braut die ganze Kette in einem Braustand |
| Konsole | `scriptevent mcfs:hexenmoor brew <spieler> modrig\|dorn\|bitter\|glimm\|leucht\|flug` | lässt einen Sud wirken, als wäre er getrunken |
| Konsole | `scriptevent mcfs:hexenmoor go <spieler>` · `tp <spieler> <x> <y> <z>` | Spieler ins Moor bringen |
| Konsole | `scriptevent mcfs:hexenmoor rebuild` · `reset world` | Land leeren und neu setzen |
| Konsole | `scriptevent mcfs:hexenmoor reset story` | die Hexenprüfung von vorn |
| Konsole | `scriptevent mcfs:hexenmoor foes on\|off` | Gegner im Moor (wie der Knopf im Portal) |
| Konsole | `scriptevent mcfs:hexenmoor fauna` · `fauna on\|off\|clear` | zählt die wilden Wesen · Besiedlung an/aus · alle entfernen |
| Konsole | `scriptevent mcfs:hexenmoor story` | Stand der Geschichte ins Log |
| Konsole | `scriptevent mcfs:hexenmoor story trial kraut\|katzen\|lichter\|sud` | eine Prüfung als bestanden setzen |
| Konsole | `scriptevent mcfs:hexenmoor story <spieler> rings <n>` · `finale` · `give besen\|uebung\|hut` · `ride` · `wear` | Flugprüfung vorspulen · zum Lehrling machen · Gegenstand geben · aufsitzen · Hut aufsetzen |
| Konsole | `scriptevent mcfs:hexenmoor summon <spieler> <wesen>` | ein Wesen vor einen Spieler stellen (zum Ansehen) |

## Dateien

| Datei | Inhalt |
|---|---|
| `mcportal/minecraft-pack/mcportal_hexenmoor/` | Verhaltenspack: `dimensions/`, `biomes/`, `items/` (6), `recipes/` (6), `entities/` (23), `loot_tables/`, `scripts/` (`core.js`, `hut.js`, `plan.js`, `brews.js`, `tasks.js`, `quest.js`, `fauna.js`, `main.js`), `tests/plan.test.mjs`, `tests/tasks.test.mjs` |
| `mcportal/minecraft-pack/mcportal_hexenmoor_rp/` | Grafik-Pack: Bilder der Tränke, Besen und des Huts, Modelle, Texturen und Bewegungen der Wesen, der getragene Hut, acht Partikel, Himmel, Dunst, Atmosphäre, Namen (de, en) |
| `mcportal/tools/make_hexenmoor.py`, `make_hexenmoor_fauna.py` | erzeugen Dimension, Biom, Gegenstände, Rezepte, Bilder, Partikel, Dunst · alle Wesen samt Besen und Hut |
| `mcportal/tools/hexenmoor_preview.mjs`, `hexenmoor_colors.mjs`, `hexenmoor_card.mjs` | Vorschau-Bilder des Plans ohne Spiel; Bild der Portal-Karte |
| `mcportal/provision/packs.list` | beide Packs, `off` |
| `mcportal/app/` | `POST /api/hexenmoor/reset`, `POST /api/hexenmoor/foes` (`main.py`, `adapters/`), Karte im Tab „Welt“ (`web/index.html`, `web/packs.js`), Karte der Startseite (`web/worlds.js`, `web/hexenmoor-huette.png`) |
| `mcportal/tests/test_hexenmoor.py` | Befehle der Reset-Karte und des Gegner-Schalters, jedes Wesen hat Verhalten, Aussehen und Namen, lückenlose Braukette |

Kein Systempaket, keine Spielregel, kein `server.properties`-Wert, kein Rechte-Schritt.

## Tests

```bash
node --test mcportal/minecraft-pack/mcportal_hexenmoor/tests/plan.test.mjs
node --test mcportal/minecraft-pack/mcportal_hexenmoor/tests/tasks.test.mjs
python -I mcportal/tools/check_zfight.py                # keine zwei Flächen eines Modells in einer Ebene
cd mcportal && python -m unittest tests.test_hexenmoor tests.test_packs tests.test_selfupdate tests.test_worlds_card
node mcportal/tools/hexenmoor_preview.mjs <ordner>     # Karte, Ansichten und Grundrisse als PNG
```

Der Plan-Test läuft unter anderem **zu Fuß** vom Hexenring über Steg und Wendeltreppe in jedes Stockwerk der Hütte
bis auf die Hutkrempe, prüft, dass Wasser nicht ausläuft, dass nichts Hängendes in der Luft hängt und dass die Hecke
nicht zu überklettern ist.

Der Regel-Test spielt die Geschichte durch (Runen, Brodels Annahme, Ersatz-Geschenke, Ringe), prüft, dass jede Hexe
in jedem Stand etwas zu sagen hat, dass kein Titel länger als 24 Zeichen ist, dass Kräuter und Ringe an sinnvollen
Stellen liegen und dass an sicheren Orten und bei ausgeschalteten Gegnern nie ein Gegner ausgewählt wird.

Am laufenden Server geprüft: Packs laden ohne Fehlermeldung, das Land baut sich ohne unbekannten Block, `selftest`
und `brewtest` melden Erfolg; jedes der 23 Wesen lässt sich herbeirufen, seine Ereignisse laufen; die vier
Prüfungen lassen an der Konsole je eine Rune aufleuchten, „Geschichte neu starten“ löscht sie wieder; der
Gegner-Schalter antwortet; das Erfolgs-Pack führt die Erfolge im Katalog.

**Noch nicht im Spiel geprüft** (braucht einen Spieler im Moor): Aussehen und Bewegungen der Wesen, die Besiedlung,
Ansprechen der Hexen, Anfüttern der Katzen, Aufsitzen und Flug auf dem Besen, der getragene Hut, die Last mit
Wesen.

## Von vorn beginnen

Tab „Welt“ → „Hexenmoor zurücksetzen“, dann wählen und „Ausführen“:

- **Geschichte neu starten:** Die Runen erlöschen, alle vier Prüfungen sind wieder offen, Griselda zieht sich
  zurück, heimgebrachte Katzen verschwinden, und jeder muss die Flugprüfung neu fliegen. Land und Gebautes bleiben.
  Dauert Sekunden. Konsole: `scriptevent mcfs:hexenmoor reset story`.
- **Hexenmoor neu aufbauen:** Das ganze Land wird geleert und neu gesetzt; was Spieler dort gebaut oder in Truhen
  gelegt haben, ist danach weg. Wer gerade dort ist, wird zurückgeholt. Konsole: `scriptevent mcfs:hexenmoor reset world`.
- Beides zusammen: `reset all`.

Sude, Tränke, Hexenbesen, Hexenhüte und Erfolge der Spieler bleiben in jedem Fall.

## Sicherung

Vor dem Einschalten die Welt sichern (Tab „Backups“ oder mit gestopptem Server den Ordner `worlds` packen):
Das Einschalten legt die Dimension in der Welt an.

## Rückweg

- Ausschalten: Tab „Funktionen“ → Hexenmoor → Schalter, Neustart. Folgen siehe Kasten oben.
- Ganz entfernen: `bash mcportal/deploy/world-pack.sh mcportal_hexenmoor rollback`, danach dasselbe für
  `mcportal_hexenmoor_rp`. Die Dimension bleibt als Daten in der Welt; spurlos geht es nur mit der Sicherung von
  vor dem Einschalten.
