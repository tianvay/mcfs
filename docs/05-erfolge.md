# Erfolge (Änderung M7)

Stand: 2026-12-02 (1.5.0: Erfolge anderer Packs · 1.6.0: Titel, `/titel`, Übersicht für Admins · 1.6.1: Titel verschwinden beim Ausschalten im Portal · 1.6.2: Beschreibung nennt die Titel · 1.6.3: Titel in Regenbogenfarben) · Pack `mcportal/minecraft-pack/mcportal_achievements` (getrennt von der Statistik)

> **Abhängigkeiten:** keine festen. Lose: Event-Erfolge kommen über Nachrichten des Events-Packs, die Erfolge der
> Himmelswelt bringt das Pack `mcportal_skybound` selbst mit, die der Uhrwerkstadt das Pack `mcportal_uhrwerk`
> (ab Erfolge 1.5.0, siehe
> [Erfolge anderer Packs](#erfolge-anderer-packs)). Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

## So funktioniert es

- Das Pack zählt pro Spieler selbst mit und speichert den Fortschritt **in der Welt**
  (je Spieler eine „dynamic property“ `mcfs_ach:<Name>`). Er übersteht also Neustarts und Updates
  und gehört zur Welt, nicht zum Portal.
- Wird eine Stufe erreicht:
  - **Einblendung** beim Spieler: „Erfolg!“ + Name, dazu der Level-up-Sound,
  - **Chat-Nachricht an alle**: `[Erfolg] Steve hat »Diamant!« erreicht – Den ersten Diamanten gefunden`,
  - eine Log-Zeile `[mcportal-ach] {"v":1,"unlocked":[…]}` → Portal, Tab „Statistik“
    (Kachel „Erfolge x / 46“, aufklappbare Liste, „Neueste Erfolge“).
- Beim Serverstart schreibt das Pack seinen Katalog ins Log – das Portal kennt so immer die aktuelle Liste.
- Gezählt wird ab der Installation. Erfolgslogik und Katalog: `scripts/catalog.js` (ohne Minecraft-Abhängigkeit,
  getestet mit `node --test …/tests/catalog.test.mjs`).

## Katalog (46 Stufen)

| Bereich | Erfolg (Stufen) | Bedingung |
|---|---|---|
| Bergbau | **Kumpel** → **Bergarbeiter** → **Glück auf!** | 100 / 1.000 / 10.000 Erze abgebaut |
| | **Diamant!** → **Diamantenfieber** → **Ungeschliffen reich** | 1 / 50 / 250 Diamanterze |
| | **Schrott vom Feinsten** | Antiken Schrott abgebaut |
| Ausrüstung | **Strahlend** | komplette Diamantrüstung angelegt |
| | **Unkaputtbar** | komplette Netheriterüstung angelegt |
| Natur | **Grüner Daumen** → **Förster** → **Der Wald ruft** | 10 / 100 / 1.000 Bäume gepflanzt |
| | **Tierfreund** → **Arche Noah** | 10 / 100 Tiere gezüchtet |
| | **Muh-ltitalent** | 25 Kühe gezüchtet |
| Kampf | **Nachtwächter** → **Monsterjäger** → **Albtraum der Albträume** | 10 / 100 / 1.000 Monster besiegt (Tiere zählen nicht) |
| | **Hirn-los glücklich** | 100 Zombies (inkl. Wüstenzombie, Ertrunkener) |
| | **Knochenarbeit** | 50 Skelette |
| | **Sssss-chluss jetzt!** | 50 Creeper |
| | **Drachentöter** | Enderdrache besiegt (alle Spieler im Ende bekommen ihn) |
| | **Wither-sprochen!** | Wither besiegt |
| Missgeschicke | **Anfängerfehler** → **Wiederholungstäter** → **Respawn-Routine** | 1 / 10 / 100-mal gestorben |
| | **Sssssurprise!** | von einem Creeper erwischt |
| | **Heiße Sache** | in Lava gestorben |
| | **Die Schwerkraft gewinnt immer** | an Fallschaden gestorben |
| | **Blubb.** | ertrunken |
| Reisen | **Höllisch heiß** | Nether betreten |
| | **Das Ende vom Lied** | Ende betreten |
| | **Wandervogel** → **Ultramarathon** | 10 / 100 km zu Fuß |
| | **Überflieger** | 10 km mit der Elytra |
| | **Leinen los!** | 5 km mit dem Boot |
| Essen | **Snackpause** → **Vielfraß** | 50 / 500-mal gegessen |
| | **Goldener Biss** | Goldenen Apfel gegessen |
| | **Zombie-Diät** | 10-mal Verrottetes Fleisch |
| Bauen | **Häuslebauer** → **Stein auf Stein** | 1.000 / 10.000 Blöcke gesetzt |
| | **Erdverbunden** | 500 Erdblöcke verbaut |
| Dabeisein | **Stammgast** → **Hier wohn ich jetzt** | 10 / 100 Stunden gespielt |
| | **Erfahrungsschatz** | 5.000 Erfahrungspunkte gesammelt |

Neue Erfolge: in `catalog.js` ergänzen (ggf. Zähler in `main.js`), Tests laufen lassen, Version im
Manifest erhöhen, `world-pack.sh mcportal_achievements apply`. Bereits erreichte Stufen bleiben erhalten.

## Titel

Besondere Erfolge bringen einen **Titel** mit (seit 1.6.0). Wer die Stufe erreicht hat, darf ihn vor dem Namen
tragen: `[Drachenbezwinger] Steve`, über dem Kopf und in der Spielerliste.

- **Bekommen:** Mit dem Erfolg, dazu die Chat-Zeile „Neuer Titel: …“. Der allererste Titel wird gleich angelegt.
- **Wählen:** `/titel` im Spiel öffnet eine Liste der freigespielten Titel, dazu „Kein Titel“. Die Wahl bleibt
  gespeichert (im Fortschritt des Spielers, Feld `t`) und gilt nach jedem Betreten wieder.
- **Wer schon vor 1.6.0 eine solche Stufe erreicht hat,** hat den Titel auch, trägt ihn aber erst nach `/titel`.
- **Im Portal** steht in der Übersicht für Admins, welche Stufe welchen Titel gibt und wer gerade welchen trägt
  (Log-Zeile `[mcportal-ach] {"v":1,"titles":{"Steve":"Drachenbezwinger"}}`, leer = keiner).
- **Regenbogenfarben (1.6.3):** Eine Stufe kann ihren Titel bunt zeichnen lassen (`titleStyle: "rainbow"` neben
  `title`): Jeder Buchstabe bekommt die nächste Farbe, wie beim Namen der Regenbogenelytra; die Klammern bleiben
  golden. Das nutzen „Regenbogenhüter“ und „Regenbogenreiter“ der Himmelswelt. Andere Werte werden verworfen.
- **Wo man den Titel sieht:** über dem Kopf, für die **anderen** Spieler. Sich selbst sieht man ohne Schild, und im
  Chat steht weiter nur der Name (im Spiel geprüft, 2.12.2026).
- **Titel anderer Packs:** Ein Pack kann seinen Erfolgen Titel mitgeben (Feld `title` an der Stufe, höchstens 24
  Zeichen, keine Farbcodes). Läuft das Pack nicht, steht der Name so lange ohne diesen Titel da.
- **Technik:** Das Script setzt das Namensschild des Spielers (`nameTag`), bei jedem Betreten neu. Statistik,
  Erfolge und alle anderen Packs erkennen Spieler weiter am echten Namen.
- **Ausschalten mit einem Klick:** Wird die Funktion „Erfolge“ im Portal ausgeschaltet, sagt das Portal dem
  laufenden Pack sofort Bescheid (`scriptevent mcfs:ach titles off`): Alle Namen stehen ab dem Klick ohne Titel da,
  `/titel` ist gesperrt, und nach dem Neustart läuft das Pack nicht mehr. Wird vor dem Neustart wieder
  eingeschaltet, sind die Titel zurück (`titles on`). Von Hand ist nichts zu tun. Der Zustand wird nicht
  gespeichert: Ein Pack, das läuft, zeigt nach einem Neustart immer die Titel.

| Titel | Bereich | Erfolg | Bedingung |
|---|---|---|---|
| **Stollenprofi** | Bergbau | Glück auf! | 10.000 Erze abgebaut |
| **Diamantenfieber** | Bergbau | Ungeschliffen reich | 250 Diamanten gefunden |
| **Waldgeist** | Natur | Der Wald ruft | 1.000 Bäume gepflanzt |
| **Arche Noah** | Natur | Arche Noah | 100 Tiere gezüchtet |
| **Monsterschreck** | Kampf | Albtraum der Albträume | 1.000 Monster besiegt |
| **Drachenbezwinger** | Kampf | Drachentöter | Den Enderdrachen besiegt |
| **Witherbann** | Kampf | Wither-sprochen! | Den Wither besiegt |
| **Stehaufmännchen** | Missgeschicke | Respawn-Routine | 100-mal gestorben |
| **Ultramarathon** | Reisen | Ultramarathon | 100 km zu Fuß unterwegs |
| **Überflieger** | Reisen | Überflieger | 10 km mit der Elytra geflogen |
| **Vielfraß** | Essen | Vielfraß | 500-mal gegessen |
| **Baumeister** | Bauen | Stein auf Stein | 10.000 Blöcke gesetzt |
| **Urgestein** | Dabeisein | Hier wohn ich jetzt | 100 Stunden gespielt |
| **Partylöwe** | Events | Partylöwe | 50 Events mitgemacht |
| **Unzertrennlich** | Events | Unzertrennlich | 10 Events mit mindestens 3 Mitspielern gemeinsam erlebt |
| **Schrecken der Nacht** | Events | Herr der Nacht | Alle 6 Mob-Events mitgemacht (Blutmond, Invasion, Kopfgeld, Spuk, Creeper, Hexen) |
| **Hexenschreck** | Events | Hexenmeister | Dabei gewesen, als ein Hexenzirkel gesprengt wurde |
| **Wolkenwanderer** | Himmelswelt | Sechs auf einen Streich | Alle 6 Reiche der Himmelswelt betreten |
| **Regenbogenhüter** | Himmelswelt | Farbenbringer | In der Himmelswelt gewesen, als der Regenbogen wieder stand |
| **Herzflüsterer** | Himmelswelt | Herzgeflüster | Vom Himmelsherz das Geheimnis der Regenbogenelytra erfahren |
| **Regenbogenreiter** | Himmelswelt | Irgendwo über dem Regenbogen | 10 km mit der Regenbogenelytra geflogen |
| **Fallobst** | Himmelswelt | Fallobst | 25-mal durch die Wolken gefallen |
| **Stadtstreicher** | Uhrwerkstadt | Einmal ums Zifferblatt | Die Altstadt und alle 6 Viertel der Uhrwerkstadt betreten |
| **Uhrmachermeister** | Uhrwerkstadt | Uhrmachermeister | 6 Uhrteile selbst im Großen Uhrturm eingesetzt |
| **Hüter der Zeit** | Uhrwerkstadt | Die Große Uhr geht wieder | In der Uhrwerkstadt gewesen, als alle sechs Viertel wach waren |
| **Entroster** | Uhrwerkstadt | Schrottplatz | 25 Feinde der schlafenden Viertel besiegt |
| **Uhrwerk-Tierfreund** | Uhrwerkstadt | Stadtführer | Alle 14 friedlichen Wesen der Uhrwerkstadt aus der Nähe gesehen |
| **Dampfnudel** | Uhrwerkstadt | Dauergast im Dampf | 25-mal in den Dampf gefallen |

Einen Titel vergeben oder ändern: in `catalog.js` an der Stufe `title: "…"` ergänzen (bei der Himmelswelt in
`mcportal_skybound/scripts/ach.js`).

## Übersicht für Admins

Im Portal, Tab „Statistik“, steht für angemeldete Admins ganz oben **„Alle Erfolge“**: nach Themen gruppiert jede
Stufe mit Bedingung, dem Titel, den sie gibt, und den Spielern, die sie erreicht haben (mit Datum) – oder „noch
niemand“. Darüber die Titel, die gerade getragen werden. Erfolge eines Packs, das nicht mehr läuft, stehen unter
„Nicht mehr im Katalog“. Die Daten kommen aus `/api/achievements` (`catalog`, `players`, `titles`).

## Erfolge anderer Packs

Seit 1.5.0 kann ein anderes Pack **eigene Erfolge mitbringen und selbst dafür zählen**. Das Erfolgs-Pack muss das
andere Pack nicht kennen, und keins braucht das andere:

- Fehlt das andere Pack, kennt das Erfolgs-Pack dessen Erfolge nicht; sie stehen nicht im Katalog und nicht im Portal.
  Was schon erreicht wurde, bleibt gespeichert und im Portal stehen.
- Fehlt das Erfolgs-Pack, zählt das andere Pack für sich weiter und übergibt den Stand, sobald das Erfolgs-Pack läuft.

Der Weg sind Nachrichten (`system.sendScriptEvent`, nur von Scripts, nicht von Spielern):

| Nachricht | von | Inhalt |
|---|---|---|
| `mcfs:ach_hello` | Erfolge, beim Start | „Wer eigene Erfolge hat, melde sie jetzt.“ |
| `mcfs:ach_ext` `{"v":1,"source":"skybound","forget":true}` | anderes Pack | alles vergessen, was dieses Pack früher gemeldet hat |
| `mcfs:ach_ext` `{"v":1,"source":"skybound","add":{id, group, counter, tiers:[{at,name,desc,title?,titleStyle?}]}}` | anderes Pack | ein Erfolg (eine Nachricht je Erfolg, weil eine Nachricht nur wenig Text trägt) |
| `mcfs:ach_ext` `{"v":1,"source":"skybound","set":{"player":"Steve","counters":{"skybound_realms":3}}}` | anderes Pack | Zählerstände eines Spielers |

Regeln, die `catalog.js` prüft: `source` sind 3–16 Kleinbuchstaben; `id` und `counter` beginnen mit `<source>_`;
1–6 Stufen mit steigender Schwelle; höchstens 40 Erfolge je Pack. Zähler nimmt das Erfolgs-Pack nur für Erfolge an,
die dieses Pack gemeldet hat, und **ein Zähler sinkt nie**. Ändert sich der Katalog, schreibt das Pack die
Katalog-Zeile neu ins Log – das Portal braucht dafür keine Änderung.

Erstes Pack, das das nutzt: die [Himmelswelt](26-himmelswelt.md#erfolge) (11 Erfolge, 15 Stufen, Bereich „Himmelswelt“).
Zweites: die [Uhrwerkstadt](28-uhrwerkstadt.md#erfolge) seit 0.10.0 (13 Erfolge, 19 Stufen, Bereich „Uhrwerkstadt“, Quelle `uhrwerk`).
Drittes: der [Nordpol](32-nordpol.md#erfolge) seit 0.3.0 (12 Erfolge, 16 Stufen, Bereich „Nordpol“, Quelle `nordpol`).
Viertes: das [Hexenmoor](33-hexenmoor.md#erfolge) seit 0.2.0 (15 Erfolge, 19 Stufen, Bereich „Hexenmoor“, Quelle `hexenmoor`).
Ein Titel darf höchstens 24 Zeichen haben, sonst wird der ganze Erfolg verworfen.

## Änderung M7

1. **Was:** neuer Ordner `worlds/Bedrock level/behavior_packs/mcportal_achievements/`, ein zusätzlicher
   Eintrag in `world_behavior_packs.json`. Das Pack legt eigene Daten (dynamic properties) in der Welt an.
2. **Warum:** eigene Erfolge mit Nachricht im Spiel.
3. **Dateien:** nur diese zwei; `server.properties` bleibt unverändert (M5 hat die Log-Ausgabe schon eingeschaltet).
4. **Backup:** `~/mcportal-backups/<zeit>_pre_mcportal_achievements/`
5. **Rückgängig:** `bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_achievements rollback`
   (Pack und Eintrag wieder raus; die gespeicherten Fortschrittsdaten bleiben ungenutzt in der Welt liegen).

## Getestet

- Testserver: alle benutzten Schnittstellen vorhanden (Rüstung, Titel-Einblendung, Sound, Chat,
  Dimensionswechsel, dynamic properties); Pack lädt fehlerfrei, schreibt Katalog und Startzeile;
  Speichern in der Welt funktioniert nach dem Laden (beim Laden selbst nicht – berücksichtigt).
- 6 Node-Tests für Katalog und Erfolgslogik (Stufen, Schwellen, Zuordnung von Erzen, Mobs, Toden, Rüstung).
- Portal: Tests für Katalog, Freischaltungen, keine Doppelungen über Neustarts; Anzeige mit simuliertem Server.
- 1.5.0: 7 Node-Tests, neu: Erfolge eines anderen Packs werden geprüft, nur unter dessen Namen angenommen und
  verschwinden, wenn es sie nicht mehr meldet. Testserver (2.12.2026): Nach dem Start steht die Katalog-Zeile ein
  zweites Mal im Log, jetzt mit den 16 Stufen der Himmelswelt.
- 1.6.0: 9 Node-Tests, neu: Titel (keiner doppelt, nur für erreichte Stufen, Titel fremder Packs). Portal: 5 Tests
  für die Erfolge, neu: getragene Titel und Erfolge eines abgeschalteten Packs; die Übersicht im Portal mit
  simuliertem Server angesehen. Testserver (2.12.2026): Pack lädt mit `@minecraft/server-ui`, `/titel` ist
  angemeldet, das Portal zeigt 89 Stufen in 11 Themen, 22 mit Titel. **Im Spiel ungeprüft:** das Formular von
  `/titel` und wie der Titel über dem Kopf, in der Spielerliste und im Chat aussieht.
- 1.6.1: Portal-Tests für den Schalter (Erfolge aus: das Pack bekommt „Titel aus“, andere Funktionen nichts; Server
  aus: nichts zu sagen). Testserver: `titles off` und `titles on` kommen an (`{"v":1,"titles_off":true}`).
  **Im Spiel ungeprüft:** dass ein Namensschild nach dem Neustart ohne das Pack wirklich wieder der bloße Name ist.
- 1.6.3: 10 Node-Tests, neu: Regenbogenfarben nur, wo eine Stufe sie verlangt. Im Spiel (2.12.2026): Die Zeichenfolge
  des Namensschilds als Chatzeile angesehen – „Regenbogenhüter“ erscheint Buchstabe für Buchstabe bunt. Das Schild
  über dem Kopf selbst hat noch niemand gesehen (dafür braucht es einen zweiten Spieler).
- Nicht getestet: echtes Freischalten im Spiel (Einblendung, Sound, Chat) – das geht erst mit Spielern.
