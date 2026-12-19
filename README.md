# 🏎️ Forza Car Tracker for Decky

Track which **Forza Horizon 6** and **Forza Horizon 5** cars you own, right in
Steam Gaming Mode, and keep it in step with the
[Forza Car Tracker](https://github.com/K1tsune12/forza-car-tracker) desktop app.

[![Release](https://img.shields.io/github/v/release/K1tsune12/decky-forza-car-tracker?color=4f8cff)](https://github.com/K1tsune12/decky-forza-car-tracker/releases/latest)
![Decky Loader](https://img.shields.io/badge/Decky%20Loader-plugin-c77dff)
![Steam Deck](https://img.shields.io/badge/Steam%20Deck-Gaming%20Mode-1a9fff)
[![Desktop app](https://img.shields.io/badge/desktop%20app-forza--car--tracker-5ad17a)](https://github.com/K1tsune12/forza-car-tracker)

![The car table on the Steam Deck](docs/table.png)

## ✨ Features

- ⚡ **Quick Access panel**: progress per game, the newest series (e.g. *Series 9:
  3 / 7*), shortcuts to the list, the new cars and what you still need, and a
  *Sync now* button.
- 📋 **The desktop table**: the same columns as the PC app (have, make, car,
  type, class with PI, country, collection, extras, series, tags).
- ↕️ **Sort by any column**: tap a column title for ascending, again for
  descending, a third time for the default order.
- 🧱 **Columns**: choose which ones to show (Collection and Extras start hidden
  to fit the screen). Each game keeps its own choice on the Deck.
- 🎚️ **Filters**: All / Missing / Owned, the newest series, and make, type,
  class range, country, collection, extras, year range, series and tag, like
  the desktop app's advanced panel.
- 🚗 **Car details**: press a car to see every column at once (the series with
  its name), mark it owned and add or remove tags.
- 👆 **No accidental marks**: a stray touch while scrolling only opens the card.
  On a controller, **X** marks or unmarks the focused car directly.
- 🔍 **Same search as the desktop app**: `ferrari`, `make:porsche`, `class:A-S1`,
  `added:new`, `-suv`, plus Portuguese and Spanish field names (`marca:`,
  `classe:` / `clase:`, `serie:novo` / `serie:nuevo`, `status:falta`...).
- 💾 **Opens the way you left it**: search, filters, sort and All / Missing / Owned are saved per game on the device, even after a reboot, just like the desktop app.
- 🌍 **Languages**: English, Português (Brasil) and Español (follows Steam by
  default).

![Car details](docs/car.png)

## ⬇️ Install

You need [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader) on
the Deck.

1. Download **decky-forza-car-tracker-vX.Y.Z.zip** from
   [Releases](https://github.com/K1tsune12/decky-forza-car-tracker/releases/latest).
2. In Decky, open **Settings, General** and turn on **Developer mode**.
3. Open **Settings, Developer, Install Plugin from ZIP File** and pick the file.
   (Or paste the release asset's link into **Install Plugin from URL**.)

Updating is the same: install the newer zip over it. Your progress stays in
Decky's settings folder and in your gist.

## ☁️ Cloud sync

Progress syncs through a **secret GitHub gist** on your account, the same one
the desktop app uses:

1. In the desktop app, open **Settings, Cloud sync**, create a token with only
   the `gist` permission and connect.
2. Turn on **Web access** in the desktop app.
3. On the Deck, open the plugin page, **Settings, Find the PC on the network**.
4. In the desktop app, click **Settings, Cloud sync, Pair a device** and type the
   code it shows on the Deck. The plugin copies the sync setup from the PC (no
   long token to type). The pairing code works once and only for 3 minutes; the
   web access code can't be used for this, so sharing it never shares your
   token.

You can also type a token directly. On the Deck the token is stored encrypted
with a key derived from the machine id, so a copy of the file is useless
anywhere else. After that every device syncs by itself a few seconds after a
change and every 5 minutes. Each car keeps the time of its
last change, so marks made on different devices merge without losing anything.
The desktop app's preferences ride along in the same gist (the plugin keeps them
untouched), and every sync that changed something leaves a local copy in the
plugin's settings folder (`backups/`, newest 20), so a reinstall or a reimaged
Deck gets everything back from the gist.

## 🛠️ Build

```bash
pnpm install
python tools/sync_core.py   # copy the shared Python core + car lists from forza-car-tracker
pnpm run build
python tools/make_zip.py    # out/decky-forza-car-tracker-v<version>.zip
```

The backend (`main.py`) runs the desktop app's own modules (`py_modules/`:
`tracker_data.py`, `car_query.py`, `cloud_sync.py`), so search and sync behave
the same everywhere. Data is saved in Decky's settings folder for the plugin.

## ⚠️ Disclaimer

Unofficial fan-made tool. *Forza Horizon* and the car list are property of
Microsoft / Playground Games. Not affiliated with or endorsed by them.
