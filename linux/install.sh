#!/bin/sh
# Install P4wny PoE2 Companion for the current user:
#   ~/.local/share/p4wny-poe2-companion   the app (Electron included)
#   ~/.local/bin/p4wny-poe2-companion     launcher
#   application menu entry
# Settings in ~/.config/P4wny PoE2 Companion are kept. Run again to update.
set -e
cd "$(dirname "$(readlink -f "$0")")/.."
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/p4wny-poe2-companion"
BIN="$HOME/.local/bin/p4wny-poe2-companion"
DESKTOP="${XDG_DATA_HOME:-$HOME/.local/share}/applications/p4wny-poe2-companion.desktop"

# electron-builder asks the package manager for the module list, so run it through npm or pnpm
if command -v npm >/dev/null; then
  [ -x node_modules/.bin/electron-builder ] || npm ci
  npx electron-builder --linux dir --publish never >/dev/null
elif command -v pnpm >/dev/null; then
  [ -x node_modules/.bin/electron-builder ] || pnpm install
  pnpm exec electron-builder --linux dir --publish never >/dev/null
else
  echo "Install nodejs + npm first (Arch/CachyOS: sudo pacman -S npm)." >&2; exit 1
fi

rm -rf "$DEST"
mkdir -p "$(dirname "$DEST")" "$(dirname "$BIN")" "$(dirname "$DESKTOP")"
cp -r dist/linux-unpacked "$DEST"
ln -sf "$DEST/start.sh" "$BIN"
cat > "$DESKTOP" <<DESK
[Desktop Entry]
Type=Application
Name=P4wny PoE2 Companion
Comment=Path of Exile 2 overlay
Exec="$BIN"
Icon=applications-games
Categories=Game;
Terminal=false
DESK

echo "Installed to $DEST"
echo "Start it from the application menu or run: p4wny-poe2-companion"
case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) echo "Note: ~/.local/bin is not in your PATH." ;; esac
if ! command -v ydotool >/dev/null && ! command -v xdotool >/dev/null; then
  echo "Price check (Ctrl+D) needs ydotool (sudo pacman -S ydotool; systemctl --user enable --now ydotool) or xdotool."
fi
