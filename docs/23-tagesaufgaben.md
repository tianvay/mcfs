# Tagesaufgaben (Änderung M24)

Stand: 2026-11-29 · **installiert 29.11. 14:35** (Shop 1.2.0 + Tagesaufgaben 1.0.0 melden sich, keine Script-Fehler,
erster Spieler hat seine Aufgaben im Chat gesehen) · neues Pack `mcportal_daily`
1.0.0 (Verhalten), dazu Sterntaler-Shop 1.1.0 → 1.2.0 · Portal: Kachel und Seite „Tagesaufgaben“

> **Seit 1.1.0 (2.12.2026):** Aufgabe `sky` „100 Blöcke in der Himmelswelt zurücklegen“ – nur im Topf, solange die
> Welt die Dimension `mcfs:skybound` hat (Pack [Himmelswelt](26-himmelswelt.md)). Das Pack sieht beim Start nach
> und meldet `{"event":"world","skyworld":true|false}`; ohne Himmelswelt bekommt niemand die Aufgabe.
>
> **Abhängigkeiten:** keine festen. Für die Sterntaler braucht es den Sterntaler-Shop **ab 1.2.0** (beim Installieren
> zuerst den Shop), ohne ihn gibt es die Aufgaben ohne Sterntaler. Besiegte Event-Bosse zählen nur mit Events-Pack.
> Übersicht: [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Jeder Spieler bekommt jeden Tag **drei kleine Aufgaben**: eine leichte, eine mittlere und eine etwas schwerere. Wer
eine schafft, bekommt Sterntaler. Wer alle drei schafft, bekommt einen Bonus. Die Aufgaben sollen in 10 bis 20 Minuten
normalen Spielens zu schaffen sein. Sie sind ein Grund zum Einloggen, sollen aber keinen Druck machen.

## Grundsätze

- **Kein Druck, länger zu spielen.** Keine Aufgabe zählt Spielzeit („20 Minuten online“). Wer einen Tag nicht spielt,
  verliert nichts: Die Serie zählt nur Tage, an denen man gespielt hat (siehe unten).
- **Abwechslung.** Die drei Aufgaben eines Tages kommen aus drei verschiedenen Themen (nicht dreimal Abbauen) und
  wiederholen sich nicht am Folgetag.
- **Passend zum Fortschritt.** Nether- und Diamant-Aufgaben kommen erst, wenn der Spieler schon einmal im Nether war
  bzw. schon Eisen-Erz abgebaut hat.
- **Jeder bekommt eigene Aufgaben** (entschieden am 29.11.), weil die Kinder verschieden weit sind.
- **Die Welt hat recht.** Aufgaben und Fortschritt liegen in der Welt (Dynamic Properties), das Portal zeigt nur an.
  Sterntaler gibt es sofort im Spiel, auch wenn das Portal gerade nicht läuft.
- Nur stabile APIs (`@minecraft/server` 2.10.0, `@minecraft/server-ui` 2.2.0), keine Experimente.

## Im Spiel

- **Erstes Einloggen am Tag:** Nach etwa 12 Sekunden (nach der Adventskalender-Begrüßung, falls die kommt) stehen
  die drei Aufgaben im Chat, mit kurzem Ton: „Deine Aufgaben für heute (/aufgaben):“, darunter je Zeile Aufgabe und
  Sterntaler, z. B. `1. 32 Holzstämme fällen (2 Sterntaler)`.
  **Kein Fenster, das von selbst aufgeht.** Im Dezember öffnet sich schon der Adventskalender, zwei Fenster
  hintereinander wären zu viel.
- **Fortschritt:** bei jedem Schritt kurz in der Actionbar über der Schnellleiste, z. B.
  `10 Zombies besiegen: 7 / 10`, höchstens alle 2 Sekunden, damit es nicht flimmert.
- **Geschafft:** Titel „Aufgabe geschafft!“, Ton, Sterntaler über das Shop-Pack
  (`[Sterntaler] +3 Tagesaufgabe …`). Bei der dritten: „Alle Aufgaben geschafft!“ mit Feuerwerkston, Bonus und Serie.
- **`/aufgaben`** öffnet ein Fenster mit den drei Aufgaben, Fortschritt (`7 / 10`), Belohnung und der Serie.
- **Tauschen:** Einmal pro Tag darf man im Fenster eine noch nicht geschaffte Aufgabe antippen und gegen eine andere
  derselben Stufe tauschen (mit Rückfrage). Hilft, wenn man z. B. kein Schaf findet. Der Fortschritt der alten
  Aufgabe verfällt.
- **Mitternacht (deutsche Zeit), während jemand spielt:** Die alten Aufgaben verfallen, die neuen stehen spätestens
  nach einer Minute im Chat. Halb geschaffte Aufgaben vom Vortag bringen nichts.

## Belohnung

| Was | Sterntaler |
|---|---|
| leichte Aufgabe | 2 |
| mittlere Aufgabe | 3 |
| schwere Aufgabe | 5 |
| Bonus: alle drei an einem Tag | +5 |
| **höchstens pro Tag** | **15** |

Zum Vergleich: Eine Event-Teilnahme bringt 5, ein Shop-Werkzeug kostet 15 bis 20. Mit allen drei Aufgaben kann man sich
also etwa jeden Tag ein Werkzeug leisten, ohne Events. Ist das zu viel, reicht es, die Zahlen in `REWARDS`
(`scripts/tasks.js`) zu senken. Das braucht eine neue Pack-Version.

**Serie:** Zählt die Tage hintereinander, an denen man alle drei geschafft hat. Ein Tag ohne Einloggen unterbricht
sie nicht, nur ein Tag, an dem man gespielt, aber nicht alle drei geschafft hat. Die Serie ist nur zum Angeben
(Fenster, Portal, später ein Erfolg), sie bringt keine zusätzlichen Sterntaler.

## Aufgaben (Version 1)

Fast alle Zähler gibt es schon in der Statistik bzw. im Erfolge-Pack. Das neue Pack zählt sie aber **selbst** (wie das
Erfolge-Pack), damit es die Belohnung sofort im Spiel geben kann und ohne Portal funktioniert.

| ID | Aufgabe | Stufe | Thema | Zählt |
|---|---|---|---|---|
| `wood` | 32 Holzstämme fällen | leicht | Abbauen | `playerBreakBlock`: `*_log`, `*_stem` (auch Nether-Stämme), nicht entrindet |
| `stone` | 64 Stein abbauen | leicht | Abbauen | Stein, Bruchstein, Tiefenschiefer, Granit, Diorit, Andesit, Tuffstein |
| `saplings` | 10 Setzlinge pflanzen | leicht | Landwirtschaft | `playerPlaceBlock`: `*_sapling`, Mangroven-Keimling |
| `torches` | 16 Fackeln aufstellen | leicht | Bauen | `playerPlaceBlock`: Fackel, Seelenfackel, Kupferfackel |
| `place` | 100 Blöcke setzen | leicht | Bauen | `playerPlaceBlock`, jeder Block |
| `harvest` | 20 reife Feldfrüchte ernten | leicht | Landwirtschaft | `playerBreakBlock`: Weizen, Karotten, Kartoffeln, Rote Bete mit `growth` = 7 |
| `cane` | 10 Zuckerrohr ernten | leicht | Landwirtschaft | `playerBreakBlock`: `minecraft:reeds` |
| `food3` | 3 verschiedene Lebensmittel essen | leicht | Essen | `itemCompleteUse`, Liste wie in der Statistik, verschiedene Arten |
| `coal` | 20 Kohle-Erz abbauen | mittel | Abbauen | Kohle-Erz, Tiefenschiefer-Kohle-Erz |
| `iron` | 10 Eisen-Erz abbauen | mittel | Abbauen | Eisen-Erz, Tiefenschiefer-Eisen-Erz |
| `zombies` | 10 Zombies besiegen | mittel | Kämpfen | `entityDie` mit Spieler als Täter: Zombie, Wüstenzombie, Ertrunkener, Zombie-Dorfbewohner |
| `skeletons` | 5 Skelette besiegen | mittel | Kämpfen | Skelett, Eiswanderer, Sumpfskelett |
| `monsters` | 15 Monster besiegen | mittel | Kämpfen | alle feindlichen Mobs (Liste in `tasks.js`) |
| `breed` | 2 Tiere züchten | mittel | Tiere | wie Statistik: Jungtier in der Nähe einer Fütterung |
| `shear` | 5 Schafe scheren | mittel | Tiere | Schere in der Hand, Schaf vorher nicht geschoren, danach `minecraft:is_sheared` |
| `walk` | 1000 Blöcke zurücklegen | mittel | Unterwegs | Abstand jede Sekunde wie in der Statistik, ohne Fliegen und Teleport |
| `biomes` | 3 verschiedene Biome besuchen | mittel | Unterwegs | alle 5 s `Dimension.getBiome()` an der Stelle des Spielers |
| `xp` | 30 Erfahrungspunkte sammeln | mittel | Erfahrung | `getTotalXp()` steigt |
| `cooked` | 5-mal etwas Gebratenes essen | mittel | Essen | `itemCompleteUse`: `cooked_*`, Ofenkartoffel |
| `creeper` | 3 Creeper besiegen | schwer | Kämpfen | `entityDie`: Creeper durch den Spieler (ein explodierter Creeper zählt nicht) |
| `spiders` | 5 Spinnen besiegen | schwer | Kämpfen | Spinne, Höhlenspinne |
| `gold` | 6 Gold-Erz abbauen | schwer | Abbauen | Gold-Erz, Tiefenschiefer-Gold-Erz, Nether-Gold-Erz |
| `redstone` | 10 Redstone-Erz abbauen | schwer | Abbauen | Redstone-Erz (auch leuchtend), Tiefenschiefer-Redstone-Erz |
| `ride` | 300 Blöcke mit Boot oder Pferd | schwer | Unterwegs | Abstand mit Boot, Pferd, Esel, Maultier |
| `diamond` | 1 Diamant-Erz abbauen | schwer | Abbauen | Diamant-Erz, Tiefenschiefer-Diamant-Erz · **erst nach dem ersten Eisen-Erz** |
| `sky` | 100 Blöcke in der Himmelswelt zurücklegen | mittel | Unterwegs | Abstand in `mcfs:skybound` · **nur wenn es die Himmelswelt gibt** (seit 1.1.0) |
| `nether` | 200 Blöcke im Nether zurücklegen | schwer | Unterwegs | Abstand in `minecraft:nether` · **erst nach dem ersten Besuch im Nether** |

Das sind 8 leichte, 11 mittlere und 7 schwere Aufgaben, genug Abwechslung für ein paar Wochen. Besiegte Event-Bosse
(Zombie-Bernd, Skelett-Sven, Spinnen-Susi) und Zirkel-Hexen zählen bei Zombies, Skeletten, Spinnen bzw. Monstern mit.
Die Liste steht in `scripts/tasks.js` (`TASKS`). Neue Aufgaben brauchen eine neue Pack-Version.

**Später (Version 2, braucht neue Ereignisse, vorher mit einem Probe-Pack auf dem Testserver prüfen):**
3 Fische angeln (kein stabiles Angel-Ereignis, evtl. ein Gegenstand, der neben einem Angelhaken entsteht), ein
Eisenwerkzeug herstellen (kein stabiles Ereignis fürs Herstellen), mit einem Dorfbewohner handeln (dito).
„Biome besuchen“ war für später geplant, ist aber schon dabei: Die Probe hat gezeigt, dass `getBiome` stabil ist.

**Absichtlich nicht dabei:** Spielzeit, „einen Tag ohne Tod überstehen“ (auch das zählt im Grunde Spielzeit), PvP,
alles, was Zerstörung an Bauten belohnt.

## Auswahl der Aufgaben

- **Zeitpunkt:** bei der ersten Aktion bzw. beim ersten Einloggen am Tag, um Mitternacht für alle, die online sind.
  Danach liegen sie fest in der Welt. Ein Neustart des Servers ändert die Aufgaben des Tages nicht. Gibt es eine
  Aufgabe in einer neuen Pack-Version nicht mehr, ersetzt das Pack nur diese durch eine derselben Stufe.
- **Zufall mit Startwert** aus Name und Datum (FNV-1a + mulberry32 in `tasks.js`). So ist die Auswahl in den
  Node-Tests nachprüfbar. Stellt man den Startwert auf „nur Datum“ um, bekommen alle dieselben Aufgaben.
- **Regeln:** je eine Aufgabe pro Stufe, drei verschiedene Themen, keine Aufgabe vom Vortag, gesperrte Aufgaben
  (Nether, Diamant) nur mit Freischaltung. Die schwere Stufe wählt zuerst, weil sie die wenigsten Themen hat. Geht
  eine Regel nicht auf, darf zuerst eine Aufgabe vom Vortag wiederkommen, dann ein Thema doppelt.
- **Freischaltung:** Das Pack merkt sich pro Spieler, ob er schon im Nether war und ob er schon Eisen-Erz abgebaut
  hat (zwei Merker, einmal gesetzt, bleiben sie). Gezählt wird ab der Installation.

## Im Portal

- **Kachel „Tagesaufgaben“** in der Übersicht, für alle (auch ohne Anmeldung), sobald sich das Pack gemeldet hat und
  solange es eingeschaltet ist. Sie zeigt „Steve 2/3 · Alex 1/3“.
- **Seite Tagesaufgaben:** pro Spieler, der heute schon gespielt hat, Kopf (`Skin.face()`), „2 / 3“, Serie, ob
  heute getauscht wurde, und die drei Aufgaben mit Fortschrittsbalken, Stufenfarbe (grün, gelb, rot), Thema und
  Sterntalern. Darunter „Heute noch nicht dabei: …“ und „Zuletzt geschafft“.
- **Tab „Statistik“:** bei jedem Spieler die Kachel „Tagesaufgaben“ (insgesamt geschafft, Serie, beste Serie).
- **Tab „Sterntaler“:** Zeile „Tagesaufgabe“ in der Tabelle „Wofür es Sterntaler gibt“, im Kontobuch Grund `daily`.
- **Nur Admin, auf der Seite:** Spieler wählen, dann „Neu würfeln“ (nur die heute noch nicht geschafften Aufgaben,
  der Tausch ist danach wieder frei) oder „Aufgabe 1/2/3 geschafft“ (falls ein Zähler etwas nicht erkannt hat; bringt
  die Sterntaler und ggf. den Bonus). Mit Rückfrage. Protokoll `DAILY_ADMIN`. Der Admin sieht auch, wenn das Pack mit
  einem Testdatum läuft.
- **Tab „Funktionen“:** „Tagesaufgaben“ ist eine Erweiterung mit Schalter. Das Pack hat keine eigenen Gegenstände,
  ausschalten löscht also nichts.
- `/var/lib/mcportal/daily.json` hält auch den Verlauf (bis 2000 Einträge: wer wann was geschafft hat), damit z. B.
  die geplante **Wochenzeitung** später daraus schreiben kann.

## Wie es funktioniert

### Pack `minecraft-pack/mcportal_daily`

| Datei | Was |
|---|---|
| `scripts/calendar.js` | Kopie aus `mcportal_holidays` (deutsche Zeit, Tageswechsel). Packs können sich keine Module teilen. |
| `scripts/tasks.js` | ohne Minecraft-API: `TASKS`, `REWARDS`, Auswahl (`pick`, `swapPick`), Fortschritt (`advance`), Tageswechsel und Serie (`ensureDay`), Tauschen (`swap`), `reroll`, `complete`, Speicherformat (`readPlayer`/`writePlayer`), Konsolenbefehle |
| `scripts/main.js` | Ereignisse abonnieren, Begrüßung, Actionbar, Titel, `/aufgaben` (`mcfs:aufgaben`), Fenster, Tauschen, Log, Nachricht an den Shop |
| `tests/daily.test.mjs` | 15 Node-Tests |
| `tests/engine_selftest.js` | Prüfung auf dem Testserver über `scriptevent` |

- **Speicher in der Welt:** `mcfs_daily:<Name>` =
  `{"d":"2026-12-05","t":[{"id":"wood","p":12,"ok":0},…],"sw":0,"bo":0,"y":["stone","coal","creeper"],"s":4,"b":9,"n":23,"f":{"nether":1,"iron":1}}`
  (Tag, Aufgaben mit Fortschritt, Tausch benutzt, Bonus bezahlt, Aufgaben vom Vortag, Serie, beste Serie, insgesamt
  geschafft, Freischaltungen; bei „3 verschiedene …“ zusätzlich `x` mit den schon gezählten Arten). Geschrieben wird
  gebündelt alle 10 s und beim Ausloggen, nicht bei jedem Block.
- **Sterntaler:** `system.sendScriptEvent("mcfs:daily_news", {"kind":"done","player":…,"amount":3,"detail":"10 Zombies besiegen"})`
  und für den Bonus `"kind":"bonus"`. Das Shop-Pack 1.2.0 prüft das in `dailyReward()` (`core.js`) und bucht es mit dem
  Grund `daily` (1 bis 10 pro Nachricht). Ohne Shop-Pack gibt es die Aufgaben trotzdem, nur ohne Sterntaler.
- **Konsole / Portal** (`scriptevent mcfs:daily …`, von Spielern getippt wirkungslos):
  `state` · `reroll <Name>` · `complete <1-3> <Name>` · zum Testen `date 2026-12-05` / `date off` (nur bis zum
  nächsten Start).
- **Log für das Portal:** `[mcportal-daily] {"v":1,"started":true}`, dann `catalog` (Aufgaben und Beträge),
  `state` (alle Spieler mit Aufgaben; bei jedem Start, bei Tageswechsel, auf `state`), `progress` (gebündelt alle
  20 s, nur wenn sich etwas bewegt hat), `done`, `bonus`, `swap`, `reroll`.

### Portal

- `app/adapters/bedrock/logparse.py`: `parse_daily(line)`.
- `app/services/daily.py`: wie `holidays.py` (Cursor gegen doppeltes Zählen, Nachlesen aus dem Journal beim Start,
  `mc.extras["daily"]`), Datei `/var/lib/mcportal/daily.json`. „Heute“ ist der Tag in deutscher Zeit bzw. das
  Testdatum, mit dem das Pack gerade läuft.
- API: `GET /api/daily` (für alle), `POST /api/daily/admin` (Admin,
  `{"action":"reroll"|"complete","player":…,"slot":1}`). Die Befehle entstehen fest in
  `commands.daily_reroll()`/`daily_complete()`, mit geprüftem Namen und geprüfter Nummer.
- Der Schalter im Tab „Funktionen“ kommt von selbst (die Packs werden aus der Welt gelesen).
- Web: `app/web/daily.js`, Kachel und Seite in `index.html`, Stile in `app.css`, Bildchen in `skin.js`,
  Statistik-Kachel in `app.js`, Zeile im Tab „Sterntaler“ (`sterntaler.js`).
- `app/adapters/fake.py`: Fake-Pack mit drei Spielern, damit Kachel und Seite lokal entwickelt werden können.

### Erfolge (später)

Das Erfolge-Pack kann zusätzlich auf `mcfs:daily_news` hören: „Fleißig“ (10 / 50 / 100 Aufgaben), „Dranbleiben“
(Serie 3 / 7 / 14). Das wäre Erfolge-Pack 1.5.0 und kommt erst, wenn klar ist, ob die Aufgaben gut ankommen.

### Bekannte Grenzen

- **Shop-Werkzeuge:** Bergbrecher, Holzfäller-Axt und Ernte-Sichel bauen die übrigen Blöcke selbst ab. Dafür gibt es
  kein `playerBreakBlock`, es zählt nur der Block, den man selbst trifft (wie bei Statistik und Erfolgen). Wer mit der
  Axt einen Baum fällt, kommt bei „32 Holzstämme“ also nur um 1 weiter. Falls das stört: Das Shop-Pack meldet die mit
  abgebauten Blöcke über eine Nachricht, das Aufgaben-Pack zählt sie mit (neue Versionen beider Packs).
- **Züchten** wird wie in der Statistik dem Spieler zugeschrieben, der in der letzten Minute in der Nähe gefüttert hat.
- **Scheren:** Vor der Interaktion merkt sich das Pack, ob das Schaf schon geschoren war
  (`world.beforeEvents.playerInteractWithEntity`, stabil). Einen Tick danach prüft es `minecraft:is_sheared`.
  Gezählt wird nur der Wechsel von „nicht geschoren“ zu „geschoren“ mit einer Schere in der Hand.
- **Biome:** „3 Biome“ ist leichter, wenn man an einer Biomgrenze wohnt. Das ist in Ordnung.
- **Admin-Befehle für Offline-Spieler** legen für sie den heutigen Tag an. Spielen sie heute nicht mehr und haben nicht
  alle drei, endet ihre Serie.

## Getestet

- **Probe-Pack** (29.11., Testserver, Bedrock 1.26.66.1, API 2.10.0): alle Block- und Mob-IDs der Liste gibt es,
  `growth` = 7 bei allen vier Feldfrüchten, `minecraft:is_sheared` kommt beim Scheren dazu, Actionbar
  (`onScreenDisplay.setActionBar`) und `Dimension.getBiome` sind stabil, Nether heißt `minecraft:nether`.
- `node --test mcportal/minecraft-pack/mcportal_daily/tests/daily.test.mjs` (15 Tests): Auswahl (je Stufe eine, drei
  Themen, nichts vom Vortag, gleiche Eingabe = gleiche Auswahl; 60 Tage × drei Spieler), gesperrte Aufgaben nur mit
  Freischaltung und in 200 Tagen jede Aufgabe mindestens einmal, Zählregeln für jede Aufgabe, zwei Aufgaben mit einem
  Creeper, „verschiedene“ über das Speichern hinweg, Tageswechsel um Mitternacht deutscher Zeit, Serie (Tag ohne
  Spielen unterbricht nicht), Ersatz für weggefallene Aufgaben, Tauschen (nur einmal, nur ungeschaffte), Neu würfeln,
  kaputter Speicher, Konsolenbefehle (`@a`, Nummer 4 abgelehnt).
- `node --test mcportal/minecraft-pack/mcportal_shop/tests/core.test.mjs` (13 Tests, neu: Nachrichten
  `mcfs:daily_news`; Betrag zu hoch, falsche Art, fehlender Name werden abgelehnt).
- `tests/test_daily.py` (7 Tests): Aufgaben mit Text, Stufe, Belohnung und Fortschritt, wer heute noch nicht
  gespielt hat, `done`/`bonus` sofort sichtbar, kein doppeltes Zählen nach Portal-Neustart, `state` korrigiert,
  Testdatum des Packs, Admin-Befehle nur fest und nur mit laufendem Server. `tests/test_packs.py`: neun Schalter.
  Alle 136 Portal-Tests grün.
- **Testserver** (29.11., Wegwerf-Welt, Shop 1.2.0 + Tagesaufgaben, `tests/engine_selftest.js`): beide Packs laden
  ohne Script-Fehler, Startzeilen da, alle nötigen Ereignisse vorhanden (auch `beforeEvents.playerInteractWithEntity`).
  `date 2026-12-05`, dreimal `complete` für Steve: drei `done`-Zeilen, dann `bonus` mit Serie 1; ein zweites
  `complete 3` bucht nichts doppelt. Der Shop bucht 5 + 2 + 3 + 5 Sterntaler mit dem Grund `daily`. `reroll Alex`
  würfelt neu, `complete 4` wird abgelehnt. Am nächsten (Test-)Tag bekommt Steve neue Aufgaben, die Serie bleibt.
- **Portal lokal mit dem Fake-Server:** Kachel („Steve 2/3 · Alex 1/3“), Seite mit Balken, Stufenfarben und Serien,
  „Heute noch nicht dabei“, Admin „Aufgabe 3 geschafft“ mit Rückfrage: Steve springt live auf 3 / 3, Serie 4, das
  Kontobuch zeigt die Buchungen, Statistik-Kachel „Tagesaufgaben“. Handybreite und Mocha, keine Fehler in Konsole und
  Server-Log.
- **Noch nicht geprüft – geht nur mit Spielern:** Begrüßung im Chat, Actionbar, Titel, `/aufgaben`, Tauschen und die
  einzelnen Zähler im echten Spiel (vor allem Scheren, Züchten und Biome).

## Installieren

Der Code kommt mit `scp -r mcportal/. <benutzer>@<server-ip>:mcportal-src/` (Entwicklungsrechner) auf den Server.
Dann auf dem Server (`ssh <benutzer>@<server-ip>`), wenn niemand online ist: erst das Portal, dann der Shop ohne
Neustart, dann das neue Pack mit einem Neustart.

```bash
sudo bash ~/mcportal-src/deploy/install.sh
```

```bash
sudo NO_RESTART=1 bash ~/mcportal-src/deploy/world-pack.sh mcportal_shop apply
```

```bash
sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_daily apply
```

Zum Ausprobieren an der Server-Konsole bzw. über das Portal: `scriptevent mcfs:daily state`, ein Testdatum mit
`scriptevent mcfs:daily date 2026-12-05` (danach `date off`).

Neue Server bekommen das Pack über `provision/packs.list` (nach `mcportal_holidays`), siehe
[Installation](15-installation.md).

## Änderung M24

1. **Was:** neues Behavior Pack `mcportal_daily` (Eintrag in `world_behavior_packs.json`), Sterntaler-Shop 1.1.0 →
   1.2.0 (hört zusätzlich auf `mcfs:daily_news`), Portal mit Kachel und Seite „Tagesaufgaben“.
   `provision/packs.list` enthält das neue Pack, neue Server bekommen es mit `setup.sh --install`.
2. **Warum:** jeden Tag ein kleines Ziel und ein zweiter Weg zu Sterntalern neben den Events.
3. **Dateien auf dem Server:** `worlds/<Welt>/behavior_packs/mcportal_daily`, `…/mcportal_shop` (neue Version),
   `world_behavior_packs.json`, Portal unter `/opt/mcportal/app`, neu `/var/lib/mcportal/daily.json`. Keine neuen
   Rechte, keine Unit, kein Systempaket, keine Spielregel, kein `server.properties`-Wert, kein Grafik-Pack.
4. **Backup:** `world-pack.sh` legt `<Home des Minecraft-Nutzers>/mcportal-backups/<zeit>_pre_mcportal_daily/` bzw.
   `…_pre_mcportal_shop/` an (Pack-Liste und vorige Pack-Version), `install.sh`
   `/var/lib/mcportal/backups/<zeit>_pre_portal_install/`.
5. **Rückweg:** im Portal ausschalten (Tab „Funktionen“) oder
   `sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_daily rollback`, der Shop ebenso mit
   `… mcportal_shop rollback`. Verdiente Sterntaler bleiben, die Aufgaben-Stände bleiben als ungenutzter Eintrag in
   der Welt.
