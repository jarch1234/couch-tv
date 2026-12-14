// One child's shows: the child's avatar and name, then a row of poster cards. A show with an `image`
// draws that picture; one without gets a title card in its app's colour with the app's badge. A child
// with no shows yet gets a row of faint placeholder posters. OK focuses a card and does nothing else.
// Plain elements, no blur, one transform on focus. Safe on a 1920x1080 Tizen 5.5 set (Chromium 69).
(function () {
  "use strict";

  var FLEX = "display:-webkit-box;display:-webkit-flex;display:flex;";
  var ROW = FLEX + "-webkit-box-orient:horizontal;-webkit-flex-direction:row;flex-direction:row;-webkit-box-align:center;-webkit-align-items:center;align-items:center;";
  var COL = FLEX + "-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;";
  var ELL = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
  var CLAMP2 = "display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;";
  var SHADOW = "text-shadow:0 2px 10px rgba(0,0,0,.45);";

  function el(tag, css, text, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }

  function kit() {
    var W = window.CouchWidgets;
    return W && W.kit ? W.kit : null;
  }

  // the app's badge: its own icon on a small rounded tile, or its name on a pill in its colour
  function badge(app, Fam) {
    var info = Fam && Fam.appInfo ? Fam.appInfo(app) : null;
    if (!info) return null;
    var K = kit(), base = window.CouchWidgets && window.CouchWidgets.config ? window.CouchWidgets.config.base || "" : "";
    if (info.icon && K) {
      var b = el("div", "position:absolute;left:12px;top:12px;width:44px;height:44px;border-radius:11px;background:#111 center/cover no-repeat;background-image:url(\"" + base + info.icon + "\");box-shadow:0 2px 8px rgba(0,0,0,.4);");
      b.setAttribute("data-badge", info.name);
      return b;
    }
    var p = el("div", "position:absolute;left:12px;top:12px;max-width:80%;height:36px;line-height:36px;padding:0 12px;border-radius:10px;font-size:23px;font-weight:800;letter-spacing:-.01em;" + ELL +
      "background:" + info.colour + ";color:" + (Fam.inkOn ? Fam.inkOn(info.colour) : "#fff") + ";box-shadow:0 2px 8px rgba(0,0,0,.35);", info.name);
    p.setAttribute("data-badge", info.name);
    return p;
  }

  function card(s, i, w, h, gap, Fam) {
    var info = Fam && Fam.appInfo ? Fam.appInfo(s.app) : null;
    var col = info ? info.colour : "#3A3A48";
    var mix = Fam && Fam.mix ? Fam.mix : function (a) { return a; };
    var c = el("div", "-webkit-flex:none;flex:none;width:" + w + "px;height:" + h + "px;margin-left:" + (i ? gap : 0) + "px;", "", "fam-card");
    var big = h >= 150;
    if (s.image) {
      var base = s.image.indexOf("data:") === 0 || !window.CouchWidgets || !window.CouchWidgets.config ? "" : window.CouchWidgets.config.base || "";
      c.style.backgroundImage = "url(\"" + base + s.image + "\")";
      c.style.backgroundSize = "cover";
      c.style.backgroundPosition = "center";
      c.setAttribute("data-image", "1");
      c.appendChild(el("div", "", "", "fam-shade"));
      c.appendChild(el("div", "position:absolute;left:16px;right:16px;bottom:12px;font-size:" + (big ? 26 : 24) + "px;font-weight:750;line-height:1.15;" + ELL + SHADOW, s.title));
    } else {
      // a title card: the app's colour, deepened toward the bottom, a soft light at the top right
      c.style.background = "linear-gradient(160deg," + mix(col, "#000000", 0.18) + " 0%," + mix(col, "#0B0B12", 0.62) + " 55%," + mix(col, "#08080C", 0.86) + " 100%)";
      c.appendChild(el("div", "", "", "fam-glow"));
      c.appendChild(el("div", "position:absolute;left:16px;right:16px;bottom:14px;font-size:" + (big ? 30 : 26) + "px;font-weight:800;letter-spacing:-.015em;line-height:1.1;" + CLAMP2 + SHADOW, s.title));
    }
    var bd = s.app ? badge(s.app, Fam) : null;
    if (bd) c.appendChild(bd);
    c.setAttribute("data-act", "family");
    c.setAttribute("data-arg", String(i));
    c.setAttribute("data-name", s.title);
    return c;
  }

  // a child with no shows yet: one wider card saying so, then faint posters fading out along the row
  function placeholders(row, name, n, w, h, gap) {
    var wide = Math.min(2 * w + gap, 560);
    var first = el("div", ROW + "-webkit-flex:none;flex:none;width:" + wide + "px;height:" + h + "px;padding:0 24px;", "", "fam-ghost");
    first.setAttribute("data-family-empty", "1");
    var copy = el("div", COL + "min-width:0;");
    copy.appendChild(el("div", "font-size:28px;font-weight:750;line-height:1.15;color:#fff;" + ELL, "No shows yet"));
    copy.appendChild(el("div", "font-size:24px;font-weight:550;line-height:1.25;margin-top:6px;color:rgba(255,255,255,.72);" + ELL, name ? name + "\u2019s picks show up here" : "Picks show up here"));
    var mark = el("div", FLEX + "-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;-webkit-flex:none;flex:none;width:56px;height:56px;border-radius:28px;margin-right:18px;background:rgba(255,255,255,.12);color:rgba(255,255,255,.85);font-size:34px;font-weight:300;line-height:1;", "+");
    first.appendChild(mark);
    first.appendChild(copy);
    row.appendChild(first);
    var used = wide;
    for (var i = 0; i < n && used + gap + w <= row.__room; i++) {
      var g = el("div", "-webkit-flex:none;flex:none;width:" + w + "px;height:" + h + "px;margin-left:" + gap + "px;opacity:" + Math.max(0.25, 0.85 - i * 0.2).toFixed(2) + ";", "", "fam-ghost");
      g.appendChild(el("div", "position:absolute;left:16px;bottom:18px;width:55%;height:14px;border-radius:7px;background:rgba(255,255,255,.12);"));
      g.appendChild(el("div", "position:absolute;left:16px;bottom:42px;width:35%;height:14px;border-radius:7px;background:rgba(255,255,255,.08);"));
      row.appendChild(g);
      used += gap + w;
    }
  }

  function label(one, name, count, h, Fam) {
    var colour = Fam && Fam.kidColour ? Fam.kidColour(one) : "#FF9F0A";
    var size = Math.max(48, Math.min(72, Math.round(h * 0.45)));
    var lab = el("div", ROW + "-webkit-flex:none;flex:none;height:100%;padding-right:20px;overflow:hidden;");
    var ring = el("div", FLEX + "-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;-webkit-flex:none;flex:none;width:" + size + "px;height:" + size + "px;border-radius:50%;background:" + colour + ";color:" + (Fam && Fam.inkOn ? Fam.inkOn(colour) : "#111") + ";font-size:" + Math.round(size * 0.44) + "px;font-weight:800;box-shadow:0 0 0 3px rgba(255,255,255,.9),0 6px 16px rgba(0,0,0,.35);", (name || "?").charAt(0).toUpperCase());
    ring.setAttribute("data-family-avatar", colour);
    lab.appendChild(ring);
    var words = el("div", COL + "min-width:0;margin-left:18px;" + SHADOW);
    words.appendChild(el("div", "font-size:" + (h >= 140 ? 32 : 28) + "px;font-weight:800;letter-spacing:-.01em;line-height:1.1;color:#fff;" + ELL, name));
    words.appendChild(el("div", "font-size:24px;font-weight:550;line-height:1.25;margin-top:4px;color:rgba(255,255,255,.72);" + ELL, count ? (count === 1 ? "1 show" : count + " shows") : "Nothing yet"));
    lab.appendChild(words);
    return lab;
  }

  function draw(root, o, b, env) {
    var Fam = window.CouchFamily;
    if (Fam && Fam.style) Fam.style();
    var id = Fam ? Fam.kidIdOf(o) : (o && o.opts && o.opts.kid);
    var one = Fam ? Fam.kid(id) : null;
    if (!one && env && env.demo) one = { id: "demo", name: "Kid", shows: [{ title: "A sample show", app: "Netflix" }, { title: "Another show", app: "YouTube" }] };
    var name = one && one.name ? String(one.name).slice(0, 40) : "Shows";
    var shows = Fam ? Fam.showsOf(one) : [];
    var w = b && b.w > 0 ? b.w : 1760, h = b && b.h > 0 ? b.h : 160;

    root.setAttribute("data-family-kid", id ? String(id) : "");
    // the focused card grows past its row, so the box must not cut it off
    root.style.overflow = "visible";
    root.style.textAlign = "left";

    var labelW = Math.round(Math.max(220, Math.min(300, w * 0.16)));
    var vpad = Math.max(8, Math.round(h * 0.07));
    var ch = Math.max(60, h - 2 * vpad), cw = Math.round(ch * 16 / 9), gap = 24;
    var room = w - labelW;

    var box = el("div", ROW + "width:100%;height:100%;");
    var lab = label(one, name, shows.length, h, Fam);
    lab.style.width = labelW + "px";
    box.appendChild(lab);

    var row = el("div", ROW + "-webkit-box-flex:1;-webkit-flex:1 1 auto;flex:1 1 auto;min-width:0;height:100%;");
    row.__room = room;
    if (!shows.length) {
      placeholders(row, one ? name : "", 6, cw, ch, gap);
    } else {
      var fit = Math.max(1, Math.floor((room + gap) / (cw + gap)));
      for (var i = 0; i < shows.length && i < fit; i++) row.appendChild(card(shows[i], i, cw, ch, gap, Fam));
    }
    box.appendChild(row);
    root.appendChild(box);
    return root;
  }

  if (window.CouchWidgets) window.CouchWidgets.define("kidrow", draw);
})();
