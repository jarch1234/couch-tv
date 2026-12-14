// Family home widgets (tv-home/web/own): a kid row draws that child's shows,
// and the game day card picks the next game, marks today, and falls back to
// the team colours. Run: node tests/test_family_widgets.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const own = path.join(__dirname, "../tv-home/web/own");
const ORANGE = "#F56600";
const PURPLE = "#522D80";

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
    appendChild(c) { this.children.push(c); return c; }
  };
}

function cssNum(css, prop) {
  const m = new RegExp(prop + ":([0-9.]+)").exec(css || "");
  return m ? +m[1] : 0;
}
function usedHeight(root) {
  const copy = root.children[0].children[1];
  let h = cssNum(copy.style.cssText, "padding") * 2;
  copy.children.forEach((c) => {
    const fs = cssNum(c.style.cssText, "font-size");
    const lh = cssNum(c.style.cssText, "line-height") || 1;
    h += fs * lh + cssNum(c.style.cssText, "margin-top");
  });
  return h;
}
function texts(node) {
  const out = [];
  if (node._text) out.push(node._text);
  (node.children || []).forEach((c) => { texts(c).forEach((t) => out.push(t)); });
  return out;
}

function acts(node, out) {
  out = out || [];
  if (node.attrs && node.attrs["data-act"]) out.push(node);
  (node.children || []).forEach((c) => acts(c, out));
  return out;
}

function load(config) {
  const sandbox = {
    document: { createElement: element },
    COUCH_CONFIG: config || {}
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of ["family-data.js", "kidrow.js", "gameday.js"]) {
    vm.runInContext(fs.readFileSync(path.join(own, f), "utf8"), sandbox, { filename: f });
  }
  return sandbox;
}

const family = {
  kids: [
    { id: "kid-a", name: "Kid A", shows: [{ title: "Space Picnic", app: "Netflix" }, { title: "Moon Market", app: "YouTube" }] },
    { id: "kid-b", name: "Kid B", shows: [{ title: "River Band", app: "Hulu" }] },
    { id: "kid-c", name: "Kid C", shows: [{ title: "Cloud Bakery", app: "YouTube" }] }
  ],
  gameday: {
    team: "Valley FC",
    colours: { primary: "#112233", secondary: "#445566" },
    ok_target: { type: "input", port: 2 },
    games: [
      { date: "2026-01-02", opponent: "Old Town", time: "1:00 pm", channel: "Tape" },
      { date: "2026-12-20", opponent: "North Ridge", time: "7:30 pm", channel: "Sports Net" },
      { date: "2026-12-13", opponent: "Today Side", time: "12:00 pm", channel: "Local" }
    ]
  }
};

const config = {
  home: { inputs: [{ port: 2, label: "Apple TV (Disney+, Apple TV+)", icon: "hdmi" }] },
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

// the new files stay on the old TV's JavaScript
for (const f of ["family-data.js", "kidrow.js", "gameday.js"]) {
  const src = fs.readFileSync(path.join(own, f), "utf8");
  ok(!/\?\.|\?\?/.test(src), f + " has no optional chaining or ??");
  ok(!/innerHTML|outerHTML|eval\(|new Function|document\.write/.test(src), f + " draws with elements only");
}

const sb = load(config);
const Fam = sb.CouchFamily;
const defined = {};
sb.CouchWidgets = { define: function (kind, draw) { defined[kind] = draw; } };
vm.runInContext(fs.readFileSync(path.join(own, "kidrow.js"), "utf8"), sb);
vm.runInContext(fs.readFileSync(path.join(own, "gameday.js"), "utf8"), sb);

// kid row: the right child's shows, and not another child's
{
  const root = element("div");
  defined.kidrow(root, { id: "row-a", opts: { kid: "kid-a" } }, { w: 1760, h: 100 }, {});
  const words = texts(root);
  ok(words.indexOf("Kid A") >= 0, "the row is labelled Kid A");
  ok(words.indexOf("Space Picnic") >= 0 && words.indexOf("Moon Market") >= 0, "Kid A's shows are on the row");
  ok(words.indexOf("River Band") < 0 && words.indexOf("Cloud Bakery") < 0, "another child's shows stay off this row");
  const cards = acts(root);
  ok(cards.length === 2 && cards.every((c) => c.attrs["data-act"] === "family"), "each show is a focus stop and OK is not a launch");
}
{
  // the design gate drops opts.kid; the id is still on the loaded config, matched by widget id
  const root = element("div");
  defined.kidrow(root, { id: "row-b", opts: {} }, { w: 1760, h: 100 }, {});
  const words = texts(root);
  ok(words.indexOf("Kid B") >= 0 && words.indexOf("River Band") >= 0, "a row with no opts.kid still finds its child in the loaded config");
  ok(words.indexOf("Space Picnic") < 0, "that row is not Kid A's");
}
{
  const bare = load({});
  bare.CouchWidgets = { define: function (kind, draw) { defined[kind] = draw; } };
  vm.runInContext(fs.readFileSync(path.join(own, "kidrow.js"), "utf8"), bare);
  const root = element("div");
  defined.kidrow(root, { id: "missing", opts: { kid: "nobody" } }, { w: 800, h: 80 }, {});
  ok(texts(root).indexOf("Nothing to watch yet") >= 0, "a missing child shows an empty row, not a throw");
}

// game day: next game, today, and the colour defaults
{
  const dec15 = new Date(2026, 11, 15, 15, 0, 0);
  const next = Fam.pick(family.gameday.games, dec15);
  ok(next.game && next.game.opponent === "North Ridge" && next.gameDay === false, "the next game is the soonest one still ahead, not a past one");
  const today = Fam.pick(family.gameday.games, new Date(2026, 11, 13, 8, 0, 0));
  ok(today.gameDay === true && today.game.opponent === "Today Side", "a game dated today is GAME DAY");

  const root = element("div");
  defined.gameday(root, { id: "gameday" }, { w: 1760, h: 140 }, { now: new Date(2026, 11, 13, 8, 0, 0) });
  const words = texts(root);
  ok(words.indexOf("GAME DAY") >= 0 && words.indexOf("vs Today Side") >= 0, "today's game is drawn as GAME DAY");
  ok(root.attrs["data-act"] === "app" && root.attrs["data-arg"] === "input:HDMI_2", "OK uses the home's app hook for HDMI 2");
  ok(usedHeight(root) <= 140, "a 140px card fits the team, the opponent and the details (" + usedHeight(root) + "px)");

  const later = element("div");
  defined.gameday(later, { id: "gameday" }, { w: 1760, h: 140 }, { now: dec15 });
  ok(texts(later).indexOf("Next game") >= 0 && texts(later).indexOf("vs North Ridge") >= 0, "a future game is the next game, not GAME DAY");
}
{
  const plain = load({ design: { family: { gameday: { games: [{ date: "2027-03-14", opponent: "North Ridge", time: "7:30 pm", channel: "Sports Net" }] } } } });
  const day = plain.CouchFamily.gameday(new Date(2026, 11, 13));
  ok(day.colours.primary === ORANGE && day.colours.secondary === PURPLE, "missing colours fall back to orange and purple");
  ok(day.target.type === "input" && day.target.port === 1 && day.launchArg === "input:HDMI_1", "a missing target falls back to HDMI 1 when no Apple TV input is configured");
  ok(day.picked.game.opponent === "North Ridge" && day.picked.gameDay === false, "the only future game is the next game");
}
{
  const apple = load({
    home: { inputs: [{ port: 3, label: "Apple TV (Disney+, Apple TV+)" }] },
    design: { family: {} }
  });
  const day = apple.CouchFamily.gameday(new Date(2026, 11, 13));
  ok(day.target.type === "input" && day.target.port === 3 && day.launchArg === "input:HDMI_3", "no ok_target uses the Apple TV input from home.inputs");
  ok(day.colours.primary === ORANGE && day.picked.game === null, "no games and no colours: defaults, and nothing to call a game");
}
{
  const empty = load({});
  const day = empty.CouchFamily.gameday();
  ok(day.team === "" && day.games.length === 0 && day.picked.game === null, "no design.family is an empty game day, not a throw");
  ok(empty.CouchFamily.launchArg({ type: "app", id: "netflix" }) === "netflix", "without the catalogue, an app target keeps its id");
}
{
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../tv-home/web/app-catalogue.js"), "utf8"), sb);
  const fire = [{ package: "com.amazon.firetv.youtube", name: "YouTube" }];
  const android = [{ package: "com.google.android.youtube.tv", name: "YouTube" }];
  ok(Fam.launchArg({ type: "app", id: "youtube" }, fire) === "com.amazon.firetv.youtube", "YouTube on a Fire TV uses the installed package");
  ok(Fam.launchArg({ type: "app", id: "youtube" }, android) === "com.google.android.youtube.tv", "YouTube on Android uses the installed package");
  ok(Fam.launchArg({ type: "app", id: "youtube" }, []) === "com.google.android.youtube.tv", "with no installed list, the Android package is the fallback");

  const card = element("div");
  defined.gameday(card, { id: "gameday" }, { w: 1760, h: 176 }, { now: new Date(2026, 11, 13, 8, 0, 0) });
  ok(usedHeight(card) <= 176 && cssNum(card.children[0].children[1].children[0].style.cssText, "font-size") === 40, "the example height keeps a 40px headline inside the box (" + usedHeight(card) + "px)");

  const yt = load({
    design: { family: { gameday: { team: "Valley FC", ok_target: { type: "app", id: "youtube" }, games: [{ date: "2026-12-13", opponent: "Today Side", time: "12:00 pm", channel: "Local" }] } } }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../tv-home/web/app-catalogue.js"), "utf8"), yt);
  const draws = {};
  yt.CouchWidgets = { define: function (k, d) { draws[k] = d; } };
  vm.runInContext(fs.readFileSync(path.join(own, "gameday.js"), "utf8"), yt);
  const opened = element("div");
  draws.gameday(opened, { id: "gameday" }, { w: 1760, h: 176 }, {
    now: new Date(2026, 11, 13, 8, 0, 0),
    data: function () { return { apps: fire }; }
  });
  ok(opened.attrs["data-arg"] === "com.amazon.firetv.youtube", "OK opens the YouTube package installed on this TV");
}

// the design gate keeps the kind and drops opts.kid; the row reads the id from the loaded config
{
  const web = path.join(__dirname, "../tv-home/web");
  const gate = {
    location: { search: "", origin: "http://tv" },
    document: { documentElement: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }, addEventListener() {} },
    innerWidth: 1920, innerHeight: 1080,
    addEventListener() {}
  };
  gate.window = gate;
  gate.window.addEventListener = gate.addEventListener;
  vm.createContext(gate);
  vm.runInContext(fs.readFileSync(path.join(web, "design.js"), "utf8"), gate);
  const clean = gate.CouchDesign.sanitize({ objects: [{ id: "row-a", type: "widget", kind: "kidrow", opts: { kid: "kid-a" }, x: 80, y: 396, w: 1760, h: 100 }] });
  ok(clean.objects && clean.objects[0] && clean.objects[0].kind === "kidrow", "the gate keeps a kidrow");
  ok(!clean.objects[0].opts || clean.objects[0].opts.kid === undefined, "the gate drops opts.kid, so the row reads the id from the loaded config");
}

console.log("OK: " + n + " family widget checks");
