"""Tagesaufgaben (M24): three small tasks per player and day, pack minecraft-pack/mcportal_daily.

The pack decides everything in the world (which tasks, progress, rewards); the portal mirrors it from the log:
  [mcportal-daily] {"v":1,"started":true}                                                          every start
  [mcportal-daily] {"v":1,"event":"catalog","tasks":[{id,tier,theme,theme_text,goal,text,needs?}],"rewards":{..}}
  [mcportal-daily] {"v":1,"event":"state","date":..,"test_date":..,"players":{name:{d,t:[{id,p,ok}],sw,s,b,n}}}
                                                                              every start, new day, on request
  [mcportal-daily] {"v":1,"event":"progress","players":{name:{...as in state}}}       every 20 s if something moved
  [mcportal-daily] {"v":1,"event":"done","player":..,"date":..,"slot":1-3,"id":..,"amount":..,"how":"game"|"admin"}
  [mcportal-daily] {"v":1,"event":"bonus","player":..,"date":..,"amount":..,"streak":..,"best":..}
  [mcportal-daily] {"v":1,"event":"swap"|"reroll",...}
The portal sends only fixed console commands: "state", "reroll <name>", "complete <1-3> <name>" (admin).
Stored in /var/lib/mcportal/daily.json; the history of done tasks is kept for later (e.g. a weekly paper).
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from pathlib import Path

from ..adapters.base import MinecraftAdapter
from ..adapters.bedrock.commands import DAILY_SLOTS, valid_player_name
from ..adapters.bedrock.logparse import LogLine, parse_daily
from ..audit import AuditLog
from .holidays import berlin_today
from .logcursor import LogCursor
from .minecraft import MinecraftService, PortalError

log = logging.getLogger("mcportal.daily")

HISTORY_KEEP = 2000
RECENT_SHOW = 12
TIERS = ("easy", "medium", "hard")


def _int(v, low: int = 0) -> int:
    return v if type(v) is int and v >= low else low


def clean_player(v) -> dict | None:
    """a player's record from a state/progress line, or None if it makes no sense"""
    if not isinstance(v, dict) or not isinstance(v.get("d"), str) or not isinstance(v.get("t"), list) \
            or len(v["t"]) != DAILY_SLOTS:
        return None
    tasks = []
    for s in v["t"]:
        if not isinstance(s, dict) or not isinstance(s.get("id"), str):
            return None
        tasks.append({"id": s["id"], "p": _int(s.get("p")), "ok": 1 if s.get("ok") else 0})
    return {"d": v["d"][:10], "t": tasks, "sw": 1 if v.get("sw") else 0,
            "s": _int(v.get("s")), "b": _int(v.get("b")), "n": _int(v.get("n"))}


class DailyService:
    def __init__(self, adapter: MinecraftAdapter, mc: MinecraftService, audit: AuditLog, data_dir: Path,
                 today=berlin_today):
        self.a = adapter
        self.mc = mc
        self.audit = audit
        self.today = today
        self.file = data_dir / "daily.json"
        self.data = self._load()
        self.cursor = LogCursor(self.data["cursor"])
        self._ready = False
        self._buffer: list[LogLine] = []
        mc.line_listeners.append(self._on_live_line)
        mc.extras["daily"] = lambda: {"updated": self.data.get("updated"), "active": self.data["pack_seen"] is not None}

    def _load(self) -> dict:
        try:
            data = json.loads(self.file.read_text(encoding="utf-8"))
            if data.get("version") == 1:
                return data
        except (OSError, ValueError):
            pass
        return {"version": 1, "pack_seen": None, "tasks": {}, "rewards": {}, "players": {}, "history": [],
                "date": None, "test_date": False, "updated": None, "cursor": {}}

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
                log.exception("daily catch-up failed")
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
            payload = parse_daily(line)
            if payload is None or not self.cursor.first_time(line):
                continue
            changed = self._add(payload, line.ts) or changed
        if changed:
            try:
                self._save()
            except OSError:
                log.exception("cannot write %s", self.file)
            self.mc.publish()

    def _add(self, p: dict, ts: float) -> bool:
        d = self.data
        event = p.get("event")
        if p.get("started"):
            d["pack_seen"] = ts
        elif event == "catalog" and isinstance(p.get("tasks"), list):
            d["tasks"] = {t["id"]: {"text": str(t.get("text", t["id"])), "tier": str(t.get("tier", "")),
                                    "theme": str(t.get("theme_text", t.get("theme", ""))), "goal": _int(t.get("goal"), 1)}
                          for t in p["tasks"] if isinstance(t, dict) and isinstance(t.get("id"), str)}
            if isinstance(p.get("rewards"), dict):
                d["rewards"] = {str(k): v for k, v in p["rewards"].items() if type(v) is int}
        elif event in ("state", "progress") and isinstance(p.get("players"), dict):
            players = {str(n): rec for n, v in p["players"].items() if (rec := clean_player(v))}
            if event == "state":
                # the world is right: whatever the portal missed is corrected here
                d["players"] = players
                if isinstance(p.get("date"), str):
                    d["date"] = p["date"][:10]
                d["test_date"] = bool(p.get("test_date"))
            else:
                d["players"].update(players)
        elif event in ("done", "bonus") and isinstance(p.get("player"), str) and isinstance(p.get("date"), str):
            entry = {"at": ts, "kind": event, "player": p["player"], "date": p["date"][:10],
                     "amount": _int(p.get("amount"))}
            if event == "done":
                slot = p.get("slot")
                if type(slot) is not int or not 1 <= slot <= DAILY_SLOTS:
                    return False
                entry.update(slot=slot, id=str(p.get("id", "")), how=str(p.get("how", "game")))
                rec = d["players"].get(p["player"])
                if rec and rec["d"] == entry["date"] and rec["t"][slot - 1]["id"] == entry["id"]:
                    task = d["tasks"].get(entry["id"])
                    rec["t"][slot - 1].update(ok=1, p=task["goal"] if task else rec["t"][slot - 1]["p"])
            else:
                entry["streak"] = _int(p.get("streak"))
                rec = d["players"].get(p["player"])
                if rec and rec["d"] == entry["date"]:
                    rec["s"] = entry["streak"]
                    rec["b"] = max(rec["b"], _int(p.get("best")))
            d["history"].append(entry)
            d["history"] = d["history"][-HISTORY_KEEP:]
        elif event in ("swap", "reroll"):
            pass  # the next progress/state line carries the new tasks
        else:
            return False
        d["updated"] = ts
        return True

    # ---------- api ----------

    def day(self) -> str:
        """the pack's day: German time, or the test date the pack runs with"""
        if self.data["test_date"] and self.data["date"]:
            return self.data["date"]
        return self.today().isoformat()

    def _task(self, slot: int, s: dict) -> dict:
        t = self.data["tasks"].get(s["id"], {})
        goal = t.get("goal", max(s["p"], 1))
        tier = TIERS[slot]
        return {"slot": slot + 1, "id": s["id"], "text": t.get("text", s["id"]), "tier": tier,
                "theme": t.get("theme", ""), "goal": goal, "progress": min(s["p"], goal), "done": bool(s["ok"]),
                "reward": self.data["rewards"].get(tier)}

    def summary(self, admin: bool = False) -> dict:
        d = self.data
        day = self.day()
        players = []
        for name, rec in d["players"].items():
            today = rec["d"] == day
            players.append({
                "name": name, "today": today,
                "tasks": [self._task(i, s) for i, s in enumerate(rec["t"])] if today else [],
                "done": sum(s["ok"] for s in rec["t"]) if today else 0,
                "swapped": bool(rec["sw"]) if today else False,
                "streak": rec["s"], "best": rec["b"], "total": rec["n"],
            })
        players.sort(key=lambda p: (not p["today"], -p["done"], p["name"].lower()))
        recent = []
        for h in reversed(d["history"]):
            if len(recent) >= RECENT_SHOW:
                break
            text = "alle drei geschafft" if h["kind"] == "bonus" else d["tasks"].get(h.get("id"), {}).get("text", h.get("id"))
            recent.append({"at": h["at"], "player": h["player"], "text": text, "amount": h["amount"],
                           "bonus": h["kind"] == "bonus", "streak": h.get("streak")})
        out = {"installed": d["pack_seen"] is not None, "today": day, "rewards": d["rewards"],
               "players": players, "recent": recent}
        if admin:
            out["test_date"] = d["test_date"]
        return out

    def _console_ready(self) -> None:
        if self.data["pack_seen"] is None:
            raise PortalError("Das Tagesaufgaben-Pack hat sich noch nicht gemeldet.", 409)
        if self.mc.status_word() != "online":
            raise PortalError("Der Server ist nicht online.", 409)
        if not self.a.console_available():
            raise PortalError("Server-Konsole nicht verfügbar.", 409)

    async def admin(self, action: str, player: str, slot: int | None, user: str) -> None:
        """reroll: new tasks for today (only those not done) · complete: mark task 1-3 done, with its Sterntaler"""
        player = (player or "").strip()
        if not valid_player_name(player):
            raise PortalError("Ungültiger Spielername", 400)
        if action == "reroll":
            value = "reroll"
            call = lambda: self.a.daily_reroll_live(player)  # noqa: E731
        elif action == "complete":
            if type(slot) is not int or not 1 <= slot <= DAILY_SLOTS:
                raise PortalError("Ungültige Aufgabe (1–3)", 400)
            value = f"complete {slot}"
            call = lambda: self.a.daily_complete_live(slot, player)  # noqa: E731
        else:
            raise PortalError("Unbekannte Aktion", 400)
        self._console_ready()
        try:
            await asyncio.to_thread(call)
        except Exception as e:
            self.audit.write("DAILY_ADMIN", "FAILED", user, player=player, value=value, error=str(e))
            raise PortalError(f"Befehl fehlgeschlagen: {e}", 500)
        self.audit.write("DAILY_ADMIN", "SUCCESS", user, player=player, value=value)
