"""GET /api/appletv/link (bridge/API.md): the tvOS link for any title, for Home Assistant to hand an Apple TV, with
no Apple TV in config.json. The HBO Max show link rule (appletv.SHOW_LINKS), and "subscriptions" in config.json, which
finder._providers applies for play and this link alike. No network: JustWatch's answers are stood in for."""
import importlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).parents[1] / "bridge"))
import appletv as A  # noqa: E402

ROOT = Path(__file__).parents[1]
SHOW = "https://play.hbomax.com/video/watch/00000000-0000-0000-0000-00000000000a?utm_source=universal_search"
EP2 = "https://play.hbomax.com/video/watch/00000000-0000-0000-0000-00000000000b?utm_source=universal_search"


def offer(tech, url, kind="FLATRATE"):
    return {"monetizationType": kind, "deeplinkURL": f"intent://{url[8:]}#Intent;scheme=https;end", "standardWebURL": url,
            "package": {"clearName": tech.title(), "technicalName": tech}}


def node(title, offers, jw_id="ts1"):
    return {"id": jw_id, "objectType": "SHOW", "content": {"title": title, "originalReleaseYear": 2019}, "offers": offers}


TITLES = {
    "chernobyl": node("Chernobyl", [offer("max", SHOW), offer("itunes", "https://tv.apple.com/show/x", "BUY")]),
    "the office": node("The Office", [offer("peacocktv", "https://www.peacocktv.com/watch/asset/tv/the-office/1")]),
    "severance": node("Severance", [offer("appletvplus", "https://tv.apple.com/us/show/severance/umc.cmc.0")], "ts2"),
    "dune": node("Dune", [offer("itunes", "https://tv.apple.com/us/movie/dune/umc.cmc.3", "BUY")], "tm3"),
}
EPISODES = {"ts1": ((1, offer("max", SHOW)), (2, offer("max", EP2))),
            "ts2": ((1, offer("itunes", "https://tv.apple.com/us/episode/one/umc.cmc.1", "BUY")),)}


async def jw(query, variables):
    """JustWatch's GraphQL, stood in for: a search, or one show's seasons."""
    if "seasons" in query:
        eps = [{"content": {"episodeNumber": n}, "offers": [o]} for n, o in EPISODES.get(variables["id"], ())]
        return {"node": {"seasons": [{"content": {"seasonNumber": 1}, "episodes": eps}]}}
    q = variables["filter"]["searchQuery"].lower()
    hit = next((n for k, n in TITLES.items() if q.startswith(k)), None)
    return {"popularTitles": {"edges": [{"node": hit}] if hit else []}}


class HboMaxLinks(unittest.TestCase):
    def test_justwatch_links_become_https_hbo_max_links(self):
        self.assertEqual(A.show_link("hbo-max", SHOW), "https://play.hbomax.com/video/watch/00000000-0000-0000-0000-00000000000a")
        film = "https://play.hbomax.com/show/00000000-0000-0000-0000-00000000000c?utm_source=universal_search"
        self.assertEqual(A.show_link("hbo-max", film, None), "https://play.hbomax.com/show/00000000-0000-0000-0000-00000000000c")
        self.assertEqual(A.show_link("hbo-max", "intent://play.hbomax.com/video/watch/abc-1#Intent;scheme=https;end"),
                         "https://play.hbomax.com/video/watch/abc-1")
        self.assertEqual(A.show_link("hbo-max", "https://play.max.com/movie/abc-2"), "https://play.hbomax.com/movie/abc-2")
        self.assertEqual(A.show_link("hbo-max", EP2, episode=True), EP2.split("?")[0])   # each episode has its own link
        self.assertIsNone(A.show_link("hbo-max", "https://evil.example/?u=https://play.hbomax.com/show/abc-1"))
        self.assertIsNone(A.show_link("hbo-max", "https://play.hbomax.com/settings"))


class Subscriptions(unittest.TestCase):
    def setUp(self):
        import config
        import finder
        self.config, self.finder = config, finder

    def playable(self, subs):
        with patch.object(self.config, "SUBSCRIPTIONS", subs):
            return {p["service"]: p["playable"] for p in self.finder._providers(TITLES["chernobyl"]["offers"]
                                                                                   + TITLES["the office"]["offers"])}

    def test_set_unset_and_empty(self):
        self.assertEqual(self.playable({"hbo-max"}), {"hbo-max": True, "apple-tv": False, "peacock": False})
        self.assertEqual(self.playable(set()), {"hbo-max": True, "apple-tv": True, "peacock": True})

    def test_config_json(self):
        def parsed(cfg):
            with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
                json.dump(cfg, f)
            try:
                with patch.dict(os.environ, {"COUCH_CONFIG": f.name}):
                    return importlib.reload(self.config).SUBSCRIPTIONS
            finally:
                os.unlink(f.name)
                importlib.reload(self.config)

        base = json.loads((ROOT / "config.example.json").read_text())
        self.assertEqual(parsed({**base, "subscriptions": ["Netflix", " hulu ", "", 7]}), {"netflix", "hulu"})
        self.assertEqual(parsed({**base, "subscriptions": []}), set())
        self.assertEqual(parsed({**base, "subscriptions": "netflix"}), set())
        base.pop("subscriptions", None)
        self.assertEqual(parsed(base), set())


class LinkEndpoint(unittest.IsolatedAsyncioTestCase):
    KEY = {"Authorization": "Bearer couchpass123"}

    async def asyncSetUp(self):
        import server
        from aiohttp import web
        from aiohttp.test_utils import TestClient, TestServer
        den = server.make_tv({"id": "den", "name": "Den", "ip": "192.0.2.77"})   # an Android TV, never reached
        self._p = [patch.multiple(server, TVS={"den": den}, DEFAULT_TV="den"),
                   patch.object(server.config, "PAIRING_KEY", "couchpass123"),
                   patch.object(server.config, "SUBSCRIPTIONS", {"hbo-max", "netflix", "apple-tv"}),
                   patch.object(server.finder, "_post", AsyncMock(side_effect=jw)),
                   patch.dict(server.finder._episodes_cache, clear=True)]
        for p in self._p:
            p.start()
        app = web.Application(middlewares=[server.middleware])
        app.router.add_get("/api/appletv/link", server.h_appletv_link)
        self.client = TestClient(TestServer(app, host="127.0.0.1"))
        await self.client.start_server()

    async def asyncTearDown(self):
        await self.client.close()
        for p in reversed(self._p):
            p.stop()

    async def get(self, query):
        r = await self.client.get("/api/appletv/link?" + query, headers=self.KEY)
        return r.status, await r.json()

    async def test_found(self):
        status, j = await self.get("title=chernobyl")
        self.assertEqual(status, 200)
        self.assertEqual(j, {"ok": True, "app": {"id": "hbo-max", "name": "HBO Max"},
                             "link": SHOW.split("?")[0], "episode": False})

    async def test_an_episode(self):
        status, j = await self.get("title=Chernobyl&season=1&episode=2")
        self.assertEqual((status, j["link"], j["episode"]), (200, EP2.split("?")[0], True))

    async def test_not_subscribed(self):
        status, j = await self.get("title=The%20Office")
        self.assertEqual((status, j["error_key"], j["error_vars"]["where"]), (404, "err_not_on_any_app", "Peacock"))

    async def test_not_found(self):
        status, j = await self.get("title=Nothing%20Like%20It")
        self.assertEqual((status, j["error_key"]), (404, "err_title_not_found"))
        for query in ("title=Chernobyl%202", "title=%21%21%21"):            # a near name is another show; "!!!" is none
            status, j = await self.get(query)
            self.assertEqual((status, j["error_key"]), (404, "err_title_not_found"))
        for query in ("title=", "season=1&episode=2"):
            status, j = await self.get(query)
            self.assertEqual((status, j["error_key"]), (400, "err_title_required"))

    async def test_rent_or_buy_is_never_picked(self):
        status, j = await self.get("title=Dune")
        self.assertEqual((status, j["error_key"]), (404, "err_not_on_any_app"))
        status, j = await self.get("title=Severance&season=1&episode=1")    # the episode is buy only: the show's link
        self.assertEqual((status, j["link"], j["episode"]), (200, "https://tv.apple.com/show/severance/umc.cmc.0", False))

    async def test_needs_the_key(self):
        r = await self.client.get("/api/appletv/link?title=chernobyl")
        self.assertEqual(r.status, 401)


if __name__ == "__main__":
    unittest.main()
