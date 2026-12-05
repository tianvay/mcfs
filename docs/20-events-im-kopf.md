# Laufende Events im Portal-Kopf (Änderung M21)

Stand: 2026-11-28 · nur das Portal (`mcportal/app/`), keine Änderung an Minecraft, Welt oder Packs

Läuft ein Event, sieht man es oben im Portal-Kopf, wo auch die Spieler herumlaufen. Das gilt für alle, auch ohne
Anmeldung. Der Tab „Events“ mit Countdown, Start- und Stopp-Knöpfen bleibt wie bisher nur für den Admin.

## Was man sieht

Unter dem Status steht eine rote Pille mit dem Namen des Events, zum Beispiel „🧟 Zombie-Invasion“ oder
„👑 Kopfgeld: Spinnen-Susi“. Am Handy wird ein langer Text mit „…“ gekürzt. Dazu kommt ein Bild im Kopf:

| Event | Bild im Kopf |
|---|---|
| 🧟 Zombie-Invasion | Nachthimmel, fünf Zombies laufen über die Wiese |
| 👑 Kopfgeld | der Boss mit Namensschild und rotem Schein: Bernd der Zombiekönig (Diamanthelm), Skelett-Sven (Goldhelm) oder Spinnen-Susi (rote Spinne). Bis der Boss in der Welt steht, nur die Pille |
| ☄️ Meteorit | ein glühender Brocken fällt immer wieder vom Himmel; nach dem Einschlag ein glühender Krater mit Rauch |
| 🌕 Blutmond | roter Nachthimmel, großer roter Mond, Zombies und ein Skelett |
| 🌧️ Unwetter | dunkler Himmel, Regen, ab und zu ein Blitz |
| 🌠 Sternschnuppen | Nachthimmel mit Sternschnuppen |
| 💥 Creeper-Chaos | Nachthimmel, drei Creeper |
| 🧙 Hexenzirkel | lila Nachthimmel, so viele Hexen, wie noch übrig sind |
| 👻 Spukort | fahler Nachthimmel, schwebende Geister |
| 🗺️ Schatzsuche | eine funkelnde Truhe; ist der Schatz gefunden, steht sie offen |
| 💎 Mining Rush | funkelnde Diamanterz-Blöcke |
| 🍀 Glückstag | Regenbogen und schwebende Kleeblätter |

Nacht-Events (Blutmond, Zombie-Invasion usw.) warten nach dem Start auf die Nacht in Minecraft. So lange steht
nur „… · heute Nacht“ in der Pille, ohne Bild. Ist niemand online oder der Server aus, zeigt der Kopf nichts.
Der Kopf ist während eines Events etwas höher, damit die Pille keine Namensschilder verdeckt. Wer auf dem Gerät
„Bewegung reduzieren“ eingestellt hat, sieht das Bild ohne Bewegung.

## Wie es funktioniert

Das Events-Pack meldet seinen Zustand ohnehin ins Log, das Portal liest ihn schon für den Events-Tab mit. Neu ist
das Statusfeld `scene`. Es steht in `PUBLIC_STATUS` und kommt deshalb auch ohne Anmeldung über den Live-Status
(`/api/status`, `/api/events`). Es enthält nur, was das Bild braucht: den Typ, die Phase (wartet/läuft), den
Namen des Bosses, ob der Meteorit eingeschlagen ist, wie viele Hexen übrig sind und ob der Schatz gefunden ist.
**Keine Koordinaten, keine Restzeiten und keine Spielernamen.** Wo der Boss, der Krater oder die Truhe liegt,
bleibt im Spiel zu entdecken (und im Admin-Tab). Unbekannte Event-Typen lässt das Feld weg.

Die Figuren zeichnet `skin.js` im Browser als Pixel-Bilder, wie die Spielerfiguren aus M20. Es gibt keine
Bilddateien. Beide Skins (Wiese und Mocha) zeigen dasselbe Bild.

## Dateien

| Datei | Änderung |
|---|---|
| `mcportal/app/services/events.py` | neues Statusfeld `scene` (`EventsService.scene()`), ohne Koordinaten |
| `mcportal/app/main.py` | `scene` in `PUBLIC_STATUS` |
| `mcportal/app/web/skin.js` | `Skin.scene()`: Mob-Figuren, Himmels-Effekte je Event |
| `mcportal/app/web/app.js` | Pille und Bild bei jeder Status-Meldung |
| `mcportal/app/web/index.html` | Pille im Kopf, Ebenen für Himmel und Mobs |
| `mcportal/app/web/app.css` | Aussehen der Pille, Mobs, Regen, Mond, Meteorit, Regenbogen … |
| `mcportal/tests/test_events.py` | Test: `scene` ohne Koordinaten, unbekannte Typen fehlen, beendete Events verschwinden |

## Installation, Sicherung, Rückweg

**Neuer Server:** nichts Neues. `deploy/install.sh` kopiert den ganzen Ordner `app/`, die Ein-Zeilen-Installation
bringt die Änderung also mit. Kein Pack, kein Systempaket, keine Rechte.

**Einen laufenden Server aktualisieren** – Minecraft läuft dabei weiter:

1. Auf dem Entwicklungsrechner in PowerShell den neuen Stand auf den Server kopieren:

   ```powershell
   scp -r mcportal/. <benutzer>@<server-ip>:mcportal-src/
   ```

2. Auf dem Entwicklungsrechner per ssh auf den Server wechseln:

   ```powershell
   ssh <benutzer>@<server-ip>
   ```

3. Auf dem Server (in derselben ssh-Sitzung) das Portal neu installieren:

   ```bash
   sudo bash ~/mcportal-src/deploy/install.sh
   ```

4. Am iPad oder Handy die Portalseite neu laden.

**Sicherung:** nicht nötig. Es ändern sich nur Dateien des Portals, keine Daten, keine Welt.

**Rückweg** zum Stand von M20:

1. Auf dem Entwicklungsrechner in PowerShell die alten Dateien zurückholen und auf den Server kopieren:

   ```powershell
   git checkout ce29b8a -- mcportal/app
   ```

   ```powershell
   scp -r mcportal/. <benutzer>@<server-ip>:mcportal-src/
   ```

2. Auf den Server wechseln und neu installieren:

   ```powershell
   ssh <benutzer>@<server-ip>
   ```

   ```bash
   sudo bash ~/mcportal-src/deploy/install.sh
   ```
