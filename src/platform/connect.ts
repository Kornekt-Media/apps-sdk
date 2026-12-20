import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { ConnectResult } from '../types';

/**
 * Whether this app is currently running somewhere that can resolve
 * connect.link() without a code — i.e. inside a Kornekt host at all
 * (native app, or embedded via iframe). Lets your own UI decide which
 * flow to show before calling link(): a one-click Allow/Deny prompt here,
 * or your own "connect your Kornekt account" screen with a code when
 * this returns false.
 */
export async function isHostAvailable(): Promise<boolean> {
  return (await getTransport()) !== null;
}

/**
 * Link this Kornekt user's account to your app for payments, with no
 * code to generate or type.
 *
 * Only resolves inside a Kornekt host (native app, or a K-App embedded
 * via iframe) — call isHostAvailable() first (or just try/catch this)
 * to know whether to show it. The host already knows both facts a code
 * would otherwise exist to carry — who's asking (the real signed-in
 * session) and which app (this app's own window) — so it shows its own
 * Allow/Deny prompt and links the account directly; nothing to type.
 *
 * On a standalone website (buyer visited you directly, no Kornekt
 * session in this browser) there is no such session to link from: this
 * throws NOT_AVAILABLE. Fall back to your own backend's
 * POST /apps/:appId/connect/initiate (HMAC-signed, server-to-server) to
 * get a short-lived code, show it to the buyer, and have them enter it
 * at kornekt.com/connect — the same two-party flow any device-linking
 * code bridges, since there's no shared browser context to skip it with.
 *
 * The resolved ConnectResult carries kornektUserId — send it to your own
 * backend (an authenticated call on your own session) so it can attach
 * the link to one of your accounts. This is the only place that ID
 * reaches you for this flow: there's no code here, so nothing else
 * correlates the event back to a specific one of your users.
 */
export async function link(): Promise<ConnectResult> {
  const transport = await getTransport();
  if (!transport) {
    throw bridgeError(
      'NOT_AVAILABLE',
      'connect.link() requires running inside the Kornekt app or a Kornekt web frame. ' +
      'On a standalone site, use your own backend\'s POST /apps/:appId/connect/initiate ' +
      'to get a code and have the buyer enter it at kornekt.com/connect instead.'
    );
  }
  return transport.call<ConnectResult>('connect.initiate');
}
