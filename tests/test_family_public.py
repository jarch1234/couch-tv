"""The family example config (family/config.family.example.json) as the bridge hands it to the TV
(bridge/config.py public()): its design reaches the TV as written, inside the safe area, nothing overlapping.
"""
import json
import os
import sys
import tempfile
import unittest
import importlib

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "bridge"))

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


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

    def test_example_is_a_samsung_family_home(self):
        with open(os.path.join(ROOT, "family", "config.family.example.json")) as f:
            raw = json.load(f)
        pub = public_for(raw)
        # the services the family pays for, by their catalogue ids (bridge/apps.py)
        import apps
        import config
        self.assertEqual(config.SUBSCRIPTIONS, {"netflix", "hbo-max", "disney-plus", "hulu", "apple-tv", "youtube"})
        self.assertLessEqual(config.SUBSCRIPTIONS, set(apps.BY_ID))
        tv = raw["tvs"][0]
        self.assertEqual(set(tv), {"id", "name", "kind", "ip", "mac", "open_on_power_on"})
        self.assertEqual(tv["kind"], "samsung")
        self.assertIs(tv["open_on_power_on"], False)
        self.assertFalse(pub["ask"]["enabled"])
        self.assertTrue(all("kids_mode" not in p for p in raw["people"]))
        self.assertTrue(all("kids_mode" not in p for p in pub["people"]))
        # the design reaches the TV as written: nothing in it looks like a link or markup
        self.assertEqual(pub["design"], raw["design"])
        kinds = [o["kind"] for o in pub["design"]["objects"]]
        self.assertEqual(kinds, ["clock", "date", "weather", "sports", "stack", "keeprow", "agenda", "dock"])
        self.assertNotIn("people", kinds)
        self.assertNotIn("kidrow", kinds)
        by_id = {o["id"]: o for o in pub["design"]["objects"]}
        # Apple TV+ and Disney+ are both on the Apple TV: two input tiles for HDMI 1 (TV.openInput)
        self.assertEqual(by_id["dock"]["opts"]["apps"], ["input:HDMI_1", "netflix", "youtube", "input:HDMI_1.disney"])
        inputs = pub["home"]["inputs"]
        self.assertEqual([(i.get("port"), i.get("id"), i["label"]) for i in inputs], [(1, None, "Apple TV+"), (None, "HDMI_1.disney", "Disney+")])
        # built in settings: Follow the sun over scenes with hills, Hide rows when idle, the Lighter home
        home = pub["home"]
        self.assertIs(home["sun_sync"], True)
        self.assertEqual(home["scenes"], ["dawn", "golden", "night"])
        self.assertEqual(home["idle_photo_seconds"], 30)
        self.assertIs(home["lighter"], True)
        self.assertEqual(pub["design"]["background"], {"depth": True})
        self.assertEqual(by_id["clock"]["layer"], "back")
        self.assertEqual(by_id["keep"]["style"]["show"], "live")
        self.assertEqual(by_id["scores"]["opts"], {"league": "ncaaf", "team": "Clemson", "games": "mine", "zone": "America/New_York"})
        self.assertEqual(by_id["date"]["style"]["corners"], "pill")
        self.assertEqual(pub["design"]["family"], {"calendar": True})
        stocks = [i for i in by_id["extras"]["items"] if i["kind"] == "stocks"][0]
        self.assertEqual(stocks["opts"]["tickers"], ["^GSPC", "^DJI", "^IXIC"])
        # the safe area (about 5%: 54 to 1026 high, 96 to 1824 wide) and nothing in front overlapping
        front = [o for o in pub["design"]["objects"] if o.get("layer") != "back"]
        for o in pub["design"]["objects"]:
            self.assertGreaterEqual(o["y"], 54, o["id"])
            self.assertLessEqual(o["y"] + o["h"], 1026, o["id"])
            self.assertGreaterEqual(o["x"], 96, o["id"])
            self.assertLessEqual(o["x"] + o["w"], 1824, o["id"])
        for a in front:
            for b in front:
                if a is b:
                    continue
                apart = (a["x"] + a["w"] <= b["x"] or b["x"] + b["w"] <= a["x"]
                         or a["y"] + a["h"] <= b["y"] or b["y"] + b["h"] <= a["y"])
                self.assertTrue(apart, a["id"] + " overlaps " + b["id"])
        # compact corner cards, not banners across the screen
        self.assertLessEqual(by_id["scores"]["w"], 480)
        self.assertLessEqual(by_id["today"]["w"], 480)
        self.assertLessEqual(by_id["keep"]["y"] + by_id["keep"]["h"], by_id["dock"]["y"])
        # no people row: one invented default person
        self.assertEqual([p["name"] for p in raw["people"]], ["Family"])
        self.assertTrue(pub["design"]["owner_config"])


if __name__ == "__main__":
    unittest.main()
