# Tageszeit aus Minecraft im Portal-Kopf (Änderung M22)

Stand: 2026-11-28 · Statistik-Pack 2.1.1 und Portal

Der Himmel im Portal-Kopf richtet sich jetzt nach der Uhrzeit **in Minecraft**, nicht mehr nach der Uhr des Geräts.
Sonne und Mond wandern über den Himmel, der Mond zeigt seine echte Phase. Rechts oben unter „Anmelden“ steht die
Uhrzeit im Spiel, z. B. „☀️ 14:30 in Minecraft“. Das ist für alle sichtbar, auch ohne Anmeldung.

## Was man sieht

- **Wiese:** Die Sonne geht links auf (6 Uhr in Minecraft), steht mittags oben und geht rechts unter (18 Uhr).
  Danach zieht der Mond dieselbe Bahn. Morgens und abends ist der Himmel rot-orange, nachts dunkelblau mit Sternen.
  Der Mond zeigt die Phase aus dem Spiel, vom Vollmond bis Neumond. Die dunkle Seite liegt beim abnehmenden Mond
  rechts, beim zunehmenden links. Antippen oder Zeigen auf die Uhrzeit nennt die Mondphase.
- **Mocha (die Alternative):** Mocha hat keine Pixel-Sonne. Stattdessen zieht ein leuchtender Punkt über eine dünne,
  gestrichelte Umlaufbahn: tags in Pfirsich, in der Dämmerung in Rosa und nachts in Lavendel, dann mit Mondphase.
  Tagsüber wird das Polarlicht warm (Pfirsich, Gelb, Himmelblau) und die Sterne verblassen. Nachts bleibt es das
  violette Polarlicht wie bisher, in der Dämmerung ein dunkles Rosé.
- Auf den Unterseiten (kleiner Kopf) läuft die Bahn flacher mit, die Uhrzeit ist dort ausgeblendet.
- Ist das Statistik-Pack aus oder älter als 2.1.1 oder der Server aus, gilt wie bisher die Uhr des Geräts
  (Nacht zwischen 20 und 7 Uhr), und es gibt keine Uhrzeit.
- Events gehen vor: Bei Unwetter, Blutmond usw. (M21) zeigt der Kopf deren Himmel.

## Wie es funktioniert

Bedrock gibt die Tageszeit nur an Skripte heraus (`world.getTimeOfDay()`, `world.getMoonPhase()`). Das Statistik-Pack
schreibt ohnehin alle 20 Sekunden eine Zeile ins Log, solange jemand spielt. Ab 2.1.1 hängt es daran
`"sky":{"t":<0–23999>,"m":<0–7>}` an, dazu `"stop":true`, wenn die Spielregel `doDaylightCycle` aus ist. Springt die
Zeit, weil jemand schläft (auf dem Server reicht ein Spieler, `playerssleepingpercentage 1`) oder `/time set` benutzt
wird, schreibt das Pack sofort eine Zeile mit nur `sky`, ebenso einmal direkt nach seiner Startzeile. Weitere
Logzeilen gibt es nicht. Die Startzeile selbst bleibt unverändert `{"v":2,"started":true}`, siehe unten.

Das Portal merkt sich die letzte Meldung (`/var/lib/mcportal/stats.json`, Feld `sky`) und gibt sie im öffentlichen
Statusfeld `sky` heraus (`PUBLIC_STATUS`). Zwischen zwei Meldungen rechnet die Seite selbst weiter: 20 Ticks pro
Sekunde, aber nur, solange jemand online ist. Ohne Spieler steht die Welt still. Kommt 90 Sekunden lang keine
Meldung, obwohl jemand spielt (Pack aus oder zurückgestellt), gilt wieder die Uhr des Geräts. Ein Minecraft-Tag dauert 20 Minuten,
Zeit 0 ist 6 Uhr morgens, 6000 ist Mittag, 18000 Mitternacht.

Ältere Portale ignorieren das neue Feld, die Statistik zählt unverändert (Format bleibt `"v":2`).

## Fehler mit 2.1.0 (28.11.2026)

Die erste Fassung (2.1.0) hängte die Tageszeit an die Startzeile: `{"v":2,"started":true,"sky":{…}}`. Die
Installationsskripte (`world-pack.sh`, `m5-stats-pack.sh`, `provision/lib.sh`) warten nach dem Neustart aber auf
genau `{"v":…,"started":true}`. Auf dem Server lief 2.1.0 deshalb ab 23:20 und meldete die Tageszeit, doch
`world-pack.sh` erkannte die Startzeile nicht, wartete 400 Sekunden und stellte um 23:27 wieder 2.0.1 her. Danach kam
keine Tageszeit mehr, und das Portal blendete die Uhrzeit nach 90 Sekunden aus.

2.1.1 schreibt die Startzeile wieder genau wie vorher und die Tageszeit in einer eigenen Zeile direkt danach. Der
neue Test `mcportal/tests/test_pack_startline.py` prüft für alle Packs, dass die Startzeile zum Muster der Skripte
passt.

## Dateien

| Datei | Änderung |
|---|---|
| `mcportal/minecraft-pack/mcportal_stats/scripts/main.js` | `sky` an jeder Zeile und an der Startzeile; Zeitsprünge sofort melden |
| `mcportal/minecraft-pack/mcportal_stats/manifest.json` | Version 2.1.1 |
| `mcportal/app/services/stats.py` | `sky` prüfen, speichern, als Statusfeld herausgeben |
| `mcportal/app/main.py` | `sky` in `PUBLIC_STATUS` |
| `mcportal/app/adapters/fake.py` | Testserver meldet eine laufende Tageszeit |
| `mcportal/app/web/skin.js` | `Skin.sky()`: Bahn, Tagesabschnitt, Mondphase, Uhrzeit; Geräte-Uhr nur noch als Rückfall |
| `mcportal/app/web/app.js`, `index.html`, `app.css` | Aufruf, Uhrzeit-Feld, Aussehen für Wiese und Mocha |
| `mcportal/tests/test_stats.py` | Test: `sky` wird geprüft, gespeichert, zählt nichts |
| `mcportal/tests/test_pack_startline.py` | Test: Startzeile aller Packs passt zu den Installationsskripten |

## Installation, Sicherung, Rückweg

**Neuer Server:** nichts Neues. `provision/packs.list` enthält `mcportal_stats` schon, die Version kommt aus
`manifest.json`. `setup.sh --install` bringt also 2.1.1 mit, `deploy/install.sh` das Portal.

**Einen laufenden Server aktualisieren.** Der neue Stand liegt in `~/mcfs/mcportal/`. Das Pack braucht einen
Minecraft-Neustart, also dann installieren, wenn niemand spielt. `world-pack.sh` wartet auf die Startzeile des Packs
und stellt sonst den alten Stand wieder her.

1. Auf dem Entwicklungsrechner per ssh auf den Server wechseln:

   ```powershell
   ssh <benutzer>@<server-ip>
   ```

2. Auf dem Server das Portal neu installieren (Minecraft läuft weiter):

   ```bash
   sudo bash ~/mcfs/mcportal/deploy/install.sh
   ```

3. Auf dem Server das Statistik-Pack 2.1.1 in die Welt bringen (Minecraft startet einmal neu):

   ```bash
   sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_stats apply
   ```

4. Am iPad die Portalseite neu laden und ins Spiel gehen. Nach höchstens 20 Sekunden steht rechts oben
   „☀️ … in Minecraft“.

**Sicherung:** `world-pack.sh` legt `<Home des Minecraft-Nutzers>/mcportal-backups/<zeit>_pre_mcportal_stats/` an
(Pack-Liste der Welt und alter Pack-Ordner), `install.sh` `/var/lib/mcportal/backups/<zeit>_pre_portal_install/`.
Statistikdaten ändern sich nicht.

**Rückweg:** Auf dem Server das Pack auf 2.0.1 zurückstellen (Minecraft startet einmal neu):

```bash
sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_stats rollback
```

Das Portal darf bleiben: Meldet das Pack 90 Sekunden lang nichts, obwohl jemand spielt, nimmt es wieder die Uhr des
Geräts, wie vor M22.

## Nachtrag 29.11.: Uhrzeit von gestern

Am 28.11. um 23:20 lief kurz 2.1.0. Dessen Startzeile hatte die Tageszeit mit drin, deshalb fand `world-pack.sh` die
erwartete Startzeile nicht und stellte um 23:27 automatisch auf 2.0.1 zurück (genau dafür kam 2.1.1). 2.1.1 wurde danach
nicht mehr installiert. Das Portal behielt die eine Meldung von 23:20 („22:58 in Minecraft“) und zeigte sie, solange
niemand online war (ohne Spieler steht die Zeit im Portal still). Sobald jemand spielte, kam 90 Sekunden lang keine
neue Meldung, und die Uhr verschwand wie vorgesehen.

**Abhilfe im Portal:** Startet das Statistik-Pack (Startzeile), vergisst das Portal die alte Tageszeit
(`app/services/stats.py`). 2.1.1 schickt die neue gleich danach in einer eigenen Zeile. Ein Pack ohne Tageszeit lässt
keine alte Zeit mehr stehen. Test: `tests/test_stats.py` (`test_sky_for_the_header`). Die eigentliche Lösung ist
weiterhin Schritt 3 oben (2.1.1 installieren).

**Installiert 29.11. 12:03:** Portal mit der Abhilfe und Statistik 2.1.1 (`world-pack.sh` meldete „Statistik 2.1.1
aktiv“). Gleich nach der Startzeile kam `{"v":2,"sky":{"t":5283,"m":3}}`, das Portal zeigte sie sofort.
