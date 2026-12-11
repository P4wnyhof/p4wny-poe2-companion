#!/bin/sh
# Add P4wny PoE2 Companion to the application menu.
set -e
dir="$(dirname "$(readlink -f "$0")")"
mkdir -p "$HOME/.local/share/applications"
cat > "$HOME/.local/share/applications/p4wny-poe2-companion.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=P4wny PoE2 Companion
Comment=Path of Exile 2 overlay
Exec="$dir/run.sh"
Icon=applications-games
Categories=Game;
Terminal=false
DESKTOP
echo "Added to the application menu. Start it from there or run $dir/run.sh"
