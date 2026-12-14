// The family home (family/README.md): the example design is built from couch-tv's own widgets and settings
// (Follow the sun, the Scores widget on college football, the agenda, Hide rows when idle, Lighter home),
// the design gate keeps what it asks for, the household's own CSS stays on a 2020 Samsung's engine, and a
// kid row (kept, not in the example design) draws that child's shows. Run: node tests/test_family_widgets.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const own = path.join(__dirname, "../tv-home/web/own");
const FILES = ["family-data.js", "kidrow.js"];

function element(tag) {
  return {
    tagName: tag,
    className: "",
    style: {},
    attrs: {},
    children: [],
    _text: "",
    set textContent(v) { this._text = String(v); },
    get textContent() { return this._text; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    appendChild(c) { this.children.push(c); return c; }
  };
}
function textNode(t) { return { _text: String(t), children: [], style: {} }; }

function texts(node) {
  const out = [];
  if (node._text) out.push(node._text);
  (node.children || []).forEach((c) => { texts(c).forEach((t) => out.push(t)); });
  return out;
}
function all(node, out) {
  out = out || [];
  out.push(node);
  (node.children || []).forEach((c) => all(c, out));
  return out;
}
function find(node, attr) { return all(node).filter((x) => x.attrs && Object.prototype.hasOwnProperty.call(x.attrs, attr)); }
function sizes(node) {
  return all(node).map((x) => /font-size:([0-9.]+)px/.exec((x.style && x.style.cssText) || "")).filter(Boolean).map((m) => +m[1]);
}
function acts(node) { return all(node).filter((x) => x.attrs && x.attrs["data-act"]); }

function load(config) {
  const sandbox = { document: { createElement: element, createTextNode: textNode }, COUCH_CONFIG: config || {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of FILES) {
    vm.runInContext(fs.readFileSync(path.join(own, f), "utf8"), sandbox, { filename: f });
  }
  return sandbox;
}
function widgets(sb) {
  const defined = {};
  sb.CouchWidgets = { define: function (kind, draw) { defined[kind] = draw; } };
  vm.runInContext(fs.readFileSync(path.join(own, "kidrow.js"), "utf8"), sb);
  return defined;
}

const family = {
  kids: [
    { id: "kid-a", name: "Kid A", shows: [{ title: "Space Picnic", app: "Netflix" }, { title: "Moon Market", app: "YouTube" }] },
    { id: "kid-b", name: "Kid B", shows: [{ title: "River Band", app: "Hulu" }] },
    { id: "kid-c", name: "Kid C", shows: [{ title: "Cloud Bakery", app: "YouTube" }] }
  ]
};

const config = {
  home: { inputs: [{ port: 1, label: "Apple TV (Disney+, Apple TV+)", icon: "hdmi" }] },
  design: {
    family: family,
    objects: [
      { id: "row-a", type: "widget", kind: "kidrow", opts: { kid: "kid-a" } },
      { id: "row-b", type: "widget", kind: "kidrow", opts: { kid: "kid-b" } }
    ]
  }
};

let n = 0;
function ok(c, m) { assert.ok(c, m); n++; }

// the files stay on a 2020 Samsung's JavaScript and CSS (Tizen 5.5, Chromium 69)
for (const f of FILES) {
  const src = fs.readFileSync(path.join(own, f), "utf8").replace(/^\s*\/\/.*$/gm, "");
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
  ok(!/gameday\.js|family-scenes\.js/.test(html), "the game day card and the custom scene picker are gone (the Scores widget and Follow the sun instead)");
  const wcss = fs.readFileSync(path.join(__dirname, "../tv-home/web/widgets.css"), "utf8");
  ["night", "golden", "dawn", "fog", "water"].forEach((s) => ok(wcss.indexOf("html.lighter.theme-night.scene-" + s + ":not(.cd-bg) .cw-glass > .cw-bg") >= 0 && wcss.indexOf("scene-" + s + "-glass.jpg") > 0,
    "Lighter home: a glass card over the " + s + " scene shows its pre-blurred copy"));
  ok(/html\.cd-wmode\.idle-photo \.cw\[data-kind="dock"\][^{]*\.cw\[data-kind="keeprow"\][^{]*\{ opacity: 0; \}/.test(wcss), "Hide rows when idle fades the dock and Keep watching in widget mode");
}

const sb = load(config);
const Fam = sb.CouchFamily;
const defined = widgets(sb);

// ---- kid row (kept for later; not in the example design) ----
{
  const root = element("div");
  defined.kidrow(root, { id: "row-a", opts: { kid: "kid-a" } }, { w: 1760, h: 160 }, {});
  const words = texts(root);
  ok(words.indexOf("Kid A") >= 0 && words.indexOf("2 shows") >= 0, "the row is labelled Kid A, 2 shows");
  ok(words.indexOf("Space Picnic") >= 0 && words.indexOf("Moon Market") >= 0, "Kid A's shows are on the row");
  ok(words.indexOf("River Band") < 0 && words.indexOf("Cloud Bakery") < 0, "another child's shows stay off this row");
  const cards = acts(root);
  ok(cards.length === 2 && cards.every((c) => c.attrs["data-act"] === "family"), "each show is a focus stop and OK is not a launch");
}
{
  // the design gate drops opts.kid; the id is still on the loaded config, matched by widget id
  const root = element("div");
  defined.kidrow(root, { id: "row-b", opts: {} }, { w: 1760, h: 160 }, {});
  const words = texts(root);
  ok(words.indexOf("Kid B") >= 0 && words.indexOf("River Band") >= 0, "a row with no opts.kid still finds its child in the loaded config");
  ok(words.indexOf("Space Picnic") < 0, "that row is not Kid A's");
}
{
  const pics = load({ design: { family: { kids: [{ id: "kid-a", name: "Kid A", shows: [
    { title: "Space Picnic", app: "Netflix", image: "backgrounds/mine/space-picnic.jpg" },
    { title: "Moon Market", app: "YouTube", image: "https://example.invalid/moon.jpg" },
    { title: "Tiny Trains", app: "Hulu", image: "backgrounds/../secret.jpg" }
  ] }] } } });
  const shows = pics.CouchFamily.showsOf(pics.CouchFamily.kid("kid-a"));
  ok(shows[0].image === "backgrounds/mine/space-picnic.jpg", "a show image under backgrounds/ is kept");
  ok(!shows[1].image && !shows[2].image, "a link or a path out of backgrounds/ is dropped");
  const root = element("div");
  widgets(pics).kidrow(root, { id: "x", opts: { kid: "kid-a" } }, { w: 1760, h: 160 }, {});
  const withPic = find(root, "data-image");
  ok(withPic.length === 1 && /backgrounds\/mine\/space-picnic\.jpg/.test(withPic[0].style.backgroundImage), "the card with an image shows it; the others are title cards");
}
{
  const root = element("div");
  defined.kidrow(root, { id: "missing", opts: { kid: "nobody" } }, { w: 1760, h: 160 }, {});
  const words = texts(root);
  ok(words.indexOf("No shows yet") >= 0 && words.indexOf("Picks show up here") >= 0, "a missing child shows a styled empty row, not a throw");
  ok(find(root, "data-family-empty").length === 1, "the empty row is marked");
}

// the design gate keeps both kinds and drops opts.kid; the row reads the id from the loaded config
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
  const clean = gate.CouchDesign.sanitize({ objects: [{ id: "row-a", type: "widget", kind: "kidrow", opts: { kid: "kid-a" }, x: 80, y: 396, w: 1760, h: 100 }] });
  ok(clean.objects && clean.objects[0] && clean.objects[0].kind === "kidrow", "the gate keeps a kidrow");
  ok(!clean.objects[0].opts || clean.objects[0].opts.kid === undefined, "the gate drops opts.kid, so the row reads the id from the loaded config");

  const ex = JSON.parse(fs.readFileSync(path.join(__dirname, "../family/config.family.example.json"), "utf8"));
  const d = gate.CouchDesign.sanitize(ex.design);
  const by = {};
  d.objects.forEach((o) => { by[o.id] = o; });
  ok(by.clock && by.clock.layer === "back", "the example's clock sits behind the hills");
  ok(d.background && d.background.depth === true && !d.background.image, "the example's background is the home's own scenes with their hills (no picture of its own)");
  ok(by.scores && by.scores.kind === "sports" && by.scores.opts.league === "ncaaf" && by.scores.opts.team === "Clemson" && by.scores.w <= 480 && by.scores.h <= 240,
    "the example's Scores card is college football for its team, a compact corner card");
  ok(by.today && by.today.kind === "agenda" && by.today.opts.wstart === "sun", "the example's Today card is the agenda, its month from Sunday");
  ok(by.keep && by.keep.style && by.keep.style.show === "live", "the example hides an empty Keep watching");
  ok(by.date && by.date.style.panel === "glass" && by.date.style.corners === "pill", "the example's date is a glass pill");
  ok(by.dock && by.dock.opts.apps[0] === "input:HDMI_1", "the example's dock starts with the Apple TV on HDMI 1");
  ok(gate.CouchDesign.sanitize({ objects: [{ id: "k", type: "widget", kind: "dock", opts: { apps: ["input:HDMI_1", "input:../x", "input:" + "a".repeat(60)] }, x: 0, y: 0, w: 400, h: 120 }] }).objects[0].opts.apps.join() === "input:HDMI_1",
    "the gate keeps an input name in a dock and drops a bad one");
  ok(!d.objects.some((o) => o.kind === "kidrow" || o.kind === "gameday"), "the example design has no kid rows and no game day card");
  ok(ex.home.sun_sync === true && ex.home.scenes.join() === "dawn,golden,night", "the example follows the sun over three scenes with hills");
  ok(ex.home.idle_photo_seconds === 10 && ex.home.lighter === true, "the example hides the rows when idle and uses the Lighter home");
  ok(ex.home.inputs[0].port === 1 && /^Apple TV/.test(ex.home.inputs[0].label) && ex.home.inputs[0].image === "app-icons/appletv.png", "the Apple TV is pinned on HDMI 1 with its picture");
  ok(!/calendar|ics|webcal/i.test(JSON.stringify(ex).replace(/"agenda"/g, "")), "the example has no calendar link (it is entered on the TV)");
}

console.log("OK: " + n + " family widget checks");
