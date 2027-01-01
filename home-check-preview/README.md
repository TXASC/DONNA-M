# North Texas Home Check · design preview
Read-only review sample. No live property lookup, lead submission, CRM integration, tracking, real property information or listing feed. All forms calculate or demonstrate locally. The rest of DONNA-M is unchanged. Do not connect or use for brokerage activity until Mallory and her broker approve disclosures and data/security checks.
 
## Art and interaction
- Gauhar Ali: [3D Real Estate Website Design](https://youtube.com/shorts/2G7y8z6l_fg) (visible still: warm architectural lighting, restrained nav and point-of-interest labels).
- Avalostech: [Custom 3D scroll website](https://youtube.com/shorts/Gd1-akBWVIE) (title verified; playback did not load, so the review samples the concept of scroll-led depth rather than copying its sequence).
- Three original generated architectural renderings. No reference photos republished. The Highlands is informed by publicly photographed established Carrollton brick homes and streets; [Carrollton city trail directory](https://www.cityofcarrollton.com/departments/departments-g-p/parks-recreation/parks-trails/trails). Downtown Plano is inspired by the former railway station, vintage streetcar and park: [Plano designated districts](https://www.plano.gov/locally-designated-districts). Frisco is inspired by the stage, lawn and walkways at [Fourth Street Plaza](https://www.friscotexas.gov/2047/4th-Street-Plaza). Renderings are illustrative, not exact documentary images, listing photographs, survey drawings or locator maps.
- Existing Mallory portrait reused from this repository. Modified Playfair Display subset renamed North Texas Display; Inter redistributed as small local subsets under OFL, included in assets/fonts.
- CSS transitions, selected hotspot/answer coordination, tactile buttons, progressive reveal, reduced-motion fallback, no scroll-jacking. No copyrighted video or music used.

## Motion revision
The second review introduces paired elevated and street-level original renderings for each place, an authored distance-map WebGL camera, scroll-synchronized chapter transitions, native scrolling with skip links, gallery perspective transitions, and a coordinated dark/cream/champagne instrument theme throughout. The source reference videos' playback buffered; the verified Gauhar poster and both actual 3D scroll/walkthrough titles informed the scene-led direction. This is an image-based 2.5D demonstration, not a reconstructed survey-accurate 3D model or continuous captured flight. All user inputs remain local to the browser.


## Editing the site (January 2027 rebuild)

- Neighborhood words, stops and facts live in `tools/places.py`. Run `python3 tools/build.py` after any edit. Do not hand-edit `neighborhoods/*/index.html`; the build overwrites them.
- The shared banner, footer, notices and page descriptions live in `tools/build.py`.
- `assets/lights.js` is the street banner, the loading house and the 22 windows. `assets/flyover.js` is the aerial map. `assets/address-search.js` is Home Check.
- Launch: fill in `BROKER` and `IABS` in `tools/build.py`, connect the contact form, set up an Esri basemap account for the aerial imagery, then run `python3 tools/build.py --site https://YOURDOMAIN`. That removes the hide-from-Google tag and writes the sitemap. `_headers` and `404.html` are for Cloudflare.
- The HeyGen film is no longer used on any page because of its watermark. The file is still in `assets/`.
