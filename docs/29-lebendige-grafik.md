# Lebendige Grafik freigeben (Änderung M30)

Stand: 2026-12-03 · **auf der Test-VM geprüft, noch nicht auf dem Familienserver** · alle acht Grafik-Packs und
die acht Verhaltenspacks, die auf sie verweisen, bekommen die nächste Patch-Version

> **Abhängigkeiten:** Die Änderung betrifft alle Grafik-Packs zugleich. Es genügt **ein** aktives Grafik-Pack ohne
> das Kennzeichen, und der Schalter ist für alle Spieler der Welt wieder gesperrt – auch ein Pack einer ausgeschalteten
> Funktion zählt nicht, nur was in `world_resource_packs.json` steht. Zwischen den Funktionen ändert sich nichts.

## Was

In den Video-Einstellungen des Spiels ließ sich auf unserem Server „Lebendige Grafik“ (Vibrant Visuals) nicht
wählen. Jetzt geht es: Jedes Grafik-Pack trägt in seinem Manifest das Kennzeichen

```json
"capabilities": ["pbr"]
```

und verlangt mindestens die Spielversion 1.21.120.

## Warum

Das Spiel sperrt Lebendige Grafik, sobald die Welt ein Grafik-Pack lädt, das sich nicht ausdrücklich als dafür
geeignet ausweist. Unsere Packs bringen nur Texturen, Namen, Dunst und Modelle mit; nichts davon verträgt sich nicht
mit Lebendiger Grafik – es fehlte allein das Kennzeichen. Geprüft am 3.12.2026 auf der Test-VM: mit dem Kennzeichen
in allen acht Packs war der Schalter frei, in der Oberwelt wie in den eigenen Dimensionen.

Wer Lebendige Grafik nicht einschaltet oder ein Gerät hat, das sie nicht kann, sollte keinen Unterschied sehen
(**nicht eigens geprüft**).

## Was sich nicht ändert

Unsere eigenen Blöcke und Gegenstände haben keine Glanz- und Tiefentexturen. Mit Lebendiger Grafik bekommen sie Licht
und Schatten des Spiels, wirken aber flacher als die Blöcke des Spiels. Eigene Texturen dafür wären eine spätere
Änderung. Wie die Himmelswelt und die Uhrwerkstadt damit aussehen (Himmel, Dunst), ist **noch nicht angesehen**.

## Welche Dateien

`manifest.json` dieser Packs unter `mcportal/minecraft-pack/`:

| Grafik-Pack | Version | Verhaltenspack dazu | Version |
|---|---|---|---|
| `mcportal_waypoints_rp` | 1.0.0 → 1.0.1 | `mcportal_waypoints` | 1.4.0 → 1.4.1 |
| `mcportal_events_rp` | 1.1.1 → 1.1.2 | `mcportal_events` | 1.5.0 → 1.5.1 |
| `mcportal_spawntorch_rp` | 1.0.0 → 1.0.1 | `mcportal_spawntorch` | 1.2.0 → 1.2.1 |
| `mcportal_blueprint_rp` | 1.0.0 → 1.0.1 | `mcportal_blueprint` | 1.0.0 → 1.0.1 |
| `mcportal_shop_rp` | 1.1.0 → 1.1.1 | `mcportal_shop` | 1.3.0 → 1.3.1 |
| `mcportal_skybound_rp` | 3.1.1 → 3.1.2 | `mcportal_skybound` | 3.1.1 → 3.1.2 |
| `mcportal_graves_rp` | 1.0.0 → 1.0.1 | `mcportal_graves` | 1.0.0 → 1.0.1 |
| `mcportal_uhrwerk_rp` | 0.4.0 → 0.4.1 | `mcportal_uhrwerk` | 0.4.0 → 0.4.1 |

Die Verhaltenspacks ändern sich nur im Verweis auf ihr Grafik-Pack; am Verhalten ändert sich nichts. Die neue
Version braucht es, damit die Geräte der Spieler die Packs neu laden.

Ein Test hält es fest: `tests/test_packs.py` verlangt das Kennzeichen von jedem Grafik-Pack im Repo. **Ein neues
Grafik-Pack ohne `"capabilities": ["pbr"]` lässt den Test scheitern.**

## Installation

Nichts Eigenes: Die Packs kommen wie bisher über `provision/packs.list`. Ein frischer Server hat den Schalter von
Anfang an frei. Auf einem laufenden Server müssen alle acht Grafik-Packs einmal neu eingesetzt werden (ein Neustart
genügt, wenn sie zusammen kommen); beim nächsten Beitritt laden die Geräte sie einmal neu.

## Sicherung und Rückweg

`world-pack.sh` sichert vor jedem Einsetzen `world_resource_packs.json` und das alte Pack nach
`<Minecraft-Benutzer>/mcportal-backups/`. Zurück geht es je Pack mit `world-pack.sh <pack> rollback` oder, im Repo,
indem das Kennzeichen aus den Manifesten genommen und wieder eine neue Version vergeben wird. Die Welt selbst wird
nicht verändert.
