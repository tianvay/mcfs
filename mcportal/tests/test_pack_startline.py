"""Every pack with a script writes its startup line exactly as the install scripts expect it.

world-pack.sh, m5-stats-pack.sh and provision/lib.sh wait after the restart for
  [mcportal-<name>] {"v":<n>,"started":true}
and roll the pack back if it does not come. Statistik 2.1.0 (M22) put more into that line and was rolled back
on the family server - this test keeps that from happening again.
"""
import re
import unittest
from pathlib import Path

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
# the pattern of the install scripts, as grep would apply it to the log line
ALIVE = r'\{"v":[0-9]*,"started":true\}'


class PackStartlineTest(unittest.TestCase):
    def test_every_script_pack_writes_the_exact_startup_line(self):
        checked = 0
        for main in sorted(PACKS.glob("*/scripts/main.js")):
            src = main.read_text(encoding="utf-8")
            tag = re.search(r"\[mcportal-[a-z]*\]", src)
            self.assertIsNotNone(tag, f"{main}: no log tag")
            # the line is written as a template literal: `${TAG} {"v":1,"started":true}`
            line = re.search(r'`\$\{TAG\} (\{"v":\d+,"started":true[^`]*)`', src)
            self.assertIsNotNone(line, f"{main.parent.parent.name}: no startup line")
            self.assertRegex(line.group(1), "^" + ALIVE + "$", f"{main.parent.parent.name}: startup line changed")
            checked += 1
        self.assertGreaterEqual(checked, 6)

    def test_install_scripts_still_use_this_pattern(self):
        root = PACKS.parent
        for script in ("deploy/world-pack.sh", "provision/lib.sh"):
            self.assertIn('{\\"v\\":[0-9]*,\\"started\\":true}', (root / script).read_text(encoding="utf-8"), script)


if __name__ == "__main__":
    unittest.main()
