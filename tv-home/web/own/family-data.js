// Family home data for the kid rows (kidrow.js; not in the example design, kept for later).
// Reads design.family from the config the bridge already handed the page
// (window.COUCH_CONFIG). Missing pieces become safe empty defaults.
// ES5 on purpose: a 2020 Samsung (Tizen 5.5) has no optional chaining.
(function (root) {
  "use strict";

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

  // A poster picture: a file shipped with the home (backgrounds/..., the same rule as a design's own
  // background) or a picture written into the config. The bridge drops http(s) links before the TV sees them.
  function imageOf(v) {
    if (typeof v !== "string" || v.length > 4000000) return "";
    if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(v)) return v;
    if (/^backgrounds\/[A-Za-z0-9_][A-Za-z0-9_.\/-]*\.(jpe?g|png|webp)$/i.test(v) && v.indexOf("..") < 0 && v.indexOf("//") < 0) return v;
    return "";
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
      var show = { title: title, app: clean(s.app, 40) };
      var img = imageOf(s.image);
      if (img) show.image = img;
      out.push(show);
    }
    return out;
  }

  // A child's colour: their own `colour`, else one of these by their place in the list.
  var KID_COLOURS = ["#FF9F0A", "#64D2FF", "#30D158", "#BF5AF2", "#FF375F", "#FFD60A"];
  function kidColour(one) {
    if (one && hex(one.colour, "")) return one.colour;
    var list = kids();
    for (var i = 0; i < list.length; i++) if (list[i] === one) return KID_COLOURS[i % KID_COLOURS.length];
    return KID_COLOURS[0];
  }

  // The app a show names ("Netflix", "Disney+"), matched against the app catalogue by name.
  // Answers { id, name, colour, icon } with icon "" when the catalogue has no picture for it.
  var OWN_APPS = { netflix: "#E50914", youtube: "#FF0000", hulu: "#1CE783", disney: "#113CCF", appletv: "#111111", prime: "#00A8E1", max: "#002BE7", peacock: "#111111", paramount: "#0064FF", pbs: "#2638C4" };
  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9+]/g, ""); }
  function appInfo(name) {
    var want = norm(name);
    if (!want) return null;
    var C = root.APP_CATALOGUE, A = root.CouchApps;
    var list = C && C.apps ? C.apps : [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i], names = [x.name, x.id].concat(x.names || []);
      for (var j = 0; j < names.length; j++) {
        if (norm(names[j]) === want) {
          var icon = A && A.iconFor ? A.iconFor(x.id, 120) : (x.icon || "");
          return { id: x.id, name: x.name, colour: hex(x.colour, "#2A2A32"), icon: icon || "" };
        }
      }
    }
    var key = want.replace(/\+/g, "plus").replace(/plus$/, "");
    for (var k in OWN_APPS) {
      if (Object.prototype.hasOwnProperty.call(OWN_APPS, k) && (key === k || key.indexOf(k) === 0)) return { id: "", name: clean(name, 40), colour: OWN_APPS[k], icon: "" };
    }
    return { id: "", name: clean(name, 40), colour: "#3A3A48", icon: "" };
  }

  // "#rrggbb" mixed toward another colour, t from 0 (a) to 1 (b).
  function mix(a, b, t) {
    a = hex(a, "#000000"); b = hex(b, "#000000");
    var out = "#";
    for (var i = 1; i < 7; i += 2) {
      var v = Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t);
      out += (v < 16 ? "0" : "") + v.toString(16);
    }
    return out;
  }
  // Dark words on a light colour, white on a dark one.
  function inkOn(c) {
    c = hex(c, "#000000");
    var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#14141A" : "#FFFFFF";
  }

  // The kid row's focus and card looks, added to the page once. Plain CSS an old TV engine
  // knows: no gap, no aspect-ratio, no backdrop blur. The focus ring is a box-shadow so it follows the
  // rounded corners (an outline on Chromium 69 stays square), and only the scale animates.
  var CSS = [
    ".fam-card{position:relative;overflow:hidden;border-radius:18px;background:#24242c;color:#fff;-webkit-transition:-webkit-transform .16s ease-out;transition:transform .16s ease-out;box-shadow:0 8px 18px rgba(0,0,0,.35)}",
    ".fam-card.cw-ifocus{outline:none;z-index:3;-webkit-transform:scale(1.07);transform:scale(1.07);box-shadow:0 0 0 4px #fff,0 18px 36px rgba(0,0,0,.55)}",
    ".fam-card .fam-shade{position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.78) 100%)}",
    ".fam-card .fam-glow{position:absolute;left:0;top:0;right:0;bottom:0;background:radial-gradient(ellipse at 85% 0%,rgba(255,255,255,.22),rgba(255,255,255,0) 60%)}",
    ".fam-ghost{position:relative;overflow:hidden;border-radius:18px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.12)}"
  ].join("");
  function style() {
    var doc = root.document;
    if (!doc || !doc.getElementById || !doc.createElement) return;
    if (doc.getElementById("fam-style")) return;
    var s = doc.createElement("style");
    s.id = "fam-style";
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  root.CouchFamily = {
    family: family,
    kids: kids,
    kid: kid,
    kidIdOf: kidIdOf,
    showsOf: showsOf,
    imageOf: imageOf,
    kidColour: kidColour,
    appInfo: appInfo,
    mix: mix,
    inkOn: inkOn,
    style: style
  };
})(typeof window !== "undefined" ? window : this);
