# Eigene Dimensionen bauen – Nachschlagen statt Suchen

Stand: 2026-12-14, aus dem Code der drei Dimensionen erhoben (Himmelswelt `mcportal_skybound`, Uhrwerkstadt
`mcportal_uhrwerk`, Nordpol `mcportal_nordpol`). **Vorlage ist der Nordpol**, er ist die jüngste und schlankste.
Weicht diese Seite vom Code ab, gilt der Code – dann diese Seite gleich mitkorrigieren.
`P` = `mcportal/minecraft-pack`.

## 1. Verhaltenspack

- `P/mcportal_<name>/manifest.json`: `format_version` 2, `min_engine_version [1,26,60]`, Module `data` + `script`
  (`"entry": "scripts/main.js"`). Abhängigkeiten: `@minecraft/server` mit Version `@SERVER_API@` und die UUID des
  Grafik-Packs. `@SERVER_API@` setzt die Installation ein (`SERVER_API=2.10.0` in `mcportal/provision/setup.sh` und
  `mcportal/deploy/world-pack.sh`).
- `dimensions/<name>.json`: `format_version "1.26.50"`, Kennung `mcfs:<name>`,
  `minecraft:dimension_height {min_y: -64, height_range: 384}`, `minecraft:generation {generator_type: "void"}`,
  `minecraft:default_biome {biome: "mcfs:<name>"}`. Bei allen drei gleich bis auf die Kennung.
- `biomes/<name>.biome.json`: `format_version "1.21.110"`, `minecraft:climate`, `minecraft:tags`.
  **Das Biom steht im Chunk: nie umbenennen.**
- Ordner je nach Bedarf: `entities/`, `items/`, `recipes/`, `loot_tables/`, `blocks/` (Nordpol hat keine eigenen
  Blöcke), `scripts/`, `tests/`.
- Die Himmelswelt braucht zusätzlich `@minecraft/server-ui` 2.2.0.

## 2. Grafik-Pack

- `manifest.json`: Modul `resources`, **`"capabilities": ["pbr"]`** (sonst ist Lebendige Grafik in der ganzen Welt
  gesperrt), `min_engine_version [1,26,60]`.
- `biomes/<name>.client_biome.json` (`format_version 1.21.70`): `minecraft:sky_color`,
  `minecraft:fog_appearance {fog_identifier}`, Wasser-, Gras-, Laubfarbe.
- `fogs/mcfs_<name>_fog_setting.json` (`format_version 1.16.100`, `render_distance_type "fixed"`). Zweiter Dunst für
  einen Zustand (Sturm) als eigene Datei, geschaltet je Spieler mit `fog @s push <id> <name>` / `fog @s remove`.
- **Lebendige Grafik:** Die Dunstfarbe kommt dort vom Horizont der Atmosphäre, nicht aus `fog_color`. Abhilfe:
  `atmospherics/mcfs_<name>_atmospherics.json` + `minecraft:atmosphere_identifier` im client_biome (bisher nur in
  der Uhrwerkstadt). Gilt je Biom, nicht je Gebiet. Immer in beiden Grafik-Modi ansehen.
- `texts/languages.json` (`["de_DE","en_US"]`) + `.lang` (`item.mcfs:x=`, `entity.mcfs:x.name=`,
  `item.spawn_egg.entity.mcfs:x.name=`, Blöcke `tile.<id>.name=`).
- Gegenstände: `textures/item_texture.json`. Wesen: `entity/*.entity.json`, `models/entity/*.geo.json`,
  `animations/`, `render_controllers/`, Rüstung über `attachables/`.
- Eigene Blöcke: `blocks.json`, `textures/terrain_texture.json`, `textures/flipbook_textures.json`, `models/blocks/`.
- Jede Änderung am Grafik-Pack braucht eine neue Version in **beiden** Manifesten.

## 3. Das Land entsteht per Script

- `scripts/core.js` (ohne Spiel-Import): `REGION = 64`, Blockregister `B(id, states, kind)`, Klasse `Buf`
  (`set/col/box/area/boxes()`); `boxes()` fasst zu Quadern `[x0,y0,z0,x1,y1,z1,blockIndex]` zusammen und stellt
  nicht tragende Blöcke ans Ende (Blöcke, die Halt brauchen, kommen nach den festen).
- `scripts/plan.js` (Nordpol) bzw. `gen.js` mit Seed (Himmelswelt, Uhrwerkstadt): Orte, Höhen, `makeWorld()`,
  `regions(world)` (nächste zuerst), `START`-Zustand, `regionJob`, `changeBoxes(world, rx, rz, von, nach)` für
  Zustandswechsel der Geschichte. Läuft ohne Spiel, deshalb mit `node --test` prüfbar und als Bild zeichenbar.
- Bauschleife `build()` in `scripts/main.js`. Nordpol: `GEN_VERSION = 1`, `READY_AFTER = 12` (Regionen, bevor
  jemand reisen darf), `BATCH = 1500` Quader je Tick, `SLICE_MS = 12`, `FALLBACK`-Block.
  - Je Region ein Ticking-Bereich über `loadArea` (nie `createTickingArea` direkt: wirft bei vorhandenem Namen),
    dann warten, bis `getBlock` antwortet. **Die letzten 4 Bereiche gehalten lassen**, sonst sechsmal langsamer.
  - Setzen mit `dim.fillBlocks(new BlockVolume(...), permutation)`, bis zu 5 Runden für misslungene Quader.
    `fillBlocks` mit `blockFilter` auf Luft setzt in nie berührtem Raum stillschweigend nichts.
  - Fortschritt in der Welt-Eigenschaft `<kürzel>:built` = `{v, done, clean}`; ein Neustart setzt bei `done` fort.
    Andere `v` oder `clean:true` räumt jede Region erst leer.
  - **`GEN_VERSION` auf einer bespielten Welt nie ändern** (baut alles neu).
- Größenordnung: Nordpol 60 Regionen, rund 107.000 Quader, 25 s auf einem Testserver. Uhrwerkstadt 420 Regionen,
  191 s auf einem Testserver, auf einem schwachen Server geschätzt 7–12 min. Himmelswelt rund 2,5 Mio. Quader,
  12 min auf zwei Kernen.

## 4. Reise

- Nordpol: Gegenstand `mcfs:schneekugel` mit Werkbank-Rezept; `world.afterEvents.itemUse` → `travelIn` /
  `travelHome` (60 Ticks Entprellung). Himmelswelt und Uhrwerkstadt: baubares Tor (Rahmenblock, sechs Bildblöcke,
  Zünder per `world.beforeEvents.playerInteractWithBlock`, Tore in `<kürzel>:gates`, höchstens 60).
- Rückweg: Spieler-Eigenschaft `<kürzel>:return` = `{d,x,y,z}`, sonst der Welt-Spawn.
- Befehl `/<name> …|heim|info`; nackt oder `hin` nur für Operatoren (`playerPermissionLevel`).
- Leere: `runInterval(…, 10)` setzt jeden unter `FALL_Y` auf den letzten festen Boden zurück (`slow_falling`).
- Hinweis beim ersten Betreten: `playerSpawn` mit `initialSpawn`, Spieler-Eigenschaft `<kürzel>:told`.
- Ortsnamen: `onScreenDisplay.setTitle`.

## 5. Geschichte und Zustand

- Regeln ohne Spiel-Import in `scripts/tasks.js` (testbar), gespielt von `scripts/quest.js` (`startQuest`).
- Welt-Eigenschaften: `<kürzel>:story`, `<kürzel>:built`, `<kürzel>:fauna_off`. Spieler: `:return`, `:told`, `:ach`
  und je Belohnung eine.
- Feste Figuren (Elfen): alle 100 Ticks prüfen, je Platz eine, per Tag `np_elf_<id>`, nachsetzen nur, wenn ein
  Spieler in 40 Blöcken ist, Überzählige entfernen. Fundstücke genauso (`mcfs:fund`, Tag, Variante per
  `triggerEvent`).
- Tiere: keine Spawn-Regeln, nur das Script setzt. `tendFauna()` alle 200 Ticks, Tag `mcfs_<kürzel>_wild`,
  Obergrenze nah 8 / gesamt 28 (Nordpol), fern von Spielern abräumen, beim Zähmen Tag entfernen.

## 6. Wesen, Gegenstände, Werkzeuge

- Erzeuger unter `mcportal/tools/`: `make_nordpol.py` (+ `make_nordpol_story.py`), `make_skybound.py`,
  `make_sky_fauna.py`, `make_sky_fauna_defs.py`, `make_uhrwerk.py`, `make_uhrwerk_fauna.py <bedrock-samples>`,
  `make_uhrwerk_models.py`, `make_uhrwerk_boots.py`. Aufruf `python -I tools/make_<x>.py [vorschau-ordner]`.
  Manifeste und `scripts/` von Hand; nach jedem Erzeugerlauf beide Versionen erhöhen.
- Eigenes Wesen heißt eigenes Modell und eigene Textur, nie nur Tönung.
- Verhalten eines Spieltiers übernehmen: `runtime_identifier`. In eigenen Dimensionen gibt es keine Schneedecke
  (`is_snow_covered` ist falsch).
- `minecraft:pushable` gibt es im Schema nicht (Wesen lädt dann gar nicht).
- Versteckte Gegenstände (`menu_category none`) kennen `give`/`clear`/`replaceitem` nicht.
- Z-Fighting: Regeln in `docs/31-z-fighting.md`, Prüfer `python -I tools/check_zfight.py`.

## 7. Konsole und Befehle

- `system.afterEvents.scriptEventReceive`, Kennung `mcfs:<name>`: `selftest`, `rebuild`, `go <spieler>`,
  `tp <spieler> x y z`, `fauna [on|off|clear]`, `reset story|world|all`, `story [<spieler>] …`.
- Slash-Befehle in `system.beforeEvents.startup` über `customCommandRegistry.registerCommand`
  (`permissionLevel: CommandPermissionLevel.Any`, ein optionaler String-Parameter).
- Die Startzeile muss genau `${TAG} {"v":1,"started":true}` lauten (`mcportal/tests/test_pack_startline.py`).

## 8. Portal

- `mcportal/provision/packs.list`: `behavior mcportal_<name> off` und `resource mcportal_<name>_rp off`
  (Dimensionen sind installiert, aber aus).
- Der Schalter im Tab „Funktionen“ entsteht von selbst (`group_features()` in `mcportal/app/services/packs.py`).
- Karte „… zurücksetzen“ (Pflicht für jede Dimension), Vorbild Nordpol: `app/web/index.html` (`#world-np`),
  `app/web/packs.js` (`NP_FEATURE`, `npRun`), `app/main.py` (`NORDPOL_PACK`, `POST /api/nordpol/reset`),
  `app/adapters/bedrock/commands.py` (`NORDPOL_RESETS`, `nordpol_reset`), dazu `adapters/base.py`,
  `adapters/bedrock/__init__.py`, `adapters/fake.py` (`nordpol_reset_live`).
- Karussell der Welten: `app/web/worlds.js`, neuer Eintrag oben in `WORLD_NEWS` = `{pack, img, alt, title, text}`,
  Bild 900 × 300 PNG in `app/web/` (Vorbild `tools/nordpol_card.mjs`).
- Gegenstände und Rezepte zeigt das Portal von selbst (`custom_items()` / `recipes()` in `packs.py` lesen
  `items/*.json`, `item_texture.json`, `terrain_texture.json`).
- Erfolge lose koppeln: `system.sendScriptEvent("mcfs:ach_ext", json)` mit `{v:1,source,forget:true}`,
  `{v:1,source,add:{id,group,counter,tiers:[{at,name,desc,title?}]}}`, `{v:1,source,set:{player,counters}}`;
  auf `mcfs:ach_hello` neu anmelden. **Titel höchstens 24 Zeichen**, sonst fällt der ganze Erfolg weg
  (`docs/05-erfolge.md`).

## 9. Installation und Doku (in derselben Änderung)

- `packs.list` genügt für die Installation: `setup.sh` und `world-pack.sh` gehen die Liste durch und kennen `off`.
- Texte: `README.md` (Pack-Liste, Doku-Verzeichnis), `mcportal/README.md`, `docs/15-installation.md`,
  `docs/16-funktionen-schalten.md` (Übersicht, Abhängigkeitstabellen, was beim Ausschalten verschwindet),
  `docs/05-erfolge.md` (Quellen der Erfolge), neue Seite `docs/NN-<name>.md` mit M-Nummer.

## 10. Tests

- Je Pack: `node --test P/mcportal_<name>/tests/<datei>.test.mjs` (jede Datei einzeln nennen).
- Portal: `python -m unittest discover -s tests -t .` in `mcportal/`.
- Feste Pack-Listen, in die eine neue Dimension eingetragen werden muss: `tests/test_packs.py` (Funktionsmenge),
  `tests/test_selfupdate.py` (die ausgeschalteten), `tests/test_worlds_card.py` (jedes ausgeschaltete
  Verhaltenspack hat ein Bild 900 × 300), dazu ein eigener Test wie `tests/test_nordpol.py` für das Zurücksetzen.
- Allgemein greifen: `VibrantVisualsTest` (`pbr`), `test_pack_startline.py`, `test_models.py` (Z-Fighting).
- Vorschau: `node mcportal/tools/nordpol_preview.mjs <ordner>`.
- Auf den Testserver: `.claude/skills/mcfs-test-vm/scripts/vm-apply.sh [--portal] <pack>…` (Grafik-Pack zuerst,
  ein Neustart). Der Dienst erlaubt nur 4 Starts in 15 Minuten.

## 11. Erkenntnisse aus dem Hexenmoor (M34, 2026-12-14)

- **Brauen mit eigenen Gegenstaenden geht.** `minecraft:recipe_brewing_mix` (`format_version 1.20.10`,
  `tags: ["brewing_stand"]`, `input`/`reagent`/`output`) nimmt eigene Items als Eingang und Ausgang; der Seltsame
  Trank heisst `minecraft:potion_type:awkward`. Beweis ohne Spieler: `scriptevent mcfs:hexenmoor brewtest` fuellt
  einen echten Braustand (Slot 0 Zutat, 1-3 Flaschen, 4 Lohenstaub; Wasserflaschen per
  `replaceitem block x y z slot.container 1 potion 1 0`) und liest nach 20 s das Ergebnis.
- **Trinkbarer Gegenstand:** `minecraft:food` (`can_always_eat`, `using_converts_to: minecraft:glass_bottle`) +
  `minecraft:use_animation: "drink"` + `minecraft:use_modifiers`; Wirkung im Script bei
  `world.afterEvents.itemCompleteUse`.
- **Block mit altem und neuem Namen:** im Blockregister beide mit ";" trennen (`iron_chain;chain`); `permutations()`
  in `main.js` probiert sie der Reihe nach. Vorschau und Tests nehmen den ersten.
- **Zu-Fuss-Test** (`tests/plan.test.mjs`, Breitensuche ueber Stehflaechen in halben Bloecken): findet Treppen, die
  eine spaeter gemalte Decke wieder abschneidet. Bei jedem Gebaeude mit Stockwerken uebernehmen.
- **Python 3.10 auf dem Entwicklungs-PC kennt `tomllib` nicht:** Portal-Tests laufen auf dem Testserver
  (`tar` nach `/tmp/...`, `/opt/mcportal/venv/bin/python -m unittest discover -s tests -t .`).
- Eine Dimension ohne Wesen und ohne eigene Bloecke baut sich in Sekunden (64 000 Quader in 20 s auf dem Testserver).
- Ohne Geschichte hat die Reset-Karte nur einen Schalter (Land neu); die drei Modi `story|world|all` bleiben im
  Befehl, damit die Karte spaeter nur einen Schalter dazubekommt.
- **Moos leuchtet:** `moss_block` und `moss_carpet` nehmen die Grasfarbe des Bioms nicht an und stehen in einer
  dunklen Dimension hellgruen da. `grass_block` wird getoent. Im Hexenmoor liegt deshalb nirgends Moos.
- **Falltuer als Fensterladen:** `direction` 0..3 = Ost, West, Sued, Nord ist die Seite, zu der sie schaut; offen
  steht sie an der GEGENUEBERLIEGENDEN Kante ihres Blocks (im Spiel gesehen: `direction: 2` steht an der Nordkante).
  Fuer die anderen drei Richtungen ist das abgeleitet, nicht gesehen.
- **Fassade mit Tiefe** (`facade()` in `hut.js`): eine Wand wird entlang ihres Laufs beschrieben (a = Koordinate
  entlang, Tiefe 1 = Fachwerk vor der Wand, 0 = Gefache, -1 = Glas dahinter). Eine Funktion fuer alle vier
  Himmelsrichtungen statt vier Kopien; `keep`/`bare` sparen Tuer, Kamin und Erker aus. Fuer jedes Gebaeude uebernehmen.
- **Was etwas ersetzt, entfernt das Alte im selben Schritt** (alte Fenster, Vordach, Lampen): sonst bleiben Reste in
  der Ebene davor stehen, weil spaeter Gemaltes nur seine eigenen Bloecke ueberschreibt.
- **Vorschau von vier Seiten:** `elev()` in `tools/hexenmoor_preview.mjs` zeichnet ein Gebaeude so, wie man es von
  Sueden, Norden, Westen, Osten sieht.
- **Wesen und Geschichte (0.2.x):** Regeln ohne Spiel in eine eigene Datei (`tasks.js`, Zonen und Auswahl in
  `fauna.js`), damit `node --test` sie prueft; das Spiel dazu in `quest.js`. Keine `spawn_rules`: ein Script fuellt
  alle zehn Sekunden die Umgebung der Spieler bis zu festen Obergrenzen.
- **Schema-Fallen bei Wesen:** `behavior.random_hover.hover_height` ist ein Objekt `{min,max}`, keine Liste;
  `behavior.random_fly` kennt weder `y_offset` noch `avoid_damage_blocks`. Ein einziger solcher Fehler laesst das
  ganze Wesen nicht laden - nach jedem Einspielen das Log nach `failed to load from JSON` durchsuchen.
- **Jedes Wesen einmal herbeirufen:** Ticking-Area in der Dimension anlegen, `summon`, `testfor`, Ereignisse per
  `event entity` ausloesen, aufraeumen. Geht ohne Spieler und zeigt, ob alle Dateien geladen sind.
- **Warten auf den Aufbau:** Die Zeile `build":"done` kommt nur, wenn wirklich gebaut wurde. Steht das Land schon,
  haengt ein `until grep` darauf fuer immer - stattdessen `selftest` schicken und dessen Antwort lesen.
