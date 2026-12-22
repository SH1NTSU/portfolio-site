#!/bin/sh
# Usage: sh docs/add-clip.sh <name> [source.mp4]   (default source: ~/Movies/<name>.mp4, else the newest mp4 in ~/Movies)
set -e
name="$1"; src="${2:-$HOME/Movies/$name.mp4}"
[ -f "$src" ] || src="$(ls -t "$HOME"/Movies/*.mp4 | head -1)"
cd "$(dirname "$0")/.."; mkdir -p media
ffmpeg -v error -y -i "$src" -an -t 8 -vf "scale=960:-2,fps=24" -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "media/$name.mp4"
ffmpeg -v error -y -ss 3 -i "$src" -frames:v 1 -vf scale=960:-2 -q:v 5 "media/$name.jpg"
ls -la "media/$name.mp4" "media/$name.jpg"
