"""Own models must not flicker: no two faces in one plane (z-fighting), see tools/check_zfight.py and docs/31."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

TOOL = Path(__file__).resolve().parent.parent / "tools" / "check_zfight.py"
spec = importlib.util.spec_from_file_location("check_zfight", TOOL)
cz = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cz)


def geo(cubes, name="geometry.t"):
    return {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": name, "texture_width": 16, "texture_height": 16},
        "bones": [{"name": "b", "pivot": [0, 0, 0], "cubes": cubes}]}]}


def errors_of(data, kind):
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / kind / "t.geo.json"
        p.parent.mkdir()
        p.write_text(json.dumps(data), encoding="utf-8")
        return [e for _n, errs, _notes, _s in cz.check_file(p) for e in errs]


class ZFightTest(unittest.TestCase):
    def test_all_own_models_are_clean(self):
        models = cz.all_models()
        self.assertGreater(len(models), 30)
        bad = {str(f.relative_to(cz.PACKS)): errs for f in models for _n, errs, _no, _s in cz.check_file(f) if errs}
        self.assertEqual(bad, {}, "z-fighting - python -I tools/check_zfight.py shows where")

    def test_finds_the_fairy_light_of_1_0_0(self):
        # wire plane 0.05 px in front of the wall, a bulb with its back on the plane
        plane = {"origin": [-8, 0, -7.95], "size": [16, 16, 0], "uv": {"south": {"uv": [0, 0], "uv_size": [16, 16]},
                                                                       "north": {"uv": [16, 0], "uv_size": [-16, 16]}}}
        bulb = {"origin": [-6, 8, -7.95], "size": [2, 3, 1], "uv": [0, 0]}
        errs = errors_of(geo([plane, bulb]), "blocks")
        self.assertTrue(any(e.startswith("same plane") for e in errs), errs)
        self.assertTrue(any(e.startswith("wall") for e in errs), errs)

    def test_fixed_fairy_light_is_clean(self):
        plane = {"origin": [-8, 0, -7.5], "size": [16, 16, 0], "uv": {"south": {"uv": [0, 0], "uv_size": [16, 16]}}}
        bulb = {"origin": [-6, 8, -7.5], "size": [2, 3, 1],
                "uv": {f: {"uv": [0, 0], "uv_size": [1, 1]} for f in ("south", "east", "west", "up", "down")}}
        self.assertEqual(errors_of(geo([plane, bulb]), "blocks"), [])

    def test_face_against_a_solid_cube_is_not_seen(self):
        body = {"origin": [-4, 0, -2], "size": [8, 12, 4], "uv": [0, 0]}
        arm = {"origin": [4, 0, -1], "size": [2, 12, 2], "uv": [0, 0]}
        shoulder = {"origin": [4, 10, -2], "size": [3, 3, 4], "uv": [0, 0]}
        self.assertEqual(errors_of(geo([body, arm, shoulder]), "entity"), [])

    def test_creature_feet_on_the_ground(self):
        foot = {"origin": [-1, 0, -1], "size": [2, 0, 3], "uv": [0, 0]}
        self.assertTrue(any(e.startswith("ground") for e in errors_of(geo([foot]), "entity")))
        foot["origin"][1] = 0.25
        self.assertEqual(errors_of(geo([foot]), "entity"), [])


if __name__ == "__main__":
    unittest.main()
