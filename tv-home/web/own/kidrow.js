// One child's shows, as a labelled row of poster tiles. Display only: OK focuses a tile and does nothing else.
// Plain elements, no blur, no animation. Safe on a 1920x1080 Tizen 5.5 set.
(function () {
  "use strict";

  function colFor(app) {
    var k = String(app || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (k.indexOf("netflix") >= 0) return "#b20710";
    if (k.indexOf("youtube") >= 0) return "#c40000";
    if (k.indexOf("hulu") >= 0) return "#0d7a45";
    return "#2c2c34";
  }

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }

  function draw(root, o, b, env) {
    var Fam = window.CouchFamily;
    var id = Fam ? Fam.kidIdOf(o) : (o && o.opts && o.opts.kid);
    var one = Fam ? Fam.kid(id) : null;
    if (!one && env && env.demo) one = { id: "demo", name: "Kid", shows: [{ title: "A sample show", app: "Netflix" }] };
    var name = one && one.name ? String(one.name) : "Shows";
    var shows = Fam ? Fam.showsOf(one) : [];
    var tall = !b || b.h >= 140;

    root.setAttribute("data-family-kid", id ? String(id) : "");
    root.style.overflow = "hidden";

    var box = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:horizontal;-webkit-flex-direction:row;flex-direction:row;-webkit-box-align:stretch;-webkit-align-items:stretch;align-items:stretch;width:100%;height:100%;box-sizing:border-box;overflow:hidden;");
    var label = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-flex:0 0 220px;flex:0 0 220px;width:220px;padding:0 16px 0 8px;box-sizing:border-box;overflow:hidden;");
    var nameEl = el("div", "font-size:" + (tall ? 32 : 28) + "px;font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;", name);
    label.appendChild(nameEl);

    var row = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:horizontal;-webkit-flex-direction:row;flex-direction:row;-webkit-box-flex:1;-webkit-flex:1 1 auto;flex:1 1 auto;min-width:0;height:100%;overflow:hidden;");
    if (!shows.length) {
      row.appendChild(el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;font-size:24px;font-weight:600;opacity:0.85;", "Nothing to watch yet"));
    } else {
      for (var i = 0; i < shows.length; i++) {
        var s = shows[i];
        var card = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:end;justify-content:flex-end;-webkit-box-flex:1;-webkit-flex:1 1 0;flex:1 1 0;min-width:0;margin-right:" + (i === shows.length - 1 ? "0" : "12px") + ";padding:10px 12px;border-radius:12px;background:" + colFor(s.app) + ";color:#fff;overflow:hidden;box-sizing:border-box;");
        card.setAttribute("data-act", "family");
        card.setAttribute("data-arg", String(i));
        card.setAttribute("data-name", s.title);
        card.appendChild(el("div", "font-size:24px;font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", s.title));
        if (s.app) card.appendChild(el("div", "font-size:24px;font-weight:500;line-height:1.15;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0.9;", s.app));
        row.appendChild(card);
      }
    }
    box.appendChild(label);
    box.appendChild(row);
    root.appendChild(box);
    return root;
  }

  if (window.CouchWidgets) window.CouchWidgets.define("kidrow", draw);
})();
