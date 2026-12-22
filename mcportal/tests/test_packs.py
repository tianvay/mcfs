import asyncio
import json
import shutil
import tempfile
import time
import unittest
from pathlib import Path

from app.adapters.bedrock.files import ServerFiles
from app.adapters.bedrock.logparse import LogLine
from app.audit import AuditLog
from app.services.minecraft import PortalError
from app.services.packs import PacksService, custom_items, group_features, group_recipes, recipes

REPO_PACKS = Path(__file__).resolve().parents[1] / "minecraft-pack"
WAYPOINTS = "8c696d43-98da-4c6f-b1d2-1f5d6767d5de"


class Unit:
    def __init__(self, started_at):
        self.active_state = "active"
        self.started_at = started_at


class FakeMc:
    def __init__(self, started_at):
        self.unit = Unit(started_at)
        self.status = "online"
        self.op_lock = asyncio.Lock()
        self.busy = None
        self.line_listeners = []
        self.extras = {}
        self.published = 0

    def status_word(self):
        return self.status

    def publish(self):
        self.published += 1


class Adapter:
    def __init__(self, files, lines=()):
        self.files = files
        self.lines = list(lines)

    def read_log(self, since=None):
        return [l for l in self.lines if since is None or l.ts >= since]

    console = True
    told = None

    def console_available(self):
        return self.console

    def achievement_titles_live(self, on):
        self.told = (self.told or []) + [on]

    keep_inventory = None

    def keep_inventory_live(self, on):
        self.keep_inventory = (self.keep_inventory or []) + [on]


def line(ts, msg):
    return LogLine(ts, "server", f"[2026-11-06 14:59:57:073 INFO] {msg}")


def make_world(root: Path) -> tuple[ServerFiles, dict]:
    """A server folder with the repo's packs in the world, all switched on (like setup.sh --install)."""
    root.mkdir(parents=True, exist_ok=True)
    (root / "server.properties").write_text("level-name=FAF\n", encoding="utf-8")
    world = root / "worlds" / "FAF"
    lists = {"behavior": [], "resource": []}
    packs = {}
    for d in sorted(REPO_PACKS.iterdir()):
        m = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
        kind = "resource" if any(x["type"] == "resources" for x in m["modules"]) else "behavior"
        dst = world / f"{kind}_packs" / d.name
        shutil.copytree(d, dst, ignore=shutil.ignore_patterns("tests", "tools"))
        lists[kind].append({"pack_id": m["header"]["uuid"], "version": m["header"]["version"]})
        packs[d.name] = m["header"]
    for kind, entries in lists.items():
        (world / f"world_{kind}_packs.json").write_text(json.dumps(entries, indent=2), encoding="utf-8")
    return ServerFiles(str(root)), packs


def start_lines(ts, files):
    """What Bedrock logs at a start for the switched-on behavior packs."""
    out = [line(ts, "Version: 1.26.62.1")]
    by_uuid = {p["uuid"]: p for p in files.installed_packs()}
    for i, e in enumerate(files.read_world_packs("behavior")):
        p = by_uuid[e["pack_id"]]
        out.append(line(ts + 1, f"Pack Stack - [{i:02d}] {p['name']} (id: {p['uuid']}, version: "
                                f"{'.'.join(map(str, p['version']))}) @ worlds/FAF/behavior_packs/{p['folder']}"))
    out.append(line(ts + 2, "Server started."))
    return out


class GroupTest(unittest.TestCase):
    def test_features_from_dependencies(self):
        with tempfile.TemporaryDirectory() as d:
            files, _ = make_world(Path(d))
            features = {f["id"]: f for f in group_features(files.installed_packs())}
        self.assertEqual(set(features), {"mcportal_achievements", "mcportal_blueprint", "mcportal_daily", "mcportal_events",
                                         "mcportal_graves", "mcportal_hexenmoor", "mcportal_holidays", "mcportal_nordpol", "mcportal_shop", "mcportal_skybound",
                                         "mcportal_spawntorch", "mcportal_stats", "mcportal_uhrwerk", "mcportal_waypoints",
                                         "mcportal_xmas"},
                         "fourteen switches - every resource pack belongs to its behavior pack")
        self.assertEqual([p["folder"] for p in features["mcportal_xmas"]["packs"]], ["mcportal_xmas", "mcportal_xmas_rp"])
        self.assertEqual(features["mcportal_xmas"]["name"], "Weihnachtsdeko")
        self.assertTrue(features["mcportal_xmas"]["items"], "lights and wreaths go when it is switched off")
        self.assertEqual([p["folder"] for p in features["mcportal_graves"]["packs"]], ["mcportal_graves", "mcportal_graves_rp"])
        self.assertTrue(features["mcportal_graves"]["entities"], "the stones go when the pack is switched off")
        self.assertEqual(features["mcportal_daily"]["name"], "Tagesaufgaben")
        self.assertFalse(features["mcportal_daily"]["items"], "no own items: switching off deletes nothing")
        self.assertEqual([p["folder"] for p in features["mcportal_shop"]["packs"]], ["mcportal_shop", "mcportal_shop_rp"])
        self.assertEqual(features["mcportal_shop"]["name"], "Sterntaler")
        self.assertTrue(features["mcportal_shop"]["items"], "the shop's tools go when it is switched off")
        self.assertEqual([p["folder"] for p in features["mcportal_waypoints"]["packs"]],
                         ["mcportal_waypoints", "mcportal_waypoints_rp"])
        self.assertEqual(features["mcportal_waypoints"]["name"], "Wegpunkte")
        self.assertTrue(features["mcportal_blueprint"]["items"])
        self.assertTrue(features["mcportal_spawntorch"]["items"])
        self.assertFalse(features["mcportal_stats"]["items"])
        self.assertTrue(features["mcportal_events"]["entities"])
        self.assertFalse(features["mcportal_achievements"]["items"] or features["mcportal_achievements"]["entities"])

    def test_recipes_with_pictures(self):
        with tempfile.TemporaryDirectory() as d:
            files, _ = make_world(Path(d))
            packs = files.installed_packs()
            features = {f["id"]: f for f in group_features(packs)}
            wp = features["mcportal_waypoints"]["packs"]
            own = custom_items(wp)
            self.assertEqual(own["mcfs:waypoint"]["name"], "Wegpunkt")
            self.assertTrue(own["mcfs:waypoint"]["png"].is_file(), "picture from the resource pack")
            (r,) = recipes(wp, own)
            self.assertEqual(r["result"]["id"], "mcfs:waypoint")
            self.assertEqual(r["result"]["icon"], "/api/features/icons/mcfs.waypoint.png")
            self.assertEqual([[c["id"] for c in row] for row in r["grid"]], [
                ["minecraft:lantern", "minecraft:stone_brick_wall", "minecraft:lantern"],
                ["minecraft:stone_brick_wall", "minecraft:diamond_block", "minecraft:stone_brick_wall"],
                ["minecraft:lantern", "minecraft:stone_brick_wall", "minecraft:lantern"]])
            self.assertEqual(r["grid"][1][1]["name"], "Block of Diamond", "names like the Spenden tab")
            self.assertEqual(r["grid"][1][1]["icon"], "/api/donate/icons/diamond_block.png")
            bp = features["mcportal_blueprint"]["packs"]
            rs = recipes(bp, custom_items(bp))
            self.assertEqual({x["result"]["id"]: x["result"]["count"] for x in rs},
                             {"mcfs:blueprint": 1, "mcfs:blueprint_copy": 2})
            self.assertEqual(recipes(features["mcportal_stats"]["packs"], {}), [], "no own items, no recipes")

    def test_weihnachtsdeko_recipes_take_turns(self):
        """55 recipes of the fairy lights become 8 cards: a tag ingredient has a picture, the dyes take turns"""
        mp = Path(__file__).resolve().parent.parent / "minecraft-pack"
        packs = [{"kind": "behavior", "path": mp / "mcportal_xmas"}, {"kind": "resource", "path": mp / "mcportal_xmas_rp"}]
        own = custom_items(packs)
        self.assertIn("mcfs:lichterkette", own["mcfs:lichterkette_red"]["tags"])
        rs = recipes(packs, own)
        self.assertEqual(len(rs), 8)
        self.assertEqual(sum(len(r.get("variants", [None])) for r in rs), 55, "no recipe lost")
        dye = next(r for r in rs if r["result"]["id"] == "mcfs:lichterkette_black")
        any_light = dye["grid"][0][0]
        self.assertEqual((any_light["id"], any_light["name"], any_light["icon"]),
                         ("mcfs:lichterkette", "Lichterkette (beliebig)", "/api/features/icons/mcfs.lichterkette.png"))
        self.assertEqual(len(dye["variants"]), 16)
        self.assertEqual({v["cell"] for v in map(lambda v: {**v, "cell": tuple(v["cell"])}, dye["variants"])}, {(0, 1)})
        self.assertEqual(dye["variants"][0]["result"], dye["result"], "the first variant is the card itself")
        self.assertEqual(len({v["result"]["id"] for v in dye["variants"]}), 16)

    def test_group_recipes_needs_three_alike(self):
        def item(i):
            return {"id": i, "name": i, "icon": None, "count": 1, "own": False}

        def rec(a, b, res):
            return {"result": item(res), "grid": [[item(a), item(b)]], "shapeless": True}
        two = [rec("x", "d1", "r1"), rec("x", "d2", "r2")]
        self.assertEqual(group_recipes(two), two, "two are shown as they are")
        three = two + [rec("x", "d3", "r3"), rec("y", "z", "q")]
        out = group_recipes(three)
        self.assertEqual([len(r.get("variants", [])) for r in out], [3, 0])
        same_result = [rec("x", f"d{i}", "r") for i in range(3)]
        self.assertEqual(group_recipes(same_result), same_result, "alternatives for one result stay apart")

    def test_own_blocks_have_their_name_and_picture(self):
        """A recipe that gives a block: named as in the game (de_DE.lang), drawn with the block's texture."""
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            bp, rp = root / "bp", root / "rp"
            (bp / "blocks").mkdir(parents=True)
            (bp / "recipes").mkdir()
            (rp / "texts").mkdir(parents=True)
            (rp / "textures" / "blocks").mkdir(parents=True)
            (bp / "blocks" / "gate.json").write_text(json.dumps({"minecraft:block": {
                "description": {"identifier": "mcfs:gate_stone"},
                "components": {"minecraft:material_instances": {"*": {"texture": "mcfs_gate", "render_method": "opaque"}}}}}))
            (bp / "blocks" / "plain.json").write_text(json.dumps({"minecraft:block": {"description": {"identifier": "mcfs:plain"}}}))
            (bp / "recipes" / "gate.json").write_text(json.dumps({"minecraft:recipe_shapeless": {
                "ingredients": [{"item": "minecraft:stone_bricks"}], "result": {"item": "mcfs:gate_stone", "count": 4}}}))
            (rp / "texts" / "de_DE.lang").write_text("## names\ntile.mcfs:gate_stone.name=Torstein\t# comment\n", encoding="utf-8")
            (rp / "textures" / "terrain_texture.json").write_text(json.dumps({"texture_data": {
                "mcfs_gate": {"textures": "textures/blocks/gate"}, "evil": {"textures": "../../outside"}}}))
            (rp / "textures" / "blocks" / "gate.png").write_bytes(b"png")
            (rp / "blocks.json").write_text(json.dumps({"format_version": "1.21.40", "mcfs:plain": {"sound": "stone"}}))
            packs = [{"kind": "behavior", "path": bp}, {"kind": "resource", "path": rp}]
            own = custom_items(packs)
            self.assertEqual(own["mcfs:gate_stone"]["name"], "Torstein")
            self.assertEqual(own["mcfs:gate_stone"]["png"], (rp / "textures" / "blocks" / "gate.png").resolve())
            self.assertEqual(own["mcfs:plain"], {"name": "mcfs:plain", "png": None, "stack": 64, "menu": False},
                             "no name, no picture - and not in the creative menu, so not to hand out")
            self.assertFalse(own["mcfs:gate_stone"]["menu"], "a block without menu_category is hidden too")
            (r,) = recipes(packs, own)
            self.assertEqual((r["result"]["name"], r["result"]["icon"], r["result"]["count"]),
                             ("Torstein", "/api/features/icons/mcfs.gate_stone.png", 4))

    def test_picture_outside_the_pack_is_ignored(self):
        with tempfile.TemporaryDirectory() as d:
            files, _ = make_world(Path(d))
            rp = files.world_dir() / "resource_packs" / "mcportal_waypoints_rp" / "textures" / "item_texture.json"
            rp.write_text(json.dumps({"texture_data": {"mcfs_waypoint": {"textures": "../../../../../server.properties"}}}))
            wp = {f["id"]: f for f in group_features(files.installed_packs())}["mcportal_waypoints"]["packs"]
            self.assertIsNone(custom_items(wp)["mcfs:waypoint"]["png"])

    def test_resource_pack_without_behavior_pack_is_its_own_feature(self):
        packs = [{"path": Path("rp"), "folder": "rp", "kind": "resource", "uuid": "u1", "version": [1, 0, 0], "name": "Bilder",
                  "description": "", "depends": [], "items": False, "entities": False}]
        self.assertEqual([f["id"] for f in group_features(packs)], ["rp"])


class SwitchTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.files, self.packs = make_world(root / "server")
        self.started = time.time() - 600
        self.mc = FakeMc(self.started)
        self.adapter = Adapter(self.files, start_lines(self.started, self.files))
        self.audit = AuditLog(root / "data" / "audit.jsonl")
        self.svc = PacksService(self.adapter, self.mc, self.audit, root / "data", root / "backups")
        await self.svc.startup()
        self.root = root

    async def asyncTearDown(self):
        self.tmp.cleanup()

    def state(self, feature):
        return {f["id"]: f for f in self.svc.summary()["features"]}[feature]["state"]

    def restart(self):
        ts = time.time()
        self.mc.unit.started_at = ts
        for l in start_lines(ts, self.files):
            self.svc._on_line(l)

    async def test_public_shows_only_running_features_with_recipes(self):
        await self.svc.set_enabled("mcportal_blueprint", False, "admin")
        self.restart()
        pub = {f["id"]: f for f in self.svc.public()["features"]}
        self.assertNotIn("mcportal_blueprint", pub)
        self.assertIn("mcportal_stats", pub)
        self.assertEqual(set(pub["mcportal_spawntorch"]), {"id", "name", "description", "items", "entities", "recipes"},
                         "no versions, states or switches for everyone")
        self.assertEqual(pub["mcportal_spawntorch"]["recipes"][0]["result"]["name"], "Spawnfackel")
        self.assertTrue(self.svc.icon_path("mcfs.spawn_torch").is_file())
        for item in ("bergbrecher", "holzfaeller", "magnet", "erntesichel", "taucherhelm"):   # pictures of the Sterntaler shop
            self.assertTrue(self.svc.icon_path(f"mcfs.{item}").is_file(), item)
        self.assertTrue(self.svc.icon_path("mcfs.blueprint").is_file(), "switched off: the tab Funktionen still shows its recipe")
        for bad in ("mcfs.nope", "../x", "mcfs:waypoint"):
            with self.assertRaises(PortalError, msg=bad):
                self.svc.icon_path(bad)
        json.dumps(self.svc.summary())   # admin view serialises (no paths left in it)

    async def test_all_on_after_install(self):
        s = self.svc.summary()
        self.assertTrue(s["running_known"])
        self.assertFalse(s["restart_needed"])
        self.assertEqual({f["state"] for f in s["features"]}, {"on"})
        self.assertEqual(self.svc.status_extra(), {"off": [], "restart_needed": False})

    async def test_switch_off_removes_both_packs_and_keeps_the_rest(self):
        before_bp = self.files.read_world_packs("behavior")
        await self.svc.set_enabled("mcportal_waypoints", False, "admin")
        bp = self.files.read_world_packs("behavior")
        rp = self.files.read_world_packs("resource")
        self.assertNotIn(WAYPOINTS, [e["pack_id"] for e in bp])
        self.assertNotIn(self.packs["mcportal_waypoints_rp"]["uuid"], [e["pack_id"] for e in rp])
        self.assertEqual(bp, [e for e in before_bp if e["pack_id"] != WAYPOINTS], "order of the others unchanged")
        self.assertTrue((self.files.world_dir() / "behavior_packs" / "mcportal_waypoints").is_dir(),
                        "the pack folder stays in the world")
        self.assertEqual(self.state("mcportal_waypoints"), "pending_off")
        self.assertTrue(self.svc.summary()["restart_needed"])
        self.assertEqual(self.svc.status_extra()["off"], [], "still running until the restart")
        self.restart()
        self.assertEqual(self.state("mcportal_waypoints"), "off")
        self.assertEqual(self.svc.status_extra(), {"off": ["mcportal_waypoints"], "restart_needed": False})
        self.assertFalse(self.svc.active("mcportal_waypoints"))
        entry = self.audit.tail(1)[0]
        self.assertEqual((entry["action"], entry["result"], entry["feature"]), ("PACK_OFF", "SUCCESS", "Wegpunkte"))

    async def test_achievements_off_takes_the_titles_away_at_once(self):
        await self.svc.set_enabled("mcportal_waypoints", False, "admin")
        self.assertIsNone(self.adapter.told, "other features have nothing to tidy up")
        await self.svc.set_enabled("mcportal_achievements", False, "admin")
        self.assertEqual(self.adapter.told, [False], "the running pack is told: plain names now")
        self.assertEqual(self.state("mcportal_achievements"), "pending_off")
        await self.svc.set_enabled("mcportal_achievements", True, "admin")
        self.assertEqual(self.adapter.told, [False, True], "switched on again before the restart: titles back")

    async def test_achievements_off_while_the_server_is_down(self):
        self.adapter.console = False
        await self.svc.set_enabled("mcportal_achievements", False, "admin")
        self.assertIsNone(self.adapter.told, "nobody to tell, and nobody wears a title")
        self.assertEqual(self.audit.tail(1)[0]["result"], "SUCCESS")

    async def test_gravestones_off_takes_keepinventory_back(self):
        await self.svc.set_enabled("mcportal_graves", False, "admin")
        self.assertEqual(self.adapter.keep_inventory, [False], "the game rule goes with the pack, at the click")
        await self.svc.set_enabled("mcportal_graves", True, "admin")
        self.assertEqual(self.adapter.keep_inventory, [False, True], "switched on again before the restart")
        self.restart()
        self.assertEqual(self.adapter.keep_inventory, [False, True], "nothing owed, nothing sent twice")

    async def test_gravestones_off_while_the_server_is_down(self):
        self.adapter.console = False
        await self.svc.set_enabled("mcportal_graves", False, "admin")
        self.assertIsNone(self.adapter.keep_inventory, "no console to send it to")
        again = PacksService(self.adapter, self.svc.mc, self.audit, self.svc.state_file.parent, self.svc.backup_dir.parent)
        self.assertEqual(again.owed, {"mcportal_graves": False}, "remembered across a portal restart")
        self.adapter.console = True
        self.restart()
        self.assertEqual(self.adapter.keep_inventory[0], False, "sent after the next start: the rule is in the world")
        self.assertEqual(self.svc.owed, {})

    async def test_switch_on_again(self):
        await self.svc.set_enabled("mcportal_events", False, "admin")
        self.restart()
        await self.svc.set_enabled("mcportal_events", True, "admin")
        self.assertEqual(self.state("mcportal_events"), "pending_on")
        bp = self.files.read_world_packs("behavior")
        self.assertIn({"pack_id": self.packs["mcportal_events"]["uuid"],
                       "version": self.packs["mcportal_events"]["version"]}, bp)
        self.restart()
        self.assertEqual(self.state("mcportal_events"), "on")
        self.assertTrue(self.svc.active("mcportal_events"))

    async def test_switching_twice_does_not_duplicate(self):
        await self.svc.set_enabled("mcportal_stats", True, "admin")
        await self.svc.set_enabled("mcportal_stats", True, "admin")
        ids = [e["pack_id"] for e in self.files.read_world_packs("behavior")]
        self.assertEqual(ids.count(self.packs["mcportal_stats"]["uuid"]), 1)

    async def test_vanilla_with_statistics_and_achievements(self):
        for f in ("mcportal_waypoints", "mcportal_events", "mcportal_spawntorch", "mcportal_blueprint", "mcportal_shop", "mcportal_skybound",
                  "mcportal_holidays", "mcportal_daily", "mcportal_graves", "mcportal_uhrwerk", "mcportal_xmas", "mcportal_nordpol", "mcportal_hexenmoor"):
            await self.svc.set_enabled(f, False, "admin")
        self.restart()
        self.assertEqual(self.files.read_world_packs("resource"), [], "no resource packs = no extra items/looks")
        self.assertEqual({e["pack_id"] for e in self.files.read_world_packs("behavior")},
                         {self.packs["mcportal_stats"]["uuid"], self.packs["mcportal_achievements"]["uuid"]})
        self.assertFalse(self.svc.summary()["restart_needed"])

    async def test_failed_start_is_reported(self):
        # switched on before the last start, but the server did not load it
        self.svc.changed["mcportal_blueprint"] = self.started - 60
        self.svc.stack.discard(self.packs["mcportal_blueprint"]["uuid"])
        self.assertEqual(self.state("mcportal_blueprint"), "failed")
        self.assertIn("mcportal_blueprint", self.svc.status_extra()["off"])

    async def test_unknown_while_offline(self):
        await self.svc.set_enabled("mcportal_stats", False, "admin")
        self.mc.status = "offline"
        s = self.svc.summary()
        self.assertFalse(s["running_known"])
        self.assertEqual(self.state("mcportal_stats"), "off")
        self.assertFalse(s["restart_needed"])

    async def test_backup_before_every_change(self):
        await self.svc.set_enabled("mcportal_stats", False, "admin")
        backups = sorted((self.root / "backups" / "packs").iterdir())
        self.assertEqual(len(backups), 1)
        saved = json.loads((backups[0] / "world_behavior_packs.json").read_text(encoding="utf-8"))
        self.assertIn(self.packs["mcportal_stats"]["uuid"], [e["pack_id"] for e in saved])

    async def test_refused(self):
        with self.assertRaises(PortalError) as e:
            await self.svc.set_enabled("nope", False, "admin")
        self.assertEqual(e.exception.status, 404)
        with self.assertRaises(PortalError):
            await self.svc.set_enabled("../etc", False, "admin")
        async with self.mc.op_lock:
            self.mc.busy = "update"
            with self.assertRaises(PortalError) as e:
                await self.svc.set_enabled("mcportal_stats", False, "admin")
            self.assertEqual(e.exception.status, 409)

    async def test_write_error_restores_backup(self):
        before = self.files.read_world_packs("behavior")
        original = self.files.write_world_packs
        calls = []

        def flaky(kind, entries):
            calls.append(kind)
            if kind == "resource" and len(calls) == 2:
                raise OSError("Platte voll")
            original(kind, entries)

        self.files.write_world_packs = flaky
        with self.assertRaises(PortalError):
            await self.svc.set_enabled("mcportal_waypoints", False, "admin")
        self.assertEqual(self.files.read_world_packs("behavior"), before, "first file put back")
        self.assertEqual(self.audit.tail(1)[0]["result"], "FAILED")



class VibrantVisualsTest(unittest.TestCase):
    """M30: one resource pack without the mark locks Vibrant Visuals for the whole world."""

    def test_every_resource_pack_is_marked_pbr(self):
        seen = 0
        for path in sorted(REPO_PACKS.glob("*/manifest.json")):
            m = json.loads(path.read_text(encoding="utf-8"))
            if not any(x.get("type") == "resources" for x in m["modules"]):
                continue
            seen += 1
            self.assertIn("pbr", m.get("capabilities", []), path.parent.name)
            self.assertGreaterEqual(m["header"]["min_engine_version"], [1, 21, 120], path.parent.name)
        self.assertGreaterEqual(seen, 8)


if __name__ == "__main__":
    unittest.main()
