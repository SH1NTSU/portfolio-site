#!/bin/sh
# Usage: sh docs/add-pin.sh <name> [source.mp4]   (default source: ~/Movies/<name>.mp4)
# Extracts 96 frames (first 8 s) to media/pin/<name>/ and media/pin/<name>-m/ for the .pin sections (js/pin.js).
set -e
cd "$(dirname "$0")/.."; name="$1"; src="${2:-$HOME/Movies/$name.mp4}"
sh docs/frames.sh "$src" "media/pin/$name" 12 96
# Rebuild the list of delivered clips that js/pin.js reads; a slot not listed here stays hidden.
{ echo "// Delivered pinned clips. docs/add-pin.sh rebuilds this list."; printf "window.PINS = ["; for p in media/pin/*/poster.jpg; do case "$p" in *-m/poster.jpg) continue;; esac; printf "'%s', " "$(basename "$(dirname "$p")")"; done; echo "];"; } > media/pin/list.js
