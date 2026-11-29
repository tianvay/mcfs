import asyncio
import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path

from app.adapters.bedrock import commands
from app.adapters.bedrock.logparse import parse_journal_line
from app.services.daily import DailyService
from app.services.minecraft import PortalError


def day(ts, payload):
    return parse_journal_line(f"{ts} mcserver bedrock_server[1]: [2026-12-05 15:00:00:000 WARN] "
                              f"[Scripting] [mcportal-daily] {json.dumps({'v': 1, **payload}, ensure_ascii=False)}")


TASKS = [{"id": "wood", "tier": "easy", "theme": "mining", "theme_text": "Abbauen", "goal": 32, "text": "32 Holzstämme fällen"},
         {"id": "zombies", "tier": "medium", "theme": "fighting", "theme_text": "Kämpfen", "goal": 10, "text": "10 Zombies besiegen"},
         {"id": "creeper", "tier": "hard", "theme": "fighting", "theme_text": "Kämpfen", "goal": 3, "text": "3 Creeper besiegen"},
         {"id": "food3", "tier": "easy", "theme": "food", "theme_text": "Essen", "goal": 3, "text": "3 verschiedene Lebensmittel essen"}]
REWARDS = {"easy": 2, "medium": 3, "hard": 5, "bonus": 5}


def rec(d="2026-12-05", t=(("wood", 5, 0), ("zombies", 0, 0), ("creeper", 0, 0)), sw=0, s=0, b=0, n=0):
    return {"d": d, "t": [{"id": i, "p": p, "ok": ok} for i, p, ok in t], "sw": sw, "s": s, "b": b, "n": n}


BOOT = [
    day(100.0, {"started": True}),
    day(100.1, {"event": "catalog", "tasks": TASKS, "rewards": REWARDS, "tiers": ["easy", "medium", "hard"]}),
    day(100.2, {"event": "state", "date": "2026-12-05", "test_date": False,
                "players": {"Steve": rec(s=2, b=4, n=11), "Alex": rec(d="2026-12-04"), "Bad": {"d": "x", "t": [1]}}}),
]


class FakeMc:
    def __init__(self, status="online"):
        self.line_listeners, self.extras, self.status, self.unit = [], {}, status, None
        self.published = 0

    def publish(self):
        self.published += 1

    def status_word(self):
        return self.status


class FakeAdapter:
    def __init__(self, lines, console=True):
        self.lines, self.console, self.sent = lines, console, []

    def read_log(self, since=None):
        return [l for l in self.lines if since is None or l.ts >= since]

    def console_available(self):
        return self.console

    def daily_reroll_live(self, name):
        self.sent.append(commands.daily_reroll(name))

    def daily_complete_live(self, slot, name):
        self.sent.append(commands.daily_complete(slot, name))


class Audit:
    def __init__(self):
        self.entries = []

    def write(self, action, result, user, **kw):
        self.entries.append((action, result, kw))


class DailyTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def service(self, lines, mc=None, adapter=None):
        mc = mc or FakeMc()
        svc = DailyService(adapter or FakeAdapter(lines), mc, Audit(), self.dir, today=lambda: dt.date(2026, 12, 5))
        if not svc.cursor.ts:
            svc.cursor.state["ts"] = 1.0   # first time: catch up from the start of the fake log
        asyncio.run(svc.startup())
        return svc, mc

    def test_today_tasks_with_text_reward_and_progress(self):
        svc, mc = self.service(BOOT)
        s = svc.summary()
        self.assertTrue(s["installed"])
        self.assertEqual(s["today"], "2026-12-05")
        self.assertEqual([p["name"] for p in s["players"]], ["Steve", "Alex"])   # broken record left out
        steve, alex = s["players"]
        self.assertTrue(steve["today"])
        self.assertEqual(steve["tasks"][0], {"slot": 1, "id": "wood", "text": "32 Holzstämme fällen", "tier": "easy",
                                             "theme": "Abbauen", "goal": 32, "progress": 5, "done": False, "reward": 2})
        self.assertEqual([t["reward"] for t in steve["tasks"]], [2, 3, 5])
        self.assertEqual((steve["streak"], steve["best"], steve["total"]), (2, 4, 11))
        # Alex has not played today: no tasks shown, the totals stay
        self.assertEqual((alex["today"], alex["tasks"], alex["done"]), (False, [], 0))
        self.assertTrue(mc.extras["daily"]()["active"])
        self.assertNotIn("test_date", s)
        self.assertIn("test_date", svc.summary(admin=True))

    def test_progress_done_bonus_and_history(self):
        lines = BOOT + [
            day(101.0, {"event": "progress", "players": {"Steve": rec(t=(("wood", 31, 0), ("zombies", 10, 1), ("creeper", 3, 1)), n=13)}}),
            day(102.0, {"event": "done", "player": "Steve", "date": "2026-12-05", "slot": 1, "id": "wood", "amount": 2,
                        "how": "game"}),
            day(102.1, {"event": "bonus", "player": "Steve", "date": "2026-12-05", "amount": 5, "streak": 3, "best": 4}),
        ]
        svc, _ = self.service(lines)
        steve = svc.summary()["players"][0]
        self.assertEqual(steve["done"], 3)        # the done line marks it before the next progress line
        self.assertEqual(steve["tasks"][0]["progress"], 32)
        self.assertEqual(steve["streak"], 3)
        recent = svc.summary()["recent"]
        self.assertEqual([(r["text"], r["amount"], r["bonus"]) for r in recent],
                         [("alle drei geschafft", 5, True), ("32 Holzstämme fällen", 2, False)])

    def test_no_double_counting_after_a_portal_restart(self):
        lines = BOOT + [day(102.0, {"event": "done", "player": "Steve", "date": "2026-12-05", "slot": 1, "id": "wood",
                                    "amount": 2, "how": "game"})]
        svc, _ = self.service(lines)
        self.assertEqual(len(svc.data["history"]), 1)
        again, _ = self.service(lines)
        self.assertEqual(len(again.data["history"]), 1)

    def test_state_corrects_what_the_portal_missed(self):
        lines = BOOT + [
            day(101.0, {"event": "progress", "players": {"Steve": rec(t=(("wood", 20, 0), ("zombies", 0, 0), ("creeper", 0, 0)))}}),
            day(200.0, {"event": "state", "date": "2026-12-05", "test_date": False,
                        "players": {"Steve": rec(t=(("wood", 32, 1), ("zombies", 4, 0), ("creeper", 0, 0)), n=12)}}),
        ]
        svc, _ = self.service(lines)
        s = svc.summary()
        self.assertEqual([p["name"] for p in s["players"]], ["Steve"])   # Alex is not in the world's list any more
        self.assertEqual(s["players"][0]["tasks"][1]["progress"], 4)

    def test_test_date_of_the_pack_decides_which_day_is_today(self):
        lines = BOOT + [day(300.0, {"event": "state", "date": "2026-12-24", "test_date": True,
                                    "players": {"Steve": rec(d="2026-12-24")}})]
        svc, _ = self.service(lines)
        self.assertEqual(svc.summary()["today"], "2026-12-24")
        self.assertTrue(svc.summary()["players"][0]["today"])

    def test_admin_commands_are_fixed_and_checked(self):
        adapter = FakeAdapter(BOOT)
        svc, _ = self.service(BOOT, adapter=adapter)
        asyncio.run(svc.admin("reroll", "Steve", None, "admin"))
        asyncio.run(svc.admin("complete", "Alex Two", 3, "admin"))
        self.assertEqual(adapter.sent, ["scriptevent mcfs:daily reroll Steve", "scriptevent mcfs:daily complete 3 Alex Two"])
        self.assertEqual([e[:2] for e in svc.audit.entries], [("DAILY_ADMIN", "SUCCESS")] * 2)
        for action, player, slot in [("complete", "Steve", 4), ("complete", "Steve", None), ("reroll", "@a", None),
                                     ("delete", "Steve", 1), ("reroll", "Steve\nop Steve", None)]:
            with self.assertRaises(PortalError, msg=f"{action} {player} {slot}"):
                asyncio.run(svc.admin(action, player, slot, "admin"))
        self.assertEqual(len(adapter.sent), 2)
        with self.assertRaises(ValueError):
            commands.daily_complete(0, "Steve")

    def test_admin_needs_a_running_server_and_the_pack(self):
        svc, mc = self.service(BOOT, mc=FakeMc(status="offline"))
        with self.assertRaises(PortalError):
            asyncio.run(svc.admin("reroll", "Steve", None, "admin"))
        self.dir = self.dir / "fresh"     # a portal that never saw the pack
        self.dir.mkdir()
        empty, _ = self.service([])
        self.assertFalse(empty.summary()["installed"])
        with self.assertRaises(PortalError):
            asyncio.run(empty.admin("reroll", "Steve", None, "admin"))


if __name__ == "__main__":
    unittest.main()
