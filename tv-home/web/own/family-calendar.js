// The family calendar (family/README.md): what OK on the Today card or the date opens when the config's
// design.family.calendar is true. It opens on
// today's events in the week view (weeks start as the Today card's wstart says); OK switches between the
// week and the month; the arrows move the picked day (Left and Right a day, Up and Down a week) and the
// left column shows that day's events. Back closes it (widget-detail.js). The events are the same ones
// the Today card reads: the calendar link kept on this TV (never in a design or the config).
// Plain elements, no blur. ES5 on purpose: a 2020 Samsung (Tizen 5.5) runs Chromium 69.
(function (root) {
  "use strict";

  function startOf(ms) { var d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  // one press: Left and Right a day, Up and Down a week (calendar days, so a clock change never skips one)
  function moveDay(ms, dx, dy) { var d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (dx || 0) + 7 * (dy || 0)).getTime(); }
  // the seven days of the week holding ms, from the week's first day (ws: 0 Sunday, 1 Monday)
  function weekOf(ms, ws) {
    var d = new Date(startOf(ms)), back = (d.getDay() + 7 - (ws === 1 ? 1 : 0)) % 7, out = [];
    for (var i = 0; i < 7; i++) out.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + i).getTime());
    return out;
  }
  // a month as the grid draws it: null for the empty places before the 1st, then 1 to the last day
  function monthCells(y, m, ws) {
    var first = (new Date(y, m, 1).getDay() + 7 - (ws === 1 ? 1 : 0)) % 7, days = new Date(y, m + 1, 0).getDate(), out = [];
    for (var i = 0; i < first; i++) out.push(null);
    for (var k = 1; k <= days; k++) out.push(k);
    return out;
  }
  // a day's events, earliest first (all day ones first)
  function eventsOn(evs, dayMs) {
    var s = startOf(dayMs), e = moveDay(s, 1, 0);
    return (evs || []).filter(function (x) { return x && x.start < e && x.end > s; })
      .sort(function (a, b) { return (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || a.start - b.start; });
  }

  var API = { moveDay: moveDay, weekOf: weekOf, monthCells: monthCells, eventsOn: eventsOn, startOf: startOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = API; return; }
  root.CouchFamilyCalendar = API;

  var KINDS = { date: 1, agenda: 1, month: 1 };
  function design() { return (root.COUCH_CONFIG && root.COUCH_CONFIG.design) || {}; }
  function todayCard() {
    var objs = design().objects;
    for (var i = 0; objs && i < objs.length; i++) if (objs[i] && objs[i].kind === "agenda") return objs[i];
    return null;
  }

  function draw(o, env, D) {
    var K = D.kit(), E = D.E, card = o.kind === "agenda" ? o : todayCard() || o, ws = K.weekStart(card, env);
    var today = startOf(K.now().getTime()), sel = today, view = "week";
    var src = env.demo ? { events: K.demoEvents() } : K.agendaEvents(card, env);
    // no calendar on this TV yet: the Today card's own set up page, from the Today card or the date
    if (!src) return D.setup(card, env);
    var evs = src.events || [];
    var note = env.demo || src.events ? "" : src.err ? "Your calendar could not be read" : "Reading your calendar";
    // the TV reads today and the next 7 days (app.js calWindow); other days are not "nothing on"
    function loaded(ms) { return env.demo || (ms >= today && ms < moveDay(today, 8, 0)); }
    function on(ms) { return loaded(ms) ? eventsOn(evs, ms) : []; }

    function when(e) { return e.allDay ? "All day" : K.hhmm(e.start, env); }
    function dayWord(ms) { return ms === today ? "Today" : ms === moveDay(today, 1, 0) ? "Tomorrow" : ms === moveDay(today, -1, 0) ? "Yesterday" : K.DAYS[new Date(ms).getDay()]; }
    function short(ms) { var d = new Date(ms); return K.DAYS[d.getDay()].slice(0, 3) + " " + d.getDate(); }

    // the picked day: its date big, then its events
    function dayCol() {
      var d = new Date(sel), list = on(sel);
      var col = E("div", "fcal-day", "", [E("div", "cwd-label", "color:#ff453a", [dayWord(sel)]),
        E("div", "cwd-huge", "font-size:180px;line-height:.9", [String(d.getDate())]),
        E("div", "cwd-mid", "", [K.MONTHS[d.getMonth()] + " " + d.getFullYear()])]);
      var box = E("div", "fcal-evs", "", []);
      if (note) box.appendChild(E("div", "cwd-text", "", [note]));
      else if (!loaded(sel)) box.appendChild(E("div", "cwd-text", "", ["Events show for today and the next 7 days."]));
      else if (!list.length) box.appendChild(E("div", "cwd-text", "", ["Nothing on."]));
      list.slice(0, 6).forEach(function (e, i) {
        box.appendChild(E("div", "cwd-ev", "", [E("i", "", "background:" + K.EV_COL[i % K.EV_COL.length]), E("span", "cwd-ell", "", [e.title]), E("b", "", "flex:none;margin-left:14px", [when(e)])]));
      });
      if (list.length > 6) box.appendChild(E("div", "cwd-small", "", ["and " + (list.length - 6) + " more"]));
      col.appendChild(box);
      return col;
    }
    function weekView() {
      var days = weekOf(sel, ws), first = new Date(days[0]);
      var rows = days.map(function (ms) {
        var these = on(ms), words = !loaded(ms) ? "" : these.length ? these.slice(0, 3).map(function (e) { return e.title + (e.allDay ? "" : " " + K.hhmm(e.start, env)); }).join(", ") + (these.length > 3 ? ", and " + (these.length - 3) + " more" : "") : "Nothing on";
        var r = E("div", "fcal-row" + (ms === sel ? " sel" : "") + (ms === today ? " today" : ""), "", [E("b", "", "", [short(ms)]), E("span", "cwd-ell", these.length ? "" : "opacity:.55", [words])]);
        r.setAttribute("data-day", String(ms));
        return r;
      });
      return E("div", "fcal-side", "", [D.label(days.indexOf(today) >= 0 ? "This week" : "Week of " + K.MONTHS[first.getMonth()] + " " + first.getDate()), E("div", "fcal-week", "", rows)]);
    }
    function monthView() {
      var d = new Date(sel), y = d.getFullYear(), m = d.getMonth();
      var cells = K.weekHead(ws).map(function (x) { return E("span", "h", "", [x]); });
      monthCells(y, m, ws).forEach(function (k) {
        if (k === null) { cells.push(E("span", "", "", [""])); return; }
        var ms = new Date(y, m, k).getTime(), busy = on(ms).length > 0;
        var c = E("span", (ms === sel ? "sel " : "") + (ms === today ? "today " : "") + (busy ? "busy" : ""), "", [E("b", "", "", [String(k)])]);
        c.setAttribute("data-day", String(ms));
        cells.push(c);
      });
      return E("div", "fcal-side", "", [D.label(K.MONTHS[m] + " " + y), E("div", "fcal-month", "", cells)]);
    }
    function paint() {
      D.clear();
      var body = D.body();
      if (!body) return;
      body.setAttribute("data-view", view);
      body.setAttribute("data-sel", String(sel));
      body.appendChild(D.head("calendar", "Calendar", K.longDate(new Date(sel)), "#ff453a"));
      body.appendChild(E("div", "cwd-row cwd-grow fcal", "", [dayCol(), view === "month" ? monthView() : weekView()]));
      body.appendChild(E("div", "cwd-small fcal-hint", "", [view === "month" ? "OK for the week. Arrows move the day." : "OK for the month. Arrows move the day."]));
    }
    D.key(function (dir, ok) {
      if (ok) { view = view === "month" ? "week" : "month"; paint(); return true; }
      if (dir) { sel = moveDay(sel, dir[0], dir[1]); paint(); return true; }
      return false;
    });
    paint();
  }

  function hook() {
    var Dt = root.CouchDetail;
    if (!Dt || !Dt.define) return;
    Dt.define("famcal", "Calendar", draw, function (kind) { return !!KINDS[kind] && !!(design().family || {}).calendar; });
  }
  if (root.CouchDetail) hook(); else if (root.document) root.document.addEventListener("DOMContentLoaded", hook);
})(typeof window !== "undefined" ? window : this);
