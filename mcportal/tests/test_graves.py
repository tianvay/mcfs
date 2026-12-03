import asyncio
import json
import tempfile
import unittest
from pathlib import Path

from app.adapters.bedrock import commands
from app.adapters.bedrock.logparse import parse_journal_line
from app.services.graves import GravesService


def grave_line(ts, payload):
    return parse_journal_line(f"{ts} mcserver bedrock_server[1]: [2026-12-03 17:42:00:000 WARN] "
                              f"[Scripting] [mcportal-graves] {json.dumps({'v': 1, **payload}, ensure_ascii=False)}")


OLD = {"id": "-4294967200", "owner": "Steve", "t": 1796000000000, "dim": "minecraft:overworld",
       "x": 40, "y": 63, "z": -22, "state": "taken"}
NEW = {"id": "-4294967201", "owner": "Alex", "t": 1796300000000, "dim": "minecraft:nether",
       "x": -120, "y": 12, "z": 88, "state": "full"}


class FakeMc:
    def __init__(self):
        self.line_listeners, self.extras = [], {}
        self.published = 0

    def publish(self):
        self.published += 1


class FakeAdapter:
    def __init__(self, lines):
        self.lines = lines

    def read_log(self, since=None):
        return [l for l in self.lines if since is None or l.ts >= since]


class GravesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def service(self, lines):
        mc = FakeMc()
        s = GravesService(FakeAdapter(lines), mc, self.dir)
        asyncio.run(s.startup())
        return s, mc

    @staticmethod
    def feed(mc, *lines):
        for l in lines:
            for fn in mc.line_listeners:
                fn(l)

    def test_list_replaces_the_list_newest_first(self):
        s, mc = self.service([])
        self.assertEqual(s.summary(), {"total": 0, "graves": [], "updated": None})
        self.feed(mc, grave_line(100.0, {"event": "list", "graves": [OLD, NEW]}))
        out = s.summary()
        self.assertEqual([g["owner"] for g in out["graves"]], ["Alex", "Steve"])
        self.assertEqual(out["updated"], 100.0)
        self.assertEqual(mc.extras["graves"](), {"updated": 100.0})
        self.assertEqual(mc.published, 1)
        self.feed(mc, grave_line(200.0, {"event": "list", "graves": [NEW]}))
        self.assertEqual(s.summary()["total"], 1, "the sixth death took the oldest stone away")

    def test_other_events_and_broken_entries_change_nothing(self):
        s, mc = self.service([])
        self.feed(mc, grave_line(100.0, {"event": "grave", "player": "Steve", "id": "1", "state": "full"}),
                  grave_line(101.0, {"event": "taken", "player": "Steve", "id": "1"}))
        self.assertEqual(mc.published, 0)
        broken = [{"owner": "Steve"}, {**OLD, "state": "haunted"}, {**OLD, "x": "east"}, "stone", NEW]
        self.feed(mc, grave_line(102.0, {"event": "list", "graves": broken}))
        self.assertEqual(s.summary()["graves"], [NEW])
        self.feed(mc, grave_line(103.0, {"v": 2, "event": "list", "graves": []}))
        self.assertEqual(s.summary()["total"], 1, "a format the portal does not know is ignored")

    def test_nothing_twice_and_nothing_lost_across_a_portal_restart(self):
        first = grave_line(100.0, {"event": "list", "graves": [OLD]})
        s, mc = self.service([])
        self.feed(mc, first)
        missed = grave_line(150.0, {"event": "list", "graves": [OLD, NEW]})   # written while the portal was down
        s2, mc2 = self.service([first, missed])
        self.assertEqual(s2.summary()["total"], 2)
        self.assertEqual(s2.summary()["updated"], 150.0)
        self.feed(mc2, missed)
        self.assertEqual(mc2.published, 1, "the line from the catch-up is not taken a second time")

    def test_game_rule_command_has_fixed_words_only(self):
        self.assertEqual(commands.keep_inventory(True), "gamerule keepinventory true")
        self.assertEqual(commands.keep_inventory(False), "gamerule keepinventory false")


if __name__ == "__main__":
    unittest.main()
