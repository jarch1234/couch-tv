"""design.family is part of the config the TV is allowed to see (bridge/config.py public()).

The family home reads kids and the game from that block. The bridge's design cleaner
drops links and markup, and keeps the rest.
"""
import json
import os
import sys
import tempfile
import unittest
import importlib

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "bridge"))

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
TVS = [{"id": "lr", "name": "Living room", "address": "192.0.2.2"}]
FAMILY = {
    "kids": [
        {"id": "kid-a", "name": "Kid A", "shows": [{"title": "Space Picnic", "app": "Netflix"}]},
        {"id": "kid-b", "name": "Kid B", "shows": [{"title": "River Band", "app": "Hulu"}]},
    ],
    "gameday": {
        "team": "Valley FC",
        "colours": {"primary": "#F56600", "secondary": "#522D80"},
        "ok_target": {"type": "input", "port": 2},
        "games": [{"date": "2027-03-14", "opponent": "North Ridge", "time": "7:30 pm", "channel": "Sports Net"}],
    },
}


def public_for(cfg):
    f = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False)
    json.dump(cfg, f)
    f.close()
    os.environ["COUCH_CONFIG"] = f.name
    import config
    importlib.reload(config)
    try:
        return config.public()
    finally:
        os.unlink(f.name)


class FamilyPublic(unittest.TestCase):
    def tearDown(self):
        os.environ.pop("COUCH_CONFIG", None)

    def test_public_keeps_design_family(self):
        pub = public_for({"tvs": TVS, "people": [{"id": "alex", "name": "Alex"}], "design": {"v": 1, "family": FAMILY}})
        self.assertEqual(pub["design"]["family"], FAMILY)
        self.assertNotIn("kids_mode", pub["people"][0])

    def test_a_link_inside_family_is_left_out_and_the_rest_stays(self):
        fam = {"kids": [{"id": "kid-a", "name": "Kid A", "shows": [{"title": "javascript:alert(1)", "app": "Netflix"}]}],
               "gameday": FAMILY["gameday"]}
        out = public_for({"tvs": TVS, "design": {"family": fam}})["design"]["family"]
        self.assertNotIn("title", out["kids"][0]["shows"][0])
        self.assertEqual(out["kids"][0]["shows"][0]["app"], "Netflix")
        self.assertEqual(out["kids"][0]["name"], "Kid A")
        self.assertEqual(out["gameday"]["team"], "Valley FC")

    def test_example_is_a_samsung_family_home(self):
        with open(os.path.join(ROOT, "family", "config.family.example.json")) as f:
            raw = json.load(f)
        pub = public_for(raw)
        tv = raw["tvs"][0]
        self.assertEqual(set(tv), {"id", "name", "kind", "ip", "mac", "open_on_power_on"})
        self.assertEqual(tv["kind"], "samsung")
        self.assertIs(tv["open_on_power_on"], False)
        self.assertFalse(pub["ask"]["enabled"])
        self.assertTrue(all("kids_mode" not in p for p in raw["people"]))
        self.assertTrue(all("kids_mode" not in p for p in pub["people"]))
        kinds = [o["kind"] for o in pub["design"]["objects"]]
        self.assertEqual(kinds, ["clock", "date", "weather", "people", "keeprow", "kidrow", "kidrow", "kidrow", "gameday", "dock"])
        apps = pub["design"]["objects"][-1]["opts"]["apps"]
        self.assertEqual(apps, ["netflix", "youtube", "hulu"])
        self.assertNotIn("disney", apps)
        self.assertNotIn("appletv", apps)
        label = pub["home"]["inputs"][0]["label"]
        self.assertIn("Apple TV", label)
        self.assertIn("Disney+", label)
        self.assertEqual(pub["design"]["family"]["kids"][0]["name"], "Kid A")
        self.assertEqual(pub["design"]["family"]["gameday"]["ok_target"], {"type": "input", "port": 2})
        by_id = {o["id"]: o for o in pub["design"]["objects"]}
        self.assertGreaterEqual(by_id["gameday"]["h"], 168)
        self.assertLessEqual(by_id["gameday"]["y"] + by_id["gameday"]["h"], by_id["dock"]["y"])
        self.assertLessEqual(by_id["dock"]["y"] + by_id["dock"]["h"], 1020)
        self.assertTrue(pub["design"]["owner_config"])


if __name__ == "__main__":
    unittest.main()
