#!/usr/bin/env bash
# Copies the mod into Herdr's home. A symlinked mod folder loads its JavaScript
# but not its icons, so this copies instead; run it again after pulling.
#
#   ./install.sh            the claude-usage mod only
#   ./install.sh --sidebar  also the sidebar widget: the my-main layout (usage
#                           strip above Settings) and my-workspace-chrome (the
#                           "Claude usage" button). Overwrites both if present.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
dest=$home/mods/claude-usage
mkdir -p "$dest"
cp "$here"/mods/claude-usage/*.js "$here"/mods/claude-usage/*.svg "$here"/mods/claude-usage/scan.sh "$here"/mods/claude-usage/scan.awk "$here"/mods/claude-usage/mod.json "$dest"/
chmod +x "$dest"/scan.sh
herdr-app check "$dest"

if [[ "${1:-}" == "--sidebar" ]]; then
  mkdir -p "$home/layouts" "$home/mods/my-workspace-chrome"
  cp "$here"/herdr/layouts/my-main.json "$home/layouts/"
  cp "$here"/herdr/mods/my-workspace-chrome/* "$home/mods/my-workspace-chrome/"
  herdr-app check "$home/mods/my-workspace-chrome"
  echo "Sidebar installed. Switch to the \"my-main\" layout (cmd-shift-L) to see it."
fi
