# Changelog

All notable changes to `@kornekt/apps-sdk` are documented here, newest first.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [0.3.0] - 2026-12-29

Official sign-in and pay buttons. Your existing calls keep working, but read
**Security** below if your website signs people in with Kornekt.

Works on your own website and inside Kornekt on the web. In the Kornekt
mobile app, the sign-in button, the "Continue as" card and `preventLeave`
come later; `user.get()`, `connect.link()` and `payments.pay()` work there
as before.

### Added
- `<kornekt-signin-button>` and `<kornekt-pay-button>` (`@kornekt/apps-sdk/buttons`,
  and included in the script-tag bundle): Kornekt's official buttons.
- `kornekt.auth.verify({ proof | accessToken })` for your server.
- `KornektApp.auth.askToSignInAgain()`: a small "Please sign in again" window.
- `KornektApp.preventLeave(message)`: asks before someone leaves mid-task.
- `returnUrl` on `payments.create()`: a way back to your app after paying.
- `KornektApp.connect` is now available from the main import.
- `kornekt.channels.create()` and `kornekt.channels.post()` for your server:
  channels in your app's own Hub. The first 5 are free.
- `amounts: [{ currency, amount }, ...]` on `payments.create()`: a fixed price
  per currency, and the buyer picks one. Use it instead of `amount`/`currency`.

### Changed
- Inside Kornekt, `auth.signIn()` shows Kornekt's own "Continue as" card and
  also returns a one-time `proof` for your server.

### Fixed
- The ready-made script is now at `https://kornekt.com/sdk/v1.js`. The older
  jsDelivr address never worked, because built files aren't in this repo.
- The test stub for `payments.pay()` now has the real result's shape
  (`status: 'approved'`, `requestId`, `amount`, `currency`). Tests that expect
  `status: 'success'` need updating.

### Security
- From 6 January 2027, Kornekt refuses sign-in tokens that were issued to a
  different app. If your website's sign-in uses a different client ID from
  your app's own, it must be listed on your app before then: My Account →
  Developer → your app → Credentials → Website sign-in client IDs.
- Never sign someone in from a `kornektUserId` sent by a browser, including
  the one from `connect.link()`. Use `kornekt.auth.verify()`.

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
