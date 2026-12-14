# Family home screen

This is a couch-tv layout for one Samsung TV: a clock, the date and the weather, the people, Keep watching, one row of shows for each child, a game day card, and a dock of Netflix, YouTube and Hulu.

Disney+ and Apple TV+ are not tiles on the Samsung. They live on the Apple TV, which is an HDMI input tile labelled for them. OK on the game day card opens that input.

The names, shows and the game in `config.family.example.json` are made up. Put the real ones in a file git ignores.

## Use the example

From the couch-tv folder:

```sh
cp family/config.family.example.json config.json
```

`config.json` is already gitignored. Edit the copy: the TV's address, replace `SET_YOUR_TV_MAC` with the TV's MAC, the bridge computer's address, the town, and `design.family`. The example keeps the MAC as that word on purpose: a MAC written out, even a made-up one, is what the privacy scan looks for.

Or leave `config.json` as it is and point the bridge at another file:

```sh
export COUCH_CONFIG=/path/to/your-config.json
```

The bridge reads `COUCH_CONFIG` when that variable is set, and `config.json` in the couch-tv folder otherwise.

## Where the real family data goes

The TV reads `design.family` from the config the bridge loads. That block has the children (`kids`, each with an `id`, a `name` and `shows` of `{title, app}`) and `gameday` (`team`, `colours`, `ok_target`, `games`).

Keep the real lists in either of these, both gitignored:

- `family/family.json`, a scratch copy of the `design.family` object. The bridge does not read this file. Paste it into `design.family` in the config the bridge loads.
- the local `config.json` (or the file `COUCH_CONFIG` names), which is what the TV actually gets.

Do not commit real names, addresses, or that file.

Each kid row widget has `opts.kid` set to that child's `id`. The design gate drops options it does not already know, so the row also reads the same id from the config the page was given.

`ok_target` says what OK on the game day card opens:

- `{"type":"input","port":2}` opens HDMI 2. Leave it out and the card uses the Apple TV input in `home.inputs`, or port 1 if there is none.
- `{"type":"app","id":"netflix"}` opens that app, the same way an app tile does.

OK goes through the same path as an app tile or an HDMI tile (`data-act="app"`). An HDMI port only opens when that input is still in the TV's dock list, which it is when `home.inputs` names it and the design does not hide the dock element. The example is set up that way. The dock you see is the dock widget; the TV's own dock stays in the list so the input can be opened, and widget mode hides it on screen.

OK on a child's show does nothing yet. It only shows which tile has the focus.

## After a change

A change to the layout or to `design.family` (names, shows, the game, colours, which HDMI port) needs a restart of the bridge only. The TV picks the new config up from the bridge.

A change to the widget JavaScript (`tv-home/web/own/`) is inside the Samsung app. Rebuild and reinstall:

```sh
.venv/bin/python samsung/build.py --bridge <bridge url>
```

Then install the new `build/samsung/CouchTV.wgt` the way the Samsung guide says. Use the bridge computer's address in place of `<bridge url>`, for example `http://<that computer>:5400`.

## Phase 2: a Linux box that stays on

When the bridge moves to a Linux computer that stays on at home:

1. Copy the config file (the one the bridge is using) onto that computer. Do not commit it.
2. On that computer, set `COUCH_CONFIG` to the copied file and `COUCH_DATA` to a folder for the bridge's runtime files (history, the Samsung token). Both can sit anywhere you choose. The example service file is `bridge/examples/couch-tv-bridge.service.example`: copy it, change the paths inside the copy, then enable it with systemd the way that file's comment says.
3. Rebuild the Samsung app with `--bridge` set to the new computer's address, and reinstall it on the TV. The app keeps the address it was built with until you do this.

Nothing in this folder hardcodes a home path or a real address. The example config uses documentation addresses only (`192.0.2.10` and `192.0.2.20`).
