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
    var tall = !b || b.h >= 120;

    root.style.overflow = "hidden";
    root.style.background = bg;
    root.style.color = "#fff";
    root.style.borderRadius = "16px";

    var target = day.target || { type: "input", port: 1 };
    var arg = day.launchArg || "";
    root.setAttribute("data-ok-target", target.type === "app" ? "app:" + target.id : "input:" + target.port);
    if (arg) {
      root.setAttribute("data-act", "app");
      root.setAttribute("data-arg", arg);
      root.setAttribute("data-name", gameDay ? "Game day" : "Next game");
    }

    var box = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:horizontal;-webkit-flex-direction:row;flex-direction:row;width:100%;height:100%;box-sizing:border-box;overflow:hidden;");
    box.appendChild(el("div", "width:14px;-webkit-flex:0 0 14px;flex:0 0 14px;background:" + accent + ";"));
    var copy = el("div", "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;justify-content:center;-webkit-box-flex:1;-webkit-flex:1 1 auto;flex:1 1 auto;min-width:0;padding:8px 20px;box-sizing:border-box;overflow:hidden;");
    copy.appendChild(el("div", "font-size:" + (tall ? 40 : 28) + "px;font-weight:800;letter-spacing:0.04em;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", kicker));
    if (day.team) copy.appendChild(el("div", "font-size:" + (tall ? 28 : 24) + "px;font-weight:700;line-height:1.15;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", day.team));
    if (game && game.opponent) copy.appendChild(el("div", "font-size:" + (tall ? 32 : 24) + "px;font-weight:700;line-height:1.15;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", "vs " + String(game.opponent)));
    var meta = line(game);
    if (meta) copy.appendChild(el("div", "font-size:24px;font-weight:600;line-height:1.15;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0.92;", meta));
    box.appendChild(copy);
    root.appendChild(box);
    return root;
  }

  if (window.CouchWidgets) window.CouchWidgets.define("gameday", draw);
})();
