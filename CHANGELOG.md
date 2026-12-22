# Changelog

## 0.13.1
- **Fix: popular supports (Ctrl+D on a gem) opened Standard**, where there are almost no builds. It now always opens the current league's builds on poe.ninja (taken from poe.ninja's own league list, so HC and SSF work too) and jumps to the linked gems.
- **The companion follows the current league automatically** (prices, price check, supports) — e.g. it switches from Standard or an ended league to Conquerors of Wraeclast. A league you pick yourself in the Prices tab sticks.

## 0.13.0
- **Campaign: Acts V and VI (PoE2 1.0)** with every zone in order, area levels, required and optional bosses, and all permanent rewards: Act V gives 4 Weapon Set Passive Skill Points (Thrax and Armando), +40 Spirit (Gemcrust Skull, Blighted Crypt) and 5% maximum Life (Mysterious Vial); Act VI gives 4 more (Oriana and Doryani in the Ziggurat Refuge). Includes the Eternal Pantheon statue-puzzle solution and side-area tips.
- The Interludes are gone (1.0 removed them).
- Zone names and area IDs (G5_ / G6_) checked against a real 1.0 game log, so tracking and the act timer follow you through Acts 5 and 6.
- Speedrun timer finishes when you reach the Ziggurat Refuge after the Beast (or your first map), and a manual start begins in the act you're in.

## 0.12.1
- Swords moved into Vendor → Weapon / base types (Sword (any), One-hand sword, Two-hand sword); the separate Swords tab is gone.

## 0.12.0
- Swords tab in the Regex builder (replaced in 0.12.1).

## 0.11.3
- The timer tab is labelled "Timer" instead of the ⏱ symbol.

## 0.11.2
- **Weapon DPS search**: martial weapons (bows, crossbows, quarterstaves, maces, spears, swords, axes, daggers, claws, flails, talismans) are priced by total DPS like the trade site, with pDPS/eDPS as options. Local damage and attack-speed mods start unticked since DPS covers them. Wands, staves and sceptres are searched by their mods. Listings show each weapon's DPS.
- **"Open on trade site" opens in your normal browser** — the trade site's Cloudflare human check loops inside embedded browsers. You're usually already logged in there, so whispering works right away.
- The poe.ninja window falls back to your browser automatically if Cloudflare asks for a human check.
- **Ctrl+D on a skill or support gem opens poe.ninja's linked gems straight away**, without the popup.
- Root cause of the Ctrl+D / Ctrl+C problem: Electron 45 returns clipboard text asynchronously; the companion now waits for it (with a Windows PowerShell fallback). "Check copied item" tells you what it found if it isn't an item.
- **Speedrun timer only starts when you press Start** (button, mini-timer ▶ or hotkey), no longer by itself on login. It starts in the act you're in, then splits each act automatically. Collapsing gives the Divine Orb unless a run is going.
- **Fix: Ctrl+D crashed with "A JavaScript error occurred in the main process"** when the clipboard couldn't be read. The clipboard is now read two ways (Electron and Windows PowerShell), so both Ctrl+D and "check copied item" work even when one way fails.
- A stray error can no longer pop up a crash window over the game; it's written to `errors.log` instead. Price-check steps are logged to `pricecheck.log` (both in `%APPDATA%\P4wny PoE2 Companion`).
- **Update notice**: the companion checks GitHub for a new release at start and every 6 hours. A gold ⬆ button appears at the top with what's new and a Download button. "Check for updates" is also under ⚙.
- Tested: 180 price checks plus 36 open/close cycles of every window with no errors and flat memory.

## 0.11.1
- Skill gems: the price check no longer searches the trade site automatically (skill gems are rarely traded); the popular-supports button comes first. Search is still one click away.
- Gem listings show gem level and quality.

## 0.11.0
- **Popular supports for skill gems**: Ctrl+D on a skill gem shows "Show popular supports on poe.ninja". It opens poe.ninja's builds for that skill in an in-app window and jumps straight to the support gems players link with it most. On a support gem it shows the builds that use it.

## 0.10.1
- Fix: item names and icons in the Prices tab, economy tracker and price check were missing (poe.ninja moved them in its data).
- Bigger ▶/⏸/⏹ symbols on the mini timer.

## 0.10.0
- **Price check**: hover an item in the game and press Ctrl+D. The companion copies the item, searches the official PoE2 trade site and shows a popup with what it's worth, the cheapest listings, and the item's mods as filters you can untick or change.
- Smart defaults: resistances are combined into total elemental resistance, filler mods start unticked, minimums start at 85% of your rolls.
- Currency, runes, essences, gems and uniques also show the poe.ninja price (with the total for your stack).
- "Open on trade site" opens the same search in an in-app window. Log in there once to get account-based limits and whisper sellers.
- Respects the trade site's rate limits and shows a countdown when you hit them.
- "Check copied item" button in the Prices tab for items you copied with Ctrl+C yourself.

## 0.9.2
- Collapsing the overlay always shrinks to the speedrun timer while a run is going or paused, from any tab.

## 0.9.1
- Mini timer has ▶/⏸ (start, pause, resume) and ⏹ (stop) buttons.
- Timer shows hundredths of a second (main clock, mini timer, splits).
- Act splits use the moment the act change is detected instead of whole-second log timestamps.
- Start/pause hotkey also starts a new run. New optional "Timer: stop" hotkey.
- Hotkeys save as soon as you press them and show ✓ active / ✗ taken by another program. F-keys work alone.

## 0.9.0
- Speedrun timer tab with automatic Act 1–6 splits from Client.txt, personal best and best segments.
- Collapsing from the timer tab shrinks to a mini timer instead of the Divine Orb.
- Hotkeys for timer pause/resume, split and reset, plus a hotkey editor in ⚙.

## Before 0.9.0
These features were built before versions were tracked in Git:
- Regex builder for vendors and relics, with act presets that replace each other and highlight their buttons.
- poe.ninja price lookup (list, heatmap, flips, compare) and a poe.ninja-style economy tracker window with item icons.
- Campaign route overlay per act, focused on permanent buffs and fixed rewards, with event pictures from poe2wiki and recommended levels from GuyThatDies' guide.
- XP tab using the PoE2 XP-penalty formula (3 + 1 per 16 levels safe range), reading level and area level from Client.txt.
- Automatic Client.txt detection, picking the newest log.
- P4wny hub with YouTube videos, builds in an in-app Mobalytics window and a support link.
- Collapse to a draggable, pinnable Divine Orb. Click-through mode with clickable header buttons.
