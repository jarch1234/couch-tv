// The Samsung app's app launch (samsung/app/tizen.js), for the family TV (a 2020 Samsung, Tizen 5.5):
//  - an app the TV says it opened is asked for again through the bridge only when it really did not open:
//    not while it is still starting (the TV lists it as running), and never after couch-tv was off screen
//    in between (the app opened and was left again). A second launch of a slow app froze it (HBO Max);
//  - the Apple TV input (HDMI 1) shows in couch-tv's own window, and Back closes it back to the home.
// Invented app ids only. Run: node tests/test_family_samsung_launch.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const storage = (mem) => ({ getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
const SRC = fs.readFileSync(path.join(__dirname, "../samsung/app/tizen.js"), "utf8");

function tv(opts) {
  const calls = [], timers = [], docOn = {}, winOn = {}, logs = [], shown = [];
  const s = {
    location: { search: "?api=http%3A%2F%2F127.0.0.1%3A5400&tv=example" },
    COUCH_TIZEN: {}, COUCH_TIZEN_APPS: { "com.example.stream": { name: "Example Stream", ids: ["EXAMPLE001.Stream"] } },
    localStorage: storage({}), JSON,
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    tizen: {
      application: Object.assign({ getAppsInfo() {}, launch(id, done) { done(); } }, opts.context ? { getAppsContext: opts.context } : {}),
      tvinputdevice: { registerKey() {} },
      systeminfo: { getPropertyValue(name, done) { done({ connected: [{ type: "HDMI", number: 1 }] }); } },
      tvwindow: { setSource(src, done) { shown.push(src.type + " " + src.number); done(); }, show(done) { done(); }, hide(done) { shown.push("hidden"); done(); } }
    },
    document: {
      hidden: false, addEventListener(t, f) { (docOn[t] = docOn[t] || []).push(f); }, removeEventListener() {}, getElementById() { return null; },
      createElement() { return { style: {}, set textContent(t) {} }; }, body: { appendChild() {} }
    },
    addEventListener(t, f) { (winOn[t] = winOn[t] || []).push(f); },
    XMLHttpRequest: function () {
      this.open = (method, url) => { this.url = url; };
      this.setRequestHeader = () => {};
      this.send = (body) => {
        if (this.url.endsWith("/api/launch")) calls.push(JSON.parse(body));
        if (this.url.endsWith("/api/log")) { try { logs.push(JSON.parse(body)); } catch (e) {} }
      };
    }
  };
  s.window = s;
  vm.createContext(s);
  vm.runInContext(SRC, s);
  const fire = (on, t, e) => (on[t] || []).forEach((f) => f(e));
  return { s, calls, timers, logs, shown, docOn, winOn, fire,
    check() { const t = timers.filter((x) => x.ms === 3500); assert.strictEqual(t.length, 1, "one check after the launch"); t[0].fn(); },
    hide(h) { s.document.hidden = h; fire(docOn, "visibilitychange", {}); } };
}

// 1. the TV still lists the app as running: it is starting, so it is left alone
{
  const t = tv({ context: (done) => done([{ appId: "OTHER.App" }, { appId: "EXAMPLE001.Stream" }]) });
  ok(t.s.TVOS.launch("com.example.stream") === true, "the launch is made on the TV");
  t.check();
  ok(t.calls.length === 0, "a slow app still starting is not launched a second time: " + JSON.stringify(t.calls));
}
// 2. couch-tv went off screen and came back before the check: the app opened and was left
{
  const t = tv({ context: (done) => done([]) });
  t.s.TVOS.launch("com.example.stream");
  t.hide(true); t.hide(false);
  t.check();
  ok(t.calls.length === 0, "the app had the screen once: no second launch on the way back home");
}
// 3. still hidden at the check: the app has the screen
{
  const t = tv({ context: (done) => done([]) });
  t.s.TVOS.launch("com.example.stream");
  t.hide(true);
  t.check();
  ok(t.calls.length === 0, "the app on screen: nothing more");
}
// 4. visible all along and the app not running: it did not open, so the bridge is asked once
{
  const t = tv({ context: (done) => done([{ appId: "OTHER.App" }]) });
  t.s.TVOS.launch("com.example.stream");
  t.check();
  ok(t.calls.length === 1 && t.calls[0].app === "com.example.stream" && t.calls[0].tv === "example", "the bridge opens it: " + JSON.stringify(t.calls));
}
// 5. the TV cannot say what is running (an error, or no such call on an older TV): the bridge is asked, as before
{
  const t = tv({ context: (done, bad) => bad({ name: "UnknownError" }) });
  t.s.TVOS.launch("com.example.stream");
  t.check();
  ok(t.calls.length === 1, "an error reading the running apps: the bridge is asked");
  const t2 = tv({});
  t2.s.TVOS.launch("com.example.stream");
  t2.check();
  ok(t2.calls.length === 1, "no getAppsContext: the bridge is asked");
}
// 6. HDMI 1 (the Apple TV) in couch-tv's own window: Back closes it, and so does couch-tv leaving the screen
{
  const t = tv({});
  ok(t.s.TVOS.openInput("HDMI_1") === true && t.shown[0] === "HDMI 1", "the Apple TV shows in couch-tv's window: " + t.shown);
  const e = { keyCode: 10009, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {} };
  t.fire(t.docOn, "keydown", e);
  ok(t.shown.indexOf("hidden") > 0 && e.defaultPrevented, "Back closes the input window and stays in couch-tv: " + t.shown);
  const t3 = tv({});
  ok(t3.s.TVOS.openInput("HDMI_1.disney") === true && t3.shown[0] === "HDMI 1" && t3.s.TVOS.openInput("HDMI_1.x/y") === false, "the Disney+ tile's HDMI_1.disney opens HDMI 1 too");
  const t2 = tv({});
  t2.s.TVOS.openInput("HDMI_1");
  t2.hide(true);
  ok(t2.shown.indexOf("hidden") > 0, "couch-tv leaving the screen closes the window, so the home is there on return");
}

console.log("OK: " + n + " checks");
