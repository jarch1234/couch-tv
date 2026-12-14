"""design.family is part of the config the TV is allowed to see (bridge/config.py public()).

The kid row (kept, not in the example) reads the kids from that block. The bridge's design cleaner
drops links and markup, and keeps the rest: the example's widgets reach the TV as written.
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
        fam = {"kids": [{"id": "kid-a", "name": "Kid A", "shows": [{"title": "javascript:alert(1)", "app": "Netflix"}]},
                        FAMILY["kids"][1]]}
        out = public_for({"tvs": TVS, "design": {"family": fam}})["design"]["family"]
        self.assertNotIn("title", out["kids"][0]["shows"][0])
        self.assertEqual(out["kids"][0]["shows"][0]["app"], "Netflix")
        self.assertEqual(out["kids"][0]["name"], "Kid A")
        self.assertEqual(out["kids"][1], FAMILY["kids"][1])

    def test_a_show_image_path_stays_and_a_web_link_is_left_out(self):
        fam = {"kids": [{"id": "kid-a", "name": "Kid A", "shows": [
            {"title": "Space Picnic", "app": "Netflix", "image": "backgrounds/mine/space-picnic.jpg"},
            {"title": "Moon Market", "app": "YouTube", "image": "https://example.invalid/moon.jpg"}]}]}
        shows = public_for({"tvs": TVS, "design": {"family": fam}})["design"]["family"]["kids"][0]["shows"]
        self.assertEqual(shows[0]["image"], "backgrounds/mine/space-picnic.jpg")
        self.assertNotIn("image", shows[1])
        self.assertEqual(shows[1]["title"], "Moon Market")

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
        # the design reaches the TV as written: nothing in it looks like a link or markup
        self.assertEqual(pub["design"], raw["design"])
        kinds = [o["kind"] for o in pub["design"]["objects"]]
        self.assertEqual(kinds, ["clock", "people", "date", "sports", "keeprow", "agenda", "dock"])
        self.assertNotIn("kidrow", kinds)
        by_id = {o["id"]: o for o in pub["design"]["objects"]}
        # the Apple TV on HDMI 1 first in the dock (the home's input tile, TV.openInput), then the apps
        self.assertEqual(by_id["dock"]["opts"]["apps"], ["input:HDMI_1", "netflix", "youtube", "disney"])
        inputs = pub["home"]["inputs"]
        self.assertEqual([i["port"] for i in inputs], [1])
        self.assertIn("Apple TV", inputs[0]["label"])
        self.assertIn("Disney+", inputs[0]["label"])
        # built in settings: Follow the sun over scenes with hills, Hide rows when idle, the Lighter home
        home = pub["home"]
        self.assertIs(home["sun_sync"], True)
        self.assertEqual(home["scenes"], ["dawn", "golden", "night"])
        self.assertEqual(home["idle_photo_seconds"], 10)
        self.assertIs(home["lighter"], True)
        self.assertEqual(pub["design"]["background"], {"depth": True})
        self.assertEqual(by_id["clock"]["layer"], "back")
        self.assertEqual(by_id["keep"]["style"]["show"], "live")
        self.assertEqual(by_id["scores"]["opts"], {"league": "ncaaf", "team": "Clemson"})
        self.assertEqual(by_id["date"]["style"]["corners"], "pill")
        self.assertNotIn("gameday", pub["design"].get("family", {}))
        self.assertEqual(pub["design"]["family"]["kids"][0]["name"], "Kid A")
        # the safe area (60 to 1020 high, 80 to 1840 wide) and nothing in front overlapping
        front = [o for o in pub["design"]["objects"] if o.get("layer") != "back"]
        for o in pub["design"]["objects"]:
            self.assertGreaterEqual(o["y"], 60, o["id"])
            self.assertLessEqual(o["y"] + o["h"], 1020, o["id"])
            self.assertGreaterEqual(o["x"], 80, o["id"])
            self.assertLessEqual(o["x"] + o["w"], 1840, o["id"])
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
        # people chips: invented placeholders only
        self.assertEqual([p["name"] for p in raw["people"]], ["Parent A", "Parent B", "Kids"])
        self.assertTrue(pub["design"]["owner_config"])


if __name__ == "__main__":
    unittest.main()
