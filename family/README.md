# Family home screen

This is a couch-tv layout for one Samsung TV, in the style of the Night and Golden hour homes (`docs/screens/home-night.jpg`, `docs/screens/home-golden.jpg`). It is built from couch-tv's own widgets and settings:

- the built in photo scenes, with their hills drawn in front of a big glass clock;
- **Follow the sun** (`home.sun_sync`): Dawn in the morning, Golden hour by day, Night after dark;
- the date in a small glass pill right above the clock;
- the **weather** card at the top left (now, high, low and the sky; from 6pm the built in card looks ahead to tomorrow's high and low). OK opens the forecast;
- the **Scores** widget on college football for one team, at the top right, in New York time. OK opens the team's game, where it is on, and its conference table;
- a **Smart stack** under the weather, taking turns every 20 seconds: a countdown to Christmas, bins, Now playing, Speakers, On this day, Markets (the S&P 500, the Dow and the Nasdaq), NPR News headlines and the built in Control Centre. Each shows its own clean empty state until it has something to show;
- the **Today** card (the agenda widget) at the right. OK on it, or on the date, opens the family calendar;
- Keep watching as poster cards above the dock, hidden when there is nothing to keep watching;
- a rounded glass dock: Apple TV+, Netflix, YouTube and Disney+, with the TV's own app logos (the catalogue's `tv-home/web/app-icons/` where the TV has none). The focused app lifts a little with a soft shadow;
- **Hide rows when idle** (`home.idle_photo_seconds`): after 30 seconds without a press, the dock and Keep watching fade. The clock with its date, the weather, Today and the other cards always stay. Any press brings them back;
- the **Lighter home** (`home.lighter`): no live blur anywhere, so a 2020 Samsung keeps up (see "Glass on this TV" below).

Disney+ and Apple TV+ are on the Apple TV, on HDMI 1 (the Sonos Beam is on HDMI 2, the ARC port). OK on either tile in the dock switches the TV to HDMI 1.

There is no people row: one person (`Family`) owns Keep watching and the phone remote. Nothing else on this home reads the people (the calendar, Today, Scores, the dock, Home settings and the bridge work the same with one).

The names in `config.family.example.json` are made up. Clemson is a public team name. Put the household's real names in a file git ignores.

## Use the example

From the couch-tv folder:

```sh
cp family/config.family.example.json config.json
```

`config.json` is already gitignored. Edit the copy: the TV's address, replace `SET_YOUR_TV_MAC` with the TV's MAC, the bridge computer's address, the town, and the people. The example keeps the MAC as that word on purpose: a MAC written out, even a made up one, is what the privacy scan looks for.

Or leave `config.json` as it is and point the bridge at another file:

```sh
export COUCH_CONFIG=/path/to/your-config.json
```

The bridge reads `COUCH_CONFIG` when that variable is set, and `config.json` in the couch-tv folder otherwise.

### Moving an existing config to this design

A config that already has the family home keeps its own data. Copy only the layout and the home settings from the example:

1. Replace `design.background`, `design.objects` and `design.family` with the example's.
2. In `home`, copy `look`, `scenes`, `sun_sync`, `sun_rotate_minutes`, `clock`, `lighter`, `idle_photo_seconds`, `wx_unit` and `start_focus`, and `inputs` (the Apple TV+ and Disney+ tiles, both HDMI 1).
3. Set `people` to one person. Keep your own `weather`, `tvs` and `bridge`.

## The background: Follow the sun

`design.background` is `{"depth": true}` with no picture. The home's own scenes stay the background, and their hills are drawn in front of the clock widget, which sits on the back layer (`"layer": "back"`).

Which scene shows is the home's own setting:

- `home.scenes`: `["dawn", "golden", "night"]`, the built in scenes with hills.
- `home.sun_sync: true` (Follow the sun in Home settings): the scene follows the sun at `weather.lat` and `weather.lon`. With these three scenes that is Dawn in the morning twilight, Golden hour by day and into the evening, and Night after dark. `sun_rotate_minutes` is how often it looks.

The photo, its hills (`-fg.webp`), the glass clock's fill and the frosted cards (`-glass.jpg`) always change together.

## Glass on this TV

A live blur behind a card (`backdrop-filter`) is what makes glass slow on a TV: about 10 to 12 frames a second with a few glass cards on a 2020 Samsung, and Tizen 5.5's engine (about Chromium 69) has no `backdrop-filter` at all. So this design uses the **Lighter home** (`home.lighter: true`): no live blur anywhere, and app icons without shadows.

Under the Lighter home a glass card shows the scene's frosted copy (`backgrounds/scene-<id>-glass.jpg`, blurred ahead of time, the same picture the glass clock is filled with), lined up with the photo behind it, under the card's tint. It is one picture per card, with no blur and no blend mode. The same happens with Glass set to On, no blur (`home.glass: "lite"`). The liquid glass dock is not used.

## The Scores card

The Scores widget with `"league": "ncaaf"` (College football), `"team": "Clemson"`, `"games": "mine"` and `"zone": "America/New_York"`. The card shows the team's live game, else its next game, else its latest result, with kickoff times in New York time. OK opens the detail:

- the team's games, each with where it is on ("On ESPN"), from ESPN's scoreboard;
- the team's conference table (for Clemson, the ACC), from the same ESPN standings the Your team picker already reads once a week, with the team's row highlighted.

Any team works: change `team`. The table is the one with that team in it.

## The Today card (calendar)

The built in agenda widget. Its calendar link is entered on the TV (OK on the card while it says Press OK to set it up), is kept on the TV only, and the bridge reads the calendar for it (`POST /api/calendar`, docs/CONFIG.md). There is no calendar link in this folder, and none goes in the config. With no calendar yet, the card says Press OK to set it up.

OK on it, or on the date, opens the family calendar (`own/family-calendar.js`, switched on by `design.family.calendar`): today's events on the left, this week on the right. OK swaps the week and the month; the arrows move the picked day (Left and Right a day, Up and Down a week) and show its events. Back closes it. With no calendar yet, OK opens the card's set up page.

## The dock and the Apple TV

`home.inputs` pins two tiles on HDMI 1: Apple TV+ (`"port": 1`, the id `HDMI_1`) and Disney+ (`"id": "HDMI_1.disney"`), each with its picture from `app-icons/`. The dock names them `input:HDMI_1` and `input:HDMI_1.disney` (a Samsung lists no inputs of its own, so the ids stay as written). OK on either goes through the home's own input switch (`TV.openInput`, `tizen.tvwindow` on HDMI 1), not a remote key. A remote's HDMI key is ignored on this TV, and the TV leaves an input whose device is asleep out of its list of connected inputs, so the app asks for the port anyway.

The focused app lifts with a soft shadow instead of the white ring (`tv-home/web/own/family.css`).

## Hide rows when idle

`home.idle_photo_seconds: 30` is the home's own setting (Hide rows when idle in Home settings: 5, 10, 15, 30 or 60 seconds, or 0 for off). After that many seconds without a press, the dock and Keep watching fade. The clock, the date, the weather, Today and the stack stay. The next press only brings them back: it does not also move or open anything.

## Back, and coming back from an app

Back closes whatever is open (a detail, a menu) and otherwise does nothing on the home. Five quick presses, or Back held for about 5 seconds, still switch the design off to couch-tv's own home: the built in way out of a broken design.

OK on Apple TV+ or Disney+ shows HDMI 1 inside couch-tv, and the Samsung remote's Back closes it to the home. Leaving a Samsung app (Netflix, YouTube and the others) goes to Samsung's home, not to couch-tv: while an app is on screen, Tizen 5.5 pauses couch-tv (a web app cannot run in the background), and when the app closes Samsung shows its own home. Nothing on the TV can bring couch-tv back by itself. The bridge opens couch-tv only when the TV is switched on; watching for apps closing would mean reading every app's state over and over, which made some Samsungs blip their sound (#53). The quickest way back is **Home on the phone remote**, which opens couch-tv; on the TV remote, Home, then couch-tv at the front of Samsung's row.

## After a change

A change to the layout, the people, the team or the home settings needs a restart of the bridge only. The TV picks the new config up from the bridge.

A change to anything in `tv-home/web/` (the widgets, `own/`) is inside the Samsung app. Rebuild and reinstall:

```sh
.venv/bin/python samsung/build.py --bridge <bridge url>
```

Then install the new `build/samsung/CouchTV.wgt` the way the Samsung guide says. Use the bridge computer's address in place of `<bridge url>`, for example `http://<that computer>:5400`.

## Pictures of the home

`tests/family_home_shots.mjs` draws the example on the real TV page in headless Chromium, at 1920x1080, for each state (empty, night, dawn, golden, a focused dock app, idle, the Scores detail, the Today card, the calendar's week and month, the forecast). ESPN's answers come from recorded files in `tests/fixtures/widgets-data/`, and the calendar shows the page's demo events:

```sh
COUCHTV_PLAYWRIGHT=<a folder whose node_modules has playwright> node tests/family_home_shots.mjs build/family-shots
```

## Phase 2: a Linux box that stays on

When the bridge moves to a Linux computer that stays on at home:

1. Copy the config file (the one the bridge is using) onto that computer. Do not commit it.
2. On that computer, set `COUCH_CONFIG` to the copied file and `COUCH_DATA` to a folder for the bridge's runtime files (history, the Samsung token). Both can sit anywhere you choose. The example service file is `bridge/examples/couch-tv-bridge.service.example`: copy it, change the paths inside the copy, then enable it with systemd the way that file's comment says.
3. Rebuild the Samsung app with `--bridge` set to the new computer's address, and reinstall it on the TV. The app keeps the address it was built with until you do this.

Nothing in this folder hardcodes a home path or a real address. The example config uses documentation addresses only (`192.0.2.10` and `192.0.2.20`).
