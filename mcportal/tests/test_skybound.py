"""The sky world's button in the portal: only three fixed console commands can come out of it."""
import unittest

from app.adapters.bedrock import commands


class SkyboundResetTest(unittest.TestCase):
    def test_the_resets(self):
        self.assertEqual(commands.skybound_reset("story"), "scriptevent mcfs:skybound reset story")
        self.assertEqual(commands.skybound_reset("world"), "scriptevent mcfs:skybound reset world")
        self.assertEqual(commands.skybound_reset("all"), "scriptevent mcfs:skybound reset all")

    def test_nothing_else(self):
        for bad in ("", "ALL", "all\nstop", "story all", "rebuild", None):
            with self.assertRaises(ValueError, msg=repr(bad)):
                commands.skybound_reset(bad)


if __name__ == "__main__":
    unittest.main()
