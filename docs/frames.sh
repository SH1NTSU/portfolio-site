#!/bin/sh
# Usage: sh docs/frames.sh <source.mp4> <out-dir> <fps> <count> [phone-crop-x]      (needs ffmpeg and cwebp)
# Scroll-scrub frames from a 1280x720 clip: <out-dir>/ gets 1920x1080 WebP (lanczos upscale, light sharpening),
# <out-dir>-m/ a 9:16 crop (centred on phone-crop-x, 0 to 1) at 720x1280 for phones, and each a poster.jpg of the first frame.
set -e
src="$1"; d="$2"; fps="$3"; n="$4"; cx="${5:-0.5}"; sharp="unsharp=5:5:0.6:5:5:0.0"; t="$(mktemp -d)"
rm -rf "$d" "$d-m"; mkdir -p "$d" "$d-m" "$t/w" "$t/m"
ffmpeg -v error -y -i "$src" -an -vf "fps=$fps,scale=1920:1080:flags=lanczos,$sharp" -frames:v "$n" "$t/w/f%03d.png"
ffmpeg -v error -y -i "$src" -an -vf "fps=$fps,crop=ih*9/16:ih:iw*$cx-ow/2:0,scale=720:1280:flags=lanczos,$sharp" -frames:v "$n" "$t/m/f%03d.png"
for f in "$t"/w/*.png; do cwebp -quiet -q 68 -m 6 "$f" -o "$d/$(basename "$f" .png).webp"; done
for f in "$t"/m/*.png; do cwebp -quiet -q 66 -m 6 "$f" -o "$d-m/$(basename "$f" .png).webp"; done
ffmpeg -v error -y -i "$t/w/f001.png" -vf "scale=1280:-2" -q:v 5 "$d/poster.jpg"
ffmpeg -v error -y -i "$t/m/f001.png" -vf "scale=540:-2" -q:v 5 "$d-m/poster.jpg"
rm -rf "$t"; du -sh "$d" "$d-m"
