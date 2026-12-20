# Integration notes — Video Prevoditelj

This directory contains an unmodified source snapshot of the upstream
`universal-embed-player` project, imported for evaluation and adaptation.

- Upstream: https://github.com/abdul-karim-mia/universal-embed-player
- Upstream ref: `main`
- Imported as: `vendor/universal-embed-player/`
- Upstream license: MIT (see `LICENSE` in this directory)
- Upstream package version at import: 0.2.0

The source library, framework adapters, tests, build scripts, package metadata,
and lockfile are preserved under this directory. The upstream marketing/demo
site and CI/publishing workflows were not copied; this repository will own
its own integration and deployment.

## Current status

This is a source import for evaluation. It has not yet been wired into the existing
`universal/` prototype. Existing prototype files remain untouched.

## Verification status (2026-12-20)

The imported package was tested from a local clone of this branch on Windows
(Node.js 26.15.1, npm 11.21.3):

- `npm ci` completed successfully (66 packages installed; npm reported 6 high-severity audit findings).
- `npm test` passed: 90 tests, 0 failures, 0 skipped.
- `npm run build` completed successfully.
- `npm run build:types` completed successfully.

These checks were run locally, not by GitHub Actions. The separate
`preview/index.html` test page has been committed, but its browser playback
and its Vercel deployment have not yet been verified.

## Adaptation work still required

1. Test the upstream build and test suite in a clean Node.js environment.
2. Connect its player API to the existing standalone prototype or decide
   whether to replace that prototype with the upstream Web Component.
3. Implement and verify Telegram support.
4. Investigate the current DTube watch-page playback contract before writing
   a DTube adapter. Do not guess media or iframe URLs.
5. Test the providers we actually intend to publish and document any
   embedding/authentication restrictions.

Keep the upstream MIT copyright and license notice with the imported code.
