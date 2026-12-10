# Statistik (Änderungen M5 und M6)

Stand: 2026-11-28

## Pack 2.1.1 (M22): Tageszeit für den Portal-Kopf

2.1.0 hatte die Tageszeit an die Startzeile gehängt; die Installationsskripte erkennen die Startzeile dann nicht
und rollen zurück (so geschehen am 28.11.). 2.1.1 lässt die Startzeile unverändert
`{"v":2,"started":true}` und schreibt die Tageszeit direkt danach in eine eigene Zeile.

Jede Zeile trägt zusätzlich `"sky":{"t":<Tageszeit 0–23999>,"m":<Mondphase 0–7>}` (dazu `"stop":true`, wenn
`doDaylightCycle` aus ist). Springt die Zeit (Schlafen, `/time set`), kommt sofort eine Zeile mit nur `sky`. Die
Zählung ändert sich nicht, das Format bleibt `"v":2`. Wozu und wie installieren:
[Tageszeit aus Minecraft im Portal-Kopf](21-tageszeit.md).

## Pack 2.0.1: Essen wird vollständig gezählt

**Fehler:** Pack 2.0.0 zählte als Essen nur Items, die über die Script-API eine `minecraft:food`-Komponente melden.
Das tun aber nur manche Vanilla-Items. Auf dem Server stand bis 06.11. bei allen Spielern nur `minecraft:apple`
(6 bzw. 7), obwohl Steak und Schweinefleisch gegessen wurden.

**Behebung:** Das Pack hat jetzt eine feste Liste aller Vanilla-Lebensmittel (40 Items, von Apfel bis
Verrottetes Fleisch). Die `food`-Komponente zählt nur noch zusätzlich, für Items aus anderen Packs. Tränke, Milch
und eine geladene Armbrust (lösen dasselbe Ereignis aus) zählen weiter nicht. Im Portal hat „Giftige Kartoffel“
einen deutschen Namen bekommen.

**Folgen:** Was vor dem Update gegessen wurde, lässt sich nicht nachzählen. Die Zahlen wachsen ab dem Update. Am
Portal ändert sich nichts, das Format der Meldungen bleibt gleich (`"v":2`).

**Installieren auf einem laufenden Server** (wenn niemand spielt; Minecraft startet einmal neu, `world-pack.sh` wartet auf die
Startzeile 2.0.1 und stellt sonst den alten Stand wieder her):

```bash
git -C ~/mcfs pull && rsync -a ~/mcfs/mcportal/ ~/mcfs/mcportal/ && sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_stats apply && sudo bash ~/mcfs/mcportal/deploy/install.sh
```

**Geprüft:** JavaScript-Syntax, Abgleich der Liste mit den deutschen Namen im Portal. Nicht geprüft: ein echter
Serverstart mit 2.0.1 (macht `world-pack.sh` beim Installieren) und Essen im Spiel.

## Pack 2.0 (M6): alles in einem Statistik-Pack

| Wert | Wie gezählt |
|---|---|
| Blöcke gesetzt/abgebaut | `playerPlaceBlock` / `playerBreakBlock`, nach Blocktyp |
| Tode | `entityDie` eines Spielers; Ursache = beteiligtes Wesen (z. B. Creeper) oder Schadensart (Lava, Fallschaden …) |
| Mobs besiegt | `entityDie`, wenn ein Spieler der Verursacher ist (auch per Pfeil), nach Mob-Typ |
| Diamanten | abgebautes Diamanterz (normal + Tiefenschiefer) – aus der Block-Statistik |
| Essen | `itemCompleteUse` von Gegenständen mit Nahrungs-Eigenschaft; Lieblingsessen = häufigstes |
| XP gesammelt | Zunahme der Gesamt-XP, jede Sekunde gemessen; Ausgeben (Verzaubern) oder Tod zieht nichts ab |
| Bäume gepflanzt | gesetzte Setzlinge (alle `*_sapling`, Mangroven-Keimling, Azaleen), nach Baumart |
| Tiere gezüchtet | Jungtier geboren (`entitySpawn`, Ursache „Born“); zugerechnet dem Spieler, der in der letzten Minute ein Tier derselben Art im Umkreis von 16 Blöcken gefüttert hat (Näherung – das Spiel nennt keinen Züchter) |
| Strecke | Position jede Sekunde; Art: zu Fuß, Schwimmen, Boot, Lore, Pferd, andere Reittiere, Elytra, Fliegen. Sprünge > 60 Blöcke/s (Teleport, Respawn) und Dimensionswechsel zählen nicht |
| Spielzeit | Sekunden online, im Portal nach Tagen gespeichert (heute / gesamt) |

Alles mit der stabilen Script-API 2.10.0; auf dem Testserver geprüft, dass jedes benutzte Ereignis und jede
Eigenschaft vorhanden ist. Werte zählen ab der Installation von 2.0; die Block-Zahlen aus 1.0 bleiben erhalten.

### Änderung M6

1. **Was:** `worlds/Bedrock level/behavior_packs/mcportal_stats/` wird durch Version 2.0.0 ersetzt,
   in `world_behavior_packs.json` wird die Version des Eintrags auf `[2,0,0]` gesetzt.
2. **Warum:** neue Statistiken; Bedrock lädt ein Pack nur, wenn die Version im Welt-Eintrag
   exakt der im Manifest entspricht.
3. **Dateien:** nur diese zwei. `server.properties` bleibt unverändert.
4. **Backup:** `~/mcportal-backups/<zeit>_pre_m6/` (alter Pack-Ordner + `world_behavior_packs.json`).
5. **Rückgängig:** `bash ~/mcfs/mcportal/deploy/m5-stats-pack.sh rollback-upgrade`. Meldet sich 2.0 nach
   dem Neustart nicht, rollt das Script selbst zurück.

---

## Pack 1.0 (M5)

## So funktioniert es

```text
Spieler setzt/baut Block ab
  → Statistik-Pack in der Welt (Script, stabile API @minecraft/server 2.10.0)
  → alle 20 s eine Zeile ins Server-Log:  [WARN] [Scripting] [mcportal-stats] {...}
  → Portal liest das Journal, addiert in /var/lib/mcportal/stats.json
  → Tab „Statistik“: pro Spieler gesetzt/abgebaut + häufigste Blöcke (live)
```

- Gezählt wird erst ab der Installation; frühere Bauten lassen sich nicht ermitteln.
- Für Spieler unsichtbar, kein Download nötig, keine Experimente in der Welt.
- Doppelzählung ausgeschlossen (Cursor über Zeitstempel + Zeilen-Hash, auch nach Portal-Neustart).
- Läuft das Portal nicht, holt es die Zeilen beim nächsten Start aus dem Journal nach.
- Bei einem Absturz von Minecraft gehen höchstens die letzten 20 Sekunden verloren.

## Änderung M5

1. **Was wird geändert?**
   - neuer Ordner `worlds/Bedrock level/behavior_packs/mcportal_stats/`
   - `worlds/Bedrock level/world_behavior_packs.json`: ein Eintrag (vorher `[]`)
   - `server.properties`: `content-log-console-output-enabled=false → true`,
     `content-log-level=info → warning`
2. **Warum?** Bedrock protokolliert Blöcke nicht selbst; das Script zählt sie. Seine Ausgabe
   erscheint nur mit eingeschalteter Content-Log-Ausgabe im Log. Level „warning“ lässt die
   Statistik-Zeilen durch, hält aber Info-Meldungen von Inhalten aus dem Log heraus.
3. **Betroffene Dateien:** die drei oben genannten. Sonst nichts – im Probelauf geprüft.
4. **Backup:** `~/mcportal-backups/<zeit>_pre_m5/` (server.properties, world_behavior_packs.json,
   Liste der Packs).
5. **Rückgängig:** `bash ~/mcfs/mcportal/deploy/m5-stats-pack.sh rollback` – stellt beide Dateien
   exakt wieder her, verschiebt das Pack in die Sicherung und startet Minecraft neu.

Erfordert einen Minecraft-Neustart (~10 s), kein sudo.

## Getestet

- Eigener Testserver (gleiche Bedrock-Version 1.26.52.3, frische Testwelt, andere Ports):
  verfügbare Script-API-Versionen ermittelt (stabil: 1.19.0, 2.10.0), Pack lädt fehlerfrei,
  beide Block-Ereignisse lassen sich abonnieren, Ausgabe-Format bestätigt, Einfluss der
  Log-Einstellungen geprüft (mit `false` erscheint nichts; `warning` + `console.warn` funktioniert).
- 22 Unit-Tests, u. a. keine Doppelzählung über Portal-Neustarts.
- Oberfläche mit simuliertem Server (Live-Aktualisierung, deutsche Blocknamen).
- **Nicht getestet:** echtes Setzen/Abbauen durch einen Spieler – dafür muss jemand
  auf dem echten Server ein paar Blöcke setzen.

## Hinweis zu Server-Updates

Das Pack liegt in der Welt und wird von Updates nicht angefasst. Mojang hält ältere stabile
Script-API-Versionen meist verfügbar (1.19.0 ist z. B. noch da). Falls eine neue Version 2.10.0
nicht mehr anbietet, zeigt das Server-Log einen Scripting-Fehler, die Statistik pausiert, das Spiel
läuft normal weiter; dann muss nur die Versionsnummer im Pack angepasst werden.
