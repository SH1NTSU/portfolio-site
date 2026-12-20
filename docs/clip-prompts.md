# Clips still to generate (Gemini app or Flow)

Gemini's daily video limit ran out after two clips (soldering, typing; both are in `media/`). Paste each prompt below
into Gemini ("Utwórz film") or Flow, download the result, and save it under the given name in `~/Movies`. Then tell the
thread, or run `sh docs/add-clip.sh <name>` yourself: it compresses the clip into `media/<name>.mp4` and makes the poster.
The page picks the file up on its own; until then that tile shows a marked placeholder.

## bed  (manifesto collage, "Print bed")
Generate a video, 16:9, 8 seconds. Top-down time-lapse of a 3D printer's black textured print bed where several small orange plastic parts grow layer by layer at the same time, the print head sweeping across as a motion blur, clean white studio light, matte black surroundings. Locked-off overhead camera, 35 mm lens, crisp and satisfying, photoreal. Palette strictly black, white and orange. No text, no logos.

## desk  (manifesto collage, "The desk, Warsaw")
Generate a video, 16:9, 8 seconds. A maker's desk at night seen in a slow dolly from left to right: a small open-frame 3D printer printing an orange part, an open laptop with a dark screen glow, an oscilloscope showing a white waveform, tools laid out neatly, matte black desk, white key light and warm orange accent light. 35 mm lens, shallow depth of field, calm cinematic mood, photoreal. Palette strictly black, white and orange. No text, no logos, no people.

## filament-net  (AI band, next to "AI, EVERY DAY.")
Generate a video, 16:9, 8 seconds. Abstract macro: a single thread of glossy orange 3D-printer filament is extruded in mid-air and draws itself into a neural-network graph, nodes as small molten orange beads joined by thin strands, against a flat matte black background with soft white rim light. Slow orbit around the growing structure, 85 mm lens, shallow depth of field, precise and calm, photoreal. Palette strictly black, white and orange. No text, no logos.

## code-graph  (Vision band, "Vision")
Generate a video, 16:9, 8 seconds. A dark developer workspace: a large monitor shows a glowing 3D graph of a codebase, white wireframe nodes and orange highlighted connections slowly rotating, tiny lines of code flickering beside it. Slow push-in, 35 mm lens, shallow depth of field, matte black desk, soft white key light with an orange accent, calm and precise, photoreal. Palette strictly black, white and orange. No readable text, no logos, no people.

## agents  (AI band, next to "AI, EVERY DAY.")
Generate a video, 16:9, 8 seconds. Abstract motion graphic on a flat matte black background: a few white nodes labelled only by shape pass small glowing orange packets along thin lines to each other, routing tasks like a network of AI agents, packets splitting and merging, clean and minimal. Slow camera drift, crisp, photoreal macro lighting with soft white rim light. Palette strictly black, white and orange. No text, no logos.

## code-stream  (Code page header)
Generate a video, 16:9, 8 seconds. Close-up of a dark code editor on a monitor, lines of white and orange monospace code scrolling and being typed fast, a cursor blinking, a soft glow on the keyboard keys below, shallow depth of field, slow dolly to the right, moody night lighting. Palette strictly black, white and orange. Text must be unreadable blur, no logos, no people.

## Hall of fame (optional: the tiles now show Blender renders of the CAD files; only needed if real photos replace them)
For each photo `media/print-0N.jpg`: upload it to Gemini and use:
Animate this photo into an 8 second video: the printed object rotates slowly one full turn on a matte black turntable, locked camera, soft white studio light with a warm orange rim, nothing else changes. No text, no logos.
Save as `print-0N` and run `sh docs/add-clip.sh print-0N`.
