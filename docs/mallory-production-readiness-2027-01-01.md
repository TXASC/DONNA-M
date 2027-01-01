# Mallory review: release gates and measurement
January 1, 2027 — review only

Target: 10 unique human visitors per day on a rolling 28-day basis; then 1,000 unique human visitors per month. These targets refer to visitors, not page views. An anonymous browser identifier is an approximation, not a count of distinct real people.

## Gate A: product experience
- Cold-load atlas: light poster and immediate usable destination list; 3D engine loads when requested. Evaluate LCP ≤2.5s, TBT ≤200ms and CLS ≤0.1 in comparable throttled Lighthouse runs; use field p75 if enough users. The prior Web Ops audit measured 13.3s LCP and 2,610ms TBT. Source-level changes or synthetic tests alone are not proof of a new Lighthouse score.
- Cinematic scroll: first clear scene without waiting for entire film; forward/reverse chapters correct. Check real iPhone Safari and Android Chrome before launch; no physical-device pass may be claimed from emulation.
- Property portrait: north-up imagery, explicit error/fallback states, dated official/public sources; no inferred appraisal or exemption where missing. Confirm Dallas/Tarrant coverage and keep fallback truthful.
- My Home: actual owner records are separate from the fictional example; no silent persistence of an address or invented history.
- Every guide and saved itinerary should offer a simple optional route into a relevant discussion, never a forced registration.
- Do not remove watermarks or attribution from provider footage; replace with clean rights-cleared source or obtain permission.

## Gate B: production configuration (not enabled by this review)
- Mallory confirms intended brokerage name, broker-approved public contact information and required notices, including official disclosure links. Broker verifies final wording and placement before public launch.
- Confirm final domain and ownership, production hosting and HTTPS. Keep the GitHub review noindex, nofollow, noarchive; ensure production canonicals point only to final domain. Generate sitemap from verified indexable routes, exclude demo-only pages, submit after publication. Production JSON-LD must reflect verified identity, geography and visible page content; no invented reviews, offers or schema fields. Set cache-control by content-addressed assets, never cache private data.
- Confirm approved lead destination with Mallory. A server-controlled production endpoint must validate config, rate limits, allowed origin, contact fields, opt-in if offered, anti-abuse, and delivery result. Review endpoint is inert and must never send; never embed credentials in browser code. Test approved dummy lead on isolated destination before production. Never submit a real test to the current review.
- Ensure privacy notice explains actual retention and vendors. Do not collect private maintenance records, home addresses, notes, contact information, query strings or free-form data into telemetry.
- Confirm analytics owner, property, production domain, and privacy consent configuration. Maintain bot and internal-test exclusions. A dashboard must expose numerator, denominator, date window, acquisition attribution and sampling/coverage.

## Measurement contract (design, not active)
One privacy-safe event per meaningful action, not per scroll/animation/keypress.
| Event | Allowed payload (enumerated, no user input) |
|---|---|
| home_check_search | page_kind, origin, source availability group |
| home_check_matched | result status, coverage category, latency band |
| my_home_saved | record type (demo/owner must be distinguishable; demo excluded from production KPI) |
| seller_plan_completed | completion state, sample flag; never values |
| guide_viewed | approved destination slug |
| visit_planned | approved destination slug, stop count |
| contact_started | approved intent |
| contact_submitted | approved intent, accepted delivery status; emit on server-confirmed success only |

Production data should report: unique visitors, meaningful-interaction rate, repeat-visit rate at 7/30 days, qualified inquiry rate, conversations (Mallory validates). No actual addresses, amounts, names, emails, phones, notes, claim/service records, or unredacted URL/referrer payloads. Allowlisted UTM campaign/source may be accepted only with bounded known values; strip any ad hoc free text. No analytics scripts or live lead collection in review.

## Growth experiments after launch
Initial: prioritize Carrollton/Plano/Dallas homeowner record checks and neighborhood guides, link to them from approved social/Google Business channels; track which entry points produce useful tasks. Compare headlines and entry paths without deceptive urgency. Second: offer opt-in maintenance/appraisal reminders and curated day plans only after consent and delivery work is approved. Improve guides based on actual search queries, not arbitrary word counts. Measure sustained rolling 28-day traffic against 10/day before increasing acquisition efforts; then monthly unique visitors against 1,000. No claims that traffic targets will be reached by a specific date or without marketing.

This document is a release checklist, not authority to activate tracking, publish public indexing, send emails or leads, or incur costs.
