#!/bin/sh
# Build the self-contained Linux app: <out>/P4wny-PoE2-Companion-linux-x64/ (Electron included)
# and <out>/P4wny-PoE2-Companion-linux-x64.tar.gz.
# Usage: linux/package.sh [out dir, default dist] [--no-tar]
set -e
cd "$(dirname "$(readlink -f "$0")")/.."
OUT="${1:-dist}"
NAME=P4wny-PoE2-Companion-linux-x64
APP="$OUT/$NAME"

if [ ! -x node_modules/electron/dist/electron ]; then
  if command -v npm >/dev/null; then npm ci
  elif command -v pnpm >/dev/null; then pnpm install
  else echo "Install nodejs + npm first (Arch/CachyOS: sudo pacman -S npm)." >&2; exit 1; fi
  node node_modules/electron/install.js
fi

rm -rf "$APP"
mkdir -p "$APP"
cp -r node_modules/electron/dist/. "$APP/"
mv "$APP/electron" "$APP/p4wny-poe2-companion"
rm -f "$APP/resources/default_app.asar"
mkdir -p "$APP/resources/app"
cp -r package.json main.js preload.js pricecheck.js renderer data LICENSE THIRD_PARTY_NOTICES.txt "$APP/resources/app/"
cp linux/start.sh "HOW TO INSTALL.txt" LICENSE THIRD_PARTY_NOTICES.txt "$APP/"

if [ "$2" != "--no-tar" ]; then
  tar czf "$OUT/$NAME.tar.gz" -C "$OUT" "$NAME"
  echo "Built $OUT/$NAME.tar.gz"
else
  echo "Built $APP"
fi
