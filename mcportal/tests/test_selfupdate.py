import asyncio
import json
import tempfile
import unittest
from pathlib import Path

from app.services.selfupdate import (NotFound, SelfUpdateService, commands, fetch, parse_packs_list, read_stamp)

COMMIT = "21b3a8735b145207b0f4ad7decc9897fe468ca98"
API = f"https://api.github.com/repos/tianvay/mcfs/compare/{COMMIT}...main?per_page=100"
RAW = "https://raw.githubusercontent.com/tianvay/mcfs/main/mcportal"


class FakeFiles:
    def __init__(self, packs):
        self.packs = packs

    def installed_packs(self):
        return self.packs


class FakeAdapter:
    def __init__(self, packs):
        self.files = FakeFiles(packs)


class FakeMc:
    def __init__(self):
        self.extras = {}
        self.published = 0

    def publish(self):
        self.published += 1


def manifest(name, version):
    return json.dumps({"header": {"name": name, "uuid": "x", "version": version}}).encode()


def compare(ahead, titles):
    return json.dumps({
        "status": "ahead" if ahead else "identical", "ahead_by": ahead,
        "commits": [{"sha": f"{i:040x}", "commit": {"message": f"{t}\n\nmehr Text", "committer": {"date": "2026-12-01T10:00:00Z"}}}
                    for i, t in enumerate(titles, 1)],
    }).encode()


class Web:
    """Answers like GitHub; unknown addresses are 404."""

    def __init__(self, pages):
        self.pages = pages
        self.asked = []

    def __call__(self, url):
        self.asked.append(url)
        if url not in self.pages:
            raise NotFound(url)
        page = self.pages[url]
        if isinstance(page, Exception):
            raise page
        return page


class SelfUpdateTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.stamp = Path(self.tmp.name) / "installed.json"
        self.installed = [
            {"folder": "mcportal_waypoints", "kind": "behavior", "version": [1, 2, 0]},
            {"folder": "mcportal_waypoints_rp", "kind": "resource", "version": [1, 0, 0]},
            {"folder": "mcportal_stats", "kind": "behavior", "version": [2, 1, 1]},
        ]
        self.pages = {
            f"{RAW}/provision/packs.list": b"# comment\nbehavior mcportal_stats\nbehavior mcportal_waypoints\n"
                                           b"behavior mcportal_daily\nresource mcportal_waypoints_rp\nbroken line here\n",
            f"{RAW}/minecraft-pack/mcportal_stats/manifest.json": manifest("Family Portal Statistik", [2, 1, 1]),
            f"{RAW}/minecraft-pack/mcportal_waypoints/manifest.json": manifest("Family Portal Wegpunkte", [1, 3, 0]),
            f"{RAW}/minecraft-pack/mcportal_waypoints_rp/manifest.json": manifest("Wegpunkte Grafik", [1, 1, 0]),
            f"{RAW}/minecraft-pack/mcportal_daily/manifest.json": manifest("mcportal Tagesaufgaben", [1, 0, 0]),
        }

    def tearDown(self):
        self.tmp.cleanup()

    def write_stamp(self, **kw):
        data = {"commit": COMMIT, "dirty": False, "source": "git", "repo": "tianvay/mcfs",
                "src": "/home/admin/mcfs/mcportal", "via": "setup", "installed_at": 1796000000}
        data.update(kw)
        self.stamp.write_text(json.dumps(data), encoding="utf-8")

    def check(self, pages=None):
        self.web = Web(self.pages if pages is None else pages)
        self.mc = FakeMc()
        svc = SelfUpdateService(FakeAdapter(self.installed), self.mc, self.stamp, self.web)
        return asyncio.run(svc.check())

    def test_new_commits_and_packs_with_commands(self):
        self.write_stamp()
        self.pages[API] = compare(2, ["Erste Neuerung", "Zweite Neuerung"])
        info = self.check()
        self.assertTrue(info["available"])
        self.assertIsNone(info["check_error"])
        self.assertEqual(info["commit"], COMMIT[:7])
        self.assertEqual(info["commits"]["state"], "behind")
        self.assertEqual(info["commits"]["count"], 2)
        # newest first, only the first line of the message
        self.assertEqual([c["title"] for c in info["commits"]["list"]], ["Zweite Neuerung", "Erste Neuerung"])
        self.assertEqual([(p["folder"], p["installed"], p["latest"]) for p in info["packs"]], [
            ("mcportal_waypoints", "1.2.0", "1.3.0"),
            ("mcportal_daily", None, "1.0.0"),
            ("mcportal_waypoints_rp", "1.0.0", "1.1.0"),
        ])
        self.assertEqual([p["name"] for p in info["packs"]][:2], ["Wegpunkte", "Tagesaufgaben"])
        src = "/home/admin/mcfs/mcportal"
        self.assertEqual(info["commands"], [
            f"git -C {src} pull",
            f"sudo bash {src}/provision/setup.sh --install",
            f"sudo env NO_RESTART=1 bash {src}/deploy/world-pack.sh mcportal_waypoints_rp apply",
            f"sudo env NO_RESTART=1 bash {src}/deploy/world-pack.sh mcportal_waypoints apply",
            f"sudo bash {src}/deploy/world-pack.sh mcportal_daily apply",
        ])
        self.assertEqual(self.mc.published, 1)

    def test_everything_current(self):
        self.write_stamp()
        self.installed = [
            {"folder": "mcportal_waypoints", "kind": "behavior", "version": [1, 3, 0]},
            {"folder": "mcportal_waypoints_rp", "kind": "resource", "version": [1, 1, 0]},
            {"folder": "mcportal_stats", "kind": "behavior", "version": [2, 2, 0]},   # newer than GitHub: fine
            {"folder": "mcportal_daily", "kind": "behavior", "version": [1, 0, 0]},
        ]
        self.pages[API] = compare(0, [])
        info = self.check()
        self.assertFalse(info["available"])
        self.assertEqual(info["commits"]["state"], "current")
        self.assertEqual(info["packs"], [])
        self.assertEqual(info["commands"], [])

    def test_family_server_copy_gets_no_commands(self):
        self.write_stamp(source="copy", repo="", src="/home/fred/mcportal-src", via="install")
        self.pages[API] = compare(1, ["Neu"])
        info = self.check()
        self.assertTrue(info["available"])
        self.assertEqual(info["source"], "copy")
        self.assertEqual(info["repo"], "tianvay/mcfs")
        self.assertEqual(info["commands"], [])

    def test_install_sh_only_server_gets_install_sh(self):
        self.write_stamp(via="install")
        self.pages[API] = compare(1, ["Neu"])
        self.pages[f"{RAW}/provision/packs.list"] = b""
        info = self.check()
        self.assertEqual(info["commands"], ["git -C /home/admin/mcfs/mcportal pull",
                                            "sudo bash /home/admin/mcfs/mcportal/deploy/install.sh"])

    def test_no_stamp_compares_only_packs(self):
        info = self.check()
        self.assertEqual(info["commits"]["state"], "unknown")
        self.assertIsNone(info["commit"])
        self.assertIsNone(info["source"])
        self.assertEqual(len(info["packs"]), 3)
        self.assertTrue(info["available"])
        self.assertEqual(info["commands"], [])
        self.assertFalse(any("/compare/" in u for u in self.web.asked))

    def test_commit_not_on_github(self):
        self.write_stamp()   # compare address answers 404
        info = self.check()
        self.assertEqual(info["commits"]["state"], "unpublished")
        self.assertIsNone(info["check_error"])

    def test_network_error_is_reported_and_keeps_last_result(self):
        self.write_stamp()
        self.pages[API] = compare(1, ["Neu"])
        self.web = Web(self.pages)
        svc = SelfUpdateService(FakeAdapter(self.installed), FakeMc(), self.stamp, self.web)
        asyncio.run(svc.check())
        self.pages[API] = RuntimeError("GitHub antwortet mit HTTP 500")
        info = asyncio.run(svc.check())
        self.assertIn("HTTP 500", info["check_error"])
        self.assertEqual(info["commits"]["count"], 1)

    def test_many_commits_are_cut(self):
        self.write_stamp()
        self.pages[API] = compare(30, [f"Neuerung {i}" for i in range(30)])
        info = self.check()
        self.assertEqual(info["commits"]["count"], 30)
        self.assertEqual(len(info["commits"]["list"]), 20)
        self.assertEqual(info["commits"]["list"][0]["title"], "Neuerung 29")

    def test_stamp_is_checked(self):
        self.stamp.write_text(json.dumps({
            "commit": "abc; rm -rf /", "source": "git", "repo": "evil/../../x", "src": "/home/a b; reboot", "via": "?",
        }), encoding="utf-8")
        s = read_stamp(self.stamp)
        self.assertNotIn("commit", s)
        self.assertNotIn("src", s)
        self.assertEqual(s["repo"], "tianvay/mcfs")
        self.assertEqual(s["via"], "install")
        self.assertEqual(commands(s, True, []), [])
        self.stamp.write_text("not json", encoding="utf-8")
        self.assertEqual(read_stamp(self.stamp), {})
        self.stamp.write_text(json.dumps({"commit": COMMIT, "src": "/home/x/../etc"}), encoding="utf-8")
        self.assertNotIn("src", read_stamp(self.stamp))

    def test_packs_list_lines(self):
        self.assertEqual(parse_packs_list("behavior a_b\nresource c\nother d\nbehavior Bad-Name\nbehavior x y\n\n# c"),
                         [("behavior", "a_b"), ("resource", "c")])
        # "off": installed, but switched on in the portal - the update check looks at it like at any other pack
        self.assertEqual(parse_packs_list("behavior sky off\nresource sky_rp off\nbehavior x on\nbehavior y off z"),
                         [("behavior", "sky"), ("resource", "sky_rp")])

    def test_own_dimensions_come_switched_off(self):
        text = (Path(__file__).resolve().parents[1] / "provision" / "packs.list").read_text(encoding="utf-8")
        off = {parts[1] for parts in (line.split() for line in text.splitlines()) if len(parts) == 3 and parts[2] == "off"}
        self.assertEqual(off, {"mcportal_skybound", "mcportal_skybound_rp", "mcportal_uhrwerk", "mcportal_uhrwerk_rp",
                               "mcportal_nordpol", "mcportal_nordpol_rp", "mcportal_hexenmoor", "mcportal_hexenmoor_rp"})
        self.assertEqual(len(parse_packs_list(text)), sum(1 for l in text.splitlines() if l.split()[:1] and l.split()[0] in ("behavior", "resource")))

    def test_fetch_only_talks_to_github(self):
        for url in ("http://api.github.com/x", "https://example.org/x", "file:///etc/passwd",
                    "https://api.github.com.evil.example/x"):
            with self.assertRaises(ValueError):
                fetch(url)


if __name__ == "__main__":
    unittest.main()
