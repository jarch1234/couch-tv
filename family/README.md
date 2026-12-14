# Family home screen

This is a couch-tv layout for one Samsung TV, in the style of the Night and Golden hour homes (`docs/screens/home-night.jpg`, `docs/screens/home-golden.jpg`). It is built from couch-tv's own widgets and settings:

- the built in photo scenes, with their hills drawn in front of a big glass clock;
- **Follow the sun** (`home.sun_sync`): Dawn in the morning, Golden hour by day, Night after dark;
- the people at the top left, the date in a small glass pill over the clock;
- the **Scores** widget on college football for one team, at the top right. OK opens the games, where each one is on, and the team's conference table;
- Keep watching as poster cards, hidden when there is nothing to keep watching;
- the **agenda** widget (Today), at the bottom right. OK opens the day's events beside this month and next;
- a rounded glass dock: the Apple TV on HDMI 1, then Netflix, YouTube and Disney+. The focused app lifts a little with a soft shadow;
- **Hide rows when idle** (`home.idle_photo_seconds`): after 10 seconds without a press, the dock, Keep watching and the people fade, leaving the photo, the clock and the cards. Any press brings them back;
- the **Lighter home** (`home.lighter`): no live blur anywhere, so a 2020 Samsung keeps up (see "Glass on this TV" below).

Disney+ and Apple TV+ are on the Apple TV, on HDMI 1 (the Sonos Beam is on HDMI 2, the ARC port). OK on the Apple TV tile in the dock switches the TV to HDMI 1.

The names and shows in `config.family.example.json` are made up. Clemson is a public team name. Put the household's real names in a file git ignores.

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

1. Replace `design.background` and `design.objects` with the example's. Leave `design.family` as it is: nothing in this design reads it (the kid rows below are kept for later).
2. In `home`, copy `look`, `scenes`, `sun_sync`, `sun_rotate_minutes`, `clock`, `lighter` and `idle_photo_seconds`, and set `home.inputs` to the Apple TV on port 1 (with its `image`).
3. Keep your own `people`, `weather`, `tvs` and `bridge`.

## The people chips

The names on the people chips at the top left come from the top level `people` block of the config:

```json
"people": [
  { "id": "parent-a", "name": "Parent A" },
  { "id": "parent-b", "name": "Parent B" },
  { "id": "kids", "name": "Kids", "kid": true }
]
```

The example's names are placeholders. Set them to the household's real names in the local config only. Never commit them.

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

The Scores widget with `"league": "ncaaf"` (College football) and `"team": "Clemson"`. On the home it stays compact: the team's game first, or its last result. OK opens the detail:

- the games, the team's first, each with where it is on ("On ESPN"), from ESPN's scoreboard;
- the team's conference table (for Clemson, the ACC), from the same ESPN standings the Your team picker already reads once a week, with the team's row highlighted.

Any team works: change `team`. The table is the one with that team in it.

## The Today card (calendar)

The built in agenda widget. Its calendar link is entered on the TV (OK on the card while it says Press OK to set it up), is kept on the TV only, and the bridge reads the calendar for it (`POST /api/calendar`, docs/CONFIG.md). There is no calendar link in this folder, and none goes in the config. With no calendar yet, the card says Press OK to set it up.

OK opens the day's events beside this month and next (`"wstart": "sun"`: weeks start on Sunday). Back closes it.

## The dock and the Apple TV

`home.inputs` pins the Apple TV on port 1, with the Apple TV picture (`app-icons/appletv.png`). The dock names it `input:HDMI_1`, the id the home gives HDMI 1 on a Samsung, which lists no inputs of its own. OK on it goes through the home's own input switch (`TV.openInput("HDMI_1")`, `tizen.tvwindow` on the Samsung), not a remote key. A remote's HDMI key is ignored on this TV, and the TV leaves an input whose device is asleep out of its list of connected inputs, so the app asks for the port anyway.

The focused app lifts with a soft shadow instead of the white ring (`tv-home/web/own/family.css`).

## Hide rows when idle

`home.idle_photo_seconds: 10` is the home's own setting (Hide rows when idle in Home settings: 5, 10, 15, 30 or 60 seconds, or 0 for off). After that many seconds without a press, the dock, Keep watching and the people fade. The clock, the date and the cards stay. The next press only brings them back: it does not also move or open anything.

## Kid rows (kept, not used)

`tv-home/web/own/kidrow.js` still draws a child's row (a name and poster cards, or a styled empty row), from `design.family.kids`. The example design does not use it. To bring a row back, add an object `{"type": "widget", "kind": "kidrow", "opts": {"kid": "<id>"}}` with its own place. The design gate drops options it does not know, so the row also reads the same id from the config the page was given.

## After a change

A change to the layout, the people, the team or the home settings needs a restart of the bridge only. The TV picks the new config up from the bridge.

A change to anything in `tv-home/web/` (the widgets, `own/family.css`) is inside the Samsung app. Rebuild and reinstall:

```sh
.venv/bin/python samsung/build.py --bridge <bridge url>
```

Then install the new `build/samsung/CouchTV.wgt` the way the Samsung guide says. Use the bridge computer's address in place of `<bridge url>`, for example `http://<that computer>:5400`.

## Pictures of the home

`tests/family_home_shots.mjs` draws the example on the real TV page in headless Chromium, at 1920x1080, for each state (empty, night, dawn, golden, a focused dock app, idle, the Scores detail, the Today card, the agenda detail). ESPN's answers come from recorded files in `tests/fixtures/widgets-data/`, and the calendar shows the page's demo events:

```sh
COUCHTV_PLAYWRIGHT=<a folder whose node_modules has playwright> node tests/family_home_shots.mjs build/family-shots
```

## Phase 2: a Linux box that stays on

When the bridge moves to a Linux computer that stays on at home:

1. Copy the config file (the one the bridge is using) onto that computer. Do not commit it.
2. On that computer, set `COUCH_CONFIG` to the copied file and `COUCH_DATA` to a folder for the bridge's runtime files (history, the Samsung token). Both can sit anywhere you choose. The example service file is `bridge/examples/couch-tv-bridge.service.example`: copy it, change the paths inside the copy, then enable it with systemd the way that file's comment says.
3. Rebuild the Samsung app with `--bridge` set to the new computer's address, and reinstall it on the TV. The app keeps the address it was built with until you do this.

Nothing in this folder hardcodes a home path or a real address. The example config uses documentation addresses only (`192.0.2.10` and `192.0.2.20`).
