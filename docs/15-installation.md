# Installation auf einem frischen Server (Änderung M16)

Stand: 2026-11-06 · `provision/setup.sh --install` · getestet auf Ubuntu 24.04 LTS

Mit einem Befehl wird ein frisch installierter Ubuntu-Server zum Minecraft Family Server mit allem, was dazugehört. Dazu gehören
der Bedrock-Server als Dienst, das Portal, die Startprüfung, die Konsole, die Karte, der Zugang von außen, alle Packs
und die Spielregeln. Die Welt entsteht neu. Name, Weltname und Seed fragt das Script ab.

## Voraussetzungen

- **Ubuntu 24.04 LTS oder neuer** (Server oder Desktop, 64 Bit x86), auch **Linux Mint 22+** (gleiche Basis).
  Ältere Versionen haben ein polkit ohne JavaScript-Regeln, dann gehen die Knöpfe im Portal nicht. Das Script prüft
  das am Anfang.
- Ein Benutzer mit `sudo`, Internet (minecraft.net, Ubuntu-Paketquellen, PyPI, GitHub), etwa 3 GB frei unter `/opt`.

## Installieren

Eine Zeile im Terminal:

```bash
sudo apt-get update && sudo apt-get install -y git && { git clone https://github.com/tianvay/mcfs.git ~/mcfs || git -C ~/mcfs pull; } && sudo bash ~/mcfs/mcportal/provision/setup.sh --install
```

Gibt es `~/mcfs` schon (zweiter Versuch), holt die Zeile nur den neuesten Stand. Das Script fragt dann:

```text
    Servername (Anzeige in der Serverliste) [Family and Friends]:
    Weltname (Ordner der Welt) [FAF]:
    Seed [zufällig]:
    Höchstzahl Spieler gleichzeitig [10]:
```

Mit Enter gilt der Vorschlag in Klammern. Ungültige Eingaben (z. B. `;` im Namen, zwei Wörter als Seed, 0 Spieler) werden
noch einmal abgefragt. Ohne Terminal (z. B. über ein Script) gibt es keine Fragen, dann gelten die Vorschläge.

Die Antworten kann man auch gleich mitgeben, dann entfällt die jeweilige Frage:

| Angabe | Wirkung |
|---|---|
| `--name "<Name>"` | Servername in der Serverliste (Vorschlag `Family and Friends`, bis 40 Zeichen) |
| `--world "<Name>"` | Weltname = Ordner `worlds/<Name>` (Vorschlag `FAF`, bis 40 Zeichen) |
| `--seed <seed>` | Seed der neuen Welt: Zahl (z. B. `-1234567890`) oder Wort (Buchstaben, Ziffern, `_`, bis 30 Zeichen). `--seed ""` = zufällig |
| `--players <Zahl>` | Höchstzahl Spieler gleichzeitig, 1–99 (Vorschlag 10). Geht auch beim erneuten Ausführen, wirksam beim nächsten Minecraft-Start |
| `--conf <Datei>` | eigene Einstellungen statt `/etc/mcportal/server.conf` (Vorlage: `mcportal/provision/server.conf.example`) |

Die übrigen Einstellungen kommen aus der Vorlage, Überleben, Schwierigkeit Normal,
Sichtweite 32, Ports 19132/19133.

Am Ende fragt das Script nach dem **Admin-Passwort fürs Portal**. Ohne Passwort sind Whitelist, Events und die
Server-Seite gesperrt. Später setzen:

```bash
sudo bash ~/mcfs/mcportal/deploy/set-password.sh
```

Danach ist das Portal unter `http://<IP des Servers>:8080` erreichbar, nur aus dem Heimnetz. Minecraft läuft auf Port
19132.

## Was der Befehl macht

| Schritt | Was | Baustein |
|---|---|---|
| 1 | System prüfen (Ubuntu 24.04+/Mint 22+, x86_64), Pakete: `python3-venv`, `acl`, `curl`, `polkitd`, `libcurl` (nur fehlende) | neu |
| 2 | `/etc/mcportal/server.conf` aus der Vorlage, Servername, Weltname, Seed und Höchstzahl Spieler abfragen und eintragen | neu |
| 3–7 | Prüfungen, Benutzer `minecraft`, neuester Bedrock-Server nach `/opt/minecraft/bedrock`, `server.properties`, alle Packs aus `provision/packs.list` in die Welt (vor dem ersten Start) | wie `--prepare` |
| 8 | `minecraft-bedrock.service` (Sandbox), Konsole (`.socket`, `10-portal.conf`), Router für die öffentliche IP (`31-router.conf`) | wie `--switch` |
| 9 | `deploy/install.sh`: Portal, Startprüfung, öffentliche IP, Update-Knopf, polkit, Firewall fürs Portal, Schreibrecht auf die Pack-Listen (Funktionen ein/aus, M17), installierten Stand festhalten (`/opt/mcportal/installed.json`, M25) | unverändert |
| 10 | Firewall (nur wenn `ufw` aktiv ist): 19132, 19133 und 19140–19149/udp; kein Ruhezustand (`no-suspend.sh`) | neu / unverändert |
| 11 | Erster Start, die Welt entsteht. Danach Seed anzeigen, Spielregeln aus `gamerules.list` setzen | wie `--switch` |
| 12 | Rechte prüfen, dann `verify.sh`: Dienste, Port, jedes Pack mit Version und Startzeile, keine Script-Fehler, Portal, Update-Prüfung, installierter Stand bekannt | unverändert |

Einen Probestart mit Kopie wie bei `--prepare` gibt es hier nicht. Es läuft noch kein Server, den man schützen
müsste. Der echte Start wird genauso geprüft.

**Packs** (welche nur zusammen gehen und welche aufeinander aufbauen:
[Abhängigkeiten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen))**:** Statistik, Wegpunkte, Events, Erfolge, Spawnfackel, Blaupause, Sterntaler-Shop, Feiertage, Tagesaufgaben, Grabsteine, Weihnachtsdeko sowie
Wegpunkte-, Events-, Spawnfackel-, Blaupause-, Sterntaler-, Grabstein- und Weihnachtsdeko-Grafik laufen vom ersten Start an. Die Himmelswelt
(Verhalten und Grafik) ist **installiert, aber ausgeschaltet** und wird im Portal eingeschaltet (siehe unten). Die Blaupause steht jetzt auch in `packs.list`, also prüft `verify.sh` sie auch
auf dem echten Server.
Neue Welten starten mit automatischen Events **alle 90 Minuten gemeinsamer Spielzeit** (Standard im Events-Pack).
Ändern lässt sich das danach im Portal, Tab „Events“ (Schieberegler 1–4 Stunden, M18). Die Installation braucht
dafür keinen eigenen Schritt.
Der **Sterntaler-Shop** (M19, [Sterntaler und Shop](18-sterntaler-shop.md)) kommt über `packs.list` mit: Konten
und `/shop` sind vom ersten Start an da, das Portal zeigt den Tab „Sterntaler“. Er braucht keine Spielregel, keinen
`server.properties`-Wert und kein Systempaket. Eine neue Welt hat keine Event-Geschichte, also auch kein
Startguthaben. Der **Taucherhelm** (M26, [Taucherhelm](25-taucherhelm.md)) steckt in denselben zwei Packs (Shop
1.3.0, Grafik 1.1.0), braucht also keinen eigenen Schritt.

**Feiertage mit Adventskalender (M23, [Adventskalender und Feiertage](22-adventskalender.md)):** das Pack
`mcportal_holidays` kommt über `packs.list` mit (Sterntaler-Shop ab 1.1.0 bucht die Sterntaler aus den Türchen).
Vom 1. Dezember bis 6. Januar erscheint im Portal die Kachel „Adventskalender“. Das Datum rechnet das Pack selbst in
deutscher Zeit, die Zeitzone des Servers spielt keine Rolle. Keine Spielregel, kein `server.properties`-Wert, kein
Systempaket, kein Grafik-Pack.

**Himmelswelt (M27, [Himmelswelt](26-himmelswelt.md)):** die Packs `mcportal_skybound` und `mcportal_skybound_rp`
kommen über `packs.list` mit, **aber ausgeschaltet** (drittes Wort `off`): Die Dateien liegen in der Welt, in
`world_behavior_packs.json` und `world_resource_packs.json` stehen sie nicht. **Wer die Himmelswelt möchte, schaltet
sie im Portal ein: Tab „Funktionen“ → Himmelswelt → Schalter, dann der Neustart, den das Portal anbietet.** Das gilt
für jede eigene Dimension (auch die Uhrwerkstadt, den Nordpol und das Hexenmoor; sobald eine läuft, stellt das Portal sie auf der Startseite mit einer Karte vor – bei mehreren im Wechsel, `app/web/worlds.js`, kommt mit dem Portal-Code): Eine Dimension lässt sich nicht rückstandslos wieder aus
einer Welt nehmen, und ihr Aufbau beschäftigt den Server eine halbe Stunde im Hintergrund. `verify.sh` meldet solche
Packs als Hinweis „installiert, ausgeschaltet“, nicht als Fehler. Ein Server, auf dem die Himmelswelt schon läuft,
behält sie bei jedem Update eingeschaltet. `deploy/world-pack.sh <pack> apply` setzt ein solches Pack in einer Welt,
die es noch nicht hat, ebenfalls ausgeschaltet ein (`ENABLE=1` davor schaltet es sofort ein).
Der erste Start nach dem Einschalten baut die eigene Dimension im Hintergrund auf (auf 2 Kernen etwa zwölf
Minuten, betretbar nach zehn Sekunden). Mehr braucht es nicht: Dunst, Säulen und der Regenbogen über der Startinsel kommen vom Script. Rezept und Flügel der Regenbogenelytra stecken in den beiden Packs; die Erfolge der Himmelswelt zeigt das Erfolgs-Pack (ab 1.5.0, in `packs.list` enthalten). Das Erfolgs-Pack braucht seit 1.6.0 `@minecraft/server-ui` (für `/titel`), die Himmelswelt seit 2.9.0 (für den Himmelsbrief), wie schon die Wegpunkte und der Shop. Neue Spieler bekommen den Himmelsbrief von selbst; das Portal zeigt die Karte „Neu: die Himmelswelt“. Hinein führt ein Himmelstor, das die Spieler in der Oberwelt bauen; Operatoren können `/skybound` nutzen. Keine Spielregel, kein `server.properties`-Wert, kein Systempaket, kein
Experimente-Schalter.

**Uhrwerkstadt (M29, [Uhrwerkstadt](28-uhrwerkstadt.md)):** die Packs `mcportal_uhrwerk` und `mcportal_uhrwerk_rp`
kommen über `packs.list` mit, **ebenfalls ausgeschaltet** (`off`). **Wer sie möchte, schaltet sie im Portal ein: Tab
„Funktionen“ → Uhrwerkstadt → Schalter, dann der angebotene Neustart.** Der erste Start danach baut die Stadt im
Hintergrund auf, alle sechs Viertel schlafend (seit 0.5.0: Uhrteile finden und im Uhrturm einsetzen weckt sie). Hinein
kommt jeder durch ein selbst gebautes Uhrwerktor (seit 0.6.0: Rahmen aus Uhrwerktor-Rahmen, Aufziehschlüssel; Rezepte und Gegenstand bringt das Pack mit, `/uhrwerk tor` zeigt die Bauanleitung). Seit 0.8.0 leben dort 23 eigene Wesen (Feinde in schlafenden Vierteln, friedliche in wachen); sie stecken in denselben zwei Packs, nichts ist zusätzlich einzurichten. Seit 0.9.0 liegt über schlafenden Vierteln dichter Dunst (Dateien im Grafik-Pack). Seit 0.10.0 bringt sie 13 eigene Erfolge mit (angezeigt vom Erfolge-Pack, wenn es läuft – einzurichten ist dafür nichts) und lässt sich im Portal im Tab „Welt“ zurücksetzen (kommt mit dem Portal-Code, `deploy/install.sh`). Seit 0.11.2 warten in der befreiten Stadt die Federwerk-Stiefel (zweiter Sprung, halber Fallschaden, gehen nie kaputt; abzuholen per Rechtsklick am Uhrwerk in der Uhrstube des Uhrturms) – Gegenstand, Script und Aussehen stecken in denselben zwei Packs, nichts ist zusätzlich einzurichten. Braucht nur `@minecraft/server`; keine Spielregel, kein `server.properties`-Wert, kein Systempaket, kein
Experimente-Schalter. Mit Himmelswelt und Grabsteinen hat sie nichts zu tun.

**Lebendige Grafik (M30, [Lebendige Grafik](29-lebendige-grafik.md)):** kein eigener Schritt. Alle Grafik-Packs aus
`packs.list` tragen das Kennzeichen `"capabilities": ["pbr"]`; damit lässt sich Lebendige Grafik in den
Video-Einstellungen wählen. Ein neues Grafik-Pack braucht das Kennzeichen auch (ein Test prüft es).

**Grabsteine (M28, [Grabsteine](27-grabsteine.md)):** die Packs `mcportal_graves` und `mcportal_graves_rp` kommen
über `packs.list` mit und laufen vom ersten Start an. Das Pack braucht die Spielregel `keepinventory` und schaltet
sie bei jedem Start **selbst** ein; sie steht deshalb mit Absicht **nicht** in `gamerules.list`. Wird die Funktion
im Portal ausgeschaltet, nimmt das Portal die Regel mit demselben Klick wieder zurück (ist der Server gerade aus,
nach dem nächsten Start). Kein `server.properties`-Wert, kein Systempaket, kein neuer Rechte-Schritt. Die Grabsteine
erscheinen auf der Karte im Portal, sobald sich das Pack zum ersten Mal meldet.

**Nordpol (M33, [Nordpol](32-nordpol.md)):** die Packs `mcportal_nordpol` und `mcportal_nordpol_rp` kommen über
`packs.list` mit, **aber ausgeschaltet** (`off`), wie jede eigene Dimension. **Wer den Nordpol möchte: Tab
„Funktionen“ → Nordpol → Schalter, dann der angebotene Neustart** – vorher die Welt sichern. Der erste Start danach
baut das Land im Hintergrund (das Dorf steht nach Sekunden, der Rest nach wenigen Minuten). Hin kommt jeder mit einer
selbst gebauten Schneekugel (Rezept bringt das Pack mit, `/nordpol kugel` zeigt es). Seine Erfolge zeigt das
Erfolgs-Pack an, wenn es läuft (lose Verbindung). Zurücksetzen lässt sich der
Nordpol im Tab „Welt“; auf der Startseite stellt ihn eine Karte vor. Kein Systempaket, keine Spielregel, kein
`server.properties`-Wert, kein Rechte-Schritt.

**Hexenmoor (M34, [Hexenmoor](33-hexenmoor.md)):** die Packs `mcportal_hexenmoor` und `mcportal_hexenmoor_rp` kommen über
`packs.list` mit, **aber ausgeschaltet** (`off`), wie jede eigene Dimension. **Wer das Hexenmoor möchte: Tab
„Funktionen“ → Hexenmoor → Schalter, dann der angebotene Neustart** – vorher die Welt sichern. Der erste Start danach
baut das Land im Hintergrund (Hexenring, Steg und Hütte stehen nach Sekunden, der Rest nach wenigen Minuten). Hin kommt
jeder mit einem selbst gebrauten Hexenflug-Trank (sieben Schritte am Braustand, `/hexenmoor rezept` zeigt sie); die
Brau-Rezepte bringt das Pack mit. Im Moor leben 21 Wesen, und die Hexenprüfung (fünf Aufgaben) führt zu Hexenbesen
und Hexenhut. Die Erfolge des Hexenmoors zeigt das Erfolgs-Pack (ab 1.5.0, lose Verbindung – ohne es läuft alles
andere unverändert). Zurücksetzen (Geschichte, Land) lässt sich das Hexenmoor im Tab „Welt“; dort schaltet ein Klick
auch die Gegner im Moor aus oder ein, ohne Neustart. Auf der Startseite stellt es eine Karte vor. Kein Systempaket, keine Spielregel, kein
`server.properties`-Wert, kein Rechte-Schritt.

**Weihnachtsdeko (M31, [Weihnachtsdeko](30-weihnachtsdeko.md)):** die Packs `mcportal_xmas` und `mcportal_xmas_rp`
kommen über `packs.list` mit und laufen vom ersten Start an (außerhalb der Adventszeit tut das Pack nichts).
Kein Systempaket, keine Spielregel, kein `server.properties`-Wert, kein Rechte-Schritt. Das Portal fasst die
Färbe-Rezepte im Tab „Funktionen“ zu wechselnden Karten zusammen; das kommt mit dem Portal-Code (`deploy/install.sh`).

**Kein Flackern (M32, [Z-Fighting](31-z-fighting.md)):** kein eigener Schritt; ein Test (`tests/test_models.py`)
prüft alle eigenen Modelle.

**Tagesaufgaben (M24, [Tagesaufgaben](23-tagesaufgaben.md)):** das Pack `mcportal_daily` kommt über `packs.list`
mit (Sterntaler-Shop ab 1.2.0 bucht die Sterntaler dafür). Die Kachel „Tagesaufgaben“ erscheint, sobald sich das Pack
zum ersten Mal meldet. Das Datum rechnet das Pack selbst in deutscher Zeit. Keine Spielregel, kein
`server.properties`-Wert, kein Systempaket, kein Grafik-Pack.

**Portal-Design (M20, [Portal-Design mit Skins](19-portal-skins.md)):** Kacheln, laufende Spielerfiguren und die
Skins Wiese und Mocha sind reine Portal-Dateien. `deploy/install.sh` kopiert sie mit dem Ordner `app/`. Es braucht
keinen eigenen Schritt, kein Systempaket und keine Schriftdateien. Den Skin wählt jedes Gerät unten im Portal selbst.

**Events im Portal-Kopf (M21, [Laufende Events im Portal-Kopf](20-events-im-kopf.md)):** ebenfalls nur Portal-Dateien
(`app/`), die `deploy/install.sh` mitkopiert. Das Bild erscheint, sobald das Events-Pack läuft und ein Event startet.

**Tageszeit im Portal-Kopf (M22, [Tageszeit aus Minecraft](21-tageszeit.md)):** kommt vom Statistik-Pack ab 2.1.1,
das `provision/packs.list` schon enthält (Version aus `manifest.json`). Kein eigener Schritt, keine Spielregel,
kein Systempaket.

**Neue Stände erkennen (M25, [Portal und Packs prüfen](24-portal-und-packs-pruefen.md)):** `deploy/install.sh` hält
fest, welcher Commit installiert ist (`/opt/mcportal/installed.json`), und `setup.sh --install` gibt den
Installationsweg mit. Das Portal vergleicht damit im Tab „Server“ den eigenen Stand und die Packs mit GitHub und zeigt
die Befehle zum Aktualisieren. Kein Systempaket (`git` bringt die Installationszeile mit), keine Unit, kein
Rechte-Schritt. `deploy/stamp-copy.sh` gehört nur zu Servern, die ihren Stand als Kopie bekommen.

**`server.properties`:** Mojangs Datei plus `provision/server.properties.overrides`, darunter `allow-cheats=true`,
`allow-list=true` (nur Spieler auf der Whitelist kommen rein, `verify.sh` prüft das), `content-log-console-output-enabled=true`, `content-log-level=warning` und `texturepack-required=true`. Dazu kommen
Name, Welt, Seed, Spielmodus und Ports aus `server.conf`.

**Zugang von außen:** `mc-public-ip` fragt vor jedem Start den Router (UPnP) nach der öffentlichen IPv4. Beim
Installieren wird dafür das Standard-Gateway eingetragen (`31-router.conf`). Das klappt mit Routern, die UPnP
anbieten. Sonst meldet `verify.sh` nur einen Hinweis. Die Portfreigaben (TCP+UDP 19132, UDP 19140–19149) richtet
man im Router von Hand ein, siehe [Zugang von außen](12-zugang-von-aussen.md).

**Autostart:** `minecraft-bedrock.service` und `mcportal.service` sind aktiviert und starten beim Hochfahren von
selbst. Die Konsole (`minecraft-bedrock.socket`) startet mit Minecraft.

## Was nicht mitkommt

- **Whitelist und Operatoren:** Die neue Welt startet leer. Die Whitelist ist eingeschaltet, also kommt anfangs
  niemand rein, bis man die Spieler im Portal einträgt.
- **Die Welt dieses Servers:** Ein Umzug wäre ein eigener Schritt.
- **Andere Dienste auf dem Rechner** (etwa eine Webanwendung): gehören nicht zum Minecraft-Server.
- **Was nur für einzelne Rechner gilt:**
  - WLAN-Stromsparen aus (`deploy/wifi-no-powersave.sh`): gegen Aussetzer mancher WLAN-Chips (z. B. Realtek).
    Bei Bedarf von Hand: `sudo bash ~/mcfs/mcportal/deploy/wifi-no-powersave.sh apply`
  - `deploy/stamp-copy.sh`: hält den Commit für einen Server fest, der den Code als Kopie statt über git bekommt
    ([Portal und Packs prüfen](24-portal-und-packs-pruefen.md#server-mit-kopiertem-stand)).
  - Feste IP: stellt man im Router ein (meist „diesem Gerät immer die gleiche IPv4-Adresse zuweisen“).
  - Portfreigaben im Router: von Hand, siehe [Zugang von außen](12-zugang-von-aussen.md). Ohne Freigaben spielt
    man nur im Heimnetz. `mc-public-ip` läuft trotzdem mit und blockiert nichts.

## Bei Änderungen am Server

`--install` muss immer den aktuellen Stand aufbauen. Wer ein neues Pack, ein neues
`deploy/`-Script, eine Unit oder ein Systempaket einführt, trägt es auch hier ein: Packs in
`provision/packs.list`, Spielregeln in `provision/gamerules.list`, `server.properties`-Werte in
`provision/server.properties.overrides`, alles andere in `provision/setup.sh` (Schritte 1–11). Danach diese Seite
anpassen.

## Erneut ausführen

Der Befehl darf noch einmal laufen, z. B. nach einem Abbruch:

```bash
sudo bash ~/mcfs/mcportal/provision/setup.sh --install
```

Eine Welt, die es schon gibt, bleibt samt Packs unverändert. Dann fragt das Script nicht mehr nach Weltname und Seed;
ein `--seed` ändert nichts mehr, ein anderer `--world` bricht ab (sonst entstünde eine zweite Welt). Läuft der Server,
wird er nicht neu gestartet. Steht die Unit auf einem anderen Ordner (alte Installation), bricht `--install` ab. Für
diesen Fall gibt es `--prepare`/`--switch` ([Reproduzierbarer Aufbau](04-reproduzierbarer-aufbau.md)).

**Aktualisieren:** Ob es einen neueren Stand gibt, zeigt das Portal im Tab „Server“ unter „Portal und Packs“,
mit den fertigen Befehlen für diesen Server ([Portal und Packs prüfen](24-portal-und-packs-pruefen.md)).

Packs ändern oder neue Pack-Versionen einspielen geht danach wie gewohnt, nur mit dem Pfad `~/mcfs/mcportal`:

```bash
sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_blueprint status
```

## Geprüft

Getestet am 2026-11-02 in einer Wegwerf-VM mit frischem Ubuntu 24.04 LTS (WSL2 mit systemd), nicht auf dem echten
Server:

- **Erster Lauf mit `--seed 424242`, ohne Terminal:** Bedrock 1.26.61.1 geladen, alle 10 Packs eingesetzt. Die
  Startprüfung war nach 2 s OK, der Seed der Welt laut `level.dat` ist 424242, die drei Spielregeln sind gesetzt.
  `verify.sh` meldet alles OK: alle 6 Verhaltens-Packs mit ihrer Startzeile, keine Script-Fehler, Portal, Update-
  Prüfung, Rechte. Beim Zugang von außen kommt nur der Hinweis, weil die VM keinen UPnP-Router hat.
- **Zweiter Lauf auf derselben VM (`--seed 999`):** Er warnt, dass der Seed nichts mehr ändert, und lässt Welt und
  Packs stehen. Es gibt keinen Neustart, alles bleibt OK, Exit 0.
- **Neue VM, interaktiv:** Der Seed wird abgefragt, Eingabe `Mein_Seed`. Bedrock macht daraus den Seed 133264563.
  Danach wird das Admin-Passwort abgefragt. Die Anmeldung im Portal klappt, und das Portal zeigt den Seed, die
  Konsole und die Whitelist. Der Kartenlauf läuft ohne Fehler durch. Bei einer Welt, die noch niemand betreten hat,
  ist die Karte leer.
- Das Portal ist von einem anderen Rechner aus erreichbar (`http://<VM-IP>:8080`).
- Unit-Tests `provision/tests` (11) und `tests/test_public_ip`, `test_release`, `test_leveldat` (17) laufen durch.

Nebenbei behoben: Seit der Admin-Anmeldung (30.10.) zeigt `/api/status` ohne Anmeldung keine Whitelist- und
Konsolen-Felder mehr. Die Schlussprüfung von `install.sh` brach deshalb mit einem Traceback ab (nur die Anzeige).
`verify.sh` meldete das Portal und die Update-Prüfung als Fehler. Beide nutzen jetzt nur noch die öffentlichen
Felder, die Update-Prüfung läuft direkt über das Release-Modul des Portals.

Nachgetragen (30.11.): `server.properties.overrides` setzte `allow-list` nicht, Mojangs Vorgabe ist `false`. Ein
frisch installierter Server ließ damit jeden herein, die Whitelist im Portal hatte keine Wirkung. Jetzt steht
`allow-list=true` in den Overrides, und `verify.sh` meldet einen Fehler, wenn der Wert fehlt. Auf einem schon installierten Server holt ein erneutes
`sudo bash ~/mcfs/mcportal/provision/setup.sh --install` den Wert nach (wirksam beim nächsten Neustart).

Nachgetragen (30.11.), Durchlauf fürs Erklärvideo: frischer Testserver mit Ubuntu 24.04.5 (2 Kerne, 4 GB RAM),
der Einzeiler aus der README interaktiv mit allen Vorschlägen. Bis zum Prompt hat es 55 s gedauert. Die Abnahme
meldet „Alles in Ordnung.“, `allow-list=true` ist gesetzt, und das Portal ist vom PC aus erreichbar. Dabei fielen
in der Ausgabe von `deploy/install.sh` Begriffe auf, die nur auf einem Server mit einer anderen Webanwendung Sinn
ergeben: „… HTTP 000 auf Port 80“, „folgt
bei M2“ und die Kürzel S1–S5/M1/M3 in den Schrittnamen. Jetzt vergleicht `install.sh` die Antwort auf Port 80 nur
noch, wenn dort vorher etwas antwortet (etwa eine andere Webanwendung, HTTP 302). Auf einem frischen
Server erscheint die Zeile nicht mehr. Die Schrittnamen heißen ohne Kürzel, und die Kürzel bleiben nur in den
Kommentaren. Am Verhalten ändert sich nichts, ein erneuter Lauf auf dem Testserver endete mit Exit 0.

## Änderung M16

1. **Was:** `provision/setup.sh` bekommt den Modus `--install [--seed] [--name]`. `provision/packs.list` enthält
   jetzt auch die Blaupause. `provision/verify.sh` nimmt den Router aus der Unit (`MC_ROUTER`) statt fest
   `<router-ip>` und gibt nur einen Hinweis statt eines Fehlers, wenn der Router keine öffentliche IPv4 nennt.
   `verify.sh` und `deploy/install.sh` lesen vom Portal nur noch die Felder, die man ohne Anmeldung sieht.
2. **Warum:** Andere sollen den Server mit einem Befehl genauso aufsetzen können, mit eigener Welt.
3. **Dateien auf einem schon laufenden Server:** keine. `--install` bricht dort ab, wenn schon eine
   Unit für einen anderen Ordner existiert. Wenn man dort den Code aktualisiert, ändert sich nur das
   Prüfen: `verify.sh` prüft dann auch die Blaupause, nimmt weiter `<router-ip>` als Router und meldet das Portal
   wieder grün.
4. **Backup:** nicht nötig, auf einem frischen Server gibt es nichts zu sichern. `install.sh` legt wie immer
   `/var/lib/mcportal/backups/<zeit>_pre_portal_install/` an.
5. **Rückgängig:** Ubuntu neu aufsetzen. `--install` ist für einen frischen Server gedacht und ändert nichts an
   einem bestehenden.
