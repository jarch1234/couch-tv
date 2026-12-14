// Family home data for the kid rows and the game day card.
// Reads design.family from the config the bridge already handed the page
// (window.COUCH_CONFIG). Missing pieces become safe empty defaults.
// ES5 on purpose: a 2020 Samsung (Tizen 5.5) has no optional chaining.
(function (root) {
  "use strict";

  var ORANGE = "#F56600";
  var PURPLE = "#522D80";

  function cfg() {
    return (root && root.COUCH_CONFIG) || {};
  }

  function design() {
    var d = cfg().design;
    return d && typeof d === "object" ? d : {};
  }

  function family() {
    var f = design().family;
    return f && typeof f === "object" ? f : {};
  }

  function clean(v, n) {
    if (typeof v !== "string") return "";
    return v.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  }

  function hex(v, fallback) {
    return typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : fallback;
  }

  function kids() {
    var list = family().kids;
    return Object.prototype.toString.call(list) === "[object Array]" ? list : [];
  }

  function kid(id) {
    if (id === undefined || id === null || id === "") return null;
    var want = String(id);
    var list = kids();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === want) return list[i];
    }
    return null;
  }

  // The design gate drops options it does not already list, so opts.kid may be
  // gone by the time the row is drawn. The id is still on the config the page loaded.
  function widgetOpt(id, key) {
    if (!id) return "";
    var objs = design().objects;
    if (!objs || !objs.length) return "";
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o && o.id === id && o.opts && o.opts[key] != null && o.opts[key] !== "") return o.opts[key];
    }
    return "";
  }

  function kidIdOf(o) {
    var fromOpts = o && o.opts && o.opts.kid;
    if (fromOpts) return String(fromOpts);
    return String(widgetOpt(o && o.id, "kid") || "");
  }

  function showsOf(one) {
    var raw = one && one.shows;
    var out = [];
    if (!raw || !raw.length) return out;
    for (var i = 0; i < raw.length && out.length < 8; i++) {
      var s = raw[i];
      if (!s || typeof s !== "object") continue;
      var title = clean(s.title, 80);
      if (!title) continue;
      out.push({ title: title, app: clean(s.app, 40) });
    }
    return out;
  }

  function ymd(d) {
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }

  function parseYmd(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
    if (!m) return 0;
    var y = +m[1], mo = +m[2], day = +m[3];
    if (mo < 1 || mo > 12 || day < 1 || day > 31) return 0;
    return y * 10000 + mo * 100 + day;
  }

  // Today's game wins (GAME DAY). Otherwise the soonest game still ahead. Past games are skipped.
  function pick(games, now) {
    var today = ymd(now || new Date());
    var todayGame = null, next = null;
    var list = Object.prototype.toString.call(games) === "[object Array]" ? games : [];
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      if (!g || typeof g !== "object") continue;
      var n = parseYmd(g.date);
      if (!n) continue;
      if (n === today) {
        if (!todayGame) todayGame = g;
      } else if (n > today) {
        if (!next || n < parseYmd(next.date)) next = g;
      }
    }
    if (todayGame) return { game: todayGame, gameDay: true };
    if (next) return { game: next, gameDay: false };
    return { game: null, gameDay: false };
  }

  function coloursOf(g) {
    var c = g && g.colours;
    c = c && typeof c === "object" ? c : {};
    return { primary: hex(c.primary, ORANGE), secondary: hex(c.secondary, PURPLE) };
  }

  function applePort() {
    var home = cfg().home;
    var inputs = home && home.inputs;
    if (!inputs || !inputs.length) return 1;
    var i, label, it;
    for (i = 0; i < inputs.length; i++) {
      it = inputs[i];
      label = it && it.label ? String(it.label) : "";
      if (/apple\s*tv/i.test(label) && typeof it.port === "number") return it.port;
    }
    for (i = 0; i < inputs.length; i++) {
      if (inputs[i] && typeof inputs[i].port === "number") return inputs[i].port;
    }
    return 1;
  }

  function portOk(n) {
    return typeof n === "number" && n >= 1 && n <= 8 && Math.floor(n) === n;
  }

  // Missing ok_target means the Apple TV HDMI input (home.inputs), or port 1.
  function targetOf(g) {
    var t = g && g.ok_target;
    if (!t || typeof t !== "object") return { type: "input", port: applePort() };
    if (t.type === "app") {
      var id = clean(String(t.id || ""), 40).toLowerCase();
      if (/^[a-z0-9-]{1,40}$/.test(id)) return { type: "app", id: id };
      return { type: "input", port: applePort() };
    }
    var port = t.port;
    if (portOk(port)) return { type: "input", port: port };
    return { type: "input", port: applePort() };
  }

  // The package string app.js already understands: "input:HDMI_<port>" for an HDMI tile,
  // or the package this TV has installed for an app id. `installed` is [{package, name}],
  // the same list the dock uses. CouchApps.resolve picks the Fire, Samsung, webOS or Android
  // package that is actually on the TV. With no list yet, the Android package is the fallback
  // (Samsung keeps those names and maps them), and with no catalogue the id itself.
  function launchArg(target, installed) {
    if (!target || target.type === "input") {
      var port = target && portOk(target.port) ? target.port : 0;
      return port ? "input:HDMI_" + port : "";
    }
    if (target.type !== "app" || !target.id) return "";
    var A = root.CouchApps;
    if (A && A.resolve && installed && installed.length) {
      var hit = A.resolve(target.id, installed);
      if (hit && hit.package) return hit.package;
    }
    if (!A || !A.get) return target.id;
    var app = A.get(target.id);
    var pkgs = app && app.packages && app.packages.android;
    if (pkgs && pkgs.length) return pkgs[0];
    return target.id;
  }

  function gameday(now) {
    var g = family().gameday;
    g = g && typeof g === "object" ? g : {};
    var games = Object.prototype.toString.call(g.games) === "[object Array]" ? g.games : [];
    var picked = pick(games, now);
    var target = targetOf(g);
    return {
      team: clean(g.team, 40),
      colours: coloursOf(g),
      games: games,
      picked: picked,
      target: target,
      launchArg: launchArg(target)
    };
  }

  root.CouchFamily = {
    family: family,
    kids: kids,
    kid: kid,
    kidIdOf: kidIdOf,
    showsOf: showsOf,
    pick: pick,
    coloursOf: coloursOf,
    targetOf: targetOf,
    launchArg: launchArg,
    gameday: gameday,
    defaults: { primary: ORANGE, secondary: PURPLE }
  };
})(typeof window !== "undefined" ? window : this);
