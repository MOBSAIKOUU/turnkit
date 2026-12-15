# Turnkit 0.5.0

Install with `npm install @mobsaiko123/turnkit@0.5.0`. For a plain HTML project, extract `turnkit.zip` and serve the included folder over HTTP or HTTPS.

## Library changes

- Use `@mobsaiko123/turnkit/preview` for lazy case thumbnails, top views, nets, and recognition masks.
- Use `@mobsaiko123/turnkit/validation` for case goals, final upper-face adjustments, and batch reports.
- Inspect pieces and save or restore replayable states through `@mobsaiko123/turnkit/core`.
- Animate inner slices and layer ranges in one step. Parse groups, commutators, conjugates, and more side-event moves with source positions.

## Upgrading from 0.2.0

The default cube view shows yellow on top, blue in front, and red on the right. Reset restores both the case and the camera. Use `resetView()` to keep the current move.

Review source-specific Skewb conventions before importing a catalog. Blocked Square-1 slices still fail. An inverse-derived setup demonstrates reversibility and requires independent confirmation of case identity.
