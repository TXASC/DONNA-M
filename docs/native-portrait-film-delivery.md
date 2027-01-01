# Native portrait film delivery (review-only)
The phone no longer samples a 540×308 landscape tile and enlarges its middle. This pipeline crops original decoded source frames at their native height. The 1080p proof used 608×1080 moving/hold pixels, 12 fps (source 24 fps), quality 85 moving/94 hold. No interpolated frames, synthetic backgrounds, browser zoom, or generated footage. Desktop still seeks the original landscape MP4.

## Generate from the final trimmed CFR master
Write a JSON file matching the page's `stops` (time seconds must match the authored film; optional normalized source horizontal focal point and landmark safe interval per stop):
```json
{"stops":[{"time":0.001,"focalX":0.56,"safeX":[0.49,0.63]},{"time":4.9583,"focalX":0.60,"safeX":[0.49,0.71]}]}
```
These sample focal intervals are illustrative for the existing room audition's visible AAC center and are not a substitute for inspecting each new exterior/lobby/interior stop. Choose a fixed focal point if possible; otherwise manually choose distinct safe regions and the builder interpolates smoothly between them. Check each generated poster/hold at the narrowest phone crop. If a landmark is wider than the safe portion, author a native-portrait composition or choose a contained letterboxed experience, not an artificial zoom.

From repo root:
```sh
python home-check-preview/tools/build-portrait-film.py \
  --input home-check-preview/assets/world-tour/victory-final.mp4 \
  --out home-check-preview/assets/world-tour/victory-final-portrait \
  --stops victory-stops.json --fps 12 --width 608 --quality 85 \
  --hold-quality 94 --max-sheet-bytes 550000
```
Prerequisites ffmpeg/ffprobe, Python/Pillow. Supply a CFR source; output folder must be empty. Stop times are quantized to the nearest actual decoded source frame. Native-height crop is preserved in moving atlas and hold (no resizing). All exact stop source indices are included in the nonuniform atlas timeline. Oversize chunks fail explicitly instead of silently degrading quality. Manifest records source SHA-256, actual source frame indices and crop left coordinates, exact hold files, dimensions and byte sizes.

## Page integration
Use a native mobile picture poster so the first frame and every held/moving portrait frame share the exact aspect and crop. No script-dependent initial poster switch:
```html
<picture class="walk-poster">
  <source media="(max-width:700px) and (orientation:portrait)" srcset="../../assets/world-tour/victory-final-portrait/hold-00.webp">
  <img src="../../assets/world-tour/victory-final-poster.webp" alt="Illustrative Victory Park arrival" fetchpriority="high">
</picture>
<video class="walk-film" data-film-src="../../assets/world-tour/victory-final.mp4" muted playsinline preload="none" aria-hidden="true" poster="../../assets/world-tour/victory-final-poster.webp"></video>
```
Use `world-journey.js?v=2` and `world-journey.css?v=2`, keep `data-video-walk data-world-journey`. In existing trajectory JSON add two keys next to stops:
```json
{"mobileAtlas":"../../assets/world-tour/victory-final-portrait/manifest.json","mobileLastHold":"../../assets/world-tour/victory-final-portrait/hold-01.webp","stops":[...]}
```
Use manifest's actual last hold filename (not necessarily 01). Existing landscape atlas remains the touch-landscape fallback, desktop untouched. A portrait request keeps native first poster while manifest/chunks are pending, no MP4 transfer. One chunk can be in flight and two sheets decoded; one endpoint hold request on motion intent; only two hold images retained. A requested exact held stop may use its matching atlas tile until the separately encoded higher-quality hold lands. Both are the same source frame and crop; no aspect/scale swap, no black placeholder. Direct cold jump necessarily waits for network; old valid image remains visible and strict copy/CTA only arrives when the actual target is painted. Reverse scroll returns to actual prior source frames. Native desktop poster stays until decoded requested frame. Extreme aspect/rotation uses containment to avoid cropping out the authored area. Standard portrait uses the stable, small center crop; no CSS transform. Preserve any source credit; do not remove watermarks. Quality replacements require actual licensed media.

## Verified room audition proof
Source 1890×1080, 24 fps, 192 frames, source stop 0 and 119; cropped native 608×1080. 61 real frames, 16 sheets, max 374736 bytes (q85), first poster 114842 bytes, final hold 160176 bytes, total 4762438 bytes; estimated decoded cache 28892160 bytes (2 × 4-frame sheets + 2 holds + canvas). Every valid tile nonblank. At the final stop, hold/source normalized RGB MAE 0.00482 and moving tile/source 0.00838; tile/hold 0.00831, no coordinate or framing shift. These files are a local QA fixture, not public assets. The final full journey requires its own verified source and focal interval review. Physical phone and browser performance not yet measured.
