// The family home (family/config.family.example.json) on the real TV page, 1920x1080, in headless Chromium:
//  1. OK on the Apple TV tile in the dock switches to HDMI 1 through the app's own input switch
//     (TVOS.openInput, the path a Samsung takes with tizen.tvwindow), never through a remote key;
//  2. Follow the sun (home.sun_sync) picks dawn in the morning, golden in the afternoon and night after dark,
//     and the hills over the clock (#cd-depth), the glass clock's fill and the frosted cards (the scene's
//     pre-blurred copy under Lighter home, no live blur) all show that scene;
//  3. Hide rows when idle (home.idle_photo_seconds) fades the dock, Keep watching and the people, and the
//     next press only brings them back;
//  4. OK on the Scores card: the household's team first, where each game is on, and its conference table;
//  5. OK on the Today card: the day's events beside this month and next (the page's demo events);
//  6. the date is a glass pill, the focused dock app lifts without the ring, an empty Keep watching hides.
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
const SCORES = fs.readFileSync(path.join(FIX, "espn-ncaaf.json"), "utf8"), TABLES = fs.readFileSync(path.join(FIX, "espn-ncaaf-standings.json"), "utf8");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const browser = await chromium.launch();

async function open(at, change, extra) {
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
    try { localStorage.clear(); localStorage.setItem("couchtv.wtip.used", "1"); } catch (e) {}
  }, cfg);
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
  ok(await op("dock") === 0 && await op("keep") === 0 && await op("people") === 0 && await op("clock") === 1 && await op("scores") === 1, "the dock, Keep watching and the people fade; the clock and the cards stay");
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

// 4. OK on the Scores card: the team's game first, where to watch, its conference table
{
  const { page, ctx, errors } = await open("2026-12-13T19:31:00");
  ok(/Clemson/.test(await page.evaluate(() => document.querySelector('.cw-o[data-obj="scores"]').textContent)), "the Scores card shows the household's team");
  await nav(page, "scores");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  const d = await page.evaluate(() => {
    const box = document.querySelector(".cwd-panel") || document.body, txt = box.textContent;
    const rows = Array.prototype.filter.call(box.querySelectorAll("div"), (e) => /^\d+Clemson5-38-4$/.test(e.textContent.replace(/\s+/g, "")));
    return { open: window.CouchDetail.isOpen(), txt, mine: rows.length ? getComputedStyle(rows[0]).fontWeight : "" };
  });
  ok(d.open && /ACC standings/.test(d.txt) && /Miami/.test(d.txt) && /Wake Forest/.test(d.txt), "the detail shows the ACC table");
  ok(d.txt.indexOf("Clemson") < d.txt.indexOf("Prairie View") && /On ESPN/.test(d.txt) && /On ABC/.test(d.txt), "the team's game first, and where each game is on");
  ok(+d.mine >= 700, "the household's team stands out in the table (" + d.mine + ")");
  await page.keyboard.press("Escape");
  ok(!errors.length, "no page errors: " + errors.join(" | "));
  await ctx.close();
}

// 5. OK on the Today card: the day's events beside this month and next (demo events, never a calendar link)
{
  const { page, ctx } = await open("2026-12-13T19:31:00", null, "&demo=1");
  await nav(page, "today");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  const cal = await page.evaluate(() => ({ events: document.querySelectorAll(".cwd-ev").length, months: Array.prototype.map.call(document.querySelectorAll(".cwd-mgrid"), (g) => g.textContent.slice(0, 40)), today: !!document.querySelector(".cwd-mgrid .today") }));
  ok(cal.events >= 1 && cal.months.length === 2 && cal.today, "the day's events, this month (today marked) and next: " + JSON.stringify(cal));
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
