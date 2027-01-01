# Review repair validation

Base reviewed: fd1d45a586a911cf50a32f79db59265c18aa6a47. Candidate is review-only.

Run from checkout root:
```
python docs/mallory-review-qa/verify-preview.py home-check-preview
```
Requires Python lxml and Node. Checks all 40 index pages, 28 guide routes, local links and media, exact noindex meta, unique IDs, review palettes and JavaScript syntax.

Component assertions: visit/contact 45; My Home 61; property map and source assertions, film engine and atlas deterministic mocked-DOM geometry and interactions independently checked. Static tests cannot substitute for real engine Lighthouse scores, a physical iPhone or actual server delivery. No live leads or analytics enabled. See sibling production-readiness document.
