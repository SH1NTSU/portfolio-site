#!/bin/sh
# Usage: sh docs/scrub.sh <source.mp4> <out-dir> <seconds> [phone-crop-x]      (needs ffmpeg and ffprobe)
# Scroll-scrub video stream for js/scroll.js (WebCodecs): the clip is motion-interpolated from 24 to 48 fps
# (real in-between frames, so scrubbing flows instead of stepping), then encoded as raw Annex-B H.264 with a
# keyframe every 8 frames and no B-frames, so any frame is at most 8 decodes away in either direction.
# phone-crop-x is where the subject sits, 0 (left) to 1 (right), so the phone crop is centred on it; hero uses 0.65.
# <out-dir>/scrub.h264 is 1920x1080, <out-dir>-m/scrub.h264 a 9:16 crop at 720x1280 for phones;
# scrub.json beside each lists the codec and the byte size of every frame. The WebP frames from
# docs/frames.sh stay as the fallback for browsers without WebCodecs.
# SOFT=6 raises the compression for grainy clips. FPS=24 sh docs/scrub.sh ... skips the interpolation: better for particles and scrolling text, and about half the size.
set -e
src="$1"; d="$2"; secs="$3"; cx="${4:-0.5}"; gop=8; t="$(mktemp -d)"; sharp="unsharp=5:5:0.5:5:5:0.0"
mkdir -p "$d" "$d-m"
smooth="minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none"; [ "$FPS" = 24 ] && smooth="fps=24"
ffmpeg -v error -y -i "$src" -an -t "$secs" -vf "$smooth" -c:v libx264 -crf 8 -preset fast "$t/i.mp4"
enc() { # <filter> <crf> <out-dir>
  ffmpeg -v error -y -i "$t/i.mp4" -vf "$1,$sharp" -c:v libx264 -profile:v high -crf "$2" -preset slow -pix_fmt yuv420p \
    -g $gop -keyint_min $gop -sc_threshold 0 -bf 0 -x264-params repeat-headers=1 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -f h264 "$3/scrub.h264"
  lvl="$(ffprobe -v error -select_streams v:0 -show_entries stream=level -of csv=p=0 "$3/scrub.h264")"
  wh="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$3/scrub.h264")"
  sizes="$(ffprobe -v error -select_streams v:0 -show_entries packet=size -of csv=p=0 "$3/scrub.h264" | paste -sd, -)"
  printf '{"codec":"avc1.6400%02x","w":%s,"h":%s,"gop":%s,"sizes":[%s]}\n' "$lvl" "${wh%,*}" "${wh#*,}" "$gop" "$sizes" > "$3/scrub.json"
}
enc "scale=1920:1080:flags=lanczos" $((19 + ${SOFT:-0})) "$d"
enc "crop=ih*9/16:ih:iw*$cx-ow/2:0,scale=720:1280:flags=lanczos" $((20 + ${SOFT:-0})) "$d-m"
rm -rf "$t"; ls -la "$d/scrub.h264" "$d-m/scrub.h264"
