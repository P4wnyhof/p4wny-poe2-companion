<div align="center">

<img src="docs/banner.svg" alt="PoE2 Trailguide: a companion overlay for Path of Exile 2" width="860">

<br>

[![Latest version](https://img.shields.io/github/v/release/raxelz/poe2-trailguide?style=for-the-badge&label=latest&color=b79a55&labelColor=1b140d)](https://github.com/raxelz/poe2-trailguide/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/raxelz/poe2-trailguide/total?style=for-the-badge&color=b79a55&labelColor=1b140d)](https://github.com/raxelz/poe2-trailguide/releases)
![Windows](https://img.shields.io/badge/platform-Windows-b79a55?style=for-the-badge&labelColor=1b140d)

**[⬇ Download](https://github.com/raxelz/poe2-trailguide/releases/latest)** &nbsp;·&nbsp; **[Install in 1 minute](#-install)** &nbsp;·&nbsp; **[Features](#-what-it-does)** &nbsp;·&nbsp; **[Full reference](docs/REFERENCE.md)** &nbsp;·&nbsp; **[Changelog](CHANGELOG.md)**

</div>

<br>

**PoE2 Trailguide** sits on top of Path of Exile 2 and tells you where to go and what to do next. It reads the game's own log file, so it knows which zone you are in, ticks off what you have done, and walks you through every act, and then through your maps and your Atlas in the endgame. Market prices, a price check for any item, a coach for earning currency, a vendor search builder and a speedrun timer are one click away.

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

The first tab has three pages:

- **Characters**: a select screen like the game's own. Every character is a framed card with their class, level, where they are in the campaign and a progress bar. Press one to track it; each character keeps its own progress.
- **Build**: your build from the game's build planner, with the recommended gear (and the level the build wears each piece from) and the skills with their support gems, for your level. You can also **import a `.build` file** (as Maxroll and Mobalytics export them).
- **Hall of Fame**: your mapping history as trophies and ranks, from Newcomer up to Atlas Master: maps played, success rate, time in maps, deaths, flawless wins and streaks.

<br clear="left">

### Endgame mapping

<img align="right" src="docs/screenshots/mapping.webp" width="300" alt="Mapping statistics by map">

Once the campaign is done, the overlay follows your **maps**. It times each one (the clock keeps running through a trip to the hideout and back), counts your deaths and asks **Success or Failed** when you press **✓ Mark done**. Then it shows you what you have learned:

- **By map** and **By tier**: average and best time, average and total deaths, and your success rate.
- Changes like a stock ticker: ▼ green is better than before, ▲ red is worse.
- A line that names **the best tier for your gear**: the highest one you handle comfortably that still gives full XP at your level. A tier you keep failing is no longer recommended.
- **👍 / 👎 a map** to keep a list of the maps you like and the ones you don't. A map you liked shines once when you walk into it again.
- **⊘ a run** you left early or that was a fluke, and it stops counting in the averages.

<br clear="right">

### The Atlas, point by point

<img align="right" src="docs/screenshots/atlas.webp" width="300" alt="The Atlas tab: the Core Next steps page">

The **Atlas** tab has a page for each atlas tree: Core, Abyss, Ritual, Breach, Delirium, Expedition, Temple and Hilda. Every passive is a node and its options branch from it. Pick one and it lights up with its drops, each at today's price, so you can see what an option is worth.

- **Core** shows the **Next steps** page, only the path to take (not a list of every passive): the order to take your first 30 points from current 1.0 guides, which passive needs a Gateway, Enigma Chamber or the Burning Monolith first, and alternative routes for mapping, item rarity and bossing.
- **A map of the tree**, drawn as the game has it, with your route on it: the step you are on is numbered, later steps are outlined and taken passives are filled. Press a node to mark it, scroll up and down with the mouse wheel, zoom with Ctrl + wheel or + / −, and drag to move.
- **Mark the passives you have taken**, and the guide moves on to what comes next.
- **Breach** has a step-by-step **How to** (from Ailith's Breachstone to Xesht) and the order to take the **Genesis Tree** for each womb.
- Each option shows the **guides' pick** and tells you when a row is only a guess.

<br clear="right">

### A market that makes sense

<img align="left" src="docs/screenshots/prices.webp" width="300" alt="The Market tab with small charts in every row">

Live data from [poe.ninja](https://poe.ninja), with a chart in every row, the period written out, and the list ordered from the biggest gain to the biggest fall.

- **Search and sort** the list, pick the currency you think in (Divine, Exalted or Chaos), and read the three main rates at the top. Point at an item to see **what it does**, its price and how many fit in a stack.
- **Three carousels of this week's biggest movers**: early, mid and late season currency.
- Click an item for a **full price chart** (7 days, 14 days, 30 days or the whole season) and **tips**: worth converting, worth keeping, near its high or low, with the **day of the season** and what past leagues usually did.
- **Heatmap** and **Flips** views, a **watchlist** with alerts, **★ Favorites** for items you want to remember (paste an item from the game and note what you sold it for), and a full-size **economy tracker** window (`Ctrl+Shift+E`).
- It asks poe.ninja **at most once a day** and keeps the answer on disk, so it is gentle on their servers.

### Price check any item

Hover an item in the game and press `Ctrl+D`. A popup shows a fair price, the cheapest listings and the mods as search filters, and opens the search on the trade site.

- It searches **Instant Buyout and In Person**, like the trade site's default, and finds the right category for shields, tower shields, targes and the rest.
- The price is worked out from listings **spread down the first hundred**, not only the cheapest few, and listings far below the market price (price-fixers) are **dimmed**.
- Hover a listing to see it **next to your own item**, with each mod's roll in green (better) or red (worse).
- Currency, fragments and uniques show their **poe.ninja value with a 7-day chart**. Skill gems have a button to the builds that use them.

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
Click the stats you want, copy the string, paste it into the vendor, stash or relic search. It counts the 250 characters the game allows and has presets for every act, plus groups for flasks and quality.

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
<tr>
<td width="50%" valign="top">

<img src="docs/screenshots/money.webp" alt="The Money tab" width="100%">

**💰 Money**<br>
A coach for the ways to earn currency in the 1.0 money video: Gold into Exalted Orbs, forcing valuable Essences, Doryani's waystones, flasks with two good stats and more. It suggests the one to try next with today's prices, walks you through it step by step and lets you log what you earned.

</td>
<td width="50%" valign="top">

<img src="docs/screenshots/tools.webp" alt="The Tools tab" width="100%">

**🧰 Tools**<br>
The regex builder and the timer, and one-click links to the sites everyone uses: Craft of Exile, poe.ninja, Mobalytics, PoE2DB, Maxroll, Path of Building and the trade site.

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
