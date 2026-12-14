// The family home (family/config.family.example.json) on the real TV page, 1920x1080, in headless Chromium:
//  1. OK on the Apple TV+ tile or the Disney+ tile in the dock switches to HDMI 1 through the app's own input switch
//     (TVOS.openInput, the path a Samsung takes with tizen.tvwindow), never through a remote key;
//  2. Follow the sun (home.sun_sync) picks dawn in the morning, golden in the afternoon and night after dark,
//     and the hills over the clock (#cd-depth), the glass clock's fill and the frosted cards (the scene's
//     pre-blurred copy under Lighter home, no live blur) all show that scene;
//  3. Hide rows when idle (home.idle_photo_seconds, 30 s) fades the dock and Keep watching; the date with
//     the clock, the Today card and the weather card stay on screen; the next press only brings them back;
//  4. the Scores card: the household's team, its kickoff in New York time; OK: its game, where it is on,
//     and its conference table;
//  5. OK on the Today card or the date: the family calendar on today (the page's demo events), OK swaps
//     the week and the month, the arrows move the day, Back closes it and then does nothing at the home;
//     OK on the weather card: the forecast;
//  6. the date is a glass pill, the focused dock app lifts without the ring, an empty Keep watching hides;
//  7. a dock with more apps than fit stays one row: the Apple TV first, "+N", the three-dot button.
// Needs Playwright. Without it, it says so and passes:
//   COUCHTV_PLAYWRIGHT=<a folder whose node_modules has playwright> node tests/test_family_home_browser.mjs
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let chromium;
try { chromium = createRequire(path.join(process.env.COUCHTV_PLAYWRIGHT || process.cwd(), "package.json"))("playwright").chromium; }
catch (e) { console.log("SKIP: Playwright is not installed (set COUCHTV_PLAYWRIGHT to a folder that has it)"); process.exit(0); }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => {
  const p = path.normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = "http://127.0.0.1:" + server.address().port + "/tv-home/web/index.html";
const example = JSON.parse(fs.readFileSync(path.join(ROOT, "family", "config.family.example.json"), "utf8"));
const FIX = path.join(ROOT, "tests", "fixtures", "widgets-data");
let SCORES = fs.readFileSync(path.join(FIX, "espn-ncaaf.json"), "utf8");
const TABLES = fs.readFileSync(path.join(FIX, "espn-ncaaf-standings.json"), "utf8");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const browser = await chromium.launch();

async function open(at, change, extra, edits) {
  const cfg = JSON.parse(JSON.stringify(example));
  if (change) change(cfg);
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: cfg.weather.timezone });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript((when) => {
    const Real = Date, shift = new Real(when).getTime() - Real.now();
    function Shifted(...a) { return a.length ? new Real(...a) : new Real(Real.now() + shift); }
    Shifted.prototype = Real.prototype;
    Shifted.now = () => Real.now() + shift;
    Shifted.UTC = Real.UTC; Shifted.parse = Real.parse;
    window.Date = Shifted;
  }, at);
  await page.addInitScript((c) => {
    window.__opened = [];
    window.__keys = [];
    window.TVOS = { openInput(id) { window.__opened.push(id); return true; } };
    // the mock TV lists inputs of its own; a Samsung lists none, so the Apple TV tile is "input:HDMI_1"
    Object.defineProperty(window, "MOCK_INPUTS", { configurable: true, get() { return []; }, set() {} });
    let held;
    Object.defineProperty(window, "COUCH_CONFIG", {
      configurable: true,
      get() { return held; },
      set(v) { v = v || {}; v.people = c.people; v.weather = c.weather; v.country = c.country; v.home = Object.assign({}, v.home || {}, c.home); v.design = c.design; held = v; }
    });
    try { localStorage.clear(); localStorage.setItem("couchtv.wtip.used", "1"); if (c.__edits) localStorage.setItem("couchtv.design.appedits", JSON.stringify({ "dock|dock": c.__edits })); } catch (e) {}
  }, Object.assign({}, cfg, { __edits: edits || null }));
  await page.route("**/api/key", (route) => { page.evaluate(() => window.__keys.push(1)).catch(() => {}); route.fulfill({ status: 200, body: "{}" }); });
  // ESPN's answers are recorded (tests/fixtures/widgets-data): no live calls
  await page.route(/site\.api\.espn\.com|site\.web\.api\.espn\.com/, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
    body: /scoreboard/.test(r.request().url()) ? SCORES : /standings/.test(r.request().url()) ? TABLES : "{}" }));
  await page.goto(BASE + "?mock=1&wx=22,2&place=" + (extra === undefined ? "&weblive=1" : extra));
  await page.waitForFunction(() => document.documentElement.classList.contains("cd-wmode") && document.querySelector('.cw-o[data-obj="dock"] .cw-app'), null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  return { page, ctx, errors };
}
const nav = (page, id, i) => page.evaluate(([a, b]) => window.CouchDesign.nav.focus(a, b), [id, i]);

// 1. the Apple TV tile: OK opens HDMI 1 with the in-app switch (asleep or not: tizen.js asks for the port anyway)
{
  const { page, ctx, errors } = await open("2026-12-13T19:31:00");
  const tile = await page.evaluate(() => { const t = document.querySelector('.cw-o[data-obj="dock"] .cw-app'); return { arg: t.getAttribute("data-arg"), name: t.getAttribute("data-name"), pic: !!t.querySelector('img[src*="appletv"]') }; });
  ok(tile.arg === "input:HDMI_1" && /^Apple TV/.test(tile.name) && tile.pic, "the dock starts with the Apple TV tile, its picture from home.inputs: " + JSON.stringify(tile));
  await nav(page, "dock", 0);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  const calls = await page.evaluate(() => ({ opened: window.__opened, keys: window.__keys.length }));
  ok(calls.opened.length === 1 && calls.opened[0] === "HDMI_1", "OK switched with TVOS.openInput(\"HDMI_1\"): " + JSON.stringify(calls.opened));
  ok(calls.keys === 0, "no remote key was sent for the input");
  const disney = await page.evaluate(() => { const t = document.querySelectorAll('.cw-o[data-obj="dock"] .cw-app')[3]; return { arg: t.getAttribute("data-arg"), name: t.getAttribute("data-name"), pic: !!t.querySelector('img[src*="disney"]') }; });
  ok(disney.arg === "input:HDMI_1.disney" && disney.name === "Disney+" && disney.pic, "the fourth tile is Disney+, an HDMI 1 tile with its picture: " + JSON.stringify(disney));
  await nav(page, "dock", 3);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  const both = await page.evaluate(() => window.__opened);
  ok(both[1] === "HDMI_1.disney", "OK on Disney+ goes to HDMI 1 too (the Samsung opens HDMI_1.disney as port 1): " + JSON.stringify(both));
  ok(!errors.length, "no page errors: " + errors.join(" | "));
  await ctx.close();
}

// 2. Follow the sun: the scene for the time of day, with its hills, its glass clock fill and its frosted cards
for (const [at, want] of [["2026-12-13T07:20:00", "dawn"], ["2026-12-13T15:20:00", "golden"], ["2026-12-13T19:31:00", "night"]]) {
  const { page, ctx, errors } = await open(at);
  const got = await page.evaluate(() => {
    const cs = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e) : null; };
    const glass = Array.prototype.filter.call(document.querySelectorAll("#cd-back span"), (s) => /-glass\.jpg/.test(s.getAttribute("style") || ""))[0];
    const depth = cs("#cd-depth"), card = cs('.cw-o[data-obj="today"] .cw-bg');
    return { scene: (/\bscene-(\w+)/.exec(document.documentElement.className) || [])[1], hills: depth ? depth.backgroundImage : "", hillsOn: depth ? depth.display : "",
      glass: glass ? getComputedStyle(glass).backgroundImage : "", card: card.backgroundImage, blur: card.backdropFilter || card.webkitBackdropFilter || "none" };
  });
  ok(got.scene === want, at + ": Follow the sun shows " + want + ", got " + got.scene);
  ok(got.hillsOn === "block" && got.hills.indexOf("scene-" + want + "-fg.webp") >= 0, want + ": its hills over the clock " + got.hills);
  ok(got.glass.indexOf("scene-" + want + "-glass.jpg") >= 0, want + ": the glass clock " + got.glass);
  ok(got.card.indexOf("scene-" + want + "-glass.jpg") >= 0 && got.blur === "none", want + ": a frosted card is the scene's pre-blurred copy, no live blur: " + got.card + " / " + got.blur);
  ok(!errors.length, "no page errors: " + errors.join(" | "));
  await ctx.close();
}

// Follow the sun changing the scene later on: the hills, the clock's fill and the cards all follow
{
  const { page, ctx } = await open("2026-12-13T19:31:00");
  await page.evaluate(() => { const r = document.documentElement; r.className = r.className.replace(/\bscene-night\b/, "scene-golden"); });
  await page.waitForTimeout(1500);
  const got = await page.evaluate(() => {
    const glass = Array.prototype.filter.call(document.querySelectorAll("#cd-back span"), (s) => /-glass\.jpg/.test(s.style.backgroundImage))[0];
    return [getComputedStyle(document.querySelector("#cd-depth")).backgroundImage, glass ? glass.style.backgroundImage : "", getComputedStyle(document.querySelector('.cw-o[data-obj="today"] .cw-bg')).backgroundImage].join(" | ");
  });
  ok(!/scene-night/.test(got) && (got.match(/scene-golden/g) || []).length === 3, "a scene change reaches the hills, the clock and the cards: " + got);
  await ctx.close();
}

// 3. Hide rows when idle: after home.idle_photo_seconds the rows fade; a press only brings them back
{
  const { page, ctx } = await open("2026-12-13T19:31:00");
  await nav(page, "dock", 1);
  await page.waitForTimeout(example.home.idle_photo_seconds * 1000 + 1500);
  const op = (id) => page.evaluate((i) => +getComputedStyle(document.querySelector('.cw-o[data-obj="' + i + '"] .cw')).opacity, id);
  ok(await page.evaluate(() => document.documentElement.classList.contains("idle-photo")), "no press for " + example.home.idle_photo_seconds + " s: the rows hide");
  ok(await op("dock") === 0 && await op("keep") === 0 && await op("clock") === 1 && await op("scores") === 1, "the dock and Keep watching fade; the clock and the cards stay");
  // always on screen: the date with the clock, Today and the weather, whole and inside the screen
  const always = await page.evaluate(() => ["date", "today", "weather"].map((id) => {
    const w = document.querySelector('.cw-o[data-obj="' + id + '"]'), c = w && w.querySelector(".cw"), r = c ? c.getBoundingClientRect() : null;
    return { id, op: c ? +getComputedStyle(c).opacity : -1, vis: c ? getComputedStyle(c).visibility : "", wrap: w ? getComputedStyle(w).visibility : "", in: !!r && r.left >= 0 && r.top >= 0 && r.right <= 1920 && r.bottom <= 1080 && r.width > 0, words: c ? c.textContent.replace(/\s+/g, " ").trim().slice(0, 40) : "" };
  }));
  ok(always.every((a) => a.op === 1 && a.vis === "visible" && a.wrap !== "hidden" && a.in && a.words), "after the idle fade the date, Today and the weather are still on screen: " + JSON.stringify(always));
  const before = await page.evaluate(() => document.querySelector(".cw-ifocus").getAttribute("data-arg"));
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => ({ idle: document.documentElement.classList.contains("idle-photo"), arg: document.querySelector(".cw-ifocus").getAttribute("data-arg") }));
  ok(!after.idle && await op("dock") === 1, "any press brings them back");
  ok(after.arg === before, "that press only woke the rows, it did not move the focus (" + before + ")");
  // 6. the focused dock app lifts with a soft shadow, no ring
  const lift = await page.evaluate(() => { const c = getComputedStyle(document.querySelector(".cw-ifocus")); return { outline: c.outlineStyle, t: c.transform, shadow: c.boxShadow }; });
  ok(lift.outline === "none" && /matrix\(1\.1, 0, 0, 1\.1, 0, -10\)/.test(lift.t) && /rgba\(0, 0, 0, 0\.5\)/.test(lift.shadow), "the focused app lifts with a soft shadow, no ring: " + JSON.stringify(lift));
  const pill = await page.evaluate(() => { const b = document.querySelector('.cw-o[data-obj="date"] .cw-bg'), r = b.getBoundingClientRect(); return { r: parseFloat(getComputedStyle(b).borderTopLeftRadius), h: r.height }; });
  ok(pill.r >= pill.h / 2 - 1, "the date sits in a pill: " + JSON.stringify(pill));
  await ctx.close();
}

// 4. the Scores card: the team's next game with its kickoff in New York time (the TV is in Austin), then OK:
// its game, where it is on, its conference table
{
  const real = SCORES;
  SCORES = SCORES.replace('"date":"2026-12-29T22:30Z"', '"date":"2026-12-15T22:30Z"');
  const { page, ctx, errors } = await open("2026-12-13T19:31:00");
  SCORES = real;
  const card = await page.evaluate(() => document.querySelector('.cw-o[data-obj="scores"]').textContent.replace(/\s+/g, " "));
  ok(/Clemson/.test(card) && /Tue 5:30pm/.test(card) && !/4:30pm/.test(card), "the Scores card shows the team's next game at 5:30pm New York time, not Austin's 4:30pm: " + card);
  await nav(page, "scores");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  const d = await page.evaluate(() => {
    const box = document.querySelector(".cwd-panel") || document.body, txt = box.textContent;
    const rows = Array.prototype.filter.call(box.querySelectorAll("div"), (e) => /^\d+Clemson5-38-4$/.test(e.textContent.replace(/\s+/g, "")));
    return { open: window.CouchDetail.isOpen(), txt, mine: rows.length ? getComputedStyle(rows[0]).fontWeight : "" };
  });
  ok(d.open && /ACC standings/.test(d.txt) && /Miami/.test(d.txt) && /Wake Forest/.test(d.txt), "the detail shows the ACC table");
  ok(/Clemson/.test(d.txt) && /Oklahoma St/.test(d.txt) && /On ESPN/.test(d.txt) && !/Prairie View/.test(d.txt), "only the team's game, and where it is on");
  ok(+d.mine >= 700, "the household's team stands out in the table (" + d.mine + ")");
  await page.keyboard.press("Escape");
  ok(!errors.length, "no page errors: " + errors.join(" | "));
  await ctx.close();
}

// 5. OK on the Today card or the date: the family calendar (demo events, never a calendar link)
{
  const { page, ctx, errors } = await open("2026-12-13T19:31:00", null, "&demo=1");
  const DAY0 = await page.evaluate(() => new Date(2026, 11, 13).getTime());
  const state = () => page.evaluate(() => {
    const b = document.querySelector(".cwd-in");
    return { open: window.CouchDetail.isOpen(), view: b && b.getAttribute("data-view"), sel: b ? +b.getAttribute("data-sel") : 0, big: b && b.querySelector(".fcal-day .cwd-huge") ? b.querySelector(".fcal-day .cwd-huge").textContent : "",
      events: b ? b.querySelectorAll(".fcal-day .cwd-ev").length : 0, rows: b ? b.querySelectorAll(".fcal-row").length : 0, selToday: !!(b && b.querySelector(".fcal-row.sel.today, .fcal-month .sel.today")),
      cell: b && b.querySelector(".fcal-month .sel") ? +b.querySelector(".fcal-month .sel").getAttribute("data-day") : 0, wmode: document.documentElement.classList.contains("cd-wmode") };
  });
  for (const id of ["today", "date"]) {
    await nav(page, id);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1200);
    const s = await state();
    ok(s.open && s.view === "week" && s.sel === DAY0 && s.big === "13" && s.events >= 1 && s.rows === 7 && s.selToday, "OK on " + id + ": the calendar on today's events, this week beside them: " + JSON.stringify(s));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(700);
    ok(!(await state()).open, "Back closes it");
  }
  await nav(page, "today");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  let s = await state();
  ok(s.view === "month" && s.selToday && s.cell === DAY0, "OK: the month, today picked: " + JSON.stringify(s));
  const day = (d) => page.evaluate((k) => new Date(2026, 11, k).getTime(), d);
  for (const [key, want] of [["ArrowRight", 14], ["ArrowDown", 21], ["ArrowLeft", 20], ["ArrowUp", 13], ["ArrowUp", 6]]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
    s = await state();
    ok(s.view === "month" && s.sel === await day(want) && s.cell === s.sel && s.big === String(want), key + " moves the picked day to the " + want + "th, its events beside the month: " + JSON.stringify(s));
  }
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  s = await state();
  ok(s.view === "week" && s.sel === await day(6) && s.rows === 7, "OK again: that day's week");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  // Back at the home: nothing happens, couch-tv stays as it is
  for (let i = 0; i < 2; i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(250); }
  s = await state();
  ok(!s.open && s.wmode, "Back with nothing open does nothing: the home stays: " + JSON.stringify(s));
  // the weather card: OK opens the forecast, Back closes it
  await nav(page, "weather");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  const wx = await page.evaluate(() => ({ open: window.CouchDetail.isOpen(), txt: (document.querySelector(".cwd-panel") || {}).textContent || "" }));
  ok(wx.open && /High -?\d+°, low -?\d+°/.test(wx.txt) && /Next 24 hours/.test(wx.txt), "OK on the weather card: the forecast: " + wx.txt.slice(0, 80));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  ok(!(await state()).open, "Back closes the forecast");
  ok(!errors.length, "no page errors: " + errors.join(" | "));
  await ctx.close();
}

// 7. a dock with more apps than fit (apps added on the TV): one row, the Apple TV first, "+N", then the
// three-dot button, reached by Right; Up from it goes up the screen (tests/test_family_dock_nav.js has the
// dock that wrapped)
{
  const { page, ctx, errors } = await open("2026-12-13T19:31:00", null, undefined, ["input:HDMI_1", "netflix", "youtube", "disney", "hulu", "max", "prime"]);
  const dock = await page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.cw-o[data-obj="dock"] [data-act]'), (n) => ({ act: n.getAttribute("data-act"), arg: n.getAttribute("data-arg"), top: Math.round(n.getBoundingClientRect().top) })));
  ok(dock.length === 6 && dock[0].arg === "input:HDMI_1" && dock[4].act === "detail" && dock[5].act === "more" && dock.every((x) => x.top === dock[0].top), "one row: the Apple TV first, +N, the three-dot button: " + JSON.stringify(dock));
  await nav(page, "dock", 0);
  for (let i = 0; i < 5; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(150); }
  const at = await page.evaluate(() => document.querySelector(".cw-ifocus").getAttribute("data-act"));
  ok(at === "more", "Right along the dock reaches the three-dot button: " + at);
  ok(!errors.length, "no page errors: " + errors.join(" | "));
  await ctx.close();
}

// nothing to keep watching: the row is hidden
{
  const { page, ctx } = await open("2026-12-13T19:31:00", null, "&empty");
  const keep = await page.evaluate(() => { const k = document.querySelector(".cw-k-keeprow"); return k ? { empty: k.hasAttribute("data-empty"), vis: getComputedStyle(k).visibility } : null; });
  ok(keep && keep.empty && keep.vis === "hidden", "an empty Keep watching is hidden: " + JSON.stringify(keep));
  await ctx.close();
}

await browser.close();
server.close();
console.log("family home browser: " + n + " checks passed");
