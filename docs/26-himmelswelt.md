# Himmelswelt (Änderung M27)

Stand: 2026-12-02 · Packs `mcportal_skybound` 3.0.3 (Verhalten) + `mcportal_skybound_rp` 3.0.3 (Grafik) ·
im Spiel: Himmelstor, `/skybound` · Aufbau der 826 Regionen auf einem Server mit 2 Kernen: 17 bis 35 Minuten

> **Erst aktivieren:** Auf einem neu installierten Server ist die Himmelswelt **bereits installiert, aber
> ausgeschaltet**. Einschalten: Portal → Tab „Funktionen“ → „Himmelswelt“ → Schalter, dann der angebotene Neustart.
> Erst dann entsteht die Dimension. Sie lässt sich danach nicht mehr rückstandslos aus der Welt nehmen
> ([Installation](15-installation.md), [Funktionen schalten](16-funktionen-schalten.md#zusammenspiel-mit-den-scripts)).
>
> **Abhängigkeiten:** `mcportal_skybound` braucht sein Grafik-Pack `mcportal_skybound_rp` (im Manifest), dort liegen
> die Texturen der eigenen Blöcke und Gegenstände, die Namen und der Dunst der Reiche. Andere Packs braucht es
> nicht, und kein anderes Pack baut darauf auf. Flüge mit der Regenbogenelytra zählen die Statistik, die Erfolge
> und die Tagesaufgaben von selbst als „Elytra“ – sie ist eine echte Elytra; dafür braucht keines der Packs das andere.
> **Lose:** Die [Erfolge der Himmelswelt](#erfolge) zeigt und verkündet das Pack `mcportal_achievements` **ab 1.5.0**
> (Nachrichten `mcfs:ach_ext`, `mcfs:ach_hello`). Fehlt es, gibt es keine Erfolge; die Himmelswelt zählt weiter.
> Die Tagesaufgaben (`mcportal_daily` **ab 1.1.0**) bieten die Aufgabe „100 Blöcke in der Himmelswelt“ nur an,
> solange es die Dimension gibt; das Portal zeigt seine Karte „Neu: die Himmelswelt“ nur, solange das Pack läuft (ein Blatt im Karussell der
> eigenen Welten auf der Startseite, zusammen mit der [Uhrwerkstadt](28-uhrwerkstadt.md#im-portal)).
> **Einzeln entfernen geht nicht folgenlos:** Ohne das Pack löscht Minecraft die eigenen Blöcke der Inseln, sobald
> es die Chunks lädt, und die Fundstücke und Himmelsherzen aus Inventaren und Truhen. Regenbogenelytren bleiben
> als Elytren erhalten (mit Namen, unzerstörbar), verlieren aber ihre schimmernden Flügel. Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Eine eigene Dimension `mcfs:skybound`: eine Scheibe von 2.000 Blöcken Durchmesser aus rund 600 begehbaren Inseln
über einem Wolkenmeer. In der Mitte liegen die Himmelswiesen mit der Startinsel, darum sechs Reiche wie
Tortenstücke. Jedes Reich hat eigene Inselformen, eigenes Gestein, eigene Pflanzen, eigenen Dunst und ein
Wahrzeichen mit einem Lichtstrahl, an dem man ein Fundstück bekommt. Die Fundstücke setzt man in die sechs Säulen
der Startinsel ein. Leuchten alle sechs, erwacht der Altar in der Mitte und gibt das **Himmelsherz**.

Hinein führt ein **Himmelstor**, das man in der Oberwelt baut. Der Aufhänger ist der **zerbrochene Regenbogen**:
Seine sechs Farben sind in die sechs Reiche gefallen, der Himmel dort oben ist fahl. Jede Säule, die leuchtet, gibt
eine Farbe zurück. Leuchten alle sechs, steht der Regenbogen wieder über der Startinsel, das Himmelsherz erwacht,
und aus ihm wird die Regenbogenelytra.

> **Seit 3.0.0 ohne Himmelswal.** Bis 2.9.4 zog ein Wal aus Blöcken durch die Reiche. Sein ständiges Weiterrücken
> kostete zu viel Rechenzeit für schwache Server (ein Schritt pro Sekunde, auf einem Testserver 45 ms, auf einem
> schwachen Laptop geschätzt das Vier- bis Fünffache). Er ist mit einem Schalter abgestellt (`WHALE = false` in `scripts/main.js`);
> seine Dateien, Blöcke und Tests liegen weiter im Pack. Die Abschnitte unten, die ihn beschreiben, gelten für
> diesen abgeschalteten Teil.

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

## Der zerbrochene Regenbogen

| Was | Wie |
|---|---|
| **Die Geschichte** | Über der Himmelswelt stand einst ein Regenbogen. Er ist zerbrochen, jede seiner sechs Farben ist in ein Reich gefallen und steckt dort im Fundstück. |
| **Fahler Himmel** | Solange die Säule eines Reichs schläft, ist sein Dunst grau wie an einem bedeckten Tag und reicht nur rund zwei Drittel so weit. Das sieht jeder, der das Reich betritt; unter dem Namen des Reichs steht „Dem Himmel fehlt sein Rot“ (oder die jeweilige Farbe). |
| **Eine Farbe kehrt zurück** | Wer eine Säule weckt, bringt die Farbe ihres Reichs zurück: Der Dunst dort hat ab sofort seine Farbe. Alle lesen „Rot kehrt in den Himmel zurück (3 von 6)“. |
| **Welche Farbe wo** | Kirschgärten Rot · Herbsthain Orange · Wolkenbänke Gelb · Versunkene Ruinen Grün · Sturmklippen Blau · Kristallriff Violett. |
| **Die Startinsel** | bleibt fahl, bis alle sechs Farben zurück sind. |
| **Der Regenbogen** | Mit der sechsten Säule wächst über der Startinsel ein Bogen aus sechs leuchtenden Bändern, von West nach Ost über den Altar, rund 130 Blöcke breit und 45 über der Insel. Rot außen, Violett innen. |
| **Stand** | `/skybound info` zeigt die sechs Farben, die zurückgekehrten bunt, die fehlenden grau. |

**Das kostet keine Rechenzeit.** Der Dunst ist eine Einstellung je Spieler, die nur gewechselt wird, wenn jemand
ein Reich betritt oder eine Säule geweckt wird. Den Bogen (4.380 Blöcke) setzt das Script ein einziges Mal, in
zwei Sekunden, nur in freie Luft; schlafen die Säulen wieder, nimmt es genau seine eigenen Blöcke zurück.
Regeln und Maße: `scripts/rainbow.js`, im Spiel `scripts/rainbow_game.js`. Die sechs Bänder sind eigene Blöcke
(`mcfs:rainbow_<farbe>`, Licht 12, nicht im Kreativ-Menü), der fahle Dunst sind sieben weitere Dunst-Dateien
(`fogs/mcfs_sky_<reich>_fahl_fog_setting.json`).

## Der Himmelswal (abgeschaltet)

So war er bis 2.9.4, und so käme er mit `WHALE = true` zurück:

## Wesen (Probelauf, nur Branch `test`, 3.1.1)

Der Probelauf klärt, ob eigene Wesen
(Modell, Animation, Verhalten, Erscheinen) tragen, bevor die Uhrwerkstadt darauf baut.

| Wesen | Art | Wo vor allem | Was es tut |
| --- | --- | --- | --- |
| **Wolkenschaf** | friedlich | Himmelswiesen, Wolkenbänke, Kirschgärten | läuft umher, folgt Weizen, flieht bei Schlägen, lässt 0–1 weiße Wolle |
| **Himmelshirsch** | neutral, zähmbar | Wiesen, Herbsthain, Sturmklippen | wild: stößt zurück, wenn man ihn schlägt (1 Herz), beruhigt sich nach 8 Sekunden; mit Äpfeln zähmen, dann reiten (ohne Sattel), bleibt für immer und wehrt sich nie |
| **Glimmfalter** | friedlich, fliegt | Kristallriff, Kirschgärten, Ruinen | schwebt 1–4 Blöcke über dem Boden, kommt zu Leuchtbeeren; Flügelränder leuchten im Dunkeln |

- **Obergrenze:** höchstens 6 Wesen im Umkreis von 48 Blöcken um einen Spieler, 24 in der ganzen Himmelswelt
  (`scripts/fauna.js`). Alle zehn Sekunden füllt `scripts/fauna_game.js` die Umgebung der Spieler auf, 20–40 Blöcke
  entfernt, auf freiem Inselboden. Ist niemand oben, läuft nichts.
- **Verschwinden:** Weiter als 64 Blöcke von jedem Spieler entfernt nimmt das Spiel sie selbst weg
  (`minecraft:despawn`), ohne Script. Gezähmte Hirsche bleiben (`minecraft:persistent`).
- **Keine Spawnregel, nur das Script (seit 3.1.1).** Der Versuch in 3.1.0 hat gezeigt, dass das Spiel in einem
  eigenen Biom einer eigenen Dimension von selbst Wesen setzt (neun Schafe in einer Minute). Die Regel ist trotzdem
  wieder draußen: Sie kennt keine feste Obergrenze und keine Reiche (die Himmelswelt ist ein einziges Biom), und
  sie lässt sich nicht schalten. Was ohne das Script erscheint (Spawn-Ei, `/summon`), steht im Log unter `fauna.other`.
- **Dateien:** `entities/`, `loot_tables/` (Verhalten); `entity/`, `models/entity/`,
  `textures/entity/`, `animations/`, `render_controllers/mcfs_fauna…` (Grafik). Erzeugt von
  `tools/make_sky_fauna.py` (Modelle, Texturen) und `tools/make_sky_fauna_defs.py` (alles andere).
- **Konsole:** `scriptevent mcfs:skybound fauna` (Zählung), `fauna on|off`, `fauna herd <art> <spieler>`, `fauna clear`.
- **Selbst gesehen (Testserver, 2026-12-02):** alle drei werden gezeichnet, laufen und fliegen; Reiten per Konsole
  (`event entity … mcfs:on_tame`, `ride … start_riding`) und Steuern mit W gehen. Im Spiel bestätigt: Locken und Zähmen mit Äpfeln, Aufsitzen per Rechtsklick,
  Leuchten bei Nacht, wilder Hirsch stößt zurück und beruhigt sich (etwas später als nach 8 Sekunden).
  Nach dem Entfernen der Spawnregel (3.1.1): in 100 Sekunden nichts von selbst erschienen, Bestand stabil.
- **Last (Testserver, 2026-12-02, eine Messung über je 60 s):** Server mit einem Spieler auf der Startinsel 6,2 % eines
  Kerns, mit 24 Wesen um ihn herum 7,7 % – also rund 1,5 Prozentpunkte für die volle Obergrenze. Hochgerechnet auf
  einen schwachen Server (Faktoren 2 bis 3,7) etwa 3 bis 6 Prozentpunkte, solange jemand oben ist; sonst nichts. Gemessen mit
  `.claude/skills/mcfs-test-vm/scripts/vm-measure-fauna.sh`. **Nicht gemessen:** ein schwacher Server selbst und was das
  Zeichnen auf den Geräten der Kinder kostet.
- **Rückweg:** Packs 3.0.3 von `main` wieder einspielen; übrige Wesen mit `kill @e[family=mcfs_sky]` entfernen.

## Die Regenbogenelytra

| Was | Wie |
|---|---|
| **Rezept** | Eine Elytra (auch eine abgenutzte) und ein Himmelsherz, formlos an der Werkbank. Das Himmelsherz wird verbraucht; am Altar gibt es ein neues. |
| **Das Himmelsherz verrät es** | Wer sich am erwachten Altar ein Himmelsherz nimmt, liest das Rezept im Chat und bekommt es ins Rezeptbuch (`recipe give`). Vorher schaltet nichts im Spiel das Rezept frei. Wer den Altar später noch einmal anklickt, wird erinnert. |
| **Fliegen** | Wie mit jeder Elytra, auch mit Feuerwerk – sie ist eine echte `minecraft:elytra`. |
| **Haltbarkeit** | Sie nutzt sich niemals ab. Der Balken zeigt immer 425 von 432, also voll. Reparieren ist nie nötig. |
| **Aussehen** | Getragen sind die Flügel kräftig bunt: Schräge Regenbogenbänder wandern über sie (24 Bilder, zehn in der Sekunde). Darüber zieht der Schimmer verzauberter Dinge, bunt statt violett. Dafür trägt sie von selbst Haltbarkeit III. Der Name steht in Regenbogenfarben. Im Inventar sieht sie aus wie eine verzauberte Elytra. |
| **Statistik** | Flüge zählen wie mit jeder Elytra: in der Statistik als „Elytra“, für den Erfolg „Überflieger“ und in den Tagesaufgaben. |

**Warum eine echte Elytra?** Bedrock lässt nur `minecraft:elytra` gleiten; ein eigener Gegenstand kann das nicht
(der Server 1.26.66 kennt keine Gleiter-Komponente). Das Rezept gibt deshalb den Gegenstand `mcfs:regenbogenelytra`
mit eigenem Bild, und das Script tauscht ihn binnen einer Sekunde im Inventar gegen eine Elytra mit Namen,
Beschreibung, dem Merkmal `mcfs:rainbow`, `unbreakable` und Haltbarkeit III (für den Schimmer). Weil sie eine echte Elytra ist, meldet das Spiel
„gleitet“ – darauf hören Statistik, Erfolge und Tagesaufgaben.

**Woran erkennt das Grafik-Pack sie?** Es kann das Merkmal nicht lesen, nur die Abnutzung. Eine Regenbogenelytra
zeigt deshalb immer genau **7 Punkte Abnutzung**; dafür zeichnet das Pack die bunten Flügel
(`textures/models/mcfs_elytra_<0-23>.png`) und nimmt als Schimmer das Regenbogenbild
(`textures/misc/mcfs_rainbow_glint.png`) statt des violetten. Der Schimmer allein (2.7.1) war auf den hellen
Flügeln zu blass. Dazu ersetzt es die Elytra des Spiels durch eine
gleiche mit mehr Bildern (`attachables/mcfs_elytra.json`, `render_controllers/`); jede andere Elytra behält
ihre Flügel und ihren violetten Schimmer. Fassung 2.7.0 hatte stattdessen eigene Flügel nur für diese Abnutzung
angemeldet (`"item": {"minecraft:elytra": "<Bedingung>"}`) – das griff im Spiel nicht, die Flügel blieben grau.
Das Script sieht jede Sekunde nach:
Eine Regenbogenelytra mit anderer Abnutzung (repariert, Reparatur-Verzauberung) bekommt wieder 7, eine gewöhnliche
Elytra, die zufällig bei 7 steht, wird auf 8 gesetzt.

## Wie Spieler davon erfahren

| Weg | Wie |
|---|---|
| **Himmelsbrief** | Jeder Spieler, der noch nie in der Himmelswelt war, bekommt 16 Sekunden nach dem Betreten des Servers einmal den Gegenstand „Himmelsbrief“ ins Inventar, mit einer Zeile im Chat. In die Hand nehmen und benutzen öffnet ein Fenster: die Geschichte vom zerbrochenen Regenbogen, dazu zwei Seiten – „Wie baue ich ein Himmelstor?“ (beide Rezepte, Rahmen, Entzünden) und „Was erwartet mich dort?“. Wer den Brief verliert, bekommt beim nächsten Betreten einen neuen, solange er noch nicht oben war. |
| **Farben am Nachthimmel** | Nachts liest man in der Oberwelt ab und zu „Hoch am Nachthimmel flackert kurz etwas Buntes auf …“, mit einem leisen Klang. Etwa ein- bis dreimal pro Nacht, nur für Spieler, die noch nicht oben waren. |
| **Amethyst summt** | Wer zum ersten Mal einen Amethystsplitter im Inventar hat, liest einmal: Der Splitter summt und zieht nach oben, im Himmelsbrief steht, warum. |
| **Tagesaufgabe** | „100 Blöcke in der Himmelswelt zurücklegen“ (mittel, Unterwegs) ist im Topf der [Tagesaufgaben](23-tagesaufgaben.md), solange es die Himmelswelt gibt. |
| **Portal** | Auf der Startseite steht für alle die Karte „Neu: die Himmelswelt“ mit einem breiten Kopfbild (die echte Startinsel aus dem Generator, darüber der zerbrochene Regenbogen mit herabfallenden Stücken; `tools/skybound_card.mjs` zeichnet es) und einem Knopf zu den Rezepten. Jeder Besucher kann sie ausblenden (gilt für seinen Browser). Seit 4.12.2026 ist die Karte ein Blatt im Karussell der eigenen Welten (`app/web/worlds.js`): Läuft auch die Uhrwerkstadt, wechseln beide alle 20 Sekunden, die neueste Welt zuerst – siehe [Uhrwerkstadt, Im Portal](28-uhrwerkstadt.md#im-portal). |
| **Erfolg** | „Über den Wolken“ steht im Portal als noch nicht erreicht. |

Brief, Flackern und Summen hören für einen Spieler auf, sobald er einmal in der Himmelswelt stand (`sky:been` am
Spieler). Texte und Regeln: `scripts/news.js`, im Spiel `scripts/news_game.js`. Für das Fenster braucht das Pack
seit 2.9.0 `@minecraft/server-ui` 2.2.0, wie schon Wegpunkte, Shop und Tagesaufgaben.

## Von vorn beginnen

Die Säulen gelten für den ganzen Server. Damit später andere die Himmelswelt neu erleben können (wer in einer
anderen Zeitzone spielt, oder jeder noch einmal für sich), lässt sie sich zurückdrehen. Im Portal steht dafür bei
angemeldeten Admins im Tab **„Welt“** die Karte „Himmelswelt zurücksetzen“ mit zwei Schaltern und dem Knopf
„Ausführen“ (er ist erst aktiv, wenn ein Schalter an ist, und fragt vor dem Auslösen nach):

| Schalter | Was passiert | Was bleibt |
|---|---|---|
| **Geschichte neu starten** | Alle Säulen schlafen wieder, ihre Strahlen erlöschen, der Altar schläft. Der Himmel ist überall wieder fahl, der Regenbogen über der Startinsel verschwindet. Die Fundstücke können neu geholt werden. Dauert Sekunden. | Inseln und alles, was Spieler dort gebaut haben. |
| **Inseln neu aufbauen** | Alle Regionen werden geleert und neu gesetzt (etwa 20 Minuten, betretbar nach Sekunden). Wer gerade oben ist, wird vorher dorthin zurückgeholt, wo er aufgebrochen war. | Nichts von dem, was oben gebaut oder in Truhen gelegt wurde. Himmelstore in der Oberwelt bleiben. Ohne den ersten Schalter bleiben auch die Säulen, wie sie sind. |

Beide zusammen sind der volle Neuanfang.

In jedem Fall bleibt, was an den Spielern hängt: Erfolge, Titel, Fundstücke und Himmelsherzen im Inventar,
Regenbogenelytren, und dass sie „schon oben waren“ (kein neuer Himmelsbrief). Alle auf dem Server lesen eine Zeile
im Chat. Das Portal schickt nur einen von drei festen Befehlen (`scriptevent mcfs:skybound reset story|world|all`,
`POST /api/skybound/reset`), prüft vorher, dass die Funktion läuft und die Konsole erreichbar ist, und schreibt
`SKY_RESET` ins Protokoll. Läuft gerade ein Aufbau, meldet das Pack `{"reset":"busy"}` und tut nichts.

## Erfolge

Elf Erfolge mit 15 Stufen, im Portal im Bereich „Himmelswelt“. Sie gehören diesem Pack (`scripts/ach.js`), nicht
dem Erfolgs-Pack: Die Himmelswelt meldet sie an und zählt selbst, das Erfolgs-Pack zeigt, verkündet und speichert
sie ([Erfolge anderer Packs](05-erfolge.md#erfolge-anderer-packs)). Ist die Himmelswelt aus, gibt es sie nicht.

| Erfolg (Stufen) | Bedingung |
|---|---|
| **Über den Wolken** | Zum ersten Mal die Himmelswelt betreten |
| **Torbauer** | Ein Himmelstor gebaut und entzündet |
| **Wolkenwanderer** → **Sechs auf einen Streich** | 3 / alle 6 Reiche betreten |
| **Fundsache** → **Sammler der Lüfte** | das erste / alle 6 Fundstücke geholt |
| **Lichtbringer** → **Säulen des Himmels** | 1 / 3 Säulen auf der Startinsel geweckt |
| **Farbenbringer** | In der Himmelswelt gewesen, als der Regenbogen wieder stand |
| **Herz des Himmels** | Ein Himmelsherz vom Altar genommen |
| **Herzgeflüster** | Vom Himmelsherz das Geheimnis der Regenbogenelytra erfahren |
| **Regenbogenschmied** | Eine Regenbogenelytra gebaut (oder bekommen) |
| **Regenbogenflieger** → **Irgendwo über dem Regenbogen** | 1 / 10 km mit der Regenbogenelytra geflogen |
| **Wolkenschlucker** → **Fallobst** | 1-mal / 25-mal durch die Wolken gefallen |

Fünf Stufen geben einen [Titel](05-erfolge.md#titel) (Erfolge ab 1.6.0): **Wolkenwanderer** (alle 6 Reiche),
**Regenbogenhüter**, **Herzflüsterer**, **Regenbogenreiter** (10 km) und **Fallobst** (25 Stürze). Die beiden
Regenbogen-Titel stehen in Regenbogenfarben vor dem Namen (Erfolge ab 1.6.3).

Der Stand liegt am Spieler (`sky:ach`) und geht nicht verloren, solange das Erfolgs-Pack aus ist. Was sich aus
schon Gespeichertem ablesen lässt, zählt auch rückwirkend: geholte Fundstücke, eine Regenbogenelytra im Inventar,
der stehende Regenbogen. Geweckte Säulen, entzündete Tore und Stürze zählen erst ab 2.8.0. Die Erfolge der
Wal-Fassung (Walbeobachter, Walbefreier, Walflüsterer) gibt es seit 3.0.0 nicht mehr.
`scriptevent mcfs:skybound ach <Spieler>` zeigt an der Konsole, was die Himmelswelt für einen Spieler gezählt hat.

## Was es kann

| Was | Wie |
|---|---|
| **Hinreisen** | Durch ein Himmelstor. Der Platz, an dem man aufbricht, wird gemerkt. Operatoren können zusätzlich `/skybound` nutzen. |
| **Zurück** | Durch das Tor im Osten der Startinsel. `/skybound heim` geht für alle und bringt einen ebenfalls an den gemerkten Platz, sonst zum Weltspawn. |
| **Wege** | Rund 500 Brücken und einige Trittstein-Pfade verbinden die Inseln, im Stil des jeweiligen Reichs. Von der Startinsel führt ein Weg in jedes der sechs Reiche. |
| **Reich betreten** | Der Name des Reichs erscheint groß auf dem Bildschirm, darunter, welche Farbe dem Himmel hier fehlt, und „folge dem Lichtstrahl“ mit dem Fundstück, solange es noch gebraucht wird. Der Dunst wechselt. |
| **Fundstück holen** | Am Wahrzeichen leuchtet ein Block (Licht 13, unzerstörbar). Rechtsklick darauf gibt das Fundstück. Jeder Spieler kann es holen, es ist nie „weg“. Wer es verloren hat, bekommt es dort wieder. |
| **Säule wecken** | Auf der Startinsel mit dem Fundstück im Inventar den Sockel der passenden Säule anklicken. Das Fundstück wird verbraucht, die Säule leuchtet und schickt einen Strahl in den Himmel. Alle in der Himmelswelt sehen die Meldung. **Der Stand gilt für den ganzen Server**, die Familie sammelt gemeinsam. |
| **Himmelsherz** | Leuchten alle sechs Säulen, erwacht der Altar in der Mitte (goldener Strahl). Rechtsklick gibt jedem Spieler ein Himmelsherz. Es flüstert dem, der es nimmt, das Rezept zu: Aus dem Herz und einer Elytra wird die [Regenbogenelytra](#die-regenbogenelytra). Ein Rezept für das Herz gibt es nicht, wer keins trägt, bekommt am Altar ein neues. |
| **Stand** | `/skybound info` zeigt das Reich, in dem man steht, welche Säulen leuchten, welche Fundstücke man trägt, in welcher Richtung der Rest liegt und welche Farben des Regenbogens zurück sind. |
| **Absturz** | Wer durch die Wolken fällt, landet dort, wo er zuletzt festen Boden hatte. Niemand geht verloren. |
| **Tod** | Wer in der Himmelswelt stirbt, wacht wie üblich in der Oberwelt auf (Bett oder Weltspawn). |
| **Tag und Nacht** | laufen wie in der Oberwelt, die Tageszeit gilt für die ganze Welt. |

## Warum so gebaut

Geprüft am 1.12.2026 auf einem Testserver mit Bedrock 1.26.66.1:

- **Eigene Dimensionen gehen ohne Experimente-Schalter**, über `dimensions/skybound.json` (Format 1.26.50). Die
  Familienwelt muss dafür nichts Unumkehrbares einschalten.
- **Bedrock erzeugt dort nichts.** Es gibt nur den Typ „leer“. Deshalb berechnet das Pack die Welt selbst
  (`scripts/gen.js`) und setzt sie beim ersten Start einmalig in die Welt. Die Größe ist damit frei wählbar; die
  Grenze ist der Inhalt, nicht die Technik.
- **Eine große Welt mit Reichen statt mehrerer Dimensionen:** Man sieht das nächste Ziel am Horizont, der Wal
  bekommt eine Heimat, und es gibt nur ein Portal, einen Rückweg und einen Absturzschutz.
- **Wesen sieht man nur aus der Nähe.** Test-Würfel waren ab 96 Blöcken unsichtbar, auch mit der Technik des
  Enderdrachen. Der Himmelswal ist deshalb aus Blöcken gebaut, die sieht man so weit wie die Welt.
- **Ein Wal aus Blöcken kann sich nicht bewegen.** Das Script setzt ihn deshalb einmal pro Sekunde zwei Blöcke
  weiter. Es zeichnet dabei nicht den ganzen Wal neu, sondern nur, was sich zwischen zwei Stellungen ändert: rund
  2.500 kurze Säulen statt 9.800 Blöcke. Aus der Ferne wirkt das wie langsames Gleiten.
- **Kein Kampf.** Die Familie bringt die Farben gemeinsam durch das Sammeln zurück, niemand muss gegen etwas antreten.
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
    dort weiter. Auf einem Testserver (2 Kerne, 4 GB) dauert die ganze Welt etwa zwölf Minuten; reisen kann man nach
    den neun Regionen um die Startinsel, das sind zehn Sekunden.
  - **Reiche:** einmal pro Sekunde prüft es für jeden Spieler das Reich, wechselt den Dunst, zeigt den Namen und
    lässt es in den Sturmklippen donnern. Dabei merkt es sich den letzten festen Boden für den Absturzschutz.
  - **Himmelstor:** `playerInteractWithBlock` mit einem Himmelsfunken auf `mcfs:portal_frame` sucht an den
    Nachbarn des Steins eine Öffnung von 2 × 3 Luftblöcken mit vollständigem Rahmen, in beiden Richtungen, und
    füllt sie mit sechs `mcfs:portal_sheet` (Zustände `mcfs:tile` 0–5 und `mcfs:axis` x/z). Die Tore stehen in
    der Welt (`sky:gates`, höchstens 60). Alle zwei Sekunden prüft das Script die geladenen Tore und löscht
    die, deren Rahmen fehlt. Alle fünf Ticks schaut es, wer in einem Tor steht. Das Tor der Startinsel baut das
    Script selbst (`buildHomeGate`), es gehört zu den Blöcken, die `heal()` wiederherstellt.
  - **Fundstücke, Säulen, Altar:** `playerInteractWithBlock` auf `mcfs:source_*` (Fundstück nehmen),
    `mcfs:socket_*` (einsetzen) und `mcfs:source_herz` (Himmelsherz nehmen). Welche Säulen leuchten, steht in der
    Welt (`sky:lit`, Bits 1–6). Nach einem Neubau der Welt setzt das Script leuchtende Säulen und ihre Strahlen
    wieder ein.
- `mcportal_skybound/scripts/whale.js`: der Wal, ohne Minecraft-Importe, läuft im Spiel und in Node.
  - `shape(richtung, stufe)` liefert die Blöcke des Wals für eine Blickrichtung (in Schritten von 15 Grad) und eine
    Stufe der Verderbnis (6 = ganz befallen, 0 = frei). Die Form ist berechnet: ein Rumpf mit wechselndem
    Querschnitt, Fluke, zwei lange Flossen, Rückenfinne. Nur die Hülle trägt Muster, innen ist alles Haut, damit
    sich beim Weiterrücken wenig ändert.
  - `diff(a, b, dx, dy, dz)` liefert, was sich zwischen zwei Stellungen ändert, als senkrechte Säulen.
  - `makeRoute(welt)` legt die Runde fest und für jede Stelle die Höhe: 15 Blöcke über allem, was die Inseln
    darunter tragen können, mit sanftem Steigen und Sinken (höchstens ein Block auf drei).
  - `homePath(...)` ist der Heimweg des befreiten Wals, `dockOf` und `pierBlocks` sind Liegeplatz und Steg.
- `mcportal_skybound/scripts/whale_game.js`: bewegt den Wal im Spiel.
  - Ein Schritt pro Sekunde, zwei Blöcke weit, auf dem Heimweg zwei Schritte pro Sekunde. An den Ecken der Runde
    dreht er sich auf der Stelle, 15 Grad pro Schritt. Wird eine Säule geweckt, wechselt er auf der Stelle die Stufe.
  - **Gesetzt wird nur in Luft, gelöscht nur, was Wal ist.** Der Wal besteht aus neun eigenen Blöcken, die es sonst
    nirgends gibt. Inseln und alles, was Spieler in seinen Weg bauen, bleiben stehen; er „schwimmt hindurch“.
  - Ein geladener Bereich (112 × 112 Blöcke) wandert mit ihm, weil Blöcke nur in geladenen Chunks gesetzt werden
    können. Der neue Bereich wird ein Stück voraus angefordert, der vorige bleibt bis zum übernächsten.
  - Wo der Wal steht, merkt sich die Welt (`sky:whale`). Nach einem Neustart, oder wenn ein Schritt nicht ganz
    gelang, räumt das Script die Stelle leer und zeichnet ihn dort neu. Passt die gemerkte Stelle nicht mehr zur
    Runde (neuere Pack-Fassung mit anderem Weg), räumt es ihn dort weg und setzt ihn auf die Runde.
  - Den Steg baut das Script selbst und bessert ihn alle zehn Sekunden aus, soweit er geladen ist.
- `mcportal_skybound/blocks/`: 47 eigene Blöcke – neun für den Wal (Haut, Rücken, Bauch, Kehlfurche, Licht, Moos,
  Verderbnis, Ader, Kristall der Verderbnis; nicht abbaubar, nicht im Kreativ-Inventar), Himmelstor-Stein (herstellbar, Licht 3) und Himmelstor (das
  Bild, sechs Kacheln, Licht 12, ohne Kollision), dazu Himmelsstein in vier Sorten, Himmelskristall (Licht 10), Wolke
  (ohne Kollision), feste Wolke, Sturmschiefer, Runenstein-Block (Licht 6), sechs Fundstück-Blöcke, je sechs
  schlafende und leuchtende Säulensockel, der Altar schlafend und erwacht, sieben Lichtstrahlen.
- **Lichtstrahlen sind Blöcke**, keine Leuchtfeuer, sehen aber so aus: ein heller Kern (6 Pixel) in einem
  durchscheinenden Schein (10 Pixel), ohne Kollision (`mcportal_skybound_rp/models/blocks/mcfs_beam.geo.json`),
  übereinander gestapelt. Helle Bänder wandern nach oben (`textures/flipbook_textures.json`, acht Bilder). Blöcke sieht man so weit wie
  die Inseln; ein echtes Leuchtfeuer bräuchte einen Sockel aus Erzblöcken, und sein Strahl wird wie ein Wesen
  nur aus der Nähe gezeichnet.
- `mcportal_skybound/items/`: die sechs Fundstücke, das Himmelsherz, der Himmelsfunke, die Regenbogenelytra
  (der Gegenstand aus dem Rezept) und der Himmelsbrief. `recipes/`: Himmelstor-Stein, Himmelsfunke und Regenbogenelytra.
- `scripts/rainbow.js` (rein rechnerisch: Farbe je Reich, welcher Dunst gilt, wo der Bogen steht) und
  `scripts/rainbow_game.js` (baut den Bogen und nimmt ihn zurück).
- `scripts/news.js` (rein rechnerisch: Texte des Briefs, wann es am Himmel flackert, wer einen Brief bekommt) und
  `scripts/news_game.js` (verteilt und zeigt den Brief, Ruf und Summen in der Oberwelt).
- `scripts/ach.js` (rein rechnerisch: die elf Erfolge) und `scripts/ach_game.js` (zählt je Spieler, meldet an das
  Erfolgs-Pack).
- `scripts/elytra.js` (rein rechnerisch: Merkmal, Abnutzung, Name) und `scripts/elytra_game.js` (tauscht den
  Gegenstand aus dem Rezept, hält die Abnutzung, lässt das Himmelsherz das Rezept verraten).
- `mcportal_skybound_rp/attachables/mcfs_elytra.json`, `render_controllers/`, `textures/misc/mcfs_rainbow_glint.png`,
  `textures/models/mcfs_elytra_<0-23>.png`: bunte Flügel und Regenbogen-Schimmer. Sonst gleich der Elytra des Spiels (`definitions/attachables/elytra.json` des Servers);
  **nach einem Bedrock-Update vergleichen**, ob sich die Vorlage geändert hat.
- `mcportal/tools/make_skybound.py` zeichnet alle Texturen und schreibt Block-, Gegenstands-, Rezept- und
  Dunst-Dateien. Keine fremde Grafik.
- `mcportal/tools/skybound_preview.mjs` zeichnet eine Karte der Welt und eine Ansicht der Startinsel und jedes
  Wahrzeichens, weil ein Server ohne Bildschirm das Aussehen nicht zeigen kann:
  `node mcportal/tools/skybound_preview.mjs <Ordner>`.
- `mcportal/tools/skybound_whale.mjs` zeichnet den Wal von der Seite, von oben und von vorn, befallen, halb befreit
  und frei, und nennt, wie viele Blöcke er hat und wie viele sich pro Schritt ändern:
  `node mcportal/tools/skybound_whale.mjs <Bild.png> [Richtung]`.

Im Log meldet sich das Pack mit `[mcportal-skybound]`: Startzeile, berechnete Welt (`world`), Baufortschritt
(`build`), Reisen (`travel`), Tore (`gate`: lit, out), Fundstücke (`found`), aufgefangene Spieler (`caught`), der
Wal (`whale`: ready, drawn, free, docked, roams again, step failed) und der Steg (`pier`). Das Portal wertet davon
noch nichts aus.

Für den Admin an der Konsole:

```text
scriptevent mcfs:skybound selftest                    Boden, Wolken und Biom an der Startinsel, Orte der Fundstücke
scriptevent mcfs:skybound wake <reich>|all            weckt eine Säule ohne Fundstück (kristall, sturm, wolken, kirsch, herbst, ruinen)
scriptevent mcfs:skybound sleep                       alle Säulen schlafen wieder, ihre Strahlen erlöschen; der Wal ist wieder befallen
scriptevent mcfs:skybound whale                       Stand des Wals: Ort, Stufe, Schritte, Rechenzeit, Ticks pro Sekunde
scriptevent mcfs:skybound whale check                 zählt Wal und Steg Block für Block gegen den Plan (wrong: 0, around = blocks)
scriptevent mcfs:skybound whale run on|off            der Wal zieht auch, wenn niemand in der Himmelswelt ist (zum Testen)
scriptevent mcfs:skybound whale goto <Nummer>         setzt ihn an eine Stelle der Runde (0 bis 3379)
scriptevent mcfs:skybound whale stride <1-8>          Blöcke pro Schritt (bis zum nächsten Neustart)
scriptevent mcfs:skybound whale redraw                räumt seine Stelle leer und zeichnet ihn neu
scriptevent mcfs:skybound rebuild                     leert und setzt alle Regionen noch einmal (nach Änderung am Generator)
scriptevent mcfs:skybound clear x0 y0 z0 x1 y1 z1     füllt einen Quader mit Luft
```

## Stolpersteine

**Ein Blockfilter findet Luft nicht.** `fillBlocks` mit `blockFilter: { includeTypes: ["minecraft:air"] }` setzt
dort nichts, wo ein Teil der Welt noch nie einen Block hatte, und meldet keinen Fehler. Auf 1.26.66 stand vom Wal
so nur ein Drittel, vom Steg ein Viertel. Das Script fragt deshalb jeden Block einzeln (`getBlock`, `isAir`) und
setzt ihn dann. Ein Filter auf eigene Blöcke funktioniert; damit wird gelöscht.

**Der Wal kostet Rechenzeit, solange jemand in der Himmelswelt ist.** Auf einem Testserver (2 Kerne) rund 45 ms pro
Schritt, verteilt auf drei Ticks; der Server blieb bei 20 Ticks pro Sekunde. `scriptevent mcfs:skybound whale`
zeigt die Werte. Ist niemand dort, steht der Wal still und der geladene Bereich wird nach 30 Sekunden freigegeben.

**Der Wal wechselt nur die Blöcke, die sich ändern.** Greift jemand von außen ein (Kreativmodus, Befehle), bleibt
das bis zum nächsten Neuzeichnen stehen. Am Steg prüft das Script alle zehn Sekunden seine Mitte und zeichnet ihn
neu, wenn sie fehlt; unterwegs hilft `whale redraw`.

**Der Dunst färbt den Himmel.** Er endet vor der Sichtweite, damit er den Rand der Welt versteckt. Dadurch
bestimmt seine Farbe auch den Himmel bei Tag. Ein Rosé-Weiß machte den Himmel weiß; die Farben in
`make_skybound.py` (`FOGS`) sind deshalb Himmelsfarben. Abend und Nacht tönt das Spiel selbst.

**Das Biom steht im Chunk.** Minecraft speichert das Biom eines Chunks, wenn er zum ersten Mal entsteht, und
Bedrock kann es danach nicht mehr ändern. **Das Biom der Dimension deshalb nie mehr umbenennen oder wechseln**,
sobald das Pack auf einem Server läuft. `selftest` zeigt das Biom an der Startinsel. Den Dunst legt
`main.js` per Befehl auf jeden Spieler (`fog @s push`), er wirkt damit unabhängig vom Biom.

**Version des Grafik-Packs.** Minecraft-Clients behalten ein Grafik-Pack unter UUID und Version im
Zwischenspeicher. Ändert sich der Inhalt ohne neue Version, zeigen sie den alten Stand, bei neuen Blöcken das
schwarz-magentafarbene Schachbrett. **Jede Änderung am Grafik-Pack braucht eine neue Version** (und die passende
Abhängigkeit im Verhaltenspack).

**Geladene Bereiche nicht sofort freigeben.** Gibt das Script den Ladebereich einer fertigen Region sofort frei,
entlädt der Server Rand-Chunks der Nachbarregion mit, und die laden dann eine halbe Minute lang nicht. Das Script
hält deshalb die letzten vier Bereiche geladen. Ohne das dauerte der Aufbau sechsmal so lang.

**Neuer Generator-Stand (`GEN_VERSION`).** Das Script leert jede Region, bevor es sie neu baut. Das entfernt auch,
was Spieler dort gebaut haben. Sobald die Welt auf einem Server bespielt wird, bleibt `GEN_VERSION` deshalb unverändert.

**Schlüsselblöcke heilen von selbst.** Fundstück-Blöcke, Sockel und Altar lassen sich im Überlebensmodus nicht
abbauen, im Kreativmodus schon. Alle zehn Sekunden setzt `heal()` in `main.js` fehlende wieder ein, soweit ihr
Ort geladen ist, und meldet `healed` im Log.

**`/skybound` nur für Operatoren.** Das Script fragt `player.playerPermissionLevel`. Kennt eine API-Fassung die
Eigenschaft nicht, dürfen alle den Befehl nutzen. **Mit einem Spieler ohne Operator-Rechte noch nicht geprüft.**

**Ladebereiche mit vorhandenem Namen.** `createTickingArea` wirft sofort einen Fehler, wenn es den Namen schon
gibt, statt ein abgelehntes Versprechen zu liefern. Alle Aufrufe gehen deshalb über `loadArea` in `main.js`.

**Wasserfälle** sind feste Wassersäulen durch ein Loch in der Wolkendecke. Eine einzelne Quelle fließt erst los,
wenn ein Spieler in der Nähe ist, und auf den Wolken liefe das Wasser zu Pfützen aus.

**Pappeln.** Die Herbstbäume des Ahornwalds heißen in Bedrock `poplar`. Kennt ein älterer Server einen Block
nicht, setzt das Script einen ähnlichen ein und nennt die fehlenden in der Zeile `build: done`.

## Installation

Frische Server bekommen beide Packs über `provision/packs.list`. Kein Systempaket, keine Spielregel, kein
`server.properties`-Wert, kein Rechte-Schritt. Der erste Start baut die Himmelswelt im Hintergrund auf. Wal und Steg
erscheinen, sobald sie fertig steht; ein Neubau der Welt ist für sie nicht nötig (`GEN_VERSION` bleibt 7).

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

- **3.1.3 (5.12.2026):** Der Lichtstrahl hatte Deckel bei Kern und Schein in derselben Ebene, die flackern konnten;
  sie sind weg ([M32](31-z-fighting.md)). Am Verhalten ändert sich nichts.
- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/gen.test.mjs` (8 Tests, auch: Säulen, Altar,
  Strahl über jedem Fundstück, sechs Wege von der Startinsel): gleiche Welt bei gleichem
  Seed, Ankunft auf Gras, alle Quader in ihrer Region und in der Bauhöhe, keine Überschneidungen, sechs Reiche mit
  Wahrzeichen und Fundstück-Block an der gemeldeten Stelle, Himmelsrichtungen, Verbindungen.
- Wegwerf-Server: Pack lädt ohne Script-Fehler, Welt in 0,9 Sekunden berechnet, 138 Regionen in zwei
  Minuten ohne Hänger, alle sieben Gegenstände bekannt, Biom `mcfs:skybound`. `wake all`: alle sechs Sockel
  leuchten, der Altar ist erwacht, in Höhe 200 steht ein Strahl-Block.
- Im Spiel (frühere Fassungen): Hinreise, Absturzschutz, Tod, wandernde Sonne, Texturen, Herbstbäume, Dunst,
  Name und Dunstwechsel beim Betreten der Reiche, Rechtsklick auf alle sechs Fundstück-Blöcke, Einsetzen in die
  Säulen, Lichtstrahlen, Selbstheilung.
- Testserver mit 2.3.0: Das Tor der Startinsel entsteht von selbst (Bild in der Öffnung, zehn Rahmensteine,
  als Tor gemerkt), der Himmelsfunke ist dem Server bekannt, keine Fehler beim Laden der Blöcke.
- Portal-Tests: `python -m unittest discover -s tests` (147 Tests), darunter die zehnte Funktion im Tab „Funktionen“.
- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/whale.test.mjs` (7 Tests): gleicher Wal bei jedem
  Start und in jeder Richtung; mit jeder Stufe weniger Verderbnis, frei keine mehr und Moos; ein Schritt ändert
  genau den Unterschied zweier Stellungen (auch Drehen und Stufenwechsel); die Runde ist geschlossen, sanft, führt
  durch alle sechs Reiche, an jedem Wahrzeichen und an der Startinsel vorbei und über jede Insel hinweg; der Heimweg
  endet von überall genau am Steg und berührt keine Insel; der Steg steht in freier Luft, der Wal am Steg berührt
  weder Welt noch Steg.
- Testserver mit 2.6.0 (2.12.2026, ohne Spieler, mit `whale run on`): befallen gezeichnet und gezogen, an einer Ecke
  gewendet, zwei Säulen geweckt (Stufe 4), alle geweckt (frei, Heimweg über 2.006 Stellungen, angelegt), danach
  `sleep` (wieder befallen auf der Runde). `whale check` nach jedem Abschnitt: kein Block falsch, kein Block
  zurückgelassen, Steg vollständig. Der Server blieb bei 20 Ticks pro Sekunde.
- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/elytra.test.mjs` (4 Tests): eine Regenbogenelytra
  zeigt immer dieselbe Abnutzung, eine gewöhnliche nie; Name; Rezept, Gegenstand und Bedingung der Flügel passen
  zum Script.
- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/ach.test.mjs` (3 Tests): Namen und Stufen stimmen,
  kein Name doppelt (auch nicht mit dem Erfolgs-Pack), ein Zähler sinkt nie, das Erfolgs-Pack nimmt jede Meldung an
  und kennt die Erfolge ohne die Himmelswelt nicht mehr.
- Testserver mit 2.8.0 und Erfolge 1.5.0 (2.12.2026, ohne Spieler): Die Katalog-Zeile des Erfolgs-Packs nennt nach
  dem Start die 16 Stufen der Himmelswelt. **Im Spiel ungeprüft:** ob die Erfolge beim Spieler ankommen.
- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/news.test.mjs` (3 Tests): Wer einen Brief bekommt;
  der Brief nennt die Rezepte so, wie sie im Pack stehen; der Wal ruft nur nachts und ein- bis dreimal pro Nacht.
- Testserver mit 2.9.0 (2.12.2026, ohne Spieler): Pack lädt mit `@minecraft/server-ui`; `selftest` meldet
  `"news":{"letter":true,"form":true,"time":…}`; die Tagesaufgaben 1.1.0 melden `"skyworld":true`; das Portal
  liefert Karte und Bild. **Im Spiel ungeprüft:** ob der Brief ankommt und sich beim Benutzen öffnet (auch auf dem
  Tablet), wie der Ruf klingt.
- Testserver mit 2.9.3 (2.12.2026, ohne Spieler): `reset story` aus dem angelegten Zustand – `lit` 0, Strahl-Block
  weg, der Wal „roams again“ und wird befallen (Stufe 6) auf der Runde neu gezeichnet. Portal: die Schnittstelle
  nimmt `story` an und lehnt anderes ab (Vorschau mit simuliertem Server), zwei Tests für die Befehle.
  `reset all` (2.12.2026, 14:01–14:19): alle 826 Regionen in 1.049 Sekunden geleert und neu gesetzt, kein Hänger;
  danach Sockel und Altar schlafend, `lit` 0, das Tor der Startinsel wieder da (Bild und zehn Rahmensteine), der Wal
  befallen neu gezeichnet, `whale check`: kein Block falsch, keiner zurückgelassen. `reset world` (nur Inseln, seit
  2.9.4) nutzt denselben Weg ohne das Schlafenlegen und ist einzeln nicht durchgelaufen. Ohne Spieler geprüft:
  das Zurückholen von Spielern, die gerade oben sind, hat noch niemand erlebt.
- `node --test mcportal/minecraft-pack/mcportal_skybound/tests/rainbow.test.mjs` (3 Tests): sechs Reiche, sechs
  Farben, sechs Bänder mit je einem Block; der Dunst ist fahl, bis die Farbe des Reichs zurück ist, und jede
  Dunst-Datei gibt es; der Bogen ist symmetrisch, hat alle Bänder, liegt im geladenen Bereich.
- Testserver mit 3.0.0 (2.12.2026, ohne Spieler): Pack lädt ohne Fehler zu Blöcken oder Dunst. `wake all`: nach
  zweieinhalb Sekunden `{"rainbow":"stands","blocks":4368}` (zwölf Stellen waren nicht frei, dort steht der Strahl
  des Altars). `reset story`: `{"rainbow":"gone","blocks":4368}`, `lit` 0. **Im Spiel ungeprüft:** wie fahl der
  Himmel wirkt, ob der Wechsel beim Wecken einer Säule sofort sichtbar ist, wie der Bogen aussieht.
- `reset world` auf dem Testserver (2.12.2026, 14:59–15:16, Fassung 3.0.0): 826 Regionen in 1.051 Sekunden, Sockel und
  Altar schlafend, alter Wal und Steg weg. **Dabei gefunden:** Das Tor der Startinsel fehlte danach, bis die Insel
  das nächste Mal geladen wurde (die Selbstheilung sieht nur geladene Stellen). Seit 3.0.1 lädt der Aufbau die
  Startinsel am Ende selbst und setzt das Tor (`{"gate":"home"}`); mit 3.0.1 noch nicht durchgelaufen.
- **Im Spiel gesehen (2.12.2026, 3.0.1 und 3.0.2):** die neue Begrüßung beim Ankommen; die fahle Startinsel; in
  den Kirschgärten der Wechsel beim Wecken der Säule (nach höchstens drei Sekunden); der Bogen über der Startinsel
  samt Einblendung „Der Regenbogen steht wieder“; der erwachte Altar; der Erfolg „Wolkenwanderer“ und der Titel
  „Regenbogenhüter“ im Log. Mit 3.0.1 war der fahle Dunst am Mittag kaum vom Rosa der Kirschgärten zu
  unterscheiden – seit 3.0.2 ist er deutlich grauer und dichter, der Wechsel ist jetzt unübersehbar.
  **Nicht gesehen:** der Klick auf den Altar (Himmelsherz, Flüstern des Rezepts) und der Himmelsbrief – beides
  braucht einen Rechtsklick im Spiel.
- Im Spiel (2.7.1, 2.12.2026): Die Regenbogenelytra ist da und schimmert, aber blass.
- Im Spiel (2.7.2, 2.12.2026): Die Flügel der Regenbogenelytra sind kräftig bunt und die Bänder wandern – das Grafik-Pack erkennt sie also an der Abnutzung.
- Testserver mit 2.7.2 (2.12.2026, ohne Spieler): Pack lädt ohne Fehler zu Rezept, Gegenstand oder Grafik;
  `selftest` meldet `"elytra":{"crafted":true,"damage":7,"of":432,"unbreakable":true,"mark":true,"enchanted":["unbreaking 3"]}` –
  der Server kennt den Gegenstand, kann eine Elytra unzerstörbar machen und verzaubern.

## Offen

Im Spiel bestätigt (2.12.2026): Himmelstor bauen, entzünden, Bild von beiden Seiten, Hin- und Rückweg.
Noch nicht gesehen: der erwachte Altar mit allen sechs Säulen, `/skybound` als Spieler ohne Operator-Rechte, die
Rezepte im Überlebensmodus.
Die Regenbogenelytra: Aussehen im Spiel bestätigt. Noch nicht ausdrücklich geprüft: das Rezept an der Werkbank
mit abgenutzter Elytra, ob `recipe give` es ins Rezeptbuch legt, ob der Balken nach langem Flug stehen bleibt und
ob eine gewöhnliche verzauberte Elytra ihren violetten Schimmer behält.
Der zerbrochene Regenbogen: Dunst, Farbwechsel und Bogen sind im Spiel gesehen. **Noch offen:** das Flüstern des
Himmelsherzens am Altar, der Himmelsbrief, das Flackern nachts in der Oberwelt.
Danach: Wesen der Inseln, Vibrant Visuals als Zugabe. Der Wal könnte als stiller Bewohner am Steg zurückkehren.
