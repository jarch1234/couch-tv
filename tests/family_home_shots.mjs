// Screenshots of the family home (family/config.family.example.json) on the real TV page, 1920x1080, in
// headless Chromium. Not a test: a picture of each state, to compare before and after a design change.
//   COUCHTV_PLAYWRIGHT=$PWD/tests node tests/family_home_shots.mjs <out folder> [config file]
// States: "empty" (the TV as set up: no calendar yet, nothing to keep watching), "night", "dawn" and
// "golden" (the example at a time of day that makes Follow the sun pick that scene), "focus" (an app in the
// dock focused), "idle" (no press for longer than home.idle_photo_seconds), "scores" (OK on the Scores card:
// the games, where to watch and the team's conference), "today" (the Today card with events, cut out of the
// home), "agenda" (OK on it: the family calendar's week), "month" (OK again, then Right: the month, the
// next day picked) and "weather" (OK on the weather card: the forecast). Calendar events are the page's own demo events
// (?demo=1, which also puts demo scores on the Scores card, so "today" is only the card), never a calendar
// link; the Scores card reads tests/fixtures/widgets-data/espn-ncaaf*.json instead of ESPN.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || path.join(ROOT, "build", "family-shots"));
const CONFIG = path.resolve(process.argv[3] || path.join(ROOT, "family", "config.family.example.json"));
let chromium;
try { chromium = createRequire(path.join(path.resolve(process.env.COUCHTV_PLAYWRIGHT || process.cwd()), "package.json"))("playwright").chromium; }
catch (e) { console.log("SKIP: Playwright is not installed (set COUCHTV_PLAYWRIGHT to a folder that has it)"); process.exit(0); }
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split("?")[0]);
  const f = path.join(ROOT, path.normalize(p).replace(/^(\.\.[/\\])+/, ""));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = "http://127.0.0.1:" + server.address().port + "/tv-home/web/index.html";
const FIX = path.join(ROOT, "tests", "fixtures", "widgets-data");
const SCORES = fs.readFileSync(path.join(FIX, "espn-ncaaf.json"), "utf8"), TABLES = fs.readFileSync(path.join(FIX, "espn-ncaaf-standings.json"), "utf8");

const cfg = JSON.parse(fs.readFileSync(CONFIG, "utf8"));
// Austin in December: Follow the sun picks Dawn in the morning twilight, Golden by day and Night after dark
const AT = { empty: "2026-12-13T19:31:00", night: "2026-12-13T19:31:00", dawn: "2026-12-13T07:20:00",
  golden: "2026-12-13T15:20:00", focus: "2026-12-13T19:31:00", idle: "2026-12-13T19:31:00", scores: "2026-12-13T19:31:00",
  today: "2026-12-13T19:31:00", agenda: "2026-12-13T19:31:00", month: "2026-12-13T19:31:00", weather: "2026-12-13T19:31:00" };
const DEMO = ["today", "agenda", "month"];

const browser = await chromium.launch();
const states = (process.env.SHOTS || "empty,night,dawn,golden,focus,idle,scores,today,agenda,month,weather").split(",");
for (const name of states) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, timezoneId: cfg.weather.timezone || "UTC" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("  page error (" + name + "): " + e.message));
  await page.route(/site\.api\.espn\.com|site\.web\.api\.espn\.com/, (r) =>
    r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: /scoreboard/.test(r.request().url()) ? SCORES : /standings/.test(r.request().url()) ? TABLES : "{}" }));
  // the page's clock starts at that moment and keeps running (home-in.js lifts its black cover after 6 s)
  await page.addInitScript((at) => {
    const Real = Date, shift = new Real(at).getTime() - Real.now();
    function Shifted(...a) { return a.length ? new Real(...a) : new Real(Real.now() + shift); }
    Shifted.prototype = Real.prototype;
    Shifted.now = () => Real.now() + shift;
    Shifted.UTC = Real.UTC; Shifted.parse = Real.parse;
    window.Date = Shifted;
  }, AT[name]);
  // mock.js builds its own config; the example's people, inputs, weather, home and design go over it. Its
  // TV lists inputs of its own; a Samsung lists none, so the Apple TV tile is "input:HDMI_1" as on the TV
  await page.addInitScript((c) => {
    Object.defineProperty(window, "MOCK_INPUTS", { configurable: true, get() { return []; }, set() {} });
    let held;
    Object.defineProperty(window, "COUCH_CONFIG", {
      configurable: true,
      get() { return held; },
      set(v) {
        v = v || {};
        v.people = c.people; v.weather = c.weather; v.country = c.country;
        v.home = Object.assign({}, v.home || {}, c.home); v.design = c.design;
        held = v;
      }
    });
    try { localStorage.clear(); localStorage.setItem("couchtv.wtip.used", "1"); } catch (e) {}
  }, cfg);
  const q = "?mock=1&wx=22,2&place=" + encodeURIComponent(cfg.weather.place) + (name === "empty" ? "&empty" : "") + (DEMO.indexOf(name) >= 0 ? "&demo=1" : "&weblive=1");
  await page.goto(BASE + q);
  await page.waitForTimeout(8000);
  const open = { agenda: "today", month: "today", scores: "scores", weather: "weather" }[name];
  if (open) {
    await page.evaluate((id) => { window.CouchDesign.nav.focus(id); window.CouchDesign.nav.activate(); }, open);
    await page.waitForTimeout(1500);
  }
  if (name === "month") { for (const k of ["Enter", "ArrowRight"]) { await page.keyboard.press(k); await page.waitForTimeout(400); } }
  if (name === "focus") { await page.evaluate(() => window.CouchDesign.nav.focus("dock", 1)); await page.waitForTimeout(800); }
  if (name === "idle") await page.waitForTimeout((cfg.home.idle_photo_seconds || 10) * 1000 + 1500);
  if (process.env.SHOTS_DEBUG) console.log("  " + name + ":", await page.evaluate(() => document.documentElement.className));
  const file = path.join(OUT, name + ".png");
  await page.screenshot(name === "today" ? { path: file, clip: { x: 1380, y: 280, width: 470, height: 560 } } : { path: file });
  console.log("wrote " + file);
  await ctx.close();
}
await browser.close();
server.close();
