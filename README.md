# P4wny PoE2 Companion

A lightweight Path of Exile 2 overlay with a campaign route map, a vendor and relic regex builder, a price checker (Ctrl+D), poe.ninja prices and a speedrun timer.

## ▶ How to use it (2-minute video)

https://github.com/user-attachments/assets/e16b5ab6-d5bf-4e17-8912-371ebe55c24b

**[⬇ Download the latest version](https://github.com/P4wnyhof/p4wny-poe2-companion/releases/latest)** · free, no ads

## How to install
1. Go to **[Releases](https://github.com/P4wnyhof/p4wny-poe2-companion/releases/latest)** and download **P4wny-PoE2-Companion-win64.zip** (under *Assets*).
2. Right-click the zip → **Extract All…** and put the folder anywhere, e.g. your Desktop or `C:\Games`. Don't run it from inside the zip.
3. Open the folder and double-click **P4wny PoE2 Companion.exe**.
4. Windows may show a blue **"Windows protected your PC"** window because the app isn't code-signed. Click **More info → Run anyway**. You only have to do this once.
5. In PoE2, set **Options → Graphics → Display mode** to **Windowed Fullscreen**, so the overlay can stay on top of the game.
6. The companion finds your PoE2 log file (Client.txt) by itself on drives C–H. If the Campaign or XP tab says it can't find it, open ⚙ and click **Auto-detect** or **Browse** (it's in `Path of Exile 2\logs\Client.txt`).

Nothing gets installed: to remove it, delete the folder. Your settings live in `%APPDATA%\P4wny PoE2 Companion`.

**Updating:** the companion tells you when a new version is out (gold ⬆ button at the top). Download the new zip, extract it, and delete the old folder. Your settings, personal bests and hotkeys carry over.

## Regex builder
**Vendor** and **Relics**: click a preset or pick what you want, press Copy, then paste into the game's search with Ctrl+F. Swords (new in 1.0) are under Vendor → Weapon / base types.

## Build tab (local builds)
Shows your own builds from `.build` files (JSON, one file per act), nothing online.
- Default folder: `~/Documents/poe` (Windows: `Documents\poe`). One sub-folder per build. Change it with 📁.
- Stage buttons per file; ● marks the stage picked for you: the later of your campaign act and the first stage that still has gear or gems for your level.
- **Gear totals**: life, resistances, attributes and movement speed the stage's gear adds up to.
- **Next at level N**: the next gems and gear the stage unlocks. On a level-up a message lists what just unlocked, with supports.
- Skills with their supports, gear with mods (click to expand). Items and gems above your level are dimmed and show the level they start at.
- The files are read again each time you open the tab, so edits show up right away.
- **Passive tree**: the stage's passives in gold, the ones new since the previous stage in green. Hover a passive for its stats, scroll to zoom, drag to move, ⤢ for a bigger view. Ascendancy passives are listed under the tree. The tree data (`data/tree.json`) comes from Path of Building; after a patch, refresh it with `node tools/tree-from-pob.js <PathOfBuilding-PoE2>/src/TreeData/<version>/tree.lua`.
- **Vendor regex for <stage>**: picks the Vendor regex options whose patterns match that stage's gear mods and bases. The same is the ★ My build chip next to the Act presets.

## Price check
Hover an item in Path of Exile 2 and press **Ctrl+D** (change it under ⚙ → Hotkeys). The companion presses Ctrl+C for you, reads the item text the game copies, and searches the official trade site (pathofexile.com/trade2). A popup shows:
- **Worth about**: a fair price from the cheapest listings (poe.ninja's exchange price for currency-like items)
- the cheapest listings with seller online status and how long they've been listed
- for martial weapons, the weapon's **total DPS** (plus physical / elemental DPS) as a filter, like the trade site
- the item's mods as search filters: tick, untick or change the minimums, then press Search again
- **Open on trade site** to see the full search in your normal browser (where you're logged in, so you can whisper sellers)

**Skill gems:** Ctrl+D on a skill gem opens poe.ninja's builds for that skill right away in an in-app window, scrolled to the support gems the community links with it most.

The trade site allows about 5 searches per 10 seconds; the popup shows a countdown if you go faster. Click into the game before pressing the key, so the copy reaches PoE.

## Hotkeys
| Key | Action |
|---|---|
| Ctrl+Shift+Space | Show / hide overlay |
| Ctrl+Shift+X | Click-through on/off (mouse goes to the game). The ⇱ — ✕ buttons stay clickable while it is on. |
| Ctrl+Shift+← / → | Previous / next campaign stop |
| Ctrl+Shift+P | Speedrun timer: pause / resume |

All hotkeys can be changed under ⚙ → Hotkeys: click a box and press the key; it saves straight away and shows ✓ (active) or ✗ (taken by another program).

The tray icon (gold diamond) also has Show/Hide, Collapse to icon, Economy tracker, Click-through and Quit.

## Collapse to orb
Click **◉** in the top bar and the overlay shrinks to a small Divine Orb at its **top-left corner**. The orb shows a gold diamond until the picture has been saved once.
- **Click** the orb to open the overlay again. It opens with its top-left corner at the orb.
- **Drag** the orb to move it anywhere.
- **Right-click** the orb and choose **📌 Pin orb here**. A pinned orb can't be dragged by accident, and collapsing always sends it back to that spot. Right-click again to unpin. The tray menu has the same option.

## Campaign tab
Focused on what makes your character stronger.
- **Act header**: every permanent buff in the act (skill points, Spirit, life, resistances, ascendancies and so on).
- **Map**: ★ = permanent buff in that zone, ◆ = a free gem or item, gold pulse = you are here, ✓ = done.
- **Power-ups here**: the zone's permanent buffs first, then guaranteed gems, items, currency and unlocks. Click one to tick it off.
- **Pictures** of the event itself (the boss, chest or shrine that gives the reward). Click to enlarge. Pictures: poe2wiki.net, CC BY-NC 3.0.
- **Guide levels**: the recommended level for each zone from GuyThatDies' "How To: Campaign EXP" guide (Mobalytics), checked against your level. ⚡ marks the guide's great-EXP zones.
- **Route steps**: the walking directions, folded away by default.
- It advances automatically when Client.txt logs "You have entered …". Double-click a stop to set it as current.
League and seasonal content is left out on purpose.

## Speedrun timer (⏱ tab)
- **You start it, it does the rest**: press ▶ Start (or Ctrl+Shift+P) when your run begins. From then on it splits each act automatically and finishes at your first endgame map. Restarting the app mid-run is fine; it catches up from the log.
- **Splits table**: time per act, total, and difference to your personal best (green = ahead, red = behind, gold = best-ever act).
- **Start / pause / resume**: Ctrl+Shift+P by default (starts a run if none is going). Paused time doesn't count. Optional hotkeys for stop, split and reset can be set under ⚙ → Hotkeys; F-keys work on their own.
- **Hundredths**: the clock runs with hundredths of a second.
- **Mini timer**: collapse (◉) while on the timer tab and the overlay shrinks into a small timer (or from any tab while a run is going) instead of the Divine Orb, with ▶/⏸ (start, pause, resume) and ⏹ (stop) buttons. Drag it, click to open, right-click to pin.

## XP tab
Reads your character level (last level-up, searched up to 256 MB back in the log) and the level of every area you enter from the game log, so nothing needs to be typed. It shows instantly:
- your XP multiplier for the current area (green = full, amber = small penalty, red = big penalty), also as a pill in the top bar
- the area-level range that gives you full XP (±3 + level÷16), using the PoE2 formula ((L+5)/(L+5+d^2.5))^1.3 from poe2wiki.net and GuyThatDies' guide (valid up to level 65)
- the guide's recommended level for the zone you're in
- a bar chart of XP % for the area levels around you
- which waystone tiers give full XP at your level
A short warning pops up when you walk into an area that costs XP. You can type other levels to plan ahead.

## Regex tab
Pick options; the string updates live. **Act presets** replace the current button selection (click the active one again to clear it); the buttons a preset uses glow gold, and you can add or remove single buttons afterwards. Press **Copy**, then paste into the vendor, stash or relic search box. PoE2 allows 250 characters.

## Economy tracker (Ctrl+Shift+E, or ⤢ Full in the Prices tab)
A full-size window styled like poe.ninja. It has a category sidebar (all currency-exchange categories and unique items), a sortable table (value, 7-day chart and change, trade volume, most-traded-against currency), a **Show in** unit picker (Divine/Exalted/Chaos), a detail panel with a bigger chart and conversions, a ★ watchlist and 📌 keep-on-top. It refreshes every 15 minutes.

## Prices tab
Live data from poe.ninja, cached for 10 minutes. There are three views:
- **List**: prices with 7-day trend lines. Click two rows to compare them (e.g. "1 Divine = 312 Exalted"). **⇄** switches the price unit.
- **Heatmap**: one tile per item, coloured by 7-day change and sized by trade volume.
- **Flips**: cross-rate gaps (an item that's cheaper or pricier in its most-traded pair than its average value), plus the top risers and fallers. These are ideas only: check in-game before trading.

## P4wny tab
Your latest YouTube videos (from the channel's public feed, with a PoE-only filter), featured builds and an optional support button. Set the support link under ⚙ → Links.
Clicking a build opens the real Mobalytics page in an in-app window (menu: Back, Reload, 📌 Keep on top, Open in browser). Ctrl+click opens your normal browser instead. The window only shows mobalytics.gg; other links go to your browser. If you log in to Mobalytics there, the login is remembered.
Builds come from `data/builds.json`. To update them for every user without a new release, host that file somewhere (e.g. a GitHub Gist "raw" link) and paste the URL into ⚙ → Builds feed.

## Pictures (offline cache)
Item and currency pictures are downloaded **once**, saved to `%APPDATA%\P4wny PoE2 Companion\icon-cache` and loaded from disk from then on, so they also work offline. The folder is capped at 4,000 files (a few MB). To ship pictures with the app instead, copy files from that cache into `resources/app/data/icons` (same names). Those are used first and never downloaded. They are GGG's artwork, so bundling them is your call.

## Updating data (e.g. PoE2 1.0 on Dec 11)
Under ⚙ → **Open data folder**, put an edited `route.json`, `vendor.json` or `relics.json` there. It overrides the built-in file. No rebuild is needed.

## Develop
`npm install` then `npm start`. The project is plain JS with no build step. `main.js` is the overlay, hotkeys, Client.txt and poe.ninja code. `renderer/` is the UI. `data/` is the route and regex data.

Not affiliated with Grinding Gear Games. Uses only the game log and public web data; no memory reading or input automation.
