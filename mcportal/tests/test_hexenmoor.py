"""The Hexenmoor's button in the portal: only three fixed console commands can come out of it. And the brews: every
step of the chain at the brewing stand has its recipe, and the chain has no gap."""
import json
import unittest
from pathlib import Path

from app.adapters.bedrock import commands

PACK = Path(__file__).resolve().parents[1] / "minecraft-pack" / "mcportal_hexenmoor"


class HexenmoorResetTest(unittest.TestCase):
    def test_the_resets(self):
        self.assertEqual(commands.hexenmoor_reset("story"), "scriptevent mcfs:hexenmoor reset story")
        self.assertEqual(commands.hexenmoor_reset("world"), "scriptevent mcfs:hexenmoor reset world")
        self.assertEqual(commands.hexenmoor_reset("all"), "scriptevent mcfs:hexenmoor reset all")

    def test_nothing_else(self):
        for bad in ("", "ALL", "all\nstop", "story all", "rebuild", None):
            with self.assertRaises(ValueError, msg=repr(bad)):
                commands.hexenmoor_reset(bad)


class HexenmoorFoesTest(unittest.TestCase):
    def test_on_and_off(self):
        self.assertEqual(commands.hexenmoor_foes(True), "scriptevent mcfs:hexenmoor foes on")
        self.assertEqual(commands.hexenmoor_foes(False), "scriptevent mcfs:hexenmoor foes off")

    def test_nothing_else(self):
        for bad in ("on", "off\nstop", 1, None):
            with self.assertRaises(ValueError, msg=repr(bad)):
                commands.hexenmoor_foes(bad)


class HexenmoorCreaturesTest(unittest.TestCase):
    """Every creature the scripts name exists in both packs, and nothing of it spawns by itself."""

    def test_every_creature_has_behavior_look_and_name(self):
        rp = PACK.parent / "mcportal_hexenmoor_rp"
        scripts = "".join(f.read_text(encoding="utf-8") for f in (PACK / "scripts").glob("*.js"))
        names = (rp / "texts" / "de_DE.lang").read_text(encoding="utf-8")
        import re
        ids = sorted(set(re.findall(r'"mcfs:([a-z_0-9]+)"', scripts)) - {"hexenmoor"})
        creatures = [i for i in ids if (PACK / "entities" / f"mcfs_{i}.json").is_file()]
        self.assertGreaterEqual(len(creatures), 23)
        for i in creatures:
            self.assertTrue((rp / "entity" / f"mcfs_{i}.entity.json").is_file(), i)
            self.assertIn(f"entity.mcfs:{i}.name=", names, i)
        self.assertFalse((PACK / "spawn_rules").exists(), "the script settles the moor; spawn rules know no limit")


class BrewChainTest(unittest.TestCase):
    def test_the_chain_leads_from_the_awkward_potion_to_the_flight_potion(self):
        mixes = [json.loads(f.read_text(encoding="utf-8"))["minecraft:recipe_brewing_mix"] for f in sorted((PACK / "recipes").glob("brew_*.json"))]
        by_input = {m["input"]: m for m in mixes}
        self.assertEqual(len(by_input), len(mixes), "two recipes start from the same brew")
        at, reagents = "minecraft:potion_type:awkward", []
        while at in by_input:
            reagents.append(by_input[at]["reagent"])
            at = by_input[at]["output"]
        self.assertEqual(at, "mcfs:hexenflug_trank")
        self.assertEqual(reagents, ["minecraft:brown_mushroom", "minecraft:sweet_berries", "minecraft:cocoa_beans",
                                    "minecraft:glow_berries", "minecraft:glowstone_dust", "minecraft:end_rod"])
        for m in mixes:
            self.assertTrue((PACK / "items" / (m["output"].split(":")[1] + ".json")).is_file(), m["output"])


if __name__ == "__main__":
    unittest.main()
