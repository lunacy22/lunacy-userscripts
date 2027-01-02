# Changelog

## 2.13.5 — 2027-01-02

- Add explicit `@updateURL` and `@downloadURL` metadata pointing to the repository's metadata-only and full userscript files.
- Add `x_media_gallery.meta.js` for lightweight update checks.
- Add repository homepage and issue tracker metadata.

## 2.13.4 — 2027-01-02

- Retrieve complete post photo collections on profile Media tabs from X's in-page Relay data.
- Remove the public syndication endpoint and the background-tab/DOM-harvesting workflow.
- Determine whether a post has multiple photos from the retrieved media collection instead of guessing from arbitrary SVG elements.
- Cache resolved photo collections and handle tiles re-mounted by X's virtualized Media grid.
- Add native hover tooltips and keyboard shortcuts for gallery controls.
- Preserve the original-image gallery, zoom/pan, post navigation, individual downloads, and ZIP download workflow.

## 2.13.0–2.13.3

- Add the profile Media-tab gallery and incremental feed navigation.
- Improve handling of photo links, embedded/quoted posts, and post media collections.
- Replace the obsolete syndication-based Media-tab lookup with in-page Relay retrieval.
- Switch to page-context injection for access to X's React/Relay data.
