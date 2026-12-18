<div align="center">

<img src="docs/banner.svg" alt="PoE2 Trailguide: a companion overlay for Path of Exile 2" width="860">

<br>

[![Latest version](https://img.shields.io/github/v/release/raxelz/poe2-trailguide?style=for-the-badge&label=latest&color=b79a55&labelColor=1b140d)](https://github.com/raxelz/poe2-trailguide/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/raxelz/poe2-trailguide/total?style=for-the-badge&color=b79a55&labelColor=1b140d)](https://github.com/raxelz/poe2-trailguide/releases)
![Windows](https://img.shields.io/badge/platform-Windows-b79a55?style=for-the-badge&labelColor=1b140d)

**[⬇ Download](https://github.com/raxelz/poe2-trailguide/releases/latest)** &nbsp;·&nbsp; **[Install in 1 minute](#-install)** &nbsp;·&nbsp; **[Features](#-what-it-does)** &nbsp;·&nbsp; **[Full reference](docs/REFERENCE.md)** &nbsp;·&nbsp; **[Changelog](CHANGELOG.md)**

</div>

<br>

**PoE2 Trailguide** sits on top of Path of Exile 2 and tells you where to go and what to do next. It reads the game's own log file, so it knows which zone you are in, ticks off what you have done, and walks you through every act, and then through your maps in the endgame. Market prices, a vendor search builder and a speedrun timer are one click away.

It is not a bot and it never touches the game. It only reads `Client.txt` and public web data.

<br>

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/screenshots/campaign.webp" width="270" alt="The campaign map"><br><sub><b>Campaign map</b></sub></td>
<td align="center"><img src="docs/screenshots/character.webp" width="270" alt="The character tab"><br><sub><b>Your character</b></sub></td>
<td align="center"><img src="docs/screenshots/mapping.webp" width="270" alt="Endgame mapping stats"><br><sub><b>Endgame mapping</b></sub></td>
</tr>
</table>
</div>

<br>

## ⚜ Install

1. Download **PoE2-Trailguide-win64.zip** from the **[latest release](https://github.com/raxelz/poe2-trailguide/releases/latest)** (under *Assets*).
2. Right-click the zip → **Extract All…** and put the folder anywhere (your Desktop is fine). Don't run it from inside the zip.
3. Double-click **PoE2 Trailguide.exe**. Windows may say *"Windows protected your PC"* because the app isn't code-signed: click **More info → Run anyway**. You only do this once.
4. In Path of Exile 2, set **Options → Graphics → Display mode** to **Windowed Fullscreen**, so the overlay can stay on top of the game.

That's it. The app finds your game log by itself. If the Campaign tab says it can't, open ⚙ and press **Auto-detect** or **Browse** (it's in `Path of Exile 2\logs\Client.txt`).

<details>
<summary><b>Good to know</b></summary>

- **Nothing gets installed.** To remove it, delete the folder. Settings live in `%APPDATA%\PoE2 Trailguide`.
- **Updating:** a gold ⬆ button appears at the top when a new version is out. Press **Update now** and it restarts on the new version. Your settings, progress, personal bests and hotkeys carry over. Now and then a version needs the whole app again; the button then says **Download**: extract the new zip and delete the old folder.
- **Coming from P4wny PoE2 Companion?** Your settings and progress are copied over the first time you start.

</details>

<br>

## ⚔ What it does

### The campaign, step by step

<img align="right" src="docs/screenshots/campaign.webp" width="300" alt="The campaign map with finished zones in blue">

Every act is a **map of its zones**. Each node is a small stone waypoint:

- **Blue with a check**: everything in that zone is done.
- **A bright ring with a halo and a pulse**: you are here.
- **Blue-grey**: still to do. The numbers inside count what you have picked up (gold = recommended, purple = optional).
- A small **◆** marks a free gem or item, a **★** a permanent buff, and **WP** a Waypoint.

Under the map is **the one thing to do next**, then every step in the zone as a numbered path, with pictures of the boss, chest or shrine that gives the reward.

- It **follows you automatically**: when the log says you entered a zone, the map moves on, and steps the game confirms (a boss dying, a reward you received) are ticked for you.
- **Permanent buffs** (skill points, Spirit, life, resistances) are listed for each act, with a warning if you leave a zone without collecting one.
- **Recommended levels** for every zone, from a well-known campaign EXP guide, checked against your level.
- **Tips, vendor reminders and landmarks** that lead to exits and bosses, for when you are lost. All of it can be switched off.
- Optional steps can be **snoozed**, and the Conquerors of Wraeclast league steps can be turned off if you play something else.

<br clear="right">

### Your character

<img align="left" src="docs/screenshots/character.webp" width="300" alt="The character tab with the switch character column">

The first tab is a card about the character you are playing: class, level, how much of the route is done, where you are, and the next step with a button to the Campaign.

- **Switch character** lives on the right. Every other character is a medallion with its class symbol, name and level. Click one to track it, or use the **‹ ›** arrows to cycle through all of them. Each character keeps its own progress.
- Under it is **your build** from the game's build planner: the recommended gear (with the level the build wears each piece from) and the skills with their support gems, for your level.

<br clear="left">

### Endgame mapping

<img align="right" src="docs/screenshots/mapping.webp" width="300" alt="Mapping statistics by map">

Once the campaign is done, the overlay follows your **maps**. It times each one (the clock keeps running through a trip to the hideout and back), counts your deaths and asks **Success or Failed** when you press **✓ Mark done**. Then it shows you what you have learned:

- **By map** and **By tier**: average and best time, average and total deaths, and your success rate.
- Changes like a stock ticker: ▼ green is better than before, ▲ red is worse.
- A line that names **the best tier for your gear**: the highest one you handle comfortably that still gives full XP at your level. A tier you keep failing is no longer recommended.

<br clear="right">

### A market that makes sense

<img align="left" src="docs/screenshots/prices.webp" width="300" alt="The Market tab with small charts in every row">

Live data from [poe.ninja](https://poe.ninja), with a chart in every row, the period written out, and the list ordered from the biggest gain to the biggest fall.

- Click an item for a **full price chart** (7 days, 14 days, 30 days or the whole season) and **tips**: worth converting, worth keeping, near its high or low, with the **day of the season** and what past leagues usually did.
- **Heatmap** and **Flips** views, a **watchlist** with alerts, and a full-size **economy tracker** window (`Ctrl+Shift+E`).
- **Price check any item**: hover it in the game and press `Ctrl+D`. A popup shows a fair price, the cheapest listings and the mods as search filters, and opens the search on the trade site.
- It asks poe.ninja **at most once a day** and keeps the answer on disk, so it is gentle on their servers.

<br clear="left">

### More

<table>
<tr>
<td width="50%" valign="top">

<img src="docs/screenshots/timer.webp" alt="The speedrun timer" width="100%">

**⏱ Speedrun timer**<br>
Start it when your run begins; it splits every act by itself, compares against your personal best, and finishes at your first map. A tiny floating timer keeps going when the overlay is collapsed.

</td>
<td width="50%" valign="top">

<img src="docs/screenshots/regex.webp" alt="The regex builder" width="100%">

**📜 Regex builder**<br>
Click the stats you want, copy the string, paste it into the vendor, stash or relic search. It counts the 250 characters the game allows and has presets for every act.

</td>
</tr>
<tr>
<td width="50%" valign="top">

<img src="docs/screenshots/guides.webp" alt="The guides tab" width="100%">

**📖 Guides**<br>
Build guides from the best-known creators, sorted by class (yours first), plus short tips on crafting, damage and finding your way, and a checklist of game settings worth changing.

</td>
<td width="50%" valign="top">

<img src="docs/screenshots/compact.webp" alt="Compact mode" width="100%">

**🔍 Compact mode**<br>
Press `Ctrl+Shift+↓` to shrink the overlay to just the zone, its level, your next step and the timer. Scroll the mouse wheel to look at the other steps. Collapse it to a small icon when you need the screen.

</td>
</tr>
</table>

<br>

### Two looks

Pick one in **⚙ Settings → Overlay → Look**. Both fade with the *Background opacity* slider, so you can see the game through them.

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/screenshots/campaign.webp" width="300" alt="Fantasy look"><br><sub><b>Fantasy</b> (default)<br>stone waypoints, engraved slabs and a filigree frame</sub></td>
<td align="center"><img src="docs/screenshots/campaign-minimalist.webp" width="300" alt="Minimalist look"><br><sub><b>Minimalist</b><br>plain dark and quiet</sub></td>
</tr>
</table>
</div>

<br>

## ⌨ Hotkeys

| Key | What it does |
|---|---|
| `Ctrl+D` | Price check the item under your mouse |
| `Ctrl+Shift+Space` | Show / hide the overlay |
| `Ctrl+Shift+X` | Click-through on / off (the mouse goes to the game) |
| `Ctrl+Shift+←` / `→` | Look at the previous / next campaign stop |
| `Ctrl+Shift+↓` | Compact mode on / off |
| `Ctrl+Shift+P` | Speedrun timer: start / pause / resume |
| `Ctrl+Shift+E` | Economy tracker |

Every hotkey can be changed under ⚙ → **Hotkeys**: click a box and press the key. The tray icon (the gold diamond) has the same actions.

<br>

## ❖ More to know

- **Everything, in detail:** the **[full reference](docs/REFERENCE.md)** explains each tab, the log hints, the data files and the offline picture cache.
- **Your data stays yours.** The app reads the game log and public web data (poe.ninja, the trade site's public search, the community wiki). It does not read the game's memory and does not press keys for you, except `Ctrl+C` when you price check.
- **Change the route yourself.** ⚙ → **Open data folder**: drop an edited `route.json`, `wayfinding.json`, `vendor.json` or `relics.json` there and it overrides the built-in one. No rebuild needed.
- **Changelog:** [CHANGELOG.md](CHANGELOG.md) lists what changed in every version.

<br>

## ❦ Credits and licence

PoE2 Trailguide is based on **[P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion)** by **[P4wnyhof](https://youtube.com/@P4wnyhof)**, whose work this grew from. This fork has taken its own direction.

It is **free to use and to change for yourself, but not to redistribute**; see [LICENSE](LICENSE). The parts that come from the original stay under its MIT licence. Route pictures and other third-party material are credited in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).

<sub>Not affiliated with Grinding Gear Games. *Path of Exile* is a trademark of Grinding Gear Games.</sub>
