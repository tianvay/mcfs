# Taucherhelm (Änderung M26)

Stand: 2026-12-01 · Packs `mcportal_shop` 1.3.0 (Verhalten) + `mcportal_shop_rp` 1.1.0 (Grafik) ·
im Spiel: `/shop`

> **Abhängigkeiten:** Der Helm ist ein Gegenstand des Sterntaler-Shops ([Sterntaler und Shop](18-sterntaler-shop.md))
> und kein eigenes Pack. Shop 1.3.0 braucht das Grafik-Pack ab 1.1.0 (im Manifest), dort liegen Modell, Bild und
> Nebel. Andere Packs braucht er nicht. Übersicht:
> [Funktionen ein- und ausschalten](16-funktionen-schalten.md#abhängigkeiten-zwischen-den-funktionen).

Ein alter Kupfer-Taucherhelm mit Bullauge, für **25 Sterntaler**. Er ist das teuerste Stück im Shop und hält dafür
für immer.

## Was er kann

| Wann | Was |
|---|---|
| **Kopf unter Wasser** | Effekt **Meereskraft** (wie am Aquisitor): kein Ertrinken, hell, normales Abbautempo unter Wasser. Dazu ein eigener Nebel mit **klarer Sicht** bis etwa 60 Blöcke. Taucht man auf, hält die Meereskraft noch etwa 3 Sekunden. |
| **Immer, solange er auf dem Kopf sitzt** | **Enges Sichtfeld** (50 statt der üblichen 70), sanft ein- und ausgeblendet. Wie durchs Bullauge, auch an Land. |
| **Rüstung** | keine. Wer taucht, hat keinen Diamant- oder Netherit-Helm auf. |
| **Andere Spieler** | sehen den Kupferhelm mit Bullauge, Seitenfenstern, Ventil und Kragen auf dem Kopf. Der Träger selbst sieht ihn in der Ansicht von hinten oder vorn (F5), in der Ich-Sicht nicht (wie bei jedem Helm). |

Er nutzt sich nicht ab, lässt sich nicht verzaubern und nicht reparieren. Herstellen kann man ihn nicht.

## Warum dieser Preis und diese Nachteile

- **Ewig haltbar** und beweglich, während der Aquisitor (Herz des Meeres + 8 Nautilusschalen) fest steht. Deshalb
  liegt er mit 25 über den Werkzeugen (15–20). Die Shop-Regel lautet seitdem „kein Preis über 5 Event-Teilnahmen“
  (vorher 4); `core.test.mjs` prüft sie.
- **Keine Rüstung:** Im Ozeanmonument fehlen gegen Wächter und Ertrunkene 3 Rüstungspunkte.
- **Enges Sichtfeld:** An Land stört es, also setzt man ihn zum Tauchen auf und danach wieder ab.
- **Nur mit dem Kopf im Wasser:** Kein Nachtsicht-Helm für Höhlen, Regen oder nasse Füße reichen nicht.

## Wie es funktioniert

- `mcportal_shop/items/taucherhelm.json`: Helm (`minecraft:wearable`, Kopf, Schutz 0), nicht stapelbar, keine
  Haltbarkeit.
- `mcportal_shop/scripts/core.js`: Preis im Angebot (`ITEMS`), was als Wasser am Kopf zählt (`isWaterAtHead`:
  Wasser, fließendes Wasser, Blasensäule, Seegras, Seetang und jeder geflutete Block) und was der Helm gerade tun
  soll (`diveState`). `DIVE_FOV`, `DIVE_FOG`, `DIVE_EFFECT_TICKS` sind die Stellschrauben.
- `mcportal_shop/scripts/main.js`, Abschnitt „Taucherhelm“: einmal pro Sekunde für jeden Spieler prüfen, ob der Helm
  auf dem Kopf sitzt und der Block auf Kopfhöhe Wasser ist.
  - Sichtfeld: `camera @s fov_set 50 0.6 in_out_sine`, beim Absetzen `camera @s fov_clear`.
  - Nebel: `fog @s push mcfs:taucher mcfs_taucher`, beim Auftauchen `fog @s remove mcfs_taucher`.
  - Meereskraft: `addEffect("conduit_power", 70 Ticks)` ohne Partikel, jede Sekunde erneuert.
  - Nach Betreten, Tod und Neustart räumt das Pack Sichtfeld und Nebel auf, die nächste Sekunde setzt sie neu.
  - Geht `camera … fov_set` auf einer Server-Version nicht, steht einmal `"event":"error","error":"camera fov: …"`
    im Log. Der Helm wirkt dann trotzdem, nur ohne enges Sichtfeld.
- `mcportal_shop_rp`:
  - `attachables/mcfs_taucherhelm.json` + `models/entity/mcfs_taucherhelm.geo.json`: das Modell auf dem Kopf (Knochen
    `head`, dreht und nickt mit). Die Hut-Schicht des Skins wird ausgeblendet, damit Haare nicht durchschauen.
  - `textures/models/armor/mcfs_taucherhelm.png` (64 × 64) und `textures/items/mcfs_taucherhelm.png` (16 × 16),
    beide aus `tools/make_icon.py` (`python tools/make_icon.py`; Vorschau des Modell-Bilds:
    `python tools/make_icon.py helm_armor vorschau.png 8`).
  - `fogs/mcfs_taucher_fog_setting.json`: Nebel nur fürs Wasser, Sicht 8 bis 60 Blöcke, Farbe `#2f6f80`.
- **Zusammenspiel mit dem Spukort (Events):** Auf dem Nebel-Stapel des Spielers gewinnt der zuletzt gesetzte.
  Taucht man im Spuk, legt der Helm seinen Nebel obenauf und man sieht unter Wasser klar. Beim Auftauchen ist der
  Spuknebel wieder da. Der Blutmond-Nebel verhält sich genauso.
- **Portal:** keine Änderung. Angebot und Bild kommen wie bei den Werkzeugen aus dem Log (`catalog`) und dem
  Grafik-Pack; der Fake-Server (`app/adapters/fake.py`) kennt den Helm.

### Bekannte Grenzen

- Das enge Sichtfeld überschreibt das Sichtfeld aus den Einstellungen des Spielers, solange der Helm sitzt.
- Es ist ein Zoom, kein dunkler Rahmen am Bildrand wie beim Kürbis. Den Kürbis-Rahmen bekommen eigene Gegenstände
  nicht; ein eigener Rahmen ginge nur über eine HUD-Änderung, die sich mit den Titeln der Events beißt.
- Andere Spieler sehen kein Verzauberungs-Glitzern, der Helm hat ja keine Verzauberung.

## Geprüft

- `node --test minecraft-pack/mcportal_shop/tests/core.test.mjs` (14 Tests), neu: Preis 25, nichts über
  5 Teilnahmen, `diveState`, was als Wasser am Kopf zählt.
- `tests/test_packs.py`: Das Portal findet das Bild des Helms. Alle Portal-Tests grün (WSL, Python 3.12).
- **Im Spiel (01.12., lokales Minecraft für Windows 1.26.65, Testwelt mit beiden Packs im Weltordner, ohne
  Experimente):** `/give` liefert den Helm mit Namen und Bild. Aufgesetzt wird das Sichtfeld sichtbar enger
  (`camera fov_set` geht also ohne Experimente). In einem Becken aus Sumpfwasser: mit Helm klares blaues Wasser
  weit sichtbar, Symbol der Meereskraft oben rechts, keine Luftanzeige. Ohne Helm im selben Becken trüb-grün und
  weites Sichtfeld, Nebel und Sichtfeld wurden also zurückgenommen. In der Ansicht von hinten und vorn sitzt der
  Kupferhelm mit Bullauge, Ventil und Kragen richtig auf dem Kopf und verdeckt die Haare. In der Hand zeigt
  Minecraft das Icon (wie bei jedem Gegenstand als Pixelklotz).
- **Noch offen:** Aufsetzen per Rechtsklick (lokal nur per `/replaceitem` getestet), das Verhalten auf dem
  Dedicated Server und mit einem zweiten Spieler, der den Helm sieht.

## Änderung M26

1. **Was:** neuer Gegenstand `mcfs:taucherhelm` im Sterntaler-Shop. `mcportal_shop` 1.2.0 → 1.3.0,
   `mcportal_shop_rp` 1.0.0 → 1.1.0 (Modell, Bilder, Nebel). Shop-Regel: höchstens 5 statt 4 Event-Teilnahmen.
2. **Warum:** Unter Wasser bauen und Ozeanmonumente erkunden, ohne alle paar Sekunden auftauchen zu müssen. Als
   teures Sparziel, das man sich einmal verdient.
3. **Dateien auf dem Server:** `worlds/<Welt>/behavior_packs/mcportal_shop`, `worlds/<Welt>/resource_packs/mcportal_shop_rp`
   und die beiden Pack-Listen der Welt (neue Versionen). Keine neuen Rechte, keine Unit, kein Systempaket, keine
   Spielregel, kein `server.properties`-Wert. `provision/packs.list` enthält beide Packs schon, neue Server bekommen
   den Helm mit `setup.sh --install`. Spieler laden das Grafik-Pack beim nächsten Betreten neu herunter.
4. **Backup:** `world-pack.sh` legt `<Home des Minecraft-Nutzers>/mcportal-backups/<zeit>_pre_mcportal_shop*/` an.
5. **Rückgängig:** `sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_shop rollback`, danach
   `sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_shop_rp rollback`. Damit ist Shop 1.2.0 wieder da;
   gekaufte Taucherhelme verschwinden, die Sterntaler dafür bucht das Pack nicht zurück (bei Bedarf im Portal
   gutschreiben).

Auf einem laufenden Server installieren, wenn niemand spielt (erst das Grafik-Pack ohne Neustart, dann der Shop mit Neustart):

```bash
sudo NO_RESTART=1 bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_shop_rp apply
```

```bash
sudo bash ~/mcfs/mcportal/deploy/world-pack.sh mcportal_shop apply
```
