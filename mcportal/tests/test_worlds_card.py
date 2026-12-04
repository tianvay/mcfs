"""The start page's card "Neu: ..." (app/web/worlds.js): every own dimension has a slide, and every slide its picture."""
import re
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "app" / "web"


def entries() -> list[tuple[str, str]]:
    src = (WEB / "worlds.js").read_text(encoding="utf-8")
    listed = src[src.index("const WORLD_NEWS = ["):src.index("const WORLD_NEWS_EVERY")]
    return list(zip(re.findall(r'pack: "([a-z_]+)"', listed), re.findall(r'img: "/static/([a-z0-9-]+\.png)"', listed)))


class WorldsCardTest(unittest.TestCase):
    def test_every_slide_has_its_pack_and_a_picture_of_900_by_300(self):
        found = entries()
        self.assertGreaterEqual(len(found), 2)
        for pack, img in found:
            self.assertTrue((ROOT / "minecraft-pack" / pack / "manifest.json").is_file(), pack)
            head = (WEB / img).read_bytes()[:24]
            self.assertEqual(head[:8], b"\x89PNG\r\n\x1a\n", img)
            self.assertEqual(struct.unpack(">II", head[16:24]), (900, 300), img)

    def test_every_own_dimension_has_a_slide(self):
        # own dimensions are the behavior packs that come switched off (provision/packs.list)
        off = re.findall(r"^behavior\s+(\S+)\s+off\s*$", (ROOT / "provision" / "packs.list").read_text(encoding="utf-8"), re.M)
        self.assertTrue(off)
        self.assertEqual(sorted(off), sorted(pack for pack, _ in entries()))

    def test_the_page_loads_the_script_before_app_js(self):
        html = (WEB / "index.html").read_text(encoding="utf-8")
        self.assertLess(html.index("/static/worlds.js"), html.index("/static/app.js"))
        self.assertIn('id="home-worlds"', html)


if __name__ == "__main__":
    unittest.main()
