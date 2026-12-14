// The family calendar layer (tv-home/web/own/family-calendar.js): the arrows move the picked day (Left
// and Right a day, Up and Down a week, across month and year ends and the clock change), the month grid
// starts on the right weekday, OK swaps week and month, and a day's events are the ones that touch it.
// Invented events only. Run: node tests/test_family_calendar.js
process.env.TZ = "America/Chicago";
const assert = require("assert");
const C = require("../tv-home/web/own/family-calendar.js");

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const day = (y, m, d) => new Date(y, m - 1, d).getTime();
const ymd = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };

const SUN = day(2026, 12, 13);
ok(ymd(C.moveDay(SUN, 1, 0)) === "2026-12-14", "Right: the next day");
ok(ymd(C.moveDay(SUN, -1, 0)) === "2026-12-12", "Left: the day before");
ok(ymd(C.moveDay(SUN, 0, 1)) === "2026-12-20", "Down: a week on");
ok(ymd(C.moveDay(SUN, 0, -1)) === "2026-12-6", "Up: a week back");
ok(ymd(C.moveDay(day(2026, 12, 31), 1, 0)) === "2027-1-1", "Right on New Year's Eve: the 1st of January");
ok(ymd(C.moveDay(day(2026, 12, 28), 0, 1)) === "2027-1-4", "Down across the year end");
ok(ymd(C.moveDay(day(2026, 3, 1), -1, 0)) === "2026-2-28", "Left from the 1st of March: the 28th of February");
ok(ymd(C.moveDay(day(2026, 3, 7), 0, 1)) === "2026-3-14", "Down across the clock change (8 March) lands on the same weekday");
ok(ymd(C.moveDay(day(2026, 11, 1), 1, 0)) === "2026-11-2", "Right across the clock going back (1 November)");
let at = SUN;
for (let i = 0; i < 31; i++) at = C.moveDay(at, 1, 0);
ok(ymd(at) === "2027-1-13", "31 presses of Right: a month and a bit later, never a skipped or doubled day");
ok(C.startOf(C.moveDay(SUN + 13 * 3600000, 1, 0)) === day(2026, 12, 14), "a time of day is kept to its day");

// the month grid: blanks before the 1st, then each day once
let cells = C.monthCells(2026, 11, 0);
ok(cells.slice(0, 2).every((x) => x === null) && cells[2] === 1, "December 2026 starts on a Tuesday (weeks from Sunday): " + cells.slice(0, 4));
ok(cells.filter((x) => x !== null).length === 31 && cells[cells.length - 1] === 31, "31 days");
cells = C.monthCells(2026, 11, 1);
ok(cells[0] === null && cells[1] === 1, "weeks from Monday: one blank");
ok(C.monthCells(2026, 1, 0).filter((x) => x !== null).length === 28 && C.monthCells(2028, 1, 0).filter((x) => x !== null).length === 29, "February: 28, and 29 in a leap year");

// the week holding a day
let w = C.weekOf(day(2026, 12, 16), 0);
ok(w.length === 7 && ymd(w[0]) === "2026-12-13" && ymd(w[6]) === "2026-12-19", "the week of Wednesday the 16th, from Sunday: " + w.map(ymd));
w = C.weekOf(day(2026, 12, 13), 1);
ok(ymd(w[0]) === "2026-12-7" && ymd(w[6]) === "2026-12-13", "from Monday, a Sunday ends its week");

// a day's events
const at9 = (d, h) => d + h * 3600000;
const EVS = [
  { title: "Swim lesson", start: at9(SUN, 9), end: at9(SUN, 10) },
  { title: "Bake sale", start: SUN, end: C.moveDay(SUN, 1, 0), allDay: true },
  { title: "Book club", start: at9(SUN, 19), end: at9(SUN, 21) },
  { title: "Late film", start: at9(SUN, -2), end: at9(SUN, 1) },
  { title: "Next week", start: at9(C.moveDay(SUN, 0, 1), 9), end: at9(C.moveDay(SUN, 0, 1), 10) }
];
const on = C.eventsOn(EVS, SUN).map((e) => e.title);
ok(on.join() === "Bake sale,Late film,Swim lesson,Book club", "the day's events, all day first, then by time, one running over midnight included: " + on);
ok(C.eventsOn(EVS, C.moveDay(SUN, 1, 0)).length === 0, "an all day event ends at midnight: nothing the next day");
ok(C.eventsOn(EVS, C.moveDay(SUN, 0, 1)).map((e) => e.title).join() === "Next week", "Down a week shows that day's events");
ok(C.eventsOn(null, SUN).length === 0, "no calendar: no events");

ok(C.nextView("week") === "month" && C.nextView("month") === "week" && C.nextView(undefined) === "month", "OK swaps the week and the month");

console.log("OK: " + n + " checks");
