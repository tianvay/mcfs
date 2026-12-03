"""Gravestones of the gravestones behavior pack (mcportal_graves, M28), as the portal shows them on the map.

The pack writes after every change (and at startup) the complete list:
  [mcportal-graves] {"v":1,"event":"list","graves":[{id, owner, t, dim, x, y, z, state}]}
t = time of death in milliseconds, state = "full" (things are waiting), "taken" (fetched) or "plain" (the player
carried nothing). Stored in /var/lib/mcportal/graves.json.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from pathlib import Path

from ..adapters.base import MinecraftAdapter
from ..adapters.bedrock.logparse import LogLine, parse_pack_line
from .logcursor import LogCursor
from .minecraft import MinecraftService

log = logging.getLogger("mcportal.graves")

STATES = ("full", "taken", "plain")


def _grave(g) -> dict | None:
    """One entry of the pack's list, checked: only what the page shows, in the types it expects."""
    if not isinstance(g, dict) or g.get("state") not in STATES:
        return None
    try:
        return {"id": str(g["id"])[:40], "owner": str(g["owner"])[:40], "t": int(g["t"]), "dim": str(g["dim"])[:64],
                "x": int(g["x"]), "y": int(g["y"]), "z": int(g["z"]), "state": g["state"]}
    except (KeyError, TypeError, ValueError):
        return None


class GravesService:
    def __init__(self, adapter: MinecraftAdapter, mc: MinecraftService, data_dir: Path):
        self.a = adapter
        self.mc = mc
        self.file = data_dir / "graves.json"
        self.data = self._load()
        self.cursor = LogCursor(self.data["cursor"])
        self._ready = False
        self._buffer: list[LogLine] = []
        mc.line_listeners.append(self._on_live_line)
        mc.extras["graves"] = lambda: {"updated": self.data.get("updated")}

    def _load(self) -> dict:
        try:
            data = json.loads(self.file.read_text(encoding="utf-8"))
            if data.get("version") == 1:
                return data
        except (OSError, ValueError):
            pass
        return {"version": 1, "list": [], "updated": None, "cursor": {}}

    def _save(self) -> None:
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, self.file)

    # ---------- feeding (same pattern as WaypointsService) ----------

    async def startup(self) -> None:
        if self.cursor.ts:
            try:
                lines = await asyncio.to_thread(self.a.read_log, self.cursor.ts - 1)
                self._apply(lines)
            except Exception:
                log.exception("graves catch-up failed")
        self._ready = True
        self._apply(self._buffer)
        self._buffer.clear()

    def _on_live_line(self, line: LogLine) -> None:
        if not self._ready:
            self._buffer.append(line)
            return
        self._apply([line])

    def _apply(self, lines: list[LogLine]) -> None:
        changed = False
        for line in lines:
            p = parse_pack_line(line, "mcportal-graves")
            if p is None or not self.cursor.first_time(line):
                continue
            if p.get("event") == "list" and isinstance(p.get("graves"), list):
                self.data["list"] = [g for g in map(_grave, p["graves"]) if g]
                self.data["updated"] = line.ts
                changed = True
        if changed:
            try:
                self._save()
            except OSError:
                log.exception("cannot write %s", self.file)
            self.mc.publish()

    # ---------- api ----------

    def summary(self) -> dict:
        graves = sorted(self.data["list"], key=lambda g: -g["t"])
        return {"total": len(graves), "graves": graves, "updated": self.data["updated"]}
