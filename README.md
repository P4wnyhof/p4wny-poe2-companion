# PoE2 Trailguide

> Based on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof). The original app is their work; this fork changes it in its own direction. PoE2 Trailguide is free to use and to change for yourself, but not to redistribute; see [LICENSE](LICENSE).

A lightweight Path of Exile 2 overlay with a campaign route map, a vendor and relic regex builder, and a poe.ninja price lookup.

## How to install
1. Go to **[Releases](https://github.com/raxelz/poe2-trailguide/releases/latest)** and download **PoE2-Trailguide-win64.zip** (under *Assets*).
2. Right-click the zip → **Extract All…** and put the folder anywhere, e.g. your Desktop or `C:\Games`. Don't run it from inside the zip.
3. Open the folder and double-click **PoE2 Trailguide.exe**.
4. Windows may show a blue **"Windows protected your PC"** window because the app isn't code-signed. Click **More info → Run anyway**. You only have to do this once.
5. In PoE2, set **Options → Graphics → Display mode** to **Windowed Fullscreen**, so the overlay can stay on top of the game.
6. The app finds your PoE2 log file (Client.txt) by itself on drives C–H. If the Campaign tab says it can't find it, open ⚙ and click **Auto-detect** or **Browse** (it's in `Path of Exile 2\logs\Client.txt`).

Nothing gets installed: to remove it, delete the folder. Your settings live in `%APPDATA%\PoE2 Trailguide`. If you used P4wny PoE2 Companion before, your settings and progress are copied over the first time you start.

**Updating:** the app tells you when a new version is out (gold ⬆ button at the top). Press **Update now** and it restarts on the new version. Your settings, progress, personal bests and hotkeys carry over. Now and then a version needs the whole app again; the button then says **Download**: extract the new zip and delete the old folder.

## Price check
Hover an item in Path of Exile 2 and press **Ctrl+D** (change it under ⚙ → Hotkeys). The app presses Ctrl+C for you, reads the item text the game copies, and searches the official trade site (pathofexile.com/trade2). A popup shows:
- **Worth about**: a fair price from the cheapest listings (poe.ninja's exchange price for currency-like items)
- the cheapest listings with seller online status and how long they've been listed; hover one to see it next to your own item (icon, name, stats and mods, like in the game) and its seller
- for martial weapons, the weapon's **total DPS** (plus physical / elemental DPS) as a filter, like the trade site
- the item's mods as search filters: tick, untick or change the minimums, then press Search again
- **Open on trade site** to see the full search in your normal browser (where you're logged in, so you can whisper sellers)

**Skill gems:** Ctrl+D on a skill gem opens poe.ninja's builds for that skill right away in an in-app window, scrolled to the support gems the community links with it most.

The popup closes when you click elsewhere; press its **📌** to keep it open until you unpin it, press Esc or close it.

The trade site allows about 5 searches per 10 seconds; the popup shows a countdown if you go faster. Click into the game before pressing the key, so the copy reaches PoE.

## Hotkeys
| Key | Action |
|---|---|
| Ctrl+Shift+Space | Show / hide overlay |
| Ctrl+Shift+X | Click-through on/off (mouse goes to the game). The ⇱ — ✕ buttons stay clickable while it is on. |
| Ctrl+Shift+← / → | Look at the previous / next campaign stop (without a game log: move there) |
| Ctrl+Shift+↓ | Compact mode on/off (also the ⊟ button): just the zone, its level and your next step. Scroll the mouse wheel there to go through the other steps, and hover a step for its picture and tips |
| Ctrl+Shift+P | Speedrun timer: pause / resume |

All hotkeys can be changed under ⚙ → Hotkeys: click a box and press the key; it saves straight away and shows ✓ (active) or ✗ (taken by another program).

The tray icon (gold diamond) also has Show/Hide, Collapse to icon, Economy tracker, Click-through and Quit.

## Collapse to icon
Click **◉** in the top bar and the overlay shrinks to the app's icon at its **top-left corner**.
- **Click** the icon to open the overlay again. It opens with its top-left corner at the icon.
- **Drag** the icon to move it anywhere.
- **Right-click** the icon and choose **📌 Pin icon here**. A pinned icon can't be dragged by accident, and collapsing always sends it back to that spot. Right-click again to unpin. The tray menu has the same option.

## Campaign tab
Focused on what makes your character stronger.
- **Buffs in act** (above the map): every permanent buff in the act (skill points, Spirit, life, resistances, ascendancies and so on).
- **League steps**: the steps for the Conquerors of Wraeclast league (Varric’s quests, the army and its battles) are tagged `"league": "conquerors"` in route.json and are optional extras. Turn off **Conquerors of Wraeclast league steps** in Settings → Notifications if you play another league: they are then left out of the route completely (not listed, suggested or counted).
- **Optional steps** are marked "Optional". Press **Snooze** on one (in the full window or in compact mode) to stop being offered it without ticking it: it stays in the list of steps, dimmed, with a **Wake** button, and is remembered for that character.
- **Map**: ★ = permanent buff in that zone, ◆ = a free gem or item, gold pulse = you are here. **Inside a circle you see how many pickups you have done: gold = recommended (e.g. 2/3), purple below it = optional (e.g. 1/2). When everything in a zone is done, the circle becomes a green ✓.** A grey circle is a zone you have moved past; a small amber **!** on it means a permanent buff there is not ticked (the game log only tells the app where you went, not what you picked up). The zone header says the same in words, e.g. "Passed: 1 of 3 pickups ticked off".
- **Steps here**: everything to do in the zone as one numbered path, in order, ending with where to go next. The step you're on is highlighted, finished ones are ticked off and shrink to one line (point at one and its details pop up), and what a step gives you (a buff, gem, item or unlock) shows above it. Click a step to tick it off.
- **Pictures** of the event itself (the boss, chest or shrine that gives the reward). Click to enlarge. Pictures: poe2wiki.net, CC BY-NC 3.0.
- **Guide levels**: the recommended level for each zone from GuyThatDies' "How To: Campaign EXP" guide (Mobalytics), checked against your level. ⚡ marks the guide's great-EXP zones.
- **★ Buffs**: the last pill next to the acts lists every permanent buff in the campaign: how many you have collected, the totals still to get and already collected, then one card per act. A collected buff shrinks to a green line, and an act with everything collected folds away (click its title to open it). Click a row to tick it, or its zone name to jump there.
- **Game Settings Recommendations**: a short checklist of game settings worth changing (life bars, screen shake, cursor, loot filter), with the menu path for each. It shows on the Campaign tab during Act I until you press **Skip setup** or **Done**, and is always on the Guides tab, under Tips. On the Campaign tab, click its title to fold it.
- **Notifications** (in ⚙ Settings): on/off switches for the pop-ups and hints below.
- **Finding your way around**: landmarks that lead to exits and bosses, such as trails, roads and glowing roots. The area you're in is shown first, then tricks that work anywhere, then every area by act. Gathered from community guides ([Odealo](https://odealo.com/articles/path-of-exile-2-campaign-guide-act-1-walkthrough), [Maxroll](https://maxroll.gg/poe2/getting-started/path-of-exile-2-campaign-guide), [Definitive Guide](https://www.definitivguide.com/docs/PoE2/Act%203/Jungle%20Ruins)); the text is in `data/wayfinding.json`.
- **Tips**: some steps have a one-line tip underneath, folded until you click it. **Got it** hides that tip for good, and one you came across on an earlier character doesn't come back. **Turn off all tips** hides them all; turn them back on in ⚙ Settings.
- **Vendor reminder**: every 5 levels a card says to check vendors for better items. It goes away when you press **Got it**, or once you have been to town and left. **Don't remind me again** turns it off; you can turn it back on in ⚙ Settings.
- **Missed-buff warning**: if you leave an area without collecting its permanent buff, a message asks whether you got it. The app goes by what is ticked, so tick any buff it didn't detect. Turn it off in ⚙ Settings.
- **"Potentially done" hints** (English game only): when the log has a line that only plays once a step is done (e.g. Geonor after his defeat), that step's row and its map circle pulse green (the circle with a solid green ring, the step with a green highlight and a note; a folded list of steps opens by itself if the step is in it). It is only a suggestion; tick the step to confirm, or right-click it to dismiss the suggestion for good. Rewards the game itself logs ("You have received 2 Passive Skill Points", a permanent resistance) are **ticked for you**, marked "from log"; untick one and the app leaves it alone (unless the game logs that reward again after you unticked it). When the app starts it also looks through the log of your current character (everything since the log last named a different character) in the background, so steps you did earlier get suggested too; steps you already ticked or dismissed are left alone. Steps worded "Enter X" (and "Exit to X", "Teleport to X", "Travel to X", "Sail to X", "Return to X") are ticked when the log shows you arriving in that zone ("teleport back to town" is only suggested), and "Talk to X" steps are suggested when that NPC speaks in that zone. Three kinds of log line are used besides that: spoken lines (a boss after his defeat) and the game's own "You have received …" messages (permanent resistances, skill points). Steps that are "N of something" ("count" in route.json) show a progress pill: click to add one, right-click to take one away, ticked automatically at N/N. Steps get them through an optional "log" entry in route.json: { "who", "say" } or { "recv", "zone" }. Not every step has a line, so many still need a manual tick. Steps and zones can also list what must have happened before them (a "needs" list in route.json: the Memorial Gate opens only with both Key Pieces, Act 2 starts only after Geonor, and so on). When the log shows you at a later point, or you tick it yourself, everything it needs is suggested too, step by step back along the chain. Act 4 is non-linear, so only links the game forces are listed there. The top of the Campaign tab shows which character the progress belongs to ("Tracking: Name · Class · Lv N"). The game log only names a character at a level-up, so the last named one is assumed; click the badge to switch between characters (each keeps its own progress) or to start a new one. When a different name shows up in the log you are asked whether to switch, and entering The Riverbank after the campaign was under way asks whether this is a new character (it gets its real name at its first level-up). Events from the log are held back while it shows a different character than the one you track. In Settings you can switch on **"Show a checklist of what I might have missed when I leave an area"**: when the log moves you on, a panel lists the pickups and bosses of the area (or areas) you just left that are not ticked yet, so you can tick what you did get (or "Tick the N detected") and see what is left to go back for. Each area is only offered once. A zone entry for The Riverbank after later-act zones is treated as a new character, and the older zones are ignored.
- It advances automatically when Client.txt logs "You have entered …". Double-click a stop to set it as current.
League and seasonal content is left out on purpose.

## Guides tab
Links to build guides (mostly on Mobalytics), opened in your browser: well-known build creators in a row you scroll sideways with **‹ ›**, and a second such row with one tile per class: yours first and marked, then Shadow and Duelist, then the rest by popularity. Below them are the starter builds and the tier list. The list is `Builds` in `renderer/app.js`.

Under **Tips** are three tabs: **Fundamentals** (six things worth knowing: crafting, damage bonuses, searching the skill tree, finding your way), **Finding your way around**, and **Game Settings Recommendations**. The app remembers which one you were on.

## Speedrun timer (⏱ tab)
- **You start it, it does the rest**: press ▶ Start (or Ctrl+Shift+P) when your run begins. From then on it splits each act automatically and finishes at your first endgame map. Restarting the app mid-run is fine; it catches up from the log.
- **Splits table**: time per act, total, and difference to your personal best (green = ahead, red = behind, gold = best-ever act).
- **Start / pause / resume**: Ctrl+Shift+P by default (starts a run if none is going). Paused time doesn't count. Optional hotkeys for stop, split and reset can be set under ⚙ → Hotkeys; F-keys work on their own.
- **Hundredths**: the clock runs with hundredths of a second.
- **Mini timer**: collapse (◉) while on the timer tab and the overlay shrinks into a small timer (or from any tab while a run is going) instead of the icon, with ▶/⏸ (start, pause, resume) and ⏹ (stop) buttons. Drag it, click to open, right-click to pin.
- **In compact mode**: once you start a run, the timer sits above your next step, and your time stays there after you stop. **✕** hides it; the Timer tab and ⚙ Settings each have a switch to show it again.

## XP
A badge in the top bar, such as **XP 100%**, shows how much XP the area you're in gives you. Hover it to see the calculation; click it, or open **⚙ Settings → About → How EXP is calculated**, for everything.

Reads your character level (last level-up, searched up to 256 MB back in the log) and the level of every area you enter from the game log, so nothing needs to be typed. It shows instantly:
- your XP multiplier for the current area (green = full, amber = small penalty, red = big penalty)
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

## Pictures (offline cache)
Item and currency pictures are downloaded **once**, saved to `%APPDATA%\PoE2 Trailguide\icon-cache` and loaded from disk from then on, so they also work offline. The folder is capped at 4,000 files (a few MB). To ship pictures with the app instead, copy files from that cache into `resources/app/data/icons` (same names). Those are used first and never downloaded. They are GGG's artwork, so bundling them is your call.

## Updating data (e.g. PoE2 1.0 on Dec 11)
Under ⚙ → **Open data folder**, put an edited `route.json`, `wayfinding.json`, `vendor.json` or `relics.json` there. It overrides the built-in file. No rebuild is needed.

## Develop
`npm install` then `npm start`. The project is plain JS with no build step. `main.js` is the overlay, hotkeys, Client.txt and poe.ninja code. `renderer/` is the UI. `data/` is the route and regex data.

## Publish a new version
1. Set the new number in `package.json` (`npm version 0.13.0 --no-git-tag-version`).
2. In `CHANGELOG.md`, put the changes under a `## 0.13.0` heading. They become the release notes.
3. Commit, then `git tag v0.13.0` and push both the commit and the tag.

GitHub then builds the zip and publishes the release (see `.github/workflows/release.yml`), and the app tells everyone running an older version. To build the zip on your own PC instead: `npm run package` puts it in `dist/`.

To reword the notes of a version that is already out, edit its section in `CHANGELOG.md` and push; the release page follows.

Not affiliated with Grinding Gear Games. Uses only the game log and public web data; no memory reading or input automation.
