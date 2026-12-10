# Kein Flackern in eigenen Modellen (Änderung M32)

Stand: 2026-12-05 · betrifft
`mcportal_skybound(_rp)` 3.1.2 → 3.1.3, `mcportal_uhrwerk(_rp)` 0.11.2 → 0.11.3, `mcportal_xmas(_rp)` 1.0.0 → 1.0.1

## Was

Liegen zwei Flächen eines Modells genau in einer Ebene, kann die Grafikkarte nicht entscheiden, welche vorne ist:
Im Spiel flackern schraffierte Streifen (*Z-Fighting*). Das fiel bei der Lichterkette auf (Weihnachtsdeko 1.0.0) und
vorher schon mehrmals bei anderen Modellen. Ein Prüfprogramm sucht das jetzt in allen eigenen Modellen, ein Test
schlägt fehl, sobald ein neues Modell flackern würde.

Gefunden und behoben:

| Modell | Pack | Fehler | Korrektur |
|---|---|---|---|
| Lichterkette | Weihnachtsdeko | Draht 0,05 px vor der Wand, Rückseite der Lämpchen auf dem Draht | ½ px Abstand, Lämpchen ohne Rückseite |
| Türkranz, Adventskranz | Weihnachtsdeko | Schleife auf dem Ring; Kerzen bündig mit dem Rand, Kugeln im Rand versteckt | Abstand, Rand breiter, Kugeln obenauf |
| Lichtstrahl | Himmelswelt | Deckel von Kern und Schein in einer Ebene (Flächen mit `uv_size` 0 werden trotzdem gezeichnet) | keine Deckel |
| Federwerk-Stiefel | Uhrwerkstadt | die Stiefel beider Beine überlappten sich um 1,2 px, ihre Vorderseiten flackerten in der Mitte; Stange der Feder bündig mit der obersten Windung | Stiefel je 0,6 px nach außen, Stange endet in den Windungen |
| Blitzkobold, Uhrwerk-Kobold | Uhrwerkstadt | Ohrspitze steckte im Ohr, Vorder- und Rückseite in einer Ebene | Ohrspitze neben das Ohr (1 px länger) |
| Messingbiene | Uhrwerkstadt | Flügel lagen auf dem Rücken | ¼ px darüber |
| Gärtnergolem | Uhrwerkstadt | Gießkanne bündig mit der Innenseite des Arms | Kanne mittig um den Arm |
| Wetterhahn | Uhrwerkstadt | Pfeilschaft steckte in den Federn; Füße genau auf Bodenhöhe (flackern mit dem Gras) | Schaft endet an den Federn, Füße ¼ px höher |

## Warum

Flackernde Streifen sehen kaputt aus und fallen gerade an Deko auf, vor der man steht. Mit einem Test muss das
niemand mehr im Spiel suchen.

## Welche Dateien

- `mcportal/tools/check_zfight.py` – das Prüfprogramm. `python -I mcportal/tools/check_zfight.py` prüft alle
  Modelle unter `minecraft-pack/*/models/`. Als Fehler zählen:
  - zwei gleich gerichtete Flächen verschiedener Würfel in einer Ebene (näher als 0,1 px), die sich überdecken;
  - eine Fläche eines Blocks, die auf dem Blockrand oder weniger als 0,2 px davor liegt und in den Block schaut
    (sie flackert mit dem Nachbarblock);
  - eine nach oben schauende Fläche eines Wesens auf Fußhöhe (sie flackert mit dem Boden).

  Nicht als Fehler zählen Flächen, die flach an einem anderen Würfel anliegen und deshalb nie zu sehen sind, und
  die Unterseiten von Wesen auf dem Boden. Schräg gedrehte Würfel prüft es nicht.
- `mcportal/tests/test_models.py` – lässt das Prüfprogramm über alle Modelle laufen und prüft es am Fehler der
  Lichterkette.
- Generatoren: `tools/make_xmas.py`, `tools/make_skybound.py` (Lichtstrahl), `tools/make_uhrwerk_boots.py`,
  `tools/make_uhrwerk_models.py`; daraus neu erzeugt die `*.geo.json` und zwei Texturen (Wetterhahn, Stiefel –
  ein Würfel hat eine andere Größe, damit verschiebt sich das Muster).
- Manifeste der sechs Packs (Versionen oben).

## Installation

Kein eigener Schritt: Die geänderten Packs kommen mit `provision/setup.sh --install` und mit
`deploy/world-pack.sh <pack> apply` wie bisher. Kein Systempaket, keine Spielregel, kein `server.properties`-Wert.

## Sicherung

`world-pack.sh` legt die bisherigen Packs vor dem Austausch in `mcportal-backups/<Zeit>_pre_<pack>/` ab. Die Welt
selbst ändert sich nicht – nur das Aussehen.

## Rückweg

`bash ~/mcfs/mcportal/deploy/world-pack.sh <pack> rollback` für jedes der sechs Packs (Grafik-Pack und
Verhaltenspack eines Paares zusammen), oder den Commit zurücknehmen und die Packs neu einspielen.
