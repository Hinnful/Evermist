#!/bin/sh
# The probe runs under the installed Evermist itself, as Node: nothing else needs installing.
# Mac: ./zamer.sh    Linux: ./zamer.sh /path/to/Evermist.AppImage
DIR=$(cd "$(dirname "$0")" && pwd)
APP="$1"
if [ -z "$APP" ] && [ "$(uname)" = "Darwin" ]; then APP=/Applications/Evermist.app/Contents/MacOS/Evermist; fi
if [ -z "$APP" ] || [ ! -e "$APP" ]; then
  echo "Укажи путь к Evermist: ./zamer.sh /путь/к/Evermist.AppImage"
  exit 1
fi
ELECTRON_RUN_AS_NODE=1 "$APP" "$DIR/probe.js" --app "$APP"
