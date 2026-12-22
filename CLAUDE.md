# mcfs – Hinweise für Claude

- Antworten an den Nutzer auf Deutsch.
- **Denke stets daran, die README und die Installation aktuell zu halten.** Jede neue Funktion, jedes neue Pack,
  Script, jede Unit, jedes Systempaket oder jeder neue Rechte-Schritt gehört in derselben Änderung auch in die
  Ein-Zeilen-Installation (`mcportal/provision/setup.sh --install`, `provision/packs.list`, `gamerules.list`,
  `server.properties.overrides`, `deploy/install.sh`) und in `README.md` sowie `docs/15-installation.md`.
  Ein frischer Ubuntu-Server muss mit dem Befehl aus der README genau so laufen wie der Familienserver.
- Nur für den Laptop (bleibt aus der Installation draußen): WLAN-Stromsparen (`deploy/wifi-no-powersave.sh`),
  feste IP, Portfreigaben in der Fritzbox.
- Dateien für den Server mit LF-Zeilenenden schreiben (`.gitattributes`).
- **Das eigene Heim-Setup kommt in der Doku nie vor** (`README.md`, `docs/`, `mcportal/README.md`): kein „Laptop“,
  kein „Familienserver“, keine Test-VM, keine IP-Adressen, Benutzernamen, Router- oder Anbieternamen, kein
  „noch nicht auf dem Familienserver“. Wenn nötig verallgemeinert: „ein laufender Server“, „ein Testserver“,
  „ein schwacher Server (2 Kerne)“, Platzhalter `<server-ip>`, `<benutzer>`.
- **Abhängigkeiten zwischen Packs dokumentieren.** Baut ein Pack auf einem anderen auf (Manifest-Abhängigkeit,
  Nachricht per `sendScriptEvent`, Mindestversion, Wesen/Items eines anderen Packs) oder lässt es sich nicht einzeln
  entfernen, gehört das in derselben Änderung in die Tabellen unter „Abhängigkeiten zwischen den Funktionen“ in
  `docs/16-funktionen-schalten.md` und als Hinweis oben auf die Seite des Packs.
- **Eigene Dimension bauen oder ändern:** zuerst `.claude/dimensionen-bauen.md` lesen (Aufbau der Packs, Bauschleife,
  Reise, Portal, Tests, Fallstricke) statt im Code zu suchen; neue Erkenntnisse dort nachtragen.
- Jede Änderung an der Minecraft-Installation bekommt eine Nummer (M1, M2, …) und eine Seite unter `docs/`:
  was, warum, welche Dateien, Sicherung, Rückweg.
