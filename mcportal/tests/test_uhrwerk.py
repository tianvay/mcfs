"""The clockwork city's button in the portal: only three fixed console commands can come out of it."""
import unittest

from app.adapters.bedrock import commands


class UhrwerkResetTest(unittest.TestCase):
    def test_the_resets(self):
        self.assertEqual(commands.uhrwerk_reset("story"), "scriptevent mcfs:uhrwerk reset story")
        self.assertEqual(commands.uhrwerk_reset("world"), "scriptevent mcfs:uhrwerk reset world")
        self.assertEqual(commands.uhrwerk_reset("all"), "scriptevent mcfs:uhrwerk reset all")

    def test_nothing_else(self):
        for bad in ("", "ALL", "all\nstop", "story all", "rebuild", None):
            with self.assertRaises(ValueError, msg=repr(bad)):
                commands.uhrwerk_reset(bad)


if __name__ == "__main__":
    unittest.main()
