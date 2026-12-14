// The remote on a dock whose three-dot button sits below its apps (design.js NAV.step): the boxes as the
// family home drew them on the TV when the dock held more apps than fit (the row of apps rose behind Keep
// watching and the three-dot button wrapped under it). Down from Keep watching lands on the button; Up
// from it goes to the nearest app above, never back to Keep watching; Down from an app reaches the button.
// Run: node tests/test_family_dock_nav.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const noop = () => {};
const sandbox = {
  location: { search: "", origin: "http://tv" },
  document: { documentElement: { classList: { add: noop, remove: noop, toggle: noop, contains: () => false } }, addEventListener: noop },
  innerWidth: 1920, innerHeight: 1080
};
sandbox.window = sandbox;
sandbox.window.addEventListener = noop;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../tv-home/web/design.js"), "utf8"), sandbox);
const step = sandbox.window.CouchDesign.nav.step;
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const at = (l, t, w, h) => ({ l, t, r: l + w, b: t + h, w, h });

// six apps across (Apple TV, Netflix, YouTube, Disney+, Add app, +3) and the three-dot button alone below
const apps = [549, 691, 833, 975, 1117, 1259].map((x) => at(x, 829, 112, 112));
const more = at(904, 971, 112, 112);
const S = [
  { id: "keep", box: at(560, 640, 800, 220), inner: [at(580, 680, 380, 160), at(974, 680, 380, 160)] },
  { id: "dock", box: at(520, 892, 880, 128), inner: apps.concat([more]) },
  { id: "today", box: at(1404, 300, 420, 520), inner: [] }
];
const MORE = apps.length;

let r = step(S, { id: "keep", i: 0 }, null, 0, 1);
ok(r.cur.id === "dock" && r.cur.i === MORE, "Down from Keep watching lands on the three-dot button below the apps: " + JSON.stringify(r.cur));
const up = step(S, r.cur, r.last, 0, -1);
ok(up.cur.id === "dock" && up.cur.i >= 0 && up.cur.i < MORE, "Up from the three-dot button goes to an app in the dock, not back to Keep watching: " + JSON.stringify(up.cur));
ok(up.cur.i === 2, "the nearest one, right above it (YouTube): " + up.cur.i);
const down = step(S, up.cur, up.last, 0, 1);
ok(down.cur.id === "dock" && down.cur.i === MORE, "Down from that app reaches the three-dot button again: " + JSON.stringify(down.cur));
r = step(S, { id: "dock", i: 0 }, null, 0, 1);
ok(r.cur.id === "dock" && r.cur.i === MORE, "Down from the first app (Apple TV) reaches it too");
r = step(S, { id: "dock", i: MORE }, null, 0, -1);
ok(r.cur.id === "dock" && r.cur.i === 2, "Up from it with no history goes to the app above as well");
// a press back the way it came, with no app that way, still returns where it was
r = step(S, { id: "keep", i: 1 }, null, 0, 1);
const back = step(S, r.cur, r.last, 0, -1);
ok(r.cur.id === "dock" && back.cur.id === "dock", "from the right-hand card too, Up stays in the dock: " + JSON.stringify([r.cur, back.cur]));
const S1 = [S[0], { id: "dock", box: at(520, 892, 880, 128), inner: [at(549, 900, 112, 112), at(691, 900, 112, 112)] }];
r = step(S1, { id: "keep", i: 0 }, null, 0, 1);
const back1 = step(S1, r.cur, r.last, 0, -1);
ok(r.cur.id === "dock" && back1.cur.id === "keep" && back1.cur.i === 0, "a dock on one row: Down then Up still goes back to the same Keep watching card");

console.log("OK: " + n + " checks");
