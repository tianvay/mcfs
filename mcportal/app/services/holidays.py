"""Feiertage (M23): the advent calendar - and later further holidays - of the pack minecraft-pack/mcportal_holidays.

The pack decides everything in the world (which door, which gift, who opened what); the portal mirrors it from the log:
  [mcportal-holidays] {"v":1,"started":true}                                                       every start
  [mcportal-holidays] {"v":1,"event":"catalog","holiday":"advent","title":..,"doors":24,"gifts":[{door,gift,note}]}
  [mcportal-holidays] {"v":1,"event":"state","holiday":"advent","season":2026,"date":..,"test_date":..,
                       "players":{name:[doors]}}                                    every start, new day, on request
  [mcportal-holidays] {"v":1,"event":"opened","holiday":"advent","season":2026,"player":..,"door":..,"gift":..}
  [mcportal-holidays] {"v":1,"event":"reset","holiday":"advent","season":2026,"player":..,"door":..}
When a holiday is on is decided here by the same rules as in the pack (German time), so the tile shows up by itself.
The portal sends only two fixed console commands: "state" and "reset <holiday> <door> <name>" (admin).
Stored in /var/lib/mcportal/holidays.json.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import json
import logging
import os
from pathlib import Path
from zoneinfo import ZoneInfo

from ..adapters.base import MinecraftAdapter
from ..adapters.bedrock.commands import HOLIDAY_DOORS, valid_player_name
from ..adapters.bedrock.logparse import LogLine, parse_holidays
from ..audit import AuditLog
from .logcursor import LogCursor
from .minecraft import MinecraftService, PortalError

log = logging.getLogger("mcportal.holidays")

BERLIN = ZoneInfo("Europe/Berlin")
OPENED_KEEP = 300
RECENT_SHOW = 12


def berlin_today() -> dt.date:
    """Today in Germany; MCPORTAL_TODAY=YYYY-MM-DD pretends another day (local development only)."""
    fake = os.environ.get("MCPORTAL_TODAY")
    if fake:
        try:
            return dt.date.fromisoformat(fake)
        except ValueError:
            pass
    return dt.datetime.now(BERLIN).date()


def advent_season(day: dt.date) -> tuple[int, int] | None:
    """(season, day of December; 32 after New Year) from 1 December to 6 January, else None - as advent.js."""
    if day.month == 12:
        return day.year, day.day
    if day.month == 1 and day.day <= 6:
        return day.year - 1, 32
    return None


def last_season(day: dt.date) -> int:
    return day.year if day.month == 12 else day.year - 1


class HolidaysService:
    def __init__(self, adapter: MinecraftAdapter, mc: MinecraftService, audit: AuditLog, data_dir: Path,
                 today=berlin_today):
        self.a = adapter
        self.mc = mc
        self.audit = audit
        self.today = today
        self.file = data_dir / "holidays.json"
        self.data = self._load()
        self.cursor = LogCursor(self.data["cursor"])
        self._ready = False
        self._buffer: list[LogLine] = []
        mc.line_listeners.append(self._on_live_line)
        mc.extras["holidays"] = lambda: {"updated": self.data.get("updated"), "active": self.active_ids()}

    def _load(self) -> dict:
        try:
            data = json.loads(self.file.read_text(encoding="utf-8"))
            if data.get("version") == 1:
                return data
        except (OSError, ValueError):
            pass
        return {"version": 1, "pack_seen": None, "catalog": {}, "seasons": {}, "opened": [], "test_date": False,
                "updated": None, "cursor": {}}

    def _save(self) -> None:
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, self.file)

    # ---------- feeding (same pattern as the other pack services) ----------

    async def startup(self) -> None:
        since = self.cursor.ts - 1 if self.cursor.ts else None
        if since is None:
            u = getattr(self.mc, "unit", None)
            if u and u.active_state == "active" and u.started_at:
                since = u.started_at - 2
        if since is not None:
            try:
                lines = await asyncio.to_thread(self.a.read_log, since)
                self._apply(lines)
            except Exception:
                log.exception("holidays catch-up failed")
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
            payload = parse_holidays(line)
            if payload is None or not self.cursor.first_time(line):
                continue
            changed = self._add(payload, line.ts) or changed
        if changed:
            try:
                self._save()
            except OSError:
                log.exception("cannot write %s", self.file)
            self.mc.publish()

    @staticmethod
    def _doors(value, most: int = 24) -> list[int]:
        if not isinstance(value, list):
            return []
        return sorted({d for d in value if type(d) is int and 1 <= d <= most})

    def _season(self, holiday: str, season: int) -> dict[str, list[int]]:
        return self.data["seasons"].setdefault(f"{holiday}:{season}", {})

    def _add(self, p: dict, ts: float) -> bool:
        d = self.data
        event = p.get("event")
        holiday = p.get("holiday")
        if p.get("started"):
            d["pack_seen"] = ts
        elif event == "catalog" and isinstance(holiday, str) and isinstance(p.get("gifts"), list):
            d["catalog"][holiday] = {
                "title": str(p.get("title", holiday)),
                "doors": p["doors"] if type(p.get("doors")) is int else 24,
                "gifts": {str(g["door"]): {"gift": str(g.get("gift", "")), "note": g.get("note")}
                          for g in p["gifts"] if isinstance(g, dict) and type(g.get("door")) is int},
            }
        elif event == "state" and isinstance(holiday, str) and type(p.get("season")) is int \
                and isinstance(p.get("players"), dict):
            # the world is right: whatever the portal missed is corrected here
            d["seasons"][f"{holiday}:{p['season']}"] = {
                str(n): doors for n, v in p["players"].items() if (doors := self._doors(v))}
            d["test_date"] = bool(p.get("test_date"))
        elif event in ("opened", "reset") and isinstance(holiday, str) and type(p.get("season")) is int \
                and isinstance(p.get("player"), str) and type(p.get("door")) is int:
            players = self._season(holiday, p["season"])
            doors = set(players.get(p["player"], []))
            if event == "opened":
                doors.add(p["door"])
                d["opened"].append({"at": ts, "holiday": holiday, "season": p["season"], "player": p["player"],
                                    "door": p["door"], "gift": str(p.get("gift", ""))})
                d["opened"] = d["opened"][-OPENED_KEEP:]
            else:
                doors.discard(p["door"])
            if doors:
                players[p["player"]] = sorted(doors)
            else:
                players.pop(p["player"], None)
        else:
            return False
        d["updated"] = ts
        return True

    # ---------- api ----------

    def active_ids(self) -> list[str]:
        """holidays that are on today and that the pack knows (for the tile on the overview)"""
        if self.data["pack_seen"] is None:
            return []
        return ["advent"] if "advent" in self.data["catalog"] and advent_season(self.today()) else []

    def summary(self, admin: bool = False) -> dict:
        d = self.data
        today = self.today()
        cat = d["catalog"].get("advent")
        out: dict = {"installed": d["pack_seen"] is not None, "today": today.isoformat(), "holidays": []}
        if cat:
            s = advent_season(today)
            season = s[0] if s else last_season(today)
            day = s[1] if s else 0
            players = d["seasons"].get(f"advent:{season}", {})
            doors = []
            for door in range(1, cat["doors"] + 1):
                who = sorted((n for n, ds in players.items() if door in ds), key=str.lower)
                state = "today" if door == day else "past" if door < day else "locked"
                gift = cat["gifts"].get(str(door), {})
                # no spoilers for the children: what is inside shows once the door's day has passed or it was opened
                visible = admin or state == "past" or bool(who)
                doors.append({"door": door, "state": state, "opened_by": who, "note": gift.get("note"),
                              "gift": gift.get("gift") if visible else None})
            out["holidays"].append({
                "id": "advent", "title": cat["title"], "active": s is not None, "season": season, "day": day,
                "doors": doors,
                "players": sorted(({"name": n, "opened": len(ds)} for n, ds in players.items()),
                                  key=lambda x: (-x["opened"], x["name"].lower())),
                "recent": [{k: o[k] for k in ("at", "player", "door", "gift")}
                           for o in reversed(d["opened"]) if o["holiday"] == "advent" and o["season"] == season
                           ][:RECENT_SHOW],
            })
        if admin:
            out["test_date"] = d["test_date"]
        return out

    def _console_ready(self) -> None:
        if self.data["pack_seen"] is None:
            raise PortalError("Das Feiertags-Pack hat sich noch nicht gemeldet.", 409)
        if self.mc.status_word() != "online":
            raise PortalError("Der Server ist nicht online.", 409)
        if not self.a.console_available():
            raise PortalError("Server-Konsole nicht verfügbar.", 409)

    async def reset(self, holiday: str, door: int, player: str, user: str) -> None:
        """Close a door again for one player (e.g. the gift got lost); they can open it once more."""
        player = player.strip()
        if holiday not in HOLIDAY_DOORS:
            raise PortalError("Unbekannter Feiertag", 400)
        if type(door) is not int or not 1 <= door <= HOLIDAY_DOORS[holiday]:
            raise PortalError("Ungültiges Türchen", 400)
        if not valid_player_name(player):
            raise PortalError("Ungültiger Spielername", 400)
        self._console_ready()
        try:
            await asyncio.to_thread(self.a.holiday_reset_live, holiday, door, player)
        except Exception as e:
            self.audit.write("HOLIDAY_RESET", "FAILED", user, player=player, value=f"{holiday} {door}", error=str(e))
            raise PortalError(f"Befehl fehlgeschlagen: {e}", 500)
        self.audit.write("HOLIDAY_RESET", "SUCCESS", user, player=player, value=f"{holiday} {door}")
