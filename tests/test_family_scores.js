// The Scores card on the family home (opts.team Clemson, opts.games "mine", opts.zone America/New_York):
// the team's live game, else its next game, else its latest result, with kickoff times in New York time
// whatever the TV's own clock says. Invented games in ESPN's scoreboard shape, run through the same
// parseScores the TV uses (tv-home/web/widget-web.js), so nothing here is a real result.
// Run: node tests/test_family_scores.js
process.env.TZ = "UTC";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const WW = require("../tv-home/web/widget-web.js");

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const team = (name, short, abbr, home, score, winner) => ({ homeAway: home ? "home" : "away", score: String(score || 0), winner: winner === undefined ? null : winner,
  team: { displayName: name, shortDisplayName: short, abbreviation: abbr, color: "336699", name: short } });
const CLEM = (home, score, winner) => team("Clemson Tigers", "Clemson", "CLEM", home, score, winner);
const game = (id, date, state, detail, a, b) => ({ id, date, status: { type: { state, detail, shortDetail: detail } }, competitions: [{ competitors: [a, b], broadcasts: [{ names: ["ESPN"] }] }] });
const board = (events) => WW.parseScores({ events }, "ncaaf").games;
const first = (games, now) => WW.scoreFilter(games, "Clemson", "mine", now)[0];
const NOW = Date.parse("2026-12-19T18:00:00Z");

// 1. live: Clemson's game on now comes first, before another live game and its own next game
let g = board([
  game("1", "2026-12-19T17:00Z", "in", "2nd Quarter", team("Harbor State Gulls", "Harbor St", "HBS", true, 10), team("Pine Ridge Owls", "Pine Ridge", "PRO", false, 7)),
  game("2", "2026-12-19T17:30Z", "in", "1st Quarter", CLEM(true, 3), team("Lakeview Herons", "Lakeview", "LKV", false, 0)),
  game("3", "2026-12-26T20:00Z", "pre", "Sat", team("Cedar Falls Foxes", "Cedar Falls", "CFF", true), CLEM(false))
]);
let f = first(g, NOW);
ok(f && f.id === "2" && f.state === "in", "live: Clemson's live game first: " + JSON.stringify(f && f.id));

// 2. upcoming: no Clemson game on, so its next game, not last week's result or another team's live game
g = board([
  game("4", "2026-12-12T20:00Z", "post", "Final", CLEM(true, 31, true), team("Lakeview Herons", "Lakeview", "LKV", false, 17, false)),
  game("5", "2026-12-19T17:00Z", "in", "3rd Quarter", team("Harbor State Gulls", "Harbor St", "HBS", true, 21), team("Pine Ridge Owls", "Pine Ridge", "PRO", false, 14)),
  game("6", "2026-12-28T01:00Z", "pre", "Sun", team("Cedar Falls Foxes", "Cedar Falls", "CFF", true), CLEM(false)),
  game("7", "2026-12-23T23:00Z", "pre", "Wed", CLEM(true), team("Pine Ridge Owls", "Pine Ridge", "PRO", false))
]);
f = first(g, NOW);
ok(f && f.id === "7" && f.state === "pre", "upcoming: the soonest Clemson game: " + JSON.stringify(f && f.id));
ok(f.teams.every((t) => t.score === ""), "an upcoming game shows no score");
ok(WW.scoreFilter(g, "Clemson", "mine", NOW).every((x) => x.mine), "only Clemson's games on the card");

// 3. final: nothing on and nothing next, so the most recent result
g = board([
  game("8", "2026-11-28T20:00Z", "post", "Final", CLEM(true, 24, true), team("Harbor State Gulls", "Harbor St", "HBS", false, 20, false)),
  game("9", "2026-12-05T20:00Z", "post", "Final", team("Pine Ridge Owls", "Pine Ridge", "PRO", true, 13, false), CLEM(false, 27, true)),
  game("10", "2026-12-06T20:00Z", "post", "Final", team("Lakeview Herons", "Lakeview", "LKV", true, 9), team("Cedar Falls Foxes", "Cedar Falls", "CFF", false, 3))
]);
f = first(g, NOW);
ok(f && f.id === "9" && f.state === "post", "final: Clemson's latest result: " + JSON.stringify(f && f.id));

// 4. UTC midnight: a 7:30pm New York kickoff is 00:30 the next day in UTC
const AT = Date.parse("2026-12-20T00:30:00Z");
g = board([game("11", "2026-12-20T00:30Z", "pre", "Sat", CLEM(true), team("Harbor State Gulls", "Harbor St", "HBS", false))]);
ok(g[0].at === AT, "the kickoff reads as the moment ESPN sends");
// the card's status line (widgets.js gameStatus) with the widget's zone, on a TV whose clock says UTC
const { fakeDocument, fixedDate } = require("./fake-dom");
const D = fixedDate(Date);
const wsb = { document: fakeDocument(), Date: D, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, console };
wsb.window = wsb;
vm.createContext(wsb);
for (const f of ["widget-web.js", "widgets.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../tv-home/web", f), "utf8"), wsb);
const status = (now, zone, h24) => { D.set(now); return wsb.window.CouchWidgets.webKit.gameStatus(g[0], { clock24: !!h24 }, zone).text; };
const BEFORE = Date.parse("2026-12-17T15:00:00Z"), EVE = Date.parse("2026-12-19T23:00:00Z");   // EVE: 6pm in New York, already 11pm in UTC
ok(status(BEFORE, "America/New_York") === "Sat 7:30pm", "two days before, New York time: " + status(BEFORE, "America/New_York"));
ok(status(BEFORE, "") === "Sun 12:30am", "the TV's own clock (UTC here) would say Sunday: " + status(BEFORE, ""));
ok(status(EVE, "America/New_York") === "7:30pm", "the same evening in New York is today, not tomorrow: " + status(EVE, "America/New_York"));
ok(status(EVE, "") === "Tomorrow 12:30am", "while UTC says tomorrow: " + status(EVE, ""));
ok(status(EVE, "America/New_York", true) === "19:30", "a 24 hour clock: " + status(EVE, "America/New_York", true));

// 5. the design keeps the zone on a Scores widget, and the family example sets it
const noop = () => {};
const sb = { location: { search: "", origin: "http://tv" }, document: { documentElement: { classList: { add: noop, remove: noop, toggle: noop, contains: () => false } }, addEventListener: noop }, innerWidth: 1920, innerHeight: 1080 };
sb.window = sb; sb.window.addEventListener = noop;
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../tv-home/web/design.js"), "utf8"), sb);
const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "../family/config.family.example.json"), "utf8"));
const scores = JSON.parse(JSON.stringify(sb.window.CouchDesign.sanitize(ex.design))).objects.filter((o) => o.kind === "sports")[0];
ok(scores && scores.opts.zone === "America/New_York" && scores.opts.team === "Clemson" && scores.opts.games === "mine", "the example's Scores card keeps team, games and zone: " + JSON.stringify(scores && scores.opts));

console.log("OK: " + n + " checks");
