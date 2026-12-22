# Portfolio v3 brief: memorable, video-led, white / black / orange

> 2026-12-22: the site has moved on to v4 (reactive arm hero in js/hero-arm.js, mouse effects in js/react.js). The brief below is the older v3 plan. Current prompts are in clip-prompts.md.

Start from branch `vision/build-scroll-driven-3d-print-hero-1` (commit b94bc08): it has the scroll-scrubbed Gemini print hero (`js/scrub-hero.js`, `hero/`, `hero-m/`) and the three.js exploded view (`js/exploded.js`).

## Goal (user's words, summarised)
People have to remember this site. "Go crazy": generated videos and animations everywhere it makes sense. More about AI: the user works with many models every day. Show what Vision is and does. Reference: https://landonorris.com/. Not dark everywhere: three colours only, white, black and orange.

## What to take from the Lando Norris site (feel, not copy)
- Full-colour loader screen ("LOAD NORRIS") before the site → our own loader.
- Huge condensed display type, words split across lines (ON / TRACK).
- A scattered collage of photos and clips, each with a small caption "Place, year".
- A "hall of fame" grid (his helmets) → our prints hall of fame.
- Two big doors (On track / Off track) → Code / Make.
- Signature, marquees, a huge closing line ("ALWAYS BRINGING THE FIGHT.") → "ALWAYS BUILDING."
Do not copy its text, images, logo or exact layout.

## Palette and type
- Paper white `#F4F2ED` (main background), ink black `#0B0B0B`, orange `#FF5A1F` (matches the printed vase). No other colours; greys only as ink at opacity.
- Mostly white pages with full-bleed black bands for video sections (hero, Vision film) and one orange band (loader, AI routing).
- Display: a heavy condensed sans (e.g. Anton or Archivo Black via Google Fonts); body: Inter or the current mono for labels.
- Replace the blueprint/dark theme. The hero video stays dark: it sits in a black band and the page turns white after it.

## Page plan
1. **Loader** (orange): a nozzle draws "MB" as one line, then "LOAD MARCEL" style label wipes away. SVG stroke animation, under 1.5 s, skippable, once per session.
2. **Hero**: keep the print scrub. Regrade the HUD/beats to the new palette.
3. **Manifesto + collage** (white): short statement in huge type, scattered tiles of short looping clips with "Place, year" captions (desk, soldering, printer, code on screen). Parallax on scroll.
4. **AI, every day** (orange band, then white): the models the user works with daily: Claude (Opus, Sonnet, Haiku, Fable), Gemini (via Antigravity), Gemini Omni for video, a local Qwen model through Ollama, Meshy for 3D, Whisper for subtitles. A scroll-scrubbed HyperFrames animation of a task being split and routed to the right model (Vision's Conductor). Check the list with the user before publishing.
5. **Vision** (black band): what it is: a workspace around Claude Code with a live 3D brain of the repo, agent threads and a coordinator, Mission board, Studio (clips to Shorts), Print view (Bambu printer), Animation studio, phone remote. A HyperFrames product film (kind `video`) built from real screen recordings of Vision, scroll-scrubbed or autoplaying, plus feature tiles with short loops.
6. **Code / Make doors**: two huge split headings leading to the software and making sections.
7. **Prints hall of fame** (white): grid of real prints; each tile plays a short turntable clip on hover (image-to-video from the user's photos). Keep the exploded teardown, restyled white with black lines and orange callouts.
8. **Electronics**: macro loop + the existing content.
9. **Path / experience**, then the **closing line** "ALWAYS BUILDING." huge, with contact.

## Media to generate (vision:animate skill)
No Gemini API key: write each prompt for the user to paste into the Gemini app / Flow, user downloads to ~/Movies, the thread takes the newest files. Batch them in one message to the user. Suggested clips (8 s, no text, no logos, calm space for copy):
- Macro soldering an ESP32 board, smoke wisp, orange light.
- Hands typing, code reflected in glasses / screen glow, shallow depth of field.
- Top-down time-lapse of a print bed with several parts.
- Desk setup slow dolly: printer, laptop, oscilloscope, white/orange light.
- Abstract: a thread of orange filament forming a neural-network graph (for the AI band).
HyperFrames (HTML, no generation cost): loader, AI routing animation, Vision film, section transitions.

## Rules
- Honest content only: real projects, models and tools; placeholders clearly marked where the user must supply photos/recordings. Ask the user for: photos of real prints, Vision screen recordings, which models to list.
- Weight: lazy-load everything below the fold, loops as muted `playsinline` MP4 under 2 MB each with posters, total page media under ~30 MB, `prefers-reduced-motion` shows posters.
- Keep the mobile fixes (contact row, hero layout) and check no sideways scroll at 390 px.
- Verify in Vision's browser (desktop + 390 px), commit on the thread's branch, don't push or deploy without the user's go-ahead.
