#!/bin/sh
# Start P4wny PoE2 Companion on Linux. Installs Electron on first run.
set -e
cd "$(dirname "$(readlink -f "$0")")/.."
if [ ! -x node_modules/electron/dist/electron ]; then
  if command -v npm >/dev/null; then npm install
  elif command -v pnpm >/dev/null; then pnpm install && node node_modules/electron/install.js
  else echo "Install nodejs + npm (sudo pacman -S npm) first." >&2; exit 1; fi
fi
# XWayland: PoE2 under Proton is an X11 window, so X11 global hotkeys, always-on-top and
# click-through work over the game. Native Wayland blocks all three.
exec node_modules/electron/dist/electron --ozone-platform=x11 . "$@"
