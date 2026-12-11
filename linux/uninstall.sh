#!/bin/sh
# Remove what linux/install.sh installed. Settings in ~/.config/P4wny PoE2 Companion are kept.
set -e
rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/p4wny-poe2-companion"
rm -f "$HOME/.local/bin/p4wny-poe2-companion" "${XDG_DATA_HOME:-$HOME/.local/share}/applications/p4wny-poe2-companion.desktop"
echo "Removed. Settings are kept in ~/.config/P4wny PoE2 Companion"
