# Funktionen ein- und ausschalten (Änderung M17)

Stand: 2026-12-14 (Hexenmoor: Dimension, Wesen, Hexenprüfung, Erfolge, Zurücksetzen und Gegner-Schalter im Tab „Welt“ · Nordpol: Dimension, Zurücksetzen im Tab „Welt“ · Weihnachtsdeko; Rezepte mit einer wechselnden Zutat als eine Karte · Uhrwerkstadt: Federwerk-Stiefel, Erfolge und Zurücksetzen im Tab „Welt“ · Himmelswelt: zerbrochener Regenbogen, Regenbogenelytra, Erfolge, Himmelsbrief, Tagesaufgabe ergänzt; eigene Gegenstände im Tab „Spenden“, Himmelswelt zurücksetzen) · Portal: Tab „Funktionen“ · `app/services/packs.py`

Jede Erweiterung des Servers lässt sich im Portal einzeln abschalten. Wer alles abschaltet, spielt reines
Minecraft (Vanilla). Statistik und Erfolge können dabei an bleiben, sie bringen keine eigenen Gegenstände mit.

## Bedienung

Tab **Funktionen**, für alle sichtbar:

- **Ohne Anmeldung** (Kinder, Gäste): nur die Funktionen, die gerade laufen, mit Beschreibung. Bei eigenen
  Gegenständen steht das **Rezept** dabei: Werkbank-Raster mit den Bildern der Zutaten, Ergebnis und eine Zeile wie
  „Wegpunkt: 4× Lantern, 4× Stone Brick Wall, 1× Block of Diamond“. Mindestens drei Rezepte, die sich nur in einer
  Zutat und im Ergebnis unterscheiden (die 16 Farbstoffe einer Lichterkette), stehen auf einer Karte, die alle
  1,4 Sekunden durchwechselt („3 von 16, wechselt“; steht still, solange die Maus darüber ist). Eine Zutat „irgendein
  Gegenstand mit Tag“ zeigt das Bild des gleichnamigen Gegenstands und heißt z. B. „Lichterkette (beliebig)“. Keine Versionen, keine Schalter. Läuft nichts,
  steht dort „Gerade läuft reines Minecraft“.
- **Admin:** alle Funktionen, auch ausgeschaltete, mit Zustand, Version, Schalter und Rezepten:

| Funktion | Packs | Eigene Inhalte | Beim Ausschalten |
|---|---|---|---|
| Statistik | `mcportal_stats` | – | Portal sammelt keine neuen Zahlen; die alten bleiben sichtbar |
| Erfolge | `mcportal_achievements` | Befehl `/titel` | keine neuen Erfolge; die alten bleiben. Titel vor den Namen verschwinden schon mit dem Klick, das Portal sagt es dem Pack selbst ([Erfolge](05-erfolge.md#titel)) |
| Wegpunkte | `mcportal_waypoints` + Grafik | Wegpunkt-Item | **Items werden gelöscht** (s. u.), `/warp` geht nicht mehr |
| Events | `mcportal_events` + Grafik | Bosse, Hexen | laufende Events enden, Bosse verschwinden; Events-Tab gesperrt |
| Spawnfackel | `mcportal_spawntorch` + Grafik | Spawnfackel-Item | **Items werden gelöscht** |
| Blaupause | `mcportal_blueprint` + Grafik | Blaupause-Items | **Items werden gelöscht** |
| Sterntaler | `mcportal_shop` + Grafik | vier Werkzeuge, Taucherhelm | **Werkzeuge und Taucherhelme werden gelöscht**, keine neuen Sterntaler, kein `/shop`; Kontostände bleiben in der Welt |
| Feiertage | `mcportal_holidays` | – | kein Adventskalender; geöffnete Türchen bleiben in der Welt |
| Tagesaufgaben | `mcportal_daily` | – | keine Aufgaben; Serien und Stände bleiben in der Welt |
| Grabsteine | `mcportal_graves` + Grafik | Grabstein (Wesen `mcfs:grave`) | **vorher alle Sachen abholen:** Ohne das Pack kennt Minecraft die Grabsteine nicht und verwirft sie üblicherweise mit Inhalt, sobald es sie lädt (nicht geprüft). Die Spielregel `keepinventory` nimmt das Portal schon mit dem Klick zurück ([Grabsteine](27-grabsteine.md#die-spielregel-keepinventory)) |
| Himmelswelt | `mcportal_skybound` + Grafik | 53 Blöcke (darunter Himmelstor-Stein, die sechs Bänder des Regenbogens und die neun des abgeschalteten Himmelswals), sechs Fundstücke, Himmelsherz, Himmelsfunke, Regenbogenelytra, Himmelsbrief, Dimension `mcfs:skybound` | **Himmelstore in der Oberwelt, Blöcke der Inseln, der Regenbogen, Fundstücke, Himmelsherzen und Himmelsbriefe werden gelöscht**; Regenbogenelytren bleiben als unzerstörbare Elytren, aber mit violettem statt buntem Schimmer; `/skybound` geht nicht mehr. Vorher alle mit `/skybound heim` zurückholen |
| Uhrwerkstadt | `mcportal_uhrwerk` + Grafik | dreizehn Blöcke (Dampf, Messingplatte, Nietenblech, Zifferblatt, Uhrzeiger, Zahnrad, zwei Kupferzahnräder, Uhrsockel, Uhrteil, Rohrpost-Röhre, Uhrwerktor-Rahmen, Uhrwerktor), Gegenstände Aufziehschlüssel und Federwerk-Stiefel (wirken in allen Welten), 23 eigene Wesen (`mcfs:uw_…`), Dimension `mcfs:uhrwerk` | **die eigenen Blöcke und Wesen der Stadt** (auch gezähmte Katzen) verschwinden, sobald Minecraft die Chunks ohne das Pack lädt, die Federwerk-Stiefel aus Inventaren und Truhen aller Welten; die Dimension bleibt in der Welt liegen, ist aber nicht mehr erreichbar ([Uhrwerkstadt](28-uhrwerkstadt.md)) |
| Weihnachtsdeko | `mcportal_xmas` + Grafik | 38 Blöcke (Lichterketten in 18 Farben, dauerhaft und blinkend; Adventskranz, Türkranz) mit 38 Gegenständen zum Setzen | **gesetzte Lichterketten und Kränze werden gelöscht**, ebenso die Gegenstände im Inventar ([Weihnachtsdeko](30-weihnachtsdeko.md)) |
| Nordpol | `mcportal_nordpol` + Grafik | Dimension `mcfs:nordpol`, Wesen Rentier (`mcfs:rentier`), Elf (`mcfs:elf`), Polarfuchs (`mcfs:polarfuchs`), Weihnachtsmann und Fundstück, Gegenstände Rentiersattel, Schneekugel und Weihnachtsmannhose (wirkt in allen Welten) | **Rentiere verschwinden** (auch gezähmte und gesattelte), sobald Minecraft ihre Chunks ohne das Pack lädt, ebenso Elfen, Polarfüchse und der Weihnachtsmann sowie Rentiersättel, Weihnachtsmannhosen und Schneekugeln aus Inventaren und Truhen. Das Land und alles dort Gebaute bleibt in der Welt, ist aber nicht mehr erreichbar; wer dort steht, landet in der Oberwelt. **Standardmäßig ausgeschaltet** ([Nordpol](32-nordpol.md)) |
| Hexenmoor | `mcportal_hexenmoor` + Grafik | Dimension `mcfs:hexenmoor`, 23 Wesen (Hexen, Katzen, Kröten, Fledermäuse, Rabe, Irrlicht, Irrwisch, Kehrbesen, Flatterbuch, Vogelscheuche, Alraune, Moorschrat, Dornling, Fundstück, fliegender Besen – alle `mcfs:…`), Gegenstände Modriger Sud, Dornensud, Bitterer Sud, Glimmender Sud, Leuchtender Sud und Hexenflug-Trank samt ihren sechs Brau-Rezepten, Hexenbesen, Übungsbesen, Hexenhut | **Alle Sude, Hexenflug-Tränke, Hexenbesen, Übungsbesen und Hexenhüte verschwinden** aus Inventaren, Truhen und Brauständen, sobald Minecraft sie ohne das Pack lädt, ebenso alle Wesen des Moors; die Brau-Rezepte gibt es nicht mehr. Die Erfolge des Hexenmoors führt das Erfolgs-Pack nicht mehr; der Stand der Hexenprüfung bleibt in der Welt gespeichert. Das Land und alles dort Gebaute bleibt in der Welt, ist aber nicht mehr erreichbar; wer dort steht, landet in der Oberwelt. **Standardmäßig ausgeschaltet** ([Hexenmoor](33-hexenmoor.md)) |

Welche Funktionen auf anderen aufbauen, steht unten unter [Abhängigkeiten](#abhängigkeiten-zwischen-den-funktionen).

- **Wirksam nach dem Neustart.** Bedrock liest die Pack-Listen nur beim Start. Das Portal zeigt „⏳ aus nach
  Neustart“ bzw. „⏳ an nach Neustart“ und einen Knopf „Jetzt neu starten“. Der Neustart geht wie immer: mit
  Rückfrage, wer gerade online ist, wird getrennt.
- **Warnung vor dem Ausschalten** bei Funktionen mit eigenen Gegenständen: Minecraft löscht unbekannte Items
  dauerhaft, sobald es sie lädt (Inventar beim Betreten, Truhen beim Laden des Chunks). Beim Wiedereinschalten
  kommen sie **nicht** zurück. Was das Pack in der Welt gespeichert hat (z. B. die Liste der Wegpunkte, gespeicherte
  Blaupausen), bleibt erhalten.
- **Zustände:** „✓ an“, „aus“, „⏳ an/aus nach Neustart“, „✗ nicht gestartet“ (eingeschaltet, aber beim letzten
  Start nicht im „Pack Stack“ – Log ansehen). Läuft der Server nicht, zeigt das Portal nur an/aus.
- Ist das Events-Pack aus, **verschwindet der Events-Tab** samt „Blockänderungen rückgängig“ (API: 409). Wetter
  und Tageszeit haben einen eigenen Tab **Welt** (nur Admin), das sind normale Befehle ohne Pack.

### Rezepte und Bilder

- Die Rezepte liest das Portal aus `recipes/*.json` der Behavior Packs in der Welt (geformt und ungeformt), die
  Namen und Bilder der eigenen Items aus `items/*.json` und `textures/item_texture.json` der Grafik-Packs. Neue
  Rezepte erscheinen also von selbst.
- Eigene **Blöcke** (etwa der Himmelstor-Stein) heißen im Portal wie im Spiel: Der Name kommt aus `texts/de_DE.lang`
  des Grafik-Packs (`tile.<id>.name`), das Bild aus der Textur des Blocks (`minecraft:material_instances`, sonst
  `blocks.json`) über `textures/terrain_texture.json`.
- Der Satz unter dem Namen einer Funktion ist die `description` aus dem `manifest.json` des Behavior Packs.

### Himmelswelt, Uhrwerkstadt, Nordpol und Hexenmoor von vorn

Das Zurücksetzen der Himmelswelt, der Uhrwerkstadt, des Nordpols und des Hexenmoors steht nicht hier, sondern im Tab **„Welt“** (je eine Karte mit
Schaltern und „Ausführen“), solange die jeweilige Funktion läuft: [Himmelswelt](26-himmelswelt.md#von-vorn-beginnen),
[Uhrwerkstadt](28-uhrwerkstadt.md#von-vorn-beginnen),
[Nordpol](32-nordpol.md#von-vorn-beginnen),
[Hexenmoor](33-hexenmoor.md#von-vorn-beginnen).

### Eigene Gegenstände verschenken (Tab „Spenden“)

Im Tab „Spenden“ steht neben den Minecraft-Gegenständen die Gruppe **„Eigene“**: alle eigenen Gegenstände und
Blöcke der Funktionen, die gerade laufen – mit Namen und Bild wie bei den Rezepten.

- **Was dabei ist:** nur, was im Kreativ-Menü des Spiels steht (`menu_category` nicht `none`). Technische Blöcke
  bleiben draußen: die Bänder des Regenbogens, Teile des Himmelswals, Lichtstrahlen, das Bild im Himmelstor, und seit Himmelswelt 2.9.2 auch
  die Sockel, die leuchtenden Säulen, der Altar und die Blöcke, an denen es die Fundstücke gibt.
- **Sicherung wie bisher:** Das Portal gibt nur Kennungen weiter, die es selbst kennt – aus Mojangs Liste oder aus
  einem Pack, das läuft (`PacksService.giftable()`), nie frei getippten Text. Wird eine Funktion ausgeschaltet,
  sind ihre Gegenstände nach dem Neustart nicht mehr zu verschenken.
- **Shop-Gegenstände** (Bergbrecher, Magnet-Amulett …) lassen sich so am Sterntaler-Preis vorbei verschenken. Das
  ist gewollt: Es entscheidet der Admin.
- Ein neues Pack braucht dafür nichts zu tun; seine Gegenstände erscheinen von selbst.
- Bilder der Minecraft-Zutaten und ihre (englischen) Namen kommen wie im Tab „Spenden“ aus Mojangs Repository
  (`/api/donate/icons/…`). Bilder der eigenen Items liefert `/api/features/icons/<ns>.<item>.png`, aber nur für
  Funktionen, die laufen, und nur Dateien innerhalb des Pack-Ordners. Fehlt ein Bild, steht der Name im Feld.

## Abhängigkeiten zwischen den Funktionen

Stand 2026-12-14 (bis M34). Bei jedem neuen Pack wird diese Liste ergänzt. Das Hexenmoor (M34) hat die feste Bindung an sein Grafik-Pack und seit 0.2.0 eine lose Verbindung zu den Erfolgen (Tabelle unten). Der Nordpol (M33) hat die feste Bindung an sein Grafik-Pack und seit 0.3.0 eine lose Verbindung zu den Erfolgen (Tabelle unten). Die Weihnachtsdeko (M31) hat nur die
feste Bindung an ihr Grafik-Pack und keine losen Verbindungen. Die Uhrwerkstadt (M29) hat nur die feste
Bindung an ihr Grafik-Pack; lose Verbindungen zu anderen Packs gibt es keine. Ihr Tor (seit 0.6.0) hat eigene Blöcke und einen eigenen Schlüssel; mit dem Himmelstor teilt es nur die Bauform, nicht den Code – beide Tore stehen auch nebeneinander, und jedes Pack lässt sich ohne das andere schalten.

### Fest: geht nur zusammen

Diese Packs hängen laut `manifest.json` (`dependencies`) voneinander ab. Sie lassen sich **nicht einzeln
entfernen**, nur gemeinsam:

| Verhaltenspack | braucht Grafik-Pack | warum |
|---|---|---|
| `mcportal_waypoints` | `mcportal_waypoints_rp` | Bild des Wegpunkt-Items |
| `mcportal_events` | `mcportal_events_rp` | Aussehen der Bosse und Hexen |
| `mcportal_spawntorch` | `mcportal_spawntorch_rp` | Bild der Spawnfackel |
| `mcportal_blueprint` | `mcportal_blueprint_rp` | Bilder der Blaupausen |
| `mcportal_shop` | `mcportal_shop_rp` | Bilder der Gegenstände; Modell und Nebel des Taucherhelms (Shop 1.3.0 braucht Grafik 1.1.0) |
| `mcportal_graves` | `mcportal_graves_rp` | Modell und die zwei Texturen des Grabsteins (voll, leer), Text am Interaktions-Knopf |
| `mcportal_skybound` | `mcportal_skybound_rp` | Texturen der Blöcke und Fundstücke, der fahle und der farbige Dunst der Reiche, Bild im Himmelstor, Modelle von Tor und Lichtstrahlen, Regenbogen-Schimmer der Regenbogenelytra (ersetzt dafür die Elytra-Definition des Spiels), Namen, Dunst der sechs Reiche |
| `mcportal_uhrwerk` | `mcportal_uhrwerk_rp` | Texturen und Namen der dreizehn Blöcke, Himmelsfarbe, Atmosphäre und Dunst der Stadt (auch der dichte Dunst der schlafenden Viertel), Modelle und Texturen der 23 Wesen (ohne das Grafik-Pack sind sie unsichtbar), Symbol und getragenes Modell der Federwerk-Stiefel |
| `mcportal_xmas` | `mcportal_xmas_rp` | Modelle, Texturen, Bildfolgen (Blinken, Kerzenflammen) und Namen der Lichterketten und Kränze |
| `mcportal_nordpol` | `mcportal_nordpol_rp` | Modelle, Texturen und Bewegungen von Rentier und Elf, Aussehen des Polarfuchses, Modelle von Weihnachtsmann und Fundstücken (ohne das Grafik-Pack sind sie unsichtbar), Bilder und Namen von Rentiersattel, Schneekugel und Weihnachtsmannhose, das getragene Modell der Hose, Himmelsfarbe und Dunst des Nordpols (auch der dichte Dunst des Schneesturms) |
| `mcportal_hexenmoor` | `mcportal_hexenmoor_rp` | Modelle, Texturen, Bewegungen und Namen aller Wesen (ohne das Grafik-Pack sind sie unsichtbar), der getragene Hexenhut, Bilder und Namen der Besen, des Huts, der fünf Sude und des Hexenflug-Tranks, alle Partikel der Sude, der Reise und der Hütte (ohne das Grafik-Pack wirken die Sude, aber man sieht nichts davon), Himmelsfarbe und Dunst des Moors |

Alle Grafik-Packs sind für Lebendige Grafik gekennzeichnet ([M30](29-lebendige-grafik.md)). Ein einziges aktives
Grafik-Pack ohne das Kennzeichen sperrt den Schalter für die ganze Welt.

- Das **Portal** schaltet sie deshalb immer als eine Funktion. Ein Grafik-Pack allein hat keinen Schalter.
- **Von Hand** (`world-pack.sh … rollback`): erst das Verhaltenspack zurückrollen, dann das Grafik-Pack. Ein
  Verhaltenspack ohne sein Grafik-Pack in der Welt zu lassen ist nicht vorgesehen. Beim Installieren ist die
  Reihenfolge umgekehrt: erst das Grafik-Pack (`NO_RESTART=1`), dann das Verhaltenspack.
- Statistik, Erfolge, Feiertage und Tagesaufgaben haben kein Grafik-Pack und keine festen Abhängigkeiten.
- Die **Grabsteine** hängen an keinem anderen Pack und kein anderes an ihnen. Sie brauchen aber die **Spielregel
  `keepinventory`**: Das Pack schaltet sie beim Start ein, das Portal beim Ausschalten der Funktion wieder aus. Wer
  das Pack von Hand entfernt (`world-pack.sh mcportal_graves rollback`), setzt die Regel selbst zurück:
  `gamerule keepinventory false` in der Konsole.

### Lose: baut darauf auf, bleibt aber einzeln schaltbar

Diese Packs reden über Nachrichten (`system.sendScriptEvent`) miteinander. Fehlt der Partner, läuft das Pack weiter,
es fehlt nur der Teil, der vom Partner kommt:

| Pack | baut auf | über | fehlt der Partner … |
|---|---|---|---|
| Sterntaler (`mcportal_shop`) | Events | `mcfs:event_news` | keine neuen Sterntaler aus Events; `/shop` und Kontostände bleiben |
| Erfolge (`mcportal_achievements`) | Events | `mcfs:event_news` | keine Event-Erfolge; alle anderen Erfolge gehen weiter |
| Himmelswelt (`mcportal_skybound`) | Erfolge **ab 1.5.0** | `mcfs:ach_ext`, `mcfs:ach_hello` | keine Erfolge der Himmelswelt; sie zählt für sich weiter und übergibt den Stand, sobald die Erfolge laufen. Umgekehrt: Ohne Himmelswelt kennt das Erfolgs-Pack diese Erfolge nicht, alle anderen gehen weiter |
| Nordpol (`mcportal_nordpol`) **ab 0.3.0** | Erfolge **ab 1.5.0** | `mcfs:ach_ext`, `mcfs:ach_hello` | keine Erfolge des Nordpols; er zählt für sich weiter und übergibt den Stand, sobald die Erfolge laufen. Umgekehrt: Ohne Nordpol kennt das Erfolgs-Pack diese Erfolge nicht |
| Hexenmoor (`mcportal_hexenmoor`) **ab 0.2.0** | Erfolge **ab 1.5.0** | `mcfs:ach_ext`, `mcfs:ach_hello` | keine Erfolge des Hexenmoors; es zählt für sich weiter und übergibt den Stand, sobald die Erfolge laufen. Umgekehrt: Ohne Hexenmoor kennt das Erfolgs-Pack diese Erfolge nicht |
| Uhrwerkstadt (`mcportal_uhrwerk`) **ab 0.10.0** | Erfolge **ab 1.5.0** | `mcfs:ach_ext`, `mcfs:ach_hello` | keine Erfolge der Uhrwerkstadt; sie zählt für sich weiter und übergibt den Stand, sobald die Erfolge laufen. Umgekehrt: Ohne Uhrwerkstadt kennt das Erfolgs-Pack diese Erfolge nicht, alle anderen gehen weiter |
| Feiertage (`mcportal_holidays`) | Sterntaler **ab 1.1.0** | `mcfs:holiday_news` | Türchen ohne Sterntaler, die Gegenstände kommen trotzdem |
| Tagesaufgaben (`mcportal_daily`) | Sterntaler **ab 1.2.0** | `mcfs:daily_news` | Aufgaben ohne Sterntaler |
| Tagesaufgaben (`mcportal_daily`) **ab 1.1.0** | Himmelswelt (nur die Dimension) | sieht beim Start nach, ob es `mcfs:skybound` gibt | die Aufgabe „100 Blöcke in der Himmelswelt“ wird nicht gezogen, sonst nichts. Wer sie am Tag des Ausschaltens schon hat, kann sie tauschen |
| Tagesaufgaben (`mcportal_daily`) | Events (nur Zählen) | Wesen-IDs der Bosse | besiegte Bosse kommen nicht vor, sonst nichts |

Die Versionsgrenzen gelten in eine Richtung: Ein älterer Shop hört die Nachrichten einfach nicht. Darum beim
Installieren **zuerst den Shop** aktualisieren (`NO_RESTART=1`), dann das Pack, das ihm Nachrichten schickt.
Dasselbe gilt für die Erfolge: Ein Erfolgs-Pack vor 1.5.0 hört die Erfolge der Himmelswelt, der Uhrwerkstadt, des Nordpols und des Hexenmoors nicht.

### Im Portal

| Teil des Portals | braucht |
|---|---|
| Tab „Statistik“, Uhrzeit im Portal-Kopf (Statistik ab 2.1.1) | Statistik |
| Tab „Events“, Bilder im Portal-Kopf | Events |
| Tab „Sterntaler“, Kachel „Sterntaler“ in der Statistik | Sterntaler |
| Startguthaben der Sterntaler | Sterntaler + Verlauf der Events im Portal |
| Kachel „Adventskalender“ | Feiertage |
| Kachel „Tagesaufgaben“, Kachel in der Statistik | Tagesaufgaben |
| Grabsteine auf der Karte und die Liste darunter | Grabsteine |

Ist Events, Sterntaler, Feiertage oder Tagesaufgaben aus, blendet das Portal den Tab bzw. die Kachel aus. Der Tab
„Statistik“ bleibt mit den alten Zahlen stehen (ohne Statistik-Pack kommen nur keine neuen dazu, die Uhrzeit im Kopf
folgt dann der Uhr des Geräts). Die gespeicherten Daten im Portal bleiben in jedem Fall liegen.

## Wie es funktioniert

- Eine **Funktion** ist ein Behavior Pack samt den Resource Packs, von denen es laut `manifest.json` abhängt. Das
  Portal liest dafür die Ordner `behavior_packs/` und `resource_packs/` der Welt. Nichts ist fest verdrahtet, neue
  Packs erscheinen von selbst.
- **Ausschalten** entfernt die Einträge aus `world_behavior_packs.json` und `world_resource_packs.json`.
  **Einschalten** hängt sie mit der installierten Version wieder an. Die Pack-Ordner bleiben immer liegen.
- Geschrieben wird **in place**, so bleiben Besitzer (`minecraft`) und ACL gleich. Vorher landet eine Sicherung
  beider Dateien in `/var/lib/mcportal/backups/packs/<zeit>/` (die letzten 20). Schlägt das Schreiben fehl,
  spielt das Portal die Sicherung sofort zurück.
- **Was läuft**, liest das Portal aus den „Pack Stack“-Zeilen, die Bedrock bei jedem Start ins Log schreibt (mit
  UUID). Wann zuletzt geschaltet wurde, steht in `/var/lib/mcportal/packs.json`. So unterscheidet das Portal
  „wartet auf Neustart“ von „nicht gestartet“.
- Jede Änderung steht im Protokoll (`PACK_ON`/`PACK_OFF`).
- **Was ein Pack außerhalb seiner selbst hinterlässt, räumt das Portal mit dem Klick auf** (`ON_SWITCH` in
  `packs.py`): die Titel der Erfolge (Nachricht ans laufende Pack) und die Spielregel `keepinventory` der Grabsteine
  (Konsolenbefehl). Die Spielregel steckt in der Welt und überlebt den Neustart. Läuft der Server beim Klick nicht,
  merkt sich das Portal den Befehl (`owed` in `/var/lib/mcportal/packs.json`) und schickt ihn nach dem nächsten
  „Server started.“.
- Während eines Updates oder Neustarts lehnt das Portal das Schalten ab (409).

## Zusammenspiel mit den Scripts

- **`deploy/install.sh`** gibt dem Portal `rw` auf die beiden Pack-Listen (ACL, wie bei `allowlist.json`). Fehlt
  `world_resource_packs.json`, wird sie leer für `minecraft` angelegt. `setup.sh --install` bekommt das über
  install.sh automatisch.
- **`provision/verify.sh`** meldet ein ausgeschaltetes Pack als HINWEIS, nicht als Fehler, und prüft die
  Schreibrechte des Portals auf die Pack-Listen.
- **`deploy/world-pack.sh apply`** aktualisiert bei einem ausgeschalteten Pack nur die Dateien. Es bleibt aus,
  ohne Neustart. Einschalten geht dann im Portal.
- Ein **Update-Rollback** stellt die Welt mitsamt ACLs wieder her (`tar --acls`).
- Neue Server (`setup.sh --install`) starten mit allen Funktionen an (`provision/packs.list`), **außer den eigenen
  Dimensionen**. Himmelswelt, Uhrwerkstadt, Nordpol und Hexenmoor (und später jede weitere Dimension) stehen in `packs.list` mit dem dritten Wort
  `off`: Sie sind **bereits installiert, müssen aber erst aktiviert werden** – hier im Tab „Funktionen“, Schalter
  „Himmelswelt“, „Uhrwerkstadt“, „Nordpol“ bzw. „Hexenmoor“, dann der angebotene Neustart. Grund: Eine Dimension lässt sich nicht rückstandslos wieder aus einer
  Welt nehmen (Ausschalten lässt sie und alles Gebaute in der Welt liegen), und ihr Aufbau belastet den Server
  eine halbe Stunde im Hintergrund. Ein Server, auf dem sie schon läuft, behält sie bei Updates eingeschaltet.

## Geprüft

Am 2026-11-06 in einer Wegwerf-VM (frisches Ubuntu 24.04, WSL2), nach `setup.sh --install` mit der README-Zeile:

- `install.sh` vergibt die ACL, `verify.sh` meldet „Portal schaltet Funktionen“ OK.
- Wegpunkte, Events, Spawnfackel und Blaupause ausgeschaltet. `world_resource_packs.json` ist danach `[]`, Besitzer
  `minecraft` und ACL `mcportal:rw` bleiben. Nach dem Neustart stehen nur noch Statistik und Erfolge im „Pack Stack“,
  keine Script-Fehler. `verify.sh` meldet die vier als HINWEIS, die Spielregeln bleiben erhalten.
- Event starten bei ausgeschalteten Events: 409.
- `world-pack.sh mcportal_spawntorch apply` bei ausgeschalteter Spawnfackel: Dateien aktualisiert, bleibt aus,
  kein Neustart.
- Spawnfackel wieder eingeschaltet: „⏳ an nach Neustart“, nach dem Neustart „✓ an“. Das Protokoll zeigt alle
  `PACK_OFF`/`PACK_ON`.
- Oberfläche lokal mit dem Fake-Server: Warndialog, Zustände, „Jetzt neu starten“, Handy-Breite. Ohne Anmeldung
  nur Übersicht, Statistik, Karte, Funktionen. Admin-APIs antworten mit 401, die Funktionen-Liste zeigt nur
  Laufendes mit Rezepten und allen Bildern. Nach Events aus + Neustart ist der Events-Tab weg, und das Bild eines
  ausgeschalteten Items gibt 404.
- Unit-Tests `tests/test_packs.py` (15), die ganze Suite läuft durch.

## Änderung M17

1. **Was:** Neuer Portal-Dienst `app/services/packs.py` mit `GET /api/packs` und `PUT /api/packs/{funktion}`
   (nur Admin) sowie `GET /api/features` und `/api/features/icons/…` (für alle: was läuft, mit Rezepten), dazu
   der Tab „Funktionen“ (`app/web/packs.js`) und der Tab „Welt“ für Wetter/Tageszeit und das Feld `packs` im öffentlichen Status
   (welche Funktionen aus sind, ob ein Neustart nötig ist). `ServerFiles` liest und schreibt die Pack-Listen der
   Welt. Events-Endpunkte geben 409 zurück, wenn das Events-Pack aus ist. `install.sh` vergibt die ACL,
   `verify.sh` und `world-pack.sh` beachten ausgeschaltete Packs.
2. **Warum:** Andere Nutzer sollen auch reines Minecraft spielen können, ohne eigene Items, aber mit Statistik
   und Erfolgen.
3. **Dateien auf dem Server:** ACL `u:mcportal:rw` auf `worlds/<Welt>/world_behavior_packs.json` und
   `world_resource_packs.json` (steht in `/var/lib/mcportal/acl-added.txt`, `uninstall.sh` nimmt sie wieder
   weg). Neu: `/var/lib/mcportal/packs.json`, `/var/lib/mcportal/backups/packs/`.
4. **Backup:** vor jedem Schalten automatisch (s. o.). `install.sh` legt wie immer
   `/var/lib/mcportal/backups/<zeit>_pre_portal_install/` an.
5. **Rückgängig:** einschalten bzw. ausschalten im Portal. Von Hand: die Sicherung aus
   `/var/lib/mcportal/backups/packs/<zeit>/` zurückkopieren (`cat sicherung > datei`, damit die ACL bleibt) und
   Minecraft neu starten.

Auf einem laufenden Server installieren (danach im Portal neu laden):

```bash
sudo bash ~/mcfs/mcportal/deploy/install.sh
```
