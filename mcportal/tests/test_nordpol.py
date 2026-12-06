"""The north pole's button in the portal: only three fixed console commands can come out of it."""
import unittest

from app.adapters.bedrock import commands


class NordpolResetTest(unittest.TestCase):
    def test_the_resets(self):
        self.assertEqual(commands.nordpol_reset("story"), "scriptevent mcfs:nordpol reset story")
        self.assertEqual(commands.nordpol_reset("world"), "scriptevent mcfs:nordpol reset world")
        self.assertEqual(commands.nordpol_reset("all"), "scriptevent mcfs:nordpol reset all")

    def test_nothing_else(self):
        for bad in ("", "ALL", "all\nstop", "story all", "rebuild", None):
            with self.assertRaises(ValueError, msg=repr(bad)):
                commands.nordpol_reset(bad)


if __name__ == "__main__":
    unittest.main()
