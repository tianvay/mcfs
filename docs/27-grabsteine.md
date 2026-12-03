# Grabsteine (Änderung M28)

Stand: 2026-12-03 · **auf der Test-VM geprüft, noch nicht auf dem Familienserver** · neue Packs `mcportal_graves`
1.0.0 (Verhalten) und `mcportal_graves_rp` 1.0.0 (Grafik) · Portal: Grabsteine auf der Karte

> **Abhängigkeiten:** `mcportal_graves` braucht sein Grafik-Pack `mcportal_graves_rp` (Manifest), die beiden gehen nur
> zusammen. Zu anderen Packs gibt es keine Verbindung. Das Pack braucht die **Spielregel `keepinventory`**: Es
> schaltet sie bei jedem Start selbst ein, das Portal nimmt sie beim Ausschalten der Funktion wieder zurück.
> Übersicht: [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Wer stirbt, verliert seine Sachen nicht mehr an den Boden, die Lava oder die Zeit: An der Stelle steht ein Grabstein,
der alles aufbewahrt, bis man ihn abholt.

## Im Spiel

- **Tod:** Am Todesort erscheint ein Grabstein. Er nimmt das ganze Inventar, die Rüstung und die Zweithand auf, dazu
  die **Hälfte der Erfahrung**; die andere Hälfte ist weg. Gegenstände mit dem Fluch des Verschwindens verschwinden
  wie im normalen Spiel.
- **Nach dem Wiedereinstieg** steht im Chat, wo der Stein ist: „Dein Grabstein steht bei 3 97 3 (Himmelswelt). Klicke
  ihn an, dann bekommst du deine Sachen zurück.“
- **Anklicken** (Rechtsklick, LT, Antippen; auf Touch-Geräten heißt der Knopf „Lesen“):
  - **Jeder** liest, wer dort wann gestorben ist: „† Steve starb hier am 03.12.2026 um 17:42 Uhr.“ (deutsche Zeit).
    Liegen noch Sachen drin, steht dabei, dass nur Steve sie holen kann.
  - **Wer dort gestorben ist**, bekommt alles zurück – in dieselben Fächer, soweit sie frei sind, sonst irgendwo ins
    Inventar, der Rest fällt vor die Füße. Das geht einmal, danach ist der Stein leer.
  - Wer den Stein nur ansieht, liest darüber „† Steve“.
- **Aussehen:** Solange Sachen warten, ist der Stein sauber, hat ein goldenes Kreuz und davor liegt ein Bündel. Ein
  leerer Stein ist bemoost, hat einen Riss, das Gold und das Bündel sind fort. Wer ohne Sachen und ohne Erfahrung
  stirbt, bekommt gleich einen leeren Stein, der nur den Zeitpunkt nennt.
- **Unzerstörbar:** Der Stein lässt sich nicht abbauen, schlagen, sprengen oder mit Kolben schieben; Trichter kommen
  nicht an den Inhalt. Man kann **durch ihn hindurchgehen**, damit er nie einen Gang versperrt.
- **Fünf Steine je Spieler:** Die fünf neuesten bleiben stehen, auch die abgeholten. Beim sechsten Tod verschwindet
  der älteste – **mit allem, was noch darin liegt**.
- **Wo der Stein steht:** am Todesort, durch Luft hinunter bis zum Boden oder zur Wasser-/Lavaoberfläche. Wer in Lava
  stirbt, findet ihn an der Oberfläche der Lava. Wer aus der Welt fällt, findet ihn dort, wo er zuletzt Boden unter
  den Füßen hatte. Findet sich gar kein Platz, behält man einfach alles (Meldung im Chat).

## Die Spielregel keepinventory

Ohne die Regel lässt Minecraft die Sachen schon fallen, bevor ein Script sie nehmen kann. Deshalb:

- Das Pack setzt `keepinventory` bei **jedem Start** auf `true` und nimmt dem Spieler beim Tod selbst alles ab. Fällt
  das Pack einmal aus (Script-Fehler, API-Version nach einem Update), behält man seine Sachen beim Tod – nichts geht
  verloren.
- **Ausschalten im Portal** (Tab „Funktionen“): Das Portal schickt mit demselben Klick `gamerule keepinventory false`.
  Läuft der Server gerade nicht, merkt es sich das und schickt den Befehl nach dem nächsten Start. Beim
  Wiedereinschalten vor dem Neustart setzt es die Regel wieder auf `true`. Kein Handgriff an der Konsole.
- Die Regel steht mit Absicht **nicht** in `provision/gamerules.list`: `verify.sh` würde sie sonst auf jedem Server
  bemängeln, auf dem die Grabsteine aus sind.
- **Von Hand entfernt** (`world-pack.sh mcportal_graves rollback`): danach `gamerule keepinventory false` in die
  Konsole.

**Vor dem Ausschalten die Sachen abholen.** Der Grabstein ist ein Wesen, das nur dieses Pack kennt. Was Minecraft
ohne das Pack mit den Steinen macht, ist nicht geprüft; üblicherweise verwirft es unbekannte Wesen beim Laden, und
dann ist ihr Inhalt fort.

## Im Portal

Tab **„Karte“**: Grabsteine sind als kleine Steine eingezeichnet, golden (Sachen liegen noch drin) oder grau (leer),
daneben der Name. Klick auf einen Stein zeigt Spieler, Zeitpunkt, Koordinaten und Zustand. Unter den Wegpunkten steht
die Liste aller Grabsteine, neueste zuerst; Klick springt hin. Steine im Nether und in der Himmelswelt stehen in der
Liste, sind aber nicht anklickbar (diese Dimensionen werden nicht gezeichnet). Schalter „Grabsteine zeigen“. Gibt es
keinen Stein oder läuft die Funktion nicht, ist von alledem nichts zu sehen.

## Wie es gebaut ist

| Teil | Ort | Inhalt |
|---|---|---|
| Wesen | `mcportal_graves/entities/mcfs_grave.json` | `mcfs:grave`: kein Schaden, feuerfest, nicht schiebbar, keine Physik (fällt nicht, versperrt nichts), eigenes Inventar mit 45 Fächern (privat, kein Trichter), Eigenschaft `mcfs:empty` fürs Aussehen |
| Script | `mcportal_graves/scripts/main.js` | Tod, Platz für den Stein, Benutzen, Grenze von fünf, Start |
| Regeln und Texte | `mcportal_graves/scripts/core.js` | ohne `@minecraft/server`, getestet mit `node --test …/tests/core.test.mjs` |
| Aussehen | `mcportal_graves_rp` | Modell und zwei Texturen, erzeugt mit `tools/make_grave.py`; der Render-Controller wählt nach `mcfs:empty` |
| Portal | `app/services/graves.py`, `/api/graves`, `app/web/map.js` | Liste aus dem Log, `/var/lib/mcportal/graves.json` |
| Spielregel | `app/services/packs.py` (`ON_SWITCH`, `OWED_AFTER_START`) | `gamerule keepinventory …` beim Schalten |

- **Echte Gegenstände:** Der Stein trägt die Sachen in seinem eigenen Inventar. Verzauberungen, Haltbarkeit, Namen,
  Inhalte von Shulker-Kisten und Bündeln bleiben, wie sie sind – nichts wird in Text umgewandelt.
- **Gespeichert** wird je Stein ein Eintrag in den Dynamic Properties der Welt (`mcfs_grave:<Wesen-Id>`: Spieler,
  Zeit, Ort, Zustand, Erfahrung) und derselbe Eintrag am Stein selbst.
- **Ein Stein, der weg muss, aber gerade nicht geladen ist** (sechster Tod, der älteste steht weit weg), kommt auf eine
  Liste und verschwindet, sobald sein Chunk geladen wird (`entityLoad`). Es läuft dafür nichts dauernd.
- **Last:** Der Stein hat kein Verhalten und bewegt sich nicht. Das einzige, was regelmäßig läuft, merkt sich alle zwei
  Sekunden je Spieler den letzten sicheren Standort.
- **Log-Zeilen** `[mcportal-graves] {"v":1,"event":…}`: `grave` (neuer Stein), `taken` (abgeholt), `expired` (ältester
  entfernt, `lost` = es lag noch etwas drin), `removed`, `kept` (kein Platz, Spieler behält alles) und nach jeder
  Änderung `list` mit allen Steinen.
- Nur die stabile API (`@minecraft/server` 2.10.0), keine Experimente.

### Für Operatoren

- Einen Stein entfernen: `/kill @e[type=mcfs:grave,r=3]` (der Inhalt ist dann fort).
- Hilft das Anklicken auf einem Gerät nicht: `scriptevent mcfs:graves use <Spieler>` in der Konsole benutzt den
  nächsten Stein (6 Blöcke) für diesen Spieler.
- `scriptevent mcfs:graves list` schickt dem Portal die Liste noch einmal.

## Geprüft

Am 2026-12-03 auf der Test-VM (`mcfs-sky`, Bedrock 1.26.66, Welt „Skybound“), im Spiel angesehen:

- Pack startet ohne Script- und Inhaltsfehler, `keepinventory = true` nach dem Start.
- Tod mit 15 Stapeln und 30 Leveln: Stein mit 15 Gegenständen und 697 von 1395 Erfahrungspunkten, Inventar und
  Erfahrung des Spielers leer, Hinweis im Chat nach dem Wiedereinstieg.
- Aussehen: voller Stein mit goldenem Kreuz und Bündel, Schriftzug „† Name“ beim Ansehen; nach dem Abholen bemoost
  und ohne Bündel.
- Abholen (über den Konsolenbefehl ausgelöst): Sachen und Erfahrung zurück, Inschrift mit Datum und Uhrzeit in
  deutscher Zeit, Stein bleibt als leerer Stein stehen.
- Sechs Tode hintereinander: fünf Steine bleiben. Der abgeholte und danach ein voller Stein wurden entfernt, beide
  standen in einer nicht geladenen Dimension und waren beim nächsten Betreten weg.
- `/kill` auf einen Stein nimmt ihn auch aus der Liste.
- Portal: `/api/graves` liefert die fünf Steine; Anzeige auf der Karte vom Nutzer bestätigt.
- Tests: `node --test` für die Regeln (7), `tests/test_graves.py` (4), `tests/test_packs.py` mit dem Schalten der
  Spielregel (20).

**Nicht geprüft:** Anklicken mit echter Maus, Controller und Touch (die Fernsteuerung des Spiels kann keinen
Rechtsklick senden), ein zweiter Spieler am fremden Stein, Tod in Lava und im Leeren, das Ausschalten der Funktion
im Portal auf einem echten Server, und was aus den Steinen wird, wenn das Pack aus ist.

## Änderung M28

1. **Was:** zwei neue Packs in der Welt (`behavior_packs/mcportal_graves`, `resource_packs/mcportal_graves_rp`), je
   ein Eintrag in `world_behavior_packs.json` und `world_resource_packs.json`, Spielregel `keepinventory = true` in
   der Welt. Portal: neuer Dienst `app/services/graves.py`, Endpunkt `/api/graves`, Karten-Ebene, Schalten der
   Spielregel in `app/services/packs.py`.
2. **Warum:** Wunsch vom 03.12.2026 – beim Tod soll nichts verloren gehen, und man soll sehen, wer wo gestorben ist.
3. **Dateien auf dem Server:** die beiden Pack-Ordner in der Welt, die zwei Pack-Listen, `level.dat` (Spielregel),
   neu `/var/lib/mcportal/graves.json`; `/var/lib/mcportal/packs.json` bekommt das Feld `owed`.
4. **Sicherung:** `world-pack.sh` sichert die Pack-Listen nach `/opt/minecraft/mcportal-backups/<zeit>_pre_…/`,
   `install.sh` das Portal nach `/var/lib/mcportal/backups/<zeit>_pre_portal_install/`.
5. **Rückweg:** im Portal Tab „Funktionen“ → Grabsteine aus → Neustart (die Spielregel geht mit). Von Hand: erst
   `world-pack.sh mcportal_graves rollback`, dann `world-pack.sh mcportal_graves_rp rollback`, dann in der Konsole
   `gamerule keepinventory false`. Vorher alle Sachen aus den Steinen holen.

Auf dem Familienserver installieren (vom PC aus, in dieser Reihenfolge; niemand darf online sein):

```powershell
ssh -t fred@192.168.178.38 'sudo bash ~/mcportal-src/deploy/install.sh'
```

```powershell
ssh -t fred@192.168.178.38 'sudo NO_RESTART=1 bash ~/mcportal-src/deploy/world-pack.sh mcportal_graves_rp apply'
```

```powershell
ssh -t fred@192.168.178.38 'sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_graves apply'
```

Auf einem frischen Server kommt alles mit der Ein-Zeilen-Installation aus der README (`provision/packs.list`).
