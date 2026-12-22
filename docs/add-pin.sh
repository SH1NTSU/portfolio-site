#!/bin/sh
# Usage: sh docs/add-pin.sh <name> [source.mp4] [phone-crop-x]   (default source: ~/Movies/<name>.mp4)
# Prepares a clip for a .pin section (js/pin.js): the whole clip as a video stream (docs/scrub.sh) plus 96 still frames for
# browsers without WebCodecs (docs/frames.sh). phone-crop-x is where the subject sits, 0 (left) to 1 (right).
set -e
cd "$(dirname "$0")/.."; name="$1"; src="${2:-$HOME/Movies/$name.mp4}"; cx="${3:-0.5}"
secs="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")"
sh docs/frames.sh "$src" "media/pin/$name" "$(awk "BEGIN{print 96/$secs}")" 96 "$cx"
FPS="${FPS:-24}" SOFT="${SOFT:-5}" sh docs/scrub.sh "$src" "media/pin/$name" "$secs" "$cx"
# Rebuild the list of delivered clips that js/pin.js reads; a slot not listed here stays hidden.
{ echo "// Delivered pinned clips. docs/add-pin.sh rebuilds this list."; printf "window.PINS = ["; for p in media/pin/*/poster.jpg; do case "$p" in *-m/poster.jpg) continue;; esac; printf "'%s', " "$(basename "$(dirname "$p")")"; done; echo "];"; } > media/pin/list.js
