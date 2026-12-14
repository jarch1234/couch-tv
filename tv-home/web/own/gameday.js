// The next game, or today's game marked GAME DAY, in the team's colours.
// OK uses the home's existing app hook (data-act="app"): an HDMI tile is
// "input:HDMI_<port>", an app is the package the dock already launches.
(function () {
  "use strict";

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }

  function line(game) {
    if (!game) return "";
    var bits = [];
    if (game.time) bits.push(String(game.time));
    if (game.channel) bits.push(String(game.channel));
    if (game.date) bits.push(String(game.date));
    return bits.join("  ·  ");
  }

  // The apps on this TV, the same list the dock resolves catalogue ids against.
  function installedOf(env) {
    var W = window.CouchWidgets;
    if (W && typeof W.installedApps === "function") {
      try {
        var list = W.installedApps(env || {});
        if (list && list.length) return list;
      } catch (e) {}
    }
    var data = env && env.data;
    if (typeof data === "function") {
      try { data = data(); } catch (e2) { data = null; }
    }
    return data && data.apps && data.apps.length ? data.apps : [];
  }

  // Four lines plus padding must fit the box. 168px and up uses a 40px headline.
  // A shorter box keeps body words at 24px and gives the leftover to the headline.
  function metrics(h) {
    h = h > 0 ? h : 140;
    var lh = 1.05;
    if (h >= 168) return { pad: 8, kicker: 40, team: 26, opp: 30, meta: 24, gap: 3, lh: lh };
    var pad = 4, gap = 2, body = 24;
    var inner = h - pad * 2;
    var used = body * lh * 3 + gap * 3;
    var kicker = Math.floor(Math.max(24, Math.min(40, (inner - used) / lh)));
    return { pad: pad, kicker: kicker, team: body, opp: body, meta: body, gap: gap, lh: lh };
  }

  function draw(root, o, b, env) {
    var Fam = window.CouchFamily;
    var when = env && env.now ? env.now : new Date();
    var day = Fam ? Fam.gameday(when) : { team: "", colours: { primary: "#F56600", secondary: "#522D80" }, picked: { game: null, gameDay: false }, target: { type: "input", port: 1 }, launchArg: "input:HDMI_1" };
    var colours = day.colours || { primary: "#F56600", secondary: "#522D80" };
    var picked = day.picked || { game: null, gameDay: false };
    var game = picked.game;
    var gameDay = !!picked.gameDay;
    var bg = gameDay ? colours.primary : colours.secondary;
    var accent = gameDay ? colours.secondary : colours.primary;
    var kicker = gameDay ? "GAME DAY" : (game ? "Next game" : "No game coming up");
    var m = metrics(b && b.h);

    root.style.overflow = "hidden";
    root.style.background = bg;
    root.style.color = "#fff";
    root.style.borderRadius = "16px";

    var target = day.target || { type: "input", port: 1 };
    var arg = Fam ? Fam.launchArg(target, installedOf(env)) : (day.launchArg || "");
    root.setAttribute("data-ok-target", target.type === "app" ? "app:" + target.id : "input:" + target.port);
    if (arg) {
      root.setAttribute("data-act", "app");
      root.setAttribute("data-arg", arg);
      root.setAttribute("data-name", gameDay ? "Game day" : "Next game");
    }

    var box = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:horizontal;-webkit-flex-direction:row;flex-direction:row;width:100%;height:100%;box-sizing:border-box;overflow:hidden;");
    box.appendChild(el("div", "width:14px;-webkit-flex:0 0 14px;flex:0 0 14px;background:" + accent + ";"));
    var copy = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;justify-content:center;-webkit-box-flex:1;-webkit-flex:1 1 auto;flex:1 1 auto;min-width:0;padding:" + m.pad + "px 16px;box-sizing:border-box;overflow:hidden;");
    function row(size, weight, text, first) {
      return el("div", "-webkit-flex-shrink:0;flex-shrink:0;font-size:" + size + "px;font-weight:" + weight + ";line-height:" + m.lh + ";margin-top:" + (first ? 0 : m.gap) + "px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", text);
    }
    copy.appendChild(row(m.kicker, 800, kicker, true));
    if (day.team) copy.appendChild(row(m.team, 700, day.team, false));
    if (game && game.opponent) copy.appendChild(row(m.opp, 700, "vs " + String(game.opponent), false));
    var meta = line(game);
    if (meta) copy.appendChild(row(m.meta, 600, meta, false));
    box.appendChild(copy);
    root.appendChild(box);
    return root;
  }

  if (window.CouchWidgets) window.CouchWidgets.define("gameday", draw);
})();
