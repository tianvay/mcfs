# Neues Portal-Design mit Skins (Änderung M20)

Stand: 2026-11-21 · nur das Portal (`mcportal/app/web/`), keine Änderung an Minecraft, Welt oder Packs

Das Portal hat einen neuen Aufbau und lässt sich in zwei **Skins** anzeigen: **Wiese** (Minecraft-Look) und
**Mocha** (modernes dunkles Farbschema Catppuccin Mocha). Was das Portal kann, ist in beiden Skins gleich. Der
Skin ändert nur das Aussehen.

## Was neu ist

- **Kopf:** Wer gerade online ist, läuft als kleine Pixelfigur mit Namensschild über die Wiese. Antippen zeigt,
  seit wann. Daneben stehen der Status als Pille („Online · 3 von 10“, mit Live-Punkt) und der Knopf zum Anmelden.
  Im Skin Wiese wird der Himmel zwischen 20 und 7 Uhr (Uhrzeit des Geräts) zum Nachthimmel.
- **Übersicht mit Kacheln statt Tab-Leiste:** Jeder Bereich ist eine Kachel mit einer Live-Zeile, zum Beispiel
  „Alex führt mit 7 ⭐“, „Stand 21.11.2026, 14:00“ auf der Karte oder „läuft“ bei Events. Die Karte zeigt ihre
  gröbste Stufe als Bild.
- **Unterseiten:** Eine Kachel öffnet ihren Bereich mit einer Leiste „‹ Übersicht“. Die Adresse zeigt die Seite
  (`…:8080/#taler`). Neu laden bleibt dort, und die Zurück-Geste am iPad führt zur Übersicht.
- **Handy und iPad:** Auf dem Handy 2 Spalten, auf dem iPad 3 (hochkant) oder 4 bis 5 (quer), immer ohne Lücken.
- **Skin wählen:** unten auf jeder Seite, „Aussehen: Wiese | Mocha“. Jedes Gerät merkt sich seine Wahl selbst
  (`localStorage`). So kann jedes Kind am eigenen iPad sein Aussehen haben. Der Server speichert nichts.

## Gast und Admin

Was ohne Anmeldung zu sehen ist, bleibt unverändert. Gäste sehen die Kacheln Statistik, Sterntaler, Karte und
Funktionen. Dazu kommt eine gestrichelte Kachel „Verwaltung – nach dem Anmelden“, die den Anmeldedialog öffnet.
Erst nach dem Anmelden erscheinen der Abschnitt „Verwaltung“ (Whitelist, Events, Welt, Spenden, Server), die
Hinweise auf laufende Events und Updates und die Whitelist-Zahl. Tippt ein Gast eine Admin-Adresse wie `#server`
ein, landet er auf der Übersicht. Der Server gibt Gästen die Admin-Daten ohnehin nicht heraus.

Nebenbei: Gäste fragen die Event-Liste nicht mehr ab. Sie bekamen bisher bei jedem Aufruf eine 401-Antwort.

## Warum keine echten Minecraft-Skins der Spieler?

Bedrock gibt die Skins nicht heraus: Die Script API hat keinen Zugriff darauf, und der Server speichert sie nicht.
Ein Proxy vor dem Server könnte sie mitlesen, müsste aber bei fast jedem Update angepasst werden. Fremde Dienste
kennen die Kinder nicht und bekämen sonst ihre Gamertags. Deshalb bekommt jede Figur ein festes Aussehen aus ihrem
Namen (gleicher Name, gleiche Figur).

## Wie ein Skin gebaut ist

Alle Farben kommen aus CSS-Variablen (`--bg`, `--card`, `--accent`, `--c-stats` …). Ein Skin ist ein Block
`:root[data-skin="…"]` in `app.css`, der diese Variablen setzt. Dazu kommen ein paar Regeln für das, was nur dieser
Skin hat: Himmel oder Polarlicht im Kopf, Pixel- oder Linien-Icons. Beide Icon-Arten stehen in der Seite, der Skin
zeigt eine davon. Alles Bildhafte zeichnet `skin.js` im Browser (Grasblock, Figuren, Icons), es gibt keine
Bilddateien. Schriften sind die des Geräts (am iPad San Francisco). Das Portal lädt wegen seiner
Sicherheitsregel (CSP) nichts von fremden Servern.

Einen weiteren Skin anlegen:
1. In `app.css` einen Block `:root[data-skin="name"] { … }` mit allen Farb-Variablen schreiben, nach den Mocha-Regeln.
2. In `skin.js` den Skin in `SKINS` und `THEME_COLOR` eintragen.
3. In `skin-init.js` den Namen bei den erlaubten Werten ergänzen.

## Dateien

| Datei | Änderung |
|---|---|
| `mcportal/app/web/index.html` | Kopf mit Figuren und Status, Leiste für Unterseiten, Kacheln statt Tab-Leiste, Skin-Wahl im Fuß |
| `mcportal/app/web/app.css` | Farb-Variablen pro Skin (Wiese hell/dunkel, Mocha), Kopf, Kacheln, Knöpfe mit Block-Kante |
| `mcportal/app/web/skin.js` (neu) | Kopf-Deko, Figuren, Pixel- und Linien-Icons, Skin-Wahl |
| `mcportal/app/web/skin-init.js` (neu) | setzt den gemerkten Skin, bevor die Seite gezeichnet wird |
| `mcportal/app/web/app.js` | Navigation über Kacheln und Adresse (`#name`), Status-Pille, Figuren, Live-Zeilen |
| `mcportal/app/web/events.js`, `map.js`, `sterntaler.js`, `packs.js` | Live-Zeilen der Kacheln, Kartenbild, Ausblenden abgeschalteter Bereiche an den Kacheln |

## Installation, Sicherung, Rückweg

**Neuer Server:** nichts Neues. `deploy/install.sh` kopiert den ganzen Ordner `app/`, die Ein-Zeilen-Installation
bringt das neue Design also mit.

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

**Rückweg** zum Stand von M19:

1. Auf dem Entwicklungsrechner in PowerShell die alten Web-Dateien zurückholen und auf den Server kopieren:

   ```powershell
   git checkout 3988f27 -- mcportal/app/web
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

Die Dateien `skin.js` und `skin-init.js` dürfen liegen bleiben, die alte Seite lädt sie nicht.
