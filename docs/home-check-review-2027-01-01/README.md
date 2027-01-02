# Home Check review: reproducible defects and fixes (January 1, 2027)

Branch `review/home-check-portfolio-2027-01-01`, built on PR #19. Nothing here is deployed.

Test address: 315 S Chestnut St, McKinney 75069. It is a public heritage site (Chestnut Square), so no private home is exposed.

## 1. Aerial missing under the parcel line

- Live result: parcel outline on an empty panel, "Aerial unavailable". Same in Chrome on Windows and in a second clean Chrome. Evidence: `01`, `02`.
- Cause: Esri World_Imagery `export` answers HTTP 500 (`Error: bytes`) when asked for detail finer than its level 20 tiles. At 960 px wide that is about 120 m of ground.
- `property-map.js` used a 100 m minimum view for parcels, and 72 m when zoomed in. So any lot under roughly 290 ft wide and 180 ft deep failed on both Esri hosts.
- Widths tried in McKinney, Plano, Dallas, Highland Park, Fort Worth, Denton, Frisco and Southlake: 72, 100 and 115 m failed in all eight. 125 m and wider loaded in all eight.
- Not the cause: CORS, caching, asset URLs, stacking order, decoding, SVG geometry.
- Fix: `MIN_GROUND_M = 126`, and zoom-in turns off at that floor. Evidence: `05`.
- Test: `node home-check-preview/tools/test-property-aerial.cjs`. Fails on main, passes here, across five lot sizes and every zoom step.

## 2. Printed report could never show the aerial

- `#print-parcel` is an SVG. Setting `.hidden` on an SVG does nothing, so the empty outline panel always printed.
- `.sheet-parcel svg` also painted an opaque background over the photo.
- Fix: set the `hidden` attribute, and clear the overlay background. The report is back to one page. Evidence: `04` before, `06` after.

## 3. School and distance disclaimer nearly invisible

- `.paper.result p` in `cinema.css` (a dark-panel rule) colored it pale green on cream: 1.25:1. Now 7.05:1.

## 4. Nearby map hides what it maps (not fixed here; replaced by the new design)

- The plot is fixed at an 8-mile radius. Places within 0.3 mile land under the house icon. Evidence: `03`.

## Not tested

Physical iPhone or Android, Safari, a paper printer, and the deployed version of these fixes.

Imagery in these screenshots © Esri, Maxar, Earthstar Geographics.

## Portfolio pages (branch `review/home-check-portfolio-pages`)
Cover, tour checklist, three-home comparison, homestead tax break and first-year calendar, printed with the existing records sheet from Home Check.

- School tax rates: `assets/residential-data/school-tax-rates.json`, tax year 2026, 67 districts, from the Collin, Dallas, Denton and Tarrant official pages on 2027-01-01. Refresh every November once districts adopt. A district that is not listed shows the $140,000 exemption with no dollar estimate.
- The district comes from the Census geocoder's Unified School Districts layer, never from the nearest campus.
- Comparison homes are held in page memory for the visit. The cover name is never stored or sent.
- Test: `node home-check-preview/tools/test-home-portfolio.cjs`.

## Pre-launch fixes (branch `review/prelaunch-fixes`)
From four outside reviews, each finding checked before it was accepted.

- Printing waits for the aerial; the cover asks both Esri hosts and falls back to the aerial already on the page.
- Portfolio pages grow instead of overlapping on narrow screens. "Nearby does not mean assigned" now sits above the ratings.
- `tools/build.py` stops by default because it would overwrite the current guides. `tools/launch.py` makes the public copy.
- `_headers`: framing blocked, one-hour asset cache. The reviewer's fuller CSP (`frame-src 'self'` with no Census script source) would break the address lookup, so it was not used.
- One version stamp per shared asset; lighter hero image for phones; 404 links to Home Check.
