#!/bin/sh
# Usage: sh docs/add-pin.sh <name> [source.mp4]   (default source: media/<name>.mp4, else ~/Movies/<name>.mp4)
# Extracts 64 frames to media/pin/<name>/ for the scroll-scrubbed .pin sections (js/pin.js).
set -e
cd "$(dirname "$0")/.."; name="$1"; src="${2:-media/$name.mp4}"
[ -f "$src" ] || src="$HOME/Movies/$name.mp4"
d="media/pin/$name"; rm -rf "$d"; mkdir -p "$d"
ffmpeg -v error -y -i "$src" -an -vf "fps=8,scale=800:-2" -frames:v 64 -q:v 7 "$d/f%03d.jpg"
cp "$d/f001.jpg" "$d/poster.jpg"; ls "$d" | wc -l; du -sh "$d"
# Rebuild the list of delivered clips that js/pin.js reads; a slot not listed here stays hidden.
{ echo "// Delivered pinned clips. docs/add-pin.sh rebuilds this list."; printf "window.PINS = ["; for p in media/pin/*/poster.jpg; do printf "'%s', " "$(basename "$(dirname "$p")")"; done; echo "];"; } > media/pin/list.js
