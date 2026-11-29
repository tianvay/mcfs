import asyncio
import json
import tempfile
import unittest
from pathlib import Path

from app.adapters.bedrock.logparse import parse_journal_line, parse_stats
from app.services.stats import StatsService

# real format of the pack's output in the journal (seen on the test server)
STARTED = '100.0 mcserver bedrock_server[1]: [2026-10-25 21:11:44:572 WARN] [Scripting] [mcportal-stats] {"v":1,"started":true}'


def stats_line(ts, players):
    return parse_journal_line(f"{ts} mcserver bedrock_server[1]: [2026-10-25 21:12:00:000 WARN] "
                              f"[Scripting] [mcportal-stats] {json.dumps({'v': 1, 'players': players})}")


class FakeMc:
    def __init__(self):
        self.line_listeners, self.extras = [], {}

    def publish(self):
        pass


class FakeAdapter:
    def __init__(self, lines):
        self.lines = lines

    def read_log(self, since=None):
        return [l for l in self.lines if since is None or l.ts >= since]


class StatsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def service(self, lines):
        mc = FakeMc()
        s = StatsService(FakeAdapter(lines), mc, self.dir)
        asyncio.run(s.startup())
        return s, mc

    def test_parse(self):
        self.assertEqual(parse_stats(parse_journal_line(STARTED)), {"v": 1, "started": True})
        self.assertIsNone(parse_stats(parse_journal_line("1.0 h bedrock_server[1]: [x INFO] Player connected: a, xuid: 1")))
        self.assertIsNone(parse_stats(parse_journal_line("1.0 h bedrock_server[1]: [2026-10-25 21:12:00:000 WARN] [Scripting] [mcportal-stats] {kaputt")))

    def test_sums_and_no_double_counting_across_restart(self):
        l1 = stats_line(101.0, {"Steve": {"placed": {"minecraft:stone": 3}, "broken": {"minecraft:dirt": 2}}})
        l2 = stats_line(121.0, {"Steve": {"placed": {"minecraft:stone": 2}, "broken": {}},
                                "Alex": {"placed": {}, "broken": {"minecraft:dirt": 5}}})
        s, mc = self.service([])
        for l in (parse_journal_line(STARTED), l1, l2):
            for fn in mc.line_listeners:
                fn(l)
        self.assertEqual(s.summary()["players"][0]["name"], "Steve")
        t = {p["name"]: p for p in s.summary()["players"]}
        self.assertEqual((t["Steve"]["placed"], t["Steve"]["broken"]), (5, 2))
        self.assertEqual(t["Alex"]["broken"], 5)

        # portal restart: catch-up reads the same lines again plus one new one -> only the new one counts
        l3 = stats_line(141.0, {"Steve": {"placed": {"minecraft:glass": 1}, "broken": {}}})
        s2, mc2 = self.service([parse_journal_line(STARTED), l1, l2, l3])
        for fn in mc2.line_listeners:
            fn(l3)  # also arrives live - must not count twice
        t = {p["name"]: p for p in s2.summary()["players"]}
        self.assertEqual(t["Steve"]["placed"], 6)
        self.assertEqual(tuple(t["Steve"]["top_placed"][0]), ("minecraft:stone", 5))

    def test_pack_v2_all_counters_and_upgrade_from_v1(self):
        import time as _t
        s, mc = self.service([])
        feed = lambda l: [fn(l) for fn in mc.line_listeners]
        # data written by pack 1.0 (blocks only) ...
        feed(stats_line(100.0, {"Steve": {"placed": {"minecraft:oak_sapling": 2}, "broken": {}}}))
        # ... then pack 2.0 lines
        now = _t.time()
        v2 = parse_journal_line(
            f"{now} mcserver bedrock_server[1]: [2026-10-26 10:00:00:000 WARN] [Scripting] [mcportal-stats] "
            + json.dumps({"v": 2, "players": {"Steve": {
                "placed": {"minecraft:birch_sapling": 1, "minecraft:stone": 5},
                "broken": {"minecraft:deepslate_diamond_ore": 2, "minecraft:diamond_ore": 1},
                "deaths": {"minecraft:creeper": 1, "cause:lava": 2},
                "kills": {"minecraft:zombie": 3, "minecraft:skeleton": 1},
                "food": {"minecraft:bread": 4, "minecraft:apple": 1},
                "bred": {"minecraft:cow": 2},
                "dist": {"walk": 120, "boat": 80},
                "xp": 37, "time": 20}}}))
        feed(v2)
        p = s.summary()["players"][0]
        self.assertEqual((p["deaths"], p["kills"], p["diamonds"], p["food"], p["bred"]), (3, 4, 3, 5, 2))
        self.assertEqual((p["xp"], p["dist"], p["saplings"]), (37, 200, 3))
        self.assertEqual(tuple(p["food_by"][0]), ("minecraft:bread", 4))
        self.assertEqual(dict(map(tuple, p["saplings_by"])), {"minecraft:oak_sapling": 2, "minecraft:birch_sapling": 1})
        self.assertEqual((p["time_total"], p["time_today"]), (20, 20))

    def test_rejects_garbage_values(self):
        s, mc = self.service([])
        bad = stats_line(300.0, {"x": {"placed": {"minecraft:stone": -5, "minecraft:dirt": True}, "broken": {}}})
        for fn in mc.line_listeners:
            fn(bad)
        self.assertEqual(s.summary()["players"][0]["placed"], 0)

    def test_same_timestamp_different_lines(self):
        a = stats_line(200.0, {"a": {"placed": {"minecraft:stone": 1}, "broken": {}}})
        b = stats_line(200.0, {"b": {"placed": {"minecraft:stone": 1}, "broken": {}}})
        s, mc = self.service([])
        for l in (a, b, a):
            for fn in mc.line_listeners:
                fn(l)
        self.assertEqual(sorted(p["name"] for p in s.summary()["players"]), ["a", "b"])
        self.assertEqual(sum(p["placed"] for p in s.summary()["players"]), 2)

    def test_sky_for_the_header(self):
        def line(ts, payload):
            return parse_journal_line(f"{ts} mcserver bedrock_server[1]: [2026-10-25 21:12:00:000 WARN] "
                                      f"[Scripting] [mcportal-stats] {json.dumps({'v': 2, **payload})}")
        s, mc = self.service([])
        self.assertIsNone(mc.extras["sky"](), "pack older than 2.1.0: nothing")
        for l in (line(400.0, {"players": {"a": {"time": 20}}, "sky": {"t": 13500, "m": 0}}),
                  line(410.0, {"sky": {"t": 99999, "m": 0}}),          # garbage: ignored
                  line(420.0, {"sky": {"t": 1000, "m": 9}})):          # garbage: ignored
            for fn in mc.line_listeners:
                fn(l)
        self.assertEqual(mc.extras["sky"](), {"t": 13500, "m": 0, "stop": False, "at": 400.0})
        for fn in mc.line_listeners:
            fn(line(430.0, {"sky": {"t": 0, "m": 1, "stop": True}}))   # only sky (somebody slept): counts nothing
        self.assertEqual(mc.extras["sky"](), {"t": 0, "m": 1, "stop": True, "at": 430.0})
        self.assertEqual(s.summary()["players"][0]["time_total"], 20)
        # next server start with a pack without sky (e.g. rolled back to 2.0.1): the old time goes
        for fn in mc.line_listeners:
            fn(line(500.0, {"started": True}))
        self.assertIsNone(mc.extras["sky"]())
        # 2.1.1: startup line, then the sky in a line of its own
        for l in (line(600.0, {"started": True}), line(600.1, {"sky": {"t": 6000, "m": 2}})):
            for fn in mc.line_listeners:
                fn(l)
        self.assertEqual(mc.extras["sky"](), {"t": 6000, "m": 2, "stop": False, "at": 600.1})


if __name__ == "__main__":
    unittest.main()
