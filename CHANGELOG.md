# Changelog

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
