// The family home (family/README.md): the example design is built from couch-tv's own widgets and settings
// (Follow the sun, Scores, the weather, the agenda, a Smart stack, Hide rows when idle, Lighter home), the
// design gate keeps what it asks for, and the household's own files stay on a 2020 Samsung's engine.
// Run: node tests/test_family_widgets.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const own = path.join(__dirname, "../tv-home/web/own");

let n = 0;
function ok(c, m) { assert.ok(c, m); n++; }

// the files stay on a 2020 Samsung's JavaScript and CSS (Tizen 5.5, Chromium 69)
{
  const f = "family-calendar.js", src = fs.readFileSync(path.join(own, f), "utf8").replace(/^\s*\/\/.*$/gm, "");
  ok(!/\?\.|\?\?/.test(src), f + " has no optional chaining or ??");
  ok(!/=>|`|\bclass\s+\w|\blet\s|\bconst\s/.test(src), f + " is ES5: no arrows, template strings, classes, let or const");
  ok(!/innerHTML|outerHTML|eval\(|new Function|document\.write/.test(src), f + " draws with elements only");
  ok(!/[;"]gap:|aspect-ratio|:is\(|:where\(|backdrop-filter/.test(src), f + " uses no flex gap, aspect-ratio, :is, :where or backdrop-filter");
}
{
  const css = fs.readFileSync(path.join(own, "family.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  ok(!/backdrop-filter|mix-blend-mode|[^-]gap:|aspect-ratio|:is\(|:where\(|:has\(|\bfilter:/.test(css), "family.css has no live blur, blend mode, flex gap, aspect-ratio, :is, :where or :has");
  ok(/\.cw-app\.cw-ifocus\{?[^}]*outline: none/.test(css.replace(/\s+\{/g, "{")) && /translateY\(-10px\) scale\(1\.1\)/.test(css) && /-webkit-transform: translateY/.test(css),
    "the focused dock app lifts with a soft shadow instead of the ring (with the -webkit- transform)");
  const html = fs.readFileSync(path.join(__dirname, "../tv-home/web/index.html"), "utf8");
  ok(html.indexOf('<link rel="stylesheet" href="own/family.css">') > html.indexOf('href="widgets.css"'), "index.html loads family.css after widgets.css");
  ok(html.indexOf('<script src="own/family-calendar.js"></script>') > html.indexOf('<script src="widget-detail.js"></script>'), "index.html loads the family calendar after the detail layers");
  ok(!/gameday\.js|family-scenes\.js/.test(html), "the game day card and the custom scene picker are gone (the Scores widget and Follow the sun instead)");
  const wcss = fs.readFileSync(path.join(__dirname, "../tv-home/web/widgets.css"), "utf8");
  ["night", "golden", "dawn", "fog", "water"].forEach((s) => ok(wcss.indexOf("html.lighter.theme-night.scene-" + s + ":not(.cd-bg) .cw-glass > .cw-bg") >= 0 && wcss.indexOf("scene-" + s + "-glass.jpg") > 0,
    "Lighter home: a glass card over the " + s + " scene shows its pre-blurred copy"));
  ok(/html\.cd-wmode\.idle-photo \.cw\[data-kind="dock"\][^{]*\.cw\[data-kind="keeprow"\][^{]*\{ opacity: 0; \}/.test(wcss), "Hide rows when idle fades the dock and Keep watching in widget mode");
}

// the design gate keeps the example as it is written
{
  const web = path.join(__dirname, "../tv-home/web");
  const gate = {
    location: { search: "", origin: "http://tv" },
    document: { documentElement: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }, addEventListener() {} },
    innerWidth: 1920, innerHeight: 1080,
    addEventListener() {}
  };
  gate.window = gate;
  vm.createContext(gate);
  vm.runInContext(fs.readFileSync(path.join(web, "design.js"), "utf8"), gate);

  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "../family/config.family.example.json"), "utf8"));
  const d = gate.CouchDesign.sanitize(ex.design);
  const by = {};
  d.objects.forEach((o) => { by[o.id] = o; });
  ok(by.clock && by.clock.layer === "back", "the example's clock sits behind the hills");
  ok(d.background && d.background.depth === true && !d.background.image, "the example's background is the home's own scenes with their hills (no picture of its own)");
  ok(by.scores && by.scores.kind === "sports" && by.scores.opts.league === "ncaaf" && by.scores.opts.team === "Clemson" && by.scores.w <= 480 && by.scores.h <= 240,
    "the example's Scores card is college football for its team, a compact corner card");
  ok(by.today && by.today.kind === "agenda" && by.today.opts.wstart === "sun", "the example's Today card is the agenda, its month from Sunday");
  ok(by.scores.opts.games === "mine" && by.scores.opts.zone === "America/New_York", "the Scores card shows only the team's games, in New York time");
  ok(by.weather && by.weather.kind === "weather" && by.weather.style.panel === "glass", "the built-in weather card is back, frosted");
  // always on screen: the date with the clock, Today and the weather are widgets of their own (never in the
  // stack) and of no kind Hide rows when idle fades (widgets.css: dock, keeprow, keep, people)
  const FADES = ["dock", "keeprow", "keep", "people"];
  ["date", "today", "weather", "clock"].forEach((id) => ok(by[id] && !by[id].items && FADES.indexOf(by[id].kind) < 0 && !(by[id].style && by[id].style.show), id + " is always on screen: its own widget, never faded or hidden"));
  ok(by.date.y + by.date.h <= by.clock.y + 40 && by.date.x >= by.clock.x && by.date.x + by.date.w <= by.clock.x + by.clock.w, "the date sits with the big clock, right above it");
  ok(!d.objects.some((o) => o.kind === "people"), "no people row in the example (item 1)");
  ok(ex.people.length === 1 && !ex.people[0].kid, "one default person, so Keep watching and the phone remote have someone to belong to");
  const st = d.objects.filter((o) => o.kind === "stack");
  ok(st.length === 1, "one Smart stack");
  const items = st[0].items.map((x) => x.kind);
  ok(items.join() === "countdown,bins,nowplaying,speakers,memory,stocks,news,controls", "the stack holds only the extra cards: " + items.join());
  ok(items.every((k) => ["date", "agenda", "weather", "clock"].indexOf(k) < 0), "the date, Today and the weather are never in the stack");
  const it = {}; st[0].items.forEach((x) => { it[x.kind] = x; });
  ok(it.countdown.opts.label === "Christmas" && it.countdown.opts.month === 12 && it.countdown.opts.day === 25, "the countdown is to Christmas, 25 December");
  ok(!it.bins.opts || !it.bins.opts.weekday, "bins: not set, so the card asks to be set up in its settings");
  ok(it.stocks.opts.tickers.join() === "^GSPC,^DJI,^IXIC", "Markets: the S&P 500, the Dow and the Nasdaq");
  ok(it.news.opts.feed === "npr", "news: US top stories from NPR");
  ok(!it.controls.opts || !Object.keys(it.controls.opts).length, "the Control Centre is the built-in widget as it ships, with nothing set");
  ok(JSON.stringify(ex.design.family) === '{"calendar":true}', "the family calendar is switched on, and that is all the family block holds");
  ok(by.keep && by.keep.style && by.keep.style.show === "live", "the example hides an empty Keep watching");
  ok(by.date && by.date.style.panel === "glass" && by.date.style.corners === "pill", "the example's date is a glass pill");
  ok(by.dock && by.dock.opts.apps.join() === "input:HDMI_1,netflix,youtube,input:HDMI_1.disney", "the dock: Apple TV+ and Disney+ both on HDMI 1, Netflix and YouTube between");
  ok(gate.CouchDesign.sanitize({ objects: [{ id: "k", type: "widget", kind: "dock", opts: { apps: ["input:HDMI_1", "input:HDMI_1.disney", "input:../x", "input:" + "a".repeat(60)] }, x: 0, y: 0, w: 400, h: 120 }] }).objects[0].opts.apps.join() === "input:HDMI_1,input:HDMI_1.disney",
    "the gate keeps an input name in a dock and drops a bad one");
  ok(!fs.existsSync(path.join(own, "kidrow.js")) && !d.objects.some((o) => o.kind === "kidrow" || o.kind === "gameday"), "no kid rows and no game day card");
  ok(ex.home.sun_sync === true && ex.home.scenes.join() === "dawn,golden,night", "the example follows the sun over three scenes with hills");
  ok(ex.home.idle_photo_seconds === 30 && ex.home.lighter === true, "the example hides the rows when idle and uses the Lighter home");
  ok(JSON.stringify(ex.home.inputs.map((i) => [i.port || i.id, i.label, i.image])) === JSON.stringify([[1, "Apple TV+", "app-icons/appletv.png"], ["HDMI_1.disney", "Disney+", "app-icons/disney.png"]]),
    "home.inputs: Apple TV+ on port 1 and Disney+ as a second HDMI 1 tile, each with its picture");
  ok(!/webcal:|https?:|\.ics\b/i.test(JSON.stringify(ex)), "the example has no calendar or other link (the calendar is entered on the TV)");
}

// dock pictures: the TV's own (a Samsung's logos/) first; the catalogue's only when the TV has none and
// the catalogue has one
{
  const { fakeDocument } = require("./fake-dom");
  const wsb = { document: fakeDocument(), setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, console };
  wsb.window = wsb;
  vm.createContext(wsb);
  for (const f of ["app-catalogue.js", "widgets.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../tv-home/web", f), "utf8"), wsb);
  const img = (x) => (x.tagName || "").toLowerCase() === "img" ? x : (x.childNodes || []).map(img).find(Boolean);
  const pic = (pkg, own) => { const i = img(wsb.window.CouchWidgets.appNode(pkg, 128, { data: { iconUrl: () => own } })); return i ? i.src : ""; };
  ok(pic("com.hulu.livingroomplus", "logos/hulu.png") === "logos/hulu.png" && pic("com.netflix.ninja", "logos/netflix.png") === "logos/netflix.png", "the TV's own logo wins");
  ok(pic("com.netflix.ninja", null) === "app-icons/netflix.png" && pic("com.hulu.livingroomplus", null) === "", "no TV logo: the catalogue's picture when it has one, else the name");
}

console.log("OK: " + n + " family widget checks");
