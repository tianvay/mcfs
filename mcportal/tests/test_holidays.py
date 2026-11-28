import asyncio
import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path

from app.adapters.bedrock import commands
from app.adapters.bedrock.logparse import parse_journal_line
from app.services.holidays import HolidaysService, advent_season, last_season
from app.services.minecraft import PortalError


def hol(ts, payload):
    return parse_journal_line(f"{ts} mcserver bedrock_server[1]: [2026-12-05 15:00:00:000 WARN] "
                              f"[Scripting] [mcportal-holidays] {json.dumps({'v': 1, **payload}, ensure_ascii=False)}")


GIFTS = [{"door": d, "gift": f"Geschenk {d}", "note": "Nikolaus" if d == 6 else None} for d in range(1, 25)]
BOOT = [
    hol(100.0, {"started": True}),
    hol(100.1, {"event": "catalog", "holiday": "advent", "title": "Adventskalender", "doors": 24, "gifts": GIFTS}),
    hol(100.2, {"event": "state", "holiday": "advent", "season": 2026, "date": "2026-12-05", "test_date": False,
                "players": {"Steve": [1, 2, 4], "Alex": [1]}}),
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

    def holiday_reset_live(self, holiday, door, name):
        self.sent.append(commands.holiday_reset(holiday, door, name))


class Audit:
    def __init__(self):
        self.entries = []

    def write(self, action, result, user, **kw):
        self.entries.append((action, result, kw))


class SeasonTest(unittest.TestCase):
    def test_season_like_the_pack(self):
        self.assertIsNone(advent_season(dt.date(2026, 11, 30)))
        self.assertEqual(advent_season(dt.date(2026, 12, 1)), (2026, 1))
        self.assertEqual(advent_season(dt.date(2026, 12, 26)), (2026, 26))
        self.assertEqual(advent_season(dt.date(2027, 1, 6)), (2026, 32))
        self.assertIsNone(advent_season(dt.date(2027, 1, 7)))
        self.assertEqual(last_season(dt.date(2027, 5, 1)), 2026)


class HolidaysTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.day = dt.date(2026, 12, 5)

    def tearDown(self):
        self.tmp.cleanup()

    def make(self, lines, status="online", console=True, data_dir=None):
        self.mc, self.a, self.audit = FakeMc(status), FakeAdapter(lines, console), Audit()
        svc = HolidaysService(self.a, self.mc, self.audit, data_dir or self.dir, today=lambda: self.day)
        if not svc.cursor.ts:
            svc.cursor.state["ts"] = 1.0   # first time: catch up from the start of the fake log
        asyncio.run(svc.startup())
        return svc

    def advent(self, svc, admin=False):
        return svc.summary(admin)["holidays"][0]

    def test_doors_with_who_opened_them_and_no_spoilers(self):
        svc = self.make(BOOT)
        adv = self.advent(svc)
        self.assertTrue(adv["active"])
        self.assertEqual((adv["season"], adv["day"]), (2026, 5))
        d = {x["door"]: x for x in adv["doors"]}
        self.assertEqual(d[1]["opened_by"], ["Alex", "Steve"])
        self.assertEqual(d[5]["state"], "today")
        self.assertEqual(d[3]["state"], "past")
        self.assertEqual(d[3]["gift"], "Geschenk 3")          # its day has passed
        self.assertIsNone(d[5]["gift"])                       # today, nobody opened it yet: still a surprise
        self.assertIsNone(d[6]["gift"])                       # locked
        self.assertEqual(d[6]["note"], "Nikolaus")
        self.assertEqual(self.advent(svc, admin=True)["doors"][5]["gift"], "Geschenk 6")   # the admin sees all
        self.assertEqual(adv["players"], [{"name": "Steve", "opened": 3}, {"name": "Alex", "opened": 1}])
        self.assertEqual(svc.active_ids(), ["advent"])
        self.assertEqual(self.mc.extras["holidays"]()["active"], ["advent"])

    def test_opened_and_reset_live_and_no_double_counting_after_restart(self):
        lines = BOOT + [
            hol(200.0, {"event": "opened", "holiday": "advent", "season": 2026, "player": "Alex", "door": 5,
                        "gift": "Geschenk 5"}),
            hol(201.0, {"event": "reset", "holiday": "advent", "season": 2026, "player": "Steve", "door": 2}),
        ]
        svc = self.make(lines)
        adv = self.advent(svc)
        d = {x["door"]: x for x in adv["doors"]}
        self.assertEqual(d[5]["opened_by"], ["Alex"])
        self.assertEqual(d[5]["gift"], "Geschenk 5")          # opened by somebody: no surprise any more
        self.assertEqual(d[2]["opened_by"], [])
        self.assertEqual(adv["recent"][0]["player"], "Alex")
        # portal restart: the same lines again from the journal
        svc2 = self.make(lines)
        self.assertEqual(len(svc2.data["opened"]), 1)
        self.assertEqual(self.advent(svc2)["recent"], adv["recent"])

    def test_state_line_corrects_what_the_portal_missed(self):
        lines = BOOT + [hol(300.0, {"event": "state", "holiday": "advent", "season": 2026, "date": "2026-12-05",
                                    "test_date": True, "players": {"Sunny": [1, 2, 3, 99, "x"]}})]
        svc = self.make(lines)
        self.assertEqual(svc.data["seasons"]["advent:2026"], {"Sunny": [1, 2, 3]})
        self.assertTrue(svc.summary(admin=True)["test_date"])
        self.assertNotIn("test_date", svc.summary(admin=False))

    def test_outside_the_season_no_tile(self):
        self.day = dt.date(2027, 2, 1)
        svc = self.make(BOOT)
        self.assertEqual(svc.active_ids(), [])
        adv = self.advent(svc)
        self.assertFalse(adv["active"])
        self.assertEqual(adv["season"], 2026)                 # last December is still shown
        self.assertTrue(all(d["state"] == "locked" for d in adv["doors"]))

    def test_without_pack_nothing(self):
        svc = self.make([])
        self.assertEqual(svc.summary(), {"installed": False, "today": "2026-12-05", "holidays": []})
        self.assertEqual(svc.active_ids(), [])

    def test_reset_sends_one_fixed_command(self):
        svc = self.make(BOOT)
        asyncio.run(svc.reset("advent", 5, " Sunny Day ", "admin"))
        self.assertEqual(self.a.sent, ['scriptevent mcfs:holiday reset advent 5 Sunny Day'])
        self.assertEqual(self.audit.entries[0][:2], ("HOLIDAY_RESET", "SUCCESS"))
        for holiday, door, name in [("easter", 1, "Steve"), ("advent", 25, "Steve"), ("advent", 0, "Steve"),
                                    ("advent", 1, "@a"), ("advent", 1, "x\nstop")]:
            with self.assertRaises(PortalError):
                asyncio.run(svc.reset(holiday, door, name, "admin"))
        self.assertEqual(len(self.a.sent), 1)

    def test_reset_needs_the_server(self):
        svc = self.make(BOOT, status="offline")
        with self.assertRaises(PortalError):
            asyncio.run(svc.reset("advent", 5, "Steve", "admin"))
        fresh = self.dir / "fresh"
        fresh.mkdir()
        svc = self.make([], status="online", data_dir=fresh)
        with self.assertRaises(PortalError):      # pack never seen
            asyncio.run(svc.reset("advent", 5, "Steve", "admin"))

    def test_commands(self):
        self.assertEqual(commands.holiday_state(), "scriptevent mcfs:holiday state")
        with self.assertRaises(ValueError):
            commands.holiday_reset("advent", True, "Steve")
        with self.assertRaises(ValueError):
            commands.holiday_reset("advent", 3, "Steve; stop")


if __name__ == "__main__":
    unittest.main()
