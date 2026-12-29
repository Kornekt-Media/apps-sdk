# @kornekt/apps-sdk

SDK for running apps inside the Kornekt platform (K-Apps).

A K-App is a normal web app that runs inside a Kornekt-hosted WebView (mobile)
or iframe (`kornekt.com`). This package is the client library K-Apps use to
talk to the host — the user's profile, payments, location, storage, camera,
and the rest of the platform's permissioned APIs — plus lifecycle hooks for
suspend/resume and Picture-in-Picture.

See [CHANGELOG.md](./CHANGELOG.md) for what's new in each release.

## Install

Not on the public npm registry (yet) — install directly from this repo, which is public:

```bash
npm install github:Kornekt-Media/apps-sdk
```

Or, with no build step, load the ready-made script from Kornekt. It adds the
`window.KornektApp` global and both buttons. Fixes reach you automatically;
anything that could break your app will get a new address (`v2.js`):

```html
<script src="https://kornekt.com/sdk/v1.js"></script>
<script>
  KornektApp.user.get().then((user) => console.log(user.displayName));
</script>
```

## Usage

```ts
import { KornektApp } from '@kornekt/apps-sdk';

const user = await KornektApp.user.get();

KornektApp.onSuspend(() => ({ route: currentRoute, scrollY: window.scrollY }));
KornektApp.onResume((snapshot) => {
  if (snapshot) navigateTo(snapshot.route);
});

try {
  // Your server creates the payment first (see "Pay with Kornekt" below)
  await KornektApp.payments.pay({ requestId });
} catch (err) {
  if (err.code === 'USER_CANCELLED') return; // not an error, don't proceed
  throw err;
}
```

Import only what you need — every platform API is a separately tree-shakeable subpath:

```ts
import { onLaunch, onBackground } from '@kornekt/apps-sdk/lifecycle';
import { pay } from '@kornekt/apps-sdk/platform/payments';
import type { KornektUser, PayOpts, PayResult } from '@kornekt/apps-sdk/types';
```

## Continue with Kornekt

One button for signing up and signing in. Use ours, unchanged, so people
recognise it. It works on your own website and inside Kornekt on the web. In
the Kornekt mobile app it isn't available yet.

```html
<kornekt-signin-button client-id="YOUR_CLIENT_ID"></kornekt-signin-button>
```

```ts
import '@kornekt/apps-sdk/buttons';

const button = document.querySelector('kornekt-signin-button')!;
button.signIn = (credential) =>
  fetch('/api/auth/kornekt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credential),
  });
button.addEventListener('signedin', () => location.assign('/account'));
```

On **your server**, ask Kornekt who it is. Never sign someone in from an ID
your page sent: anyone can type an ID.

```ts
app.post('/api/auth/kornekt', async (req, res) => {
  try {
    const { proof, accessToken } = req.body;
    const { kornektUserId, displayName } = await kornekt.auth.verify({ proof, accessToken });
    // Find the account with this kornektUserId, or create one. Then start
    // your own session. The person is now connected for payments too.
  } catch (err) {
    if (err.status === 401) return res.status(401).end(); // the button asks them to sign in again
    res.status(502).end();
  }
});
```

- A `401` makes the button show a small "Please sign in again" window. To show
  it elsewhere, for example when your own session ends, call
  `KornektApp.auth.askToSignInAgain()`.
- `client-id` is only used on your own website. Create one at
  myaccount.kornekt.com/developer.
- Options: `theme="light"`, `size="small"` or `size="full"`.
- Events: `signedin`, `cancelled`, `failed`.

## Pay with Kornekt button

```html
<kornekt-pay-button></kornekt-pay-button>
```

```ts
const pay = document.querySelector('kornekt-pay-button')!;
// Your server calls kornekt.payments.create() and returns its answer
pay.createPayment = () => fetch('/api/orders/7/pay', { method: 'POST' }).then((r) => r.json());
pay.addEventListener('approved', () => showOrder());
```

Inside Kornekt it opens the approval card. On your own website it opens
Kornekt's payment page. Pass `returnUrl` to `payments.create()` to give people
a way back: it must be on your app's registered address, and
`kornekt_payment=<requestId>` is added to it. Always confirm the result on
your server with `kornekt.payments.status(requestId)` before delivering anything.

## Don't leave yet

```ts
const done = KornektApp.preventLeave('Your order is being saved.');
try { await saveOrder(); } finally { done(); }
```

Kornekt on the web asks before the person closes, minimises or reloads your app.
The mobile app doesn't yet. They can always choose to leave. It ends by itself after 10 minutes. Payments approved
inside Kornekt are covered without this.

## Runtimes

The SDK detects where it's running and adapts automatically — no configuration needed:

| Runtime | Where | Behavior |
|---|---|---|
| `Runtime.isNative` | Inside the Kornekt mobile app's WebView | Full bridge, all permissioned APIs |
| `Runtime.isEmbedded` | Inside an iframe on `kornekt.com` | Bridge over `postMessage`, same API surface |
| `Runtime.isStandalone` | Opened directly in a browser (dev, or a self-hosted app visited outside Kornekt) | Best-effort browser API fallbacks (geolocation, `localStorage`, `getUserMedia`, Web Share, WebAuthn, Notifications) where one exists; otherwise rejects with `NOT_AVAILABLE` / `NOT_AUTHENTICATED` |
| `Runtime.isTest` | No `window` (SSR, Node, unit tests) | Stub responses — safe to call in tests without a host |

Set `KORNEKT_ENV=development` to force stub responses even when a real host bridge is present, for local development without needing to open the app inside Kornekt.

## API surface

```ts
// Lifecycle — each returns an unsubscribe function
KornektApp.onLaunch(fn)
KornektApp.onForeground(fn)
KornektApp.onBackground(fn)
KornektApp.onSuspend(fn)     // fn must return synchronously — see below
KornektApp.onResume(fn)      // fn(snapshot | null)
KornektApp.onClose(fn)
KornektApp.onPip(fn)         // fn(active: boolean)

// Navigation / window — native host only, no-op elsewhere
KornektApp.minimize()
KornektApp.close()
KornektApp.setNavBar(opts)
KornektApp.pip.enter(opts?)
KornektApp.pip.exit()

// Platform APIs — all async, all reject with { code, message }
await KornektApp.user.get()
await KornektApp.location.get(opts?)
await KornektApp.contacts.pick(opts?)
await KornektApp.payments.pay({ requestId })
await KornektApp.auth.signIn(opts?)       // the button does this for you
await KornektApp.auth.askToSignInAgain()
KornektApp.preventLeave(message)          // returns a function that ends it
await KornektApp.notifications.send(opts)
await KornektApp.storage.get(key)
await KornektApp.storage.set(key, value)
await KornektApp.storage.remove(key)
await KornektApp.share(content)
await KornektApp.camera.capture(opts?)
const rec = await KornektApp.microphone.record(opts?); await rec.stop()
await KornektApp.biometrics.verify(opts?)
await KornektApp.clipboard.write(text)
await KornektApp.clipboard.read()
```

Full types for every option and result live in `@kornekt/apps-sdk/types`.

### Suspend/resume

The host may suspend a backgrounded app to reclaim memory. `onSuspend` must
return a small, synchronous, serializable snapshot — the host allows ~500ms
to receive it before suspending anyway (in which case `onResume` fires with
`null`, and the app should fall back to a clean-launch state). Keep it to
things like route, scroll position, or draft text — never large payloads.

### Errors

Every rejected call has the shape `{ code, message }`. Common codes:
`PERMISSION_DENIED`, `NOT_FOUND`, `NOT_AVAILABLE`, `NOT_AUTHENTICATED`,
`VERSION_MISMATCH`, `RATE_LIMITED`, `QUOTA_EXCEEDED`, `USER_CANCELLED`,
`TIMEOUT`, `INTERNAL`. `USER_CANCELLED` means the user dismissed a system
prompt — never show it as an error.

## Permissions

Apps declare the permissions they need in their app manifest at submission
time (see the Kornekt Apps backend service). The host enforces permissions
centrally before dispatching any bridge call — an unpermissioned call
rejects with `PERMISSION_DENIED` rather than reaching the API handler.

## Server-side: Pay with Kornekt (your own backend)

Everything above runs inside the app's own frontend, talking to the Kornekt
host. `@kornekt/apps-sdk/server` is a separate, Node-only client for the
signed REST calls your app's **own backend** makes directly to Kornekt — no
host bridge involved. It covers the wallet-balance ("Pay with Kornekt") and
guest/card checkout flows documented in `k-app-payments-setup-guide.html`.
Fill in your app's credentials, call the methods — you never need to
hand-write HMAC signing yourself.

```bash
npm install github:Kornekt-Media/apps-sdk
```

```ts
import { createKornektClient } from '@kornekt/apps-sdk/server';

const kornekt = createKornektClient({
  appId: process.env.KORNEKT_APP_ID!,
  apiKeyId: process.env.KORNEKT_APP_API_KEY_ID!,
  apiKeySecret: process.env.KORNEKT_APP_API_KEY_SECRET!,
  // baseUrl defaults to https://apps.kornekt.com/api/apps — override only for a local backend-core
});

// Wallet-balance flow — link a buyer's Kornekt account once. If your
// K-App runs embedded in Kornekt's own window, skip this whole thing —
// use the client-side isHostAvailable()/link() from
// @kornekt/apps-sdk/platform/connect instead: one click, no code at all.
const { code } = await kornekt.connect.initiate();
// show `code` to the buyer; they enter it at kornekt.com/connect — NOT
// myaccount-app's "Linked Apps" page, that only lists apps already
// connected, it has no code-entry field.
const { status, kornektUserId } = await kornekt.connect.status(code);

// Then, per purchase. amount is MAJOR units (56 = $56.00 / ₦56.00), the
// same convention Bachs itself uses — NOT cents like Stripe/PayPal. A
// real integration got this wrong and asked a buyer to approve $5,600
// for a $56 order; the only sign was a jarring consent-screen total.
const { confirmUrl, requestId } = await kornekt.payments.create({
  kornektUserId,
  amount: 56,
  currency: 'USD',
  productType: 'physical',
  description: '1x Starter plan',
  returnUrl: 'https://your-app.com/orders/7', // optional
});
// If embedded, prefer the client-side KornektApp.payments.pay({ requestId })
// instead of redirecting to confirmUrl — shows an in-window Approve/Decline
// prompt without ever navigating the app's own iframe away. confirmUrl is
// for the standalone case: a buyer on your own site, outside Kornekt.

const result = await kornekt.payments.status(requestId); // or use a webhook

// More than one currency: a fixed price in each, and the buyer picks one
await kornekt.payments.create({
  kornektUserId,
  amounts: [{ currency: 'USD', amount: 56 }, { currency: 'NGN', amount: 56000 }],
  productType: 'physical',
});

// Channels in your app's own Hub. The first 5 are free, then a flat fee each.
const { channel } = await kornekt.channels.create({ name: 'News', slug: 'news' });
await kornekt.channels.post(channel._id, { content: 'We are live!' });

// Guest/card checkout — no Kornekt account needed on the buyer's end:
const { checkoutUrl } = await kornekt.checkout.create({
  amount: 56, // same major-units convention — no currency field here, see CreateCheckoutParams
  productType: 'physical',
  description: '1x Starter plan',
});

// Verifying an inbound webhook you registered (separately, through your
// own Kornekt login — not this client):
const valid = kornekt.webhooks.verify(webhookSecret, req.headers['x-kornekt-timestamp'], rawBody, req.headers['x-kornekt-signature']);
```

Already using `KORNEKT_APP_ID` / `KORNEKT_APP_API_KEY_ID` / `KORNEKT_APP_API_KEY_SECRET` /
`KORNEKT_APPS_API_URL` as env var names in a hand-rolled integration? Swap to
`createKornektClientFromEnv()` and nothing else has to change:

```ts
import { createKornektClientFromEnv } from '@kornekt/apps-sdk/server';
const kornekt = createKornektClientFromEnv();
```

A failed call throws `KornektApiError` (`.status`, `.code`, `.message` — from
Kornekt's own response body) or `KornektConfigError` (missing/invalid
config) — never a raw, unhandled fetch rejection.

Requires Node 18+ (uses the native `fetch`, no HTTP library dependency).

## Development

```bash
npm install
npm run build       # emits dist/esm, dist/cjs, and the standalone dist/bridge.js
npm run typecheck
npm test
```

To release the ready-made script, copy `dist/bridge.js` to `public/sdk/v1.js` in
the web app, without its last `sourceMappingURL` line, and deploy the web app.

## Status

Early scaffold. The runtime host side (WebView pool manager, bridge
injection, permission enforcement) lives outside this repo, in the Kornekt
mobile app and `kornekt.com` web app; this package is the app-facing client
only.
