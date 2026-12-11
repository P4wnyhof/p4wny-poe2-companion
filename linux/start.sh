#!/bin/sh
# Launcher inside the Linux release tarball.
# XWayland: PoE2 under Proton is an X11 window, so X11 global hotkeys, always-on-top and
# click-through work over the game. Native Wayland blocks all three.
cd "$(dirname "$(readlink -f "$0")")" || exit 1
exec ./p4wny-poe2-companion --ozone-platform=x11 "$@"
