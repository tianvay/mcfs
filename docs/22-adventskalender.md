# Adventskalender und Feiertage (Änderung M23)

Stand: 2026-11-29 · installiert 29.11. 11:49 (Testserver ohne Fehler) · Pack `mcportal_holidays` 1.0.0 (Verhalten), dazu
Sterntaler-Shop 1.1.0 · Portal: Kachel „Adventskalender“

> **Abhängigkeiten:** keine festen. Für die Sterntaler in den Türchen braucht es den Sterntaler-Shop **ab 1.1.0**,
> ohne ihn kommen nur die Gegenstände. Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Vom 1. bis 24. Dezember öffnet jeder Spieler jeden Tag ein Türchen mit einem kleinen Geschenk, an Heiligabend gibt es
Elytren. Im Portal sieht die Familie, wer welche Türchen schon geöffnet hat. Das Pack heißt „Feiertage“, weil später
weitere Feiertage dazukommen (Geburtstage, Silvester, Ostern). Der Adventskalender ist das erste Modul.

## Im Spiel

- **Erstes Einloggen am Tag:** Wartet ein Türchen, kommt nach ein paar Sekunden der Titel „Türchen 5 wartet auf
  dich!“ mit Glöckchen, danach geht der Kalender von selbst auf. Schließt man ihn, kommt er an dem Tag nicht wieder
  von selbst.
- **`/advent`** öffnet den Kalender jederzeit.
- **Der Kalender** zeigt 24 Knöpfe:
  - grün „heute – öffnen!“,
  - orange „nachholen“ (verpasst, bis 6. Januar möglich),
  - grau mit Inhalt (schon geöffnet; antippen zeigt, was drin war),
  - dunkel „noch 3 Tage“ (gesperrt; antippen sagt, wann es dran ist).
- **Öffnen:** Titel „Türchen 5“ mit dem Geschenk, Ton, Funkeln. Die Gegenstände landen im Inventar, ist es voll,
  liegen sie vor den Füßen. Sterntaler bucht das Shop-Pack (`[Sterntaler] +5 Feiertagsgeschenk` im Chat).
- **Heiligabend (Türchen 24):** Feuerwerk um den Spieler und „Frohe Weihnachten, Name!“ im Chat für alle.
- **Ab 25.12.** sind alle übrigen Türchen zum Nachholen offen, bis zum 6. Januar. Vom 7. Januar bis 30. November tut das
  Pack nichts. `/advent` sagt dann „Der Kalender kommt am 1. Dezember wieder“. Im nächsten Dezember fängt der Kalender
  von vorn an.
- Mitternacht, während jemand spielt: Das neue Türchen wird sofort gemeldet.

## Geschenke (für alle gleich)

| Tag | Geschenk | Tag | Geschenk |
|---|---|---|---|
| 1 | 16 Kekse | 13 | 8 Goldbarren |
| 2 | 5 Sterntaler + 8 Brot | 14 | 2 Namensschilder |
| 3 | 16 Fackeln + 8 Laternen | 15 | 5 Sterntaler + 8 Goldene Karotten |
| 4 | Sattel | 16 | 16 Feuerwerksraketen |
| 5 | 4 Enderperlen | 17 | 2 Goldene Äpfel |
| 6 (Nikolaus) | Eisenstiefel mit Schutz I + 16 Kekse | 18 | Schallplatte (zufällig) |
| 7 | 10 Smaragde | 19 | 3 Diamanten |
| 8 | 5 Sterntaler + 8 Kürbiskuchen | 20 | 5 Sterntaler + 16 Steaks |
| 9 | Kuchen | 21 | 32 Knochenmehl |
| 10 | 2 Diamanten | 22 | 16 Leuchtsteine |
| 11 | 32 Steinziegel + 16 Glas | 23 | Totem der Unsterblichkeit |
| 12 | 16 Erfahrungsfläschchen | 24 (Heiligabend) | **Elytren** + 32 Feuerwerksraketen |

An den Sterntaler-Tagen gibt es immer auch einen Gegenstand, damit das Türchen ohne Shop-Pack nicht leer ist. Die
Liste steht in `scripts/advent.js` (`GIFTS`). Eine Änderung braucht eine neue Pack-Version.

## Im Portal

- **Kachel „🎄 Adventskalender“** in der Übersicht, für alle (auch ohne Anmeldung), nur vom 1. Dezember bis 6. Januar
  und nur, solange das Pack eingeschaltet ist. Sie zeigt „Heute Türchen 5“ und wer es schon offen hat.
- **Seite Adventskalender:** 24 Türchen. Auf jedem stehen die Köpfe aller, die es geöffnet haben (dieselben Figuren
  wie im Portal-Kopf), das heutige ist rot umrandet. **Keine Vorab-Verraten:** Was in einem Türchen steckt, zeigt das
  Portal erst, wenn sein Tag vorbei ist oder jemand es geöffnet hat. Darunter die Rangliste („Steve 5 / 24“) und
  die zuletzt geöffneten Türchen.
- **Nur Admin:** „Türchen zurücksetzen“ (Spieler + Nummer). Das Türchen ist wieder zu, der Spieler kann es noch
  einmal öffnen und bekommt das Geschenk erneut. Gedacht für den Fall, dass ein Geschenk verloren ging. Protokoll:
  `HOLIDAY_RESET`. Der Admin sieht auch die Inhalte künftiger Türchen und einen Hinweis, falls das Pack gerade mit
  einem Testdatum läuft.
- **Tab „Funktionen“:** „Feiertage“ ist eine Erweiterung mit Schalter wie die anderen. Eigene Gegenstände hat das Pack
  nicht, ausschalten löscht also nichts.

## Wie es funktioniert

### Pack `minecraft-pack/mcportal_holidays`

| Datei | Was |
|---|---|
| `scripts/calendar.js` | Datum in deutscher Zeit (MEZ/MESZ selbst gerechnet: Die Script-Engine kennt sicher nur UTC) |
| `scripts/advent.js` | Modul Adventskalender ohne Minecraft-API: Geschenke, Saison, Zustand der Türchen, Speicherformat |
| `scripts/core.js` | Liste der Feiertage (`HOLIDAYS`), Namen der Dynamic Properties, Konsolenbefehle |
| `scripts/main.js` | Begrüßung beim Einloggen, `/advent`, Menü (`@minecraft/server-ui`), Geschenke, Log |
| `tests/holidays.test.mjs` | 9 Node-Tests |
| `tests/engine_selftest.js` | Prüfung auf dem Testserver (Gegenstände, Verzauberung, Sterntaler, Konsolenbefehle) |

- **Speicher in der Welt:** `mcfs_hol:advent:<Name>` = `{"y":2026,"d":[1,2,4]}` (Saison + geöffnete Türchen; eine
  andere Saison zählt als „nichts geöffnet“), `mcfs_hol:seen:<Name>` = Tag der letzten Begrüßung.
- **Sterntaler:** `system.sendScriptEvent("mcfs:holiday_news", {"kind":"gift","player":…,"amount":5,"detail":
  "Adventskalender, Türchen 2"})`. Das Shop-Pack (ab 1.1.0) bucht das mit dem Grund `holiday` (höchstens 50 pro
  Geschenk) und zählt es als verdient. Ohne Shop-Pack hört niemand zu, die Gegenstände kommen trotzdem.
- **Konsole / Portal** (`scriptevent mcfs:holiday …`, von Spielern getippt wirkungslos):
  `state` · `reset advent <Tür> <Name>` · zum Testen `date 2026-12-05` und `date off` (nur bis zum nächsten Start).
- **Log für das Portal:** `[mcportal-holidays] {"v":1,"started":true}`, dann `holidays`, `catalog` (Türchen und
  Geschenke), `state` (alle Spieler mit ihren Türchen; bei jedem Start, bei Tageswechsel, auf `state`), `opened`,
  `reset`. Die Welt hat recht: Was das Portal verpasst hat, korrigiert die nächste `state`-Zeile.
- Nur stabile APIs (`@minecraft/server` 2.10.0, `@minecraft/server-ui` 2.2.0), keine Experimente. Die Verzauberung der
  Nikolaus-Stiefel nutzt `EnchantmentTypes`, falls vorhanden. Ohne kommen die Stiefel unverzaubert.

### Portal

- `app/services/holidays.py`: liest die Zeilen (`parse_holidays`), Datei `/var/lib/mcportal/holidays.json`,
  entscheidet nach denselben Regeln wie das Pack, ob gerade Adventszeit ist (Zeitzone Europe/Berlin), und meldet das
  im Status (`holidays.active`), damit die Kachel von selbst kommt und geht.
- API: `GET /api/holidays` (für alle, Inhalte nur ohne Vorab-Verraten), `POST /api/holidays/reset` (Admin,
  `{"holiday":"advent","door":5,"player":"Steve"}`, nur feste Befehle mit geprüfter Nummer und geprüftem Namen).
- `app/web/holidays.js`, Kachel und Seite in `index.html`, Kopf-Bildchen über `Skin.face()`.
- Lokal: `MCPORTAL_TODAY=2026-12-05` täuscht dem Portal (nur dem Fake-Server) einen Tag vor.

### Weitere Feiertage (Architektur, noch nicht gebaut)

Jeder Feiertag ist ein Modul mit `ID`, `TITLE` und `season(day)` (gibt die Saison zurück oder `null`) und hängt sich in
`core.HOLIDAYS` ein. `main.js` fragt beim Einloggen und einmal pro Minute. Speicher, Log-Zeilen und Konsolenbefehle
tragen die Modul-ID (`mcfs_hol:<id>:<Name>`, `"holiday":"<id>"`), das Portal hält die Daten je
`<id>:<Saison>`. Geplant:

- **Geburtstage:** Das Datum trägt der Admin in der **Whitelist** im Portal ein (neues Feld je Eintrag). Das Portal
  schickt die Liste bei jedem Start des Packs mit einem festen Befehl:
  `scriptevent mcfs:holiday birthdays Steve=03-14;Alex=11-02`. Das Pack speichert sie in der Welt. Am Tag gibt es
  Titel, Kuchen und Feuerwerk beim Einloggen, alle anderen lesen „Steve hat heute Geburtstag!“, dazu eine Kachel im
  Portal.
- **Silvester:** Feuerwerk um 0 Uhr deutscher Zeit für alle, die online sind.
- **Ostern:** Ostersonntag pro Jahr berechnet, Eiersuche.
- Erfolge dafür (z. B. „Alle 24 Türchen“) kann das Erfolge-Pack später über die Log-Zeilen bzw. eine
  `mcfs:holiday_news`-Nachricht vergeben.

## Getestet

- `node --test mcportal/minecraft-pack/mcportal_holidays/tests/holidays.test.mjs` (9 Tests): Tageswechsel um
  Mitternacht deutscher Zeit (auch an den Umstellungstagen), Saison 1.12.–6.1., Zustand der Türchen, Nachholen,
  Speicherformat über Jahre, alle 24 Geschenke, Konsolenbefehle (Name `@a`, Türchen 25, unbekannter Feiertag abgelehnt).
- `node --test mcportal/minecraft-pack/mcportal_shop/tests/core.test.mjs` (12 Tests, neu: Feiertagsgeschenke).
- `tests/test_holidays.py` (9 Tests): Türchen mit Köpfen, keine Vorab-Verraten, `opened`/`reset`, kein doppeltes
  Zählen nach Portal-Neustart, `state` korrigiert, außerhalb der Saison keine Kachel, Zurücksetzen nur mit festem
  Befehl und laufendem Server. `tests/test_packs.py`: acht Schalter. Alle 129 Portal-Tests grün.
- Portal lokal mit dem Fake-Server am 5.12.: Kachel, Seite, Admin-Zurücksetzen mit Protokoll, Neuladen auf
  `#advent`, Handybreite.
- **Testserver** (29.11., Bedrock 1.26.66.1 wie der echte Server, API 2.10.0, Wegwerf-Welt mit Shop 1.1.0 und
  `tests/engine_selftest.js`): beide Packs laden ohne Script-Fehler, Startzeilen da. Alle Geschenke und alle elf
  Schallplatten lassen sich anlegen, die Eisenstiefel bekommen Schutz I. Die Geschenk-Nachricht bucht im Shop
  `+5`, Grund `holiday`. Testdatum 24.12., `reset advent 2 Steve` und `date off` liefern die erwarteten
  `state`-/`reset`-Zeilen. Das Datum stimmt (29.11. in deutscher Zeit, Saison 2025 außerhalb der Adventszeit).
- **Noch nicht geprüft – geht nur mit Spielern:** Begrüßung beim Einloggen, Menü, Geschenk im Inventar, Funkeln,
  Feuerwerk an Heiligabend.

## Installieren

Der Code liegt nach `scp -r mcportal/. <benutzer>@<server-ip>:mcportal-src/` (Entwicklungsrechner) auf dem Server.
Dann auf dem Server (`ssh <benutzer>@<server-ip>`): erst das Portal, dann das Shop-Upgrade ohne Neustart, dann das neue
Pack mit einem Neustart. Niemand darf online sein:

```bash
sudo bash ~/mcportal-src/deploy/install.sh
sudo NO_RESTART=1 bash ~/mcportal-src/deploy/world-pack.sh mcportal_shop apply
sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_holidays apply
```

Zum Ausprobieren vor dem 1.12. an der Server-Konsole bzw. über das Portal: `scriptevent mcfs:holiday date 2026-12-01`
(danach `date off`).

## Änderung M23

1. **Was:** neues Behavior Pack `mcportal_holidays` (Eintrag in `world_behavior_packs.json`), Sterntaler-Shop
   1.0.0 → 1.1.0 (hört zusätzlich auf `mcfs:holiday_news`), Portal mit Kachel und Seite „Adventskalender“.
   `provision/packs.list` enthält das neue Pack, neue Server bekommen es mit `setup.sh --install`.
2. **Warum:** ein Grund, im Dezember jeden Tag kurz vorbeizuschauen; Grundlage für weitere Feiertage.
3. **Dateien auf dem Server:** `worlds/<Welt>/behavior_packs/mcportal_holidays`, `…/mcportal_shop` (neue Version),
   `world_behavior_packs.json`, Portal unter `/opt/mcportal/app`, neu `/var/lib/mcportal/holidays.json`.
   Keine neuen Rechte, keine Unit, kein Systempaket, keine Spielregel, kein `server.properties`-Wert, kein Grafik-Pack.
4. **Backup:** `world-pack.sh` legt `<Home des Minecraft-Nutzers>/mcportal-backups/<zeit>_pre_mcportal_holidays/`
   bzw. `…_pre_mcportal_shop/` an (Pack-Liste und vorige Pack-Version), `install.sh`
   `/var/lib/mcportal/backups/<zeit>_pre_portal_install/`.
5. **Rückweg:** im Portal ausschalten (Tab „Funktionen“) oder
   `sudo bash ~/mcportal-src/deploy/world-pack.sh mcportal_holidays rollback`, der Shop ebenso mit
   `… mcportal_shop rollback`. Verschenkte Gegenstände sind normale Minecraft-Gegenstände und bleiben, die
   Türchen-Stände bleiben als ungenutzter Eintrag in der Welt.
