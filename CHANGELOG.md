# Changelog

All notable changes to `@kornekt/apps-sdk` are documented here, newest first.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [0.2.0] - 2026-12-22

### Added
- `KornektApp.onBackPressed(fn)` — register a handler for the host's
  physical/browser back button. Return `true` once your app has handled
  the press by navigating back internally; return `false` (or never
  register) once you're at your own root, and the host takes over
  (closes your window / lets its own back-navigation proceed) —
  mirrors Android's own back-stack contract.

### Fixed
- The host's Refresh/Restart controls now ask your app to reload
  **itself** (`window.location.reload()`, handled automatically inside
  the bridge — no code change needed on your end) instead of always
  hard-resetting the iframe back to your original launch URL. An app
  bundling an SDK build older than this one doesn't get this
  automatically — it keeps falling back to the old hard-reset behavior
  until it's rebuilt against this version.

If you install via the pinned CDN script tag rather than `npm`, bump
your pinned commit to `e712810c52c8859f2182f63173d27c7c1767c9d1` (or
later) to pick this up — see the README's install section.

## [0.1.0] - 2026-08-28 to 2026-12-20

Initial build-out — no version bumps were cut along the way, so
everything up to the entry above ships as this one version.

- Server-side client for signed-REST integration (`connect.initiate`,
  `payments.create`/`checkout.create`, webhook verification) —
  standardized so an app's backend doesn't hand-roll HMAC signing.
- `platform/connect`: `isHostAvailable()` and `link()` for no-code
  Connect when running inside Kornekt's own host iframe.
- `kornektUserId` added to `ConnectResult` — the only way an app learns
  *which* of its own accounts just linked.
- `auth.signIn()` / `getRedirectResult()` for standalone third-party
  websites (outside Kornekt's iframe).
- `connect.linkFromToken()`, and the real `payments.pay()` contract
  (`PayOpts`/`PayResult`) replacing an earlier, incorrect shape.
- Fixed the client SDK's base URL.
- Added a `prepare` script so `dist/` actually builds on a plain
  `npm install github:Kornekt-Media/apps-sdk`.
