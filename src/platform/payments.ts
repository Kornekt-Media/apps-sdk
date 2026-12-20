import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { PayOpts, PayResult } from '../types';

/**
 * Shows Kornekt's own Approve/Decline prompt for a payment request your
 * OWN backend already created (server-to-server, @kornekt/apps-sdk/server's
 * payments.create or checkout.create — that's what fixes the real amount;
 * nothing here does). Pass just the requestId it gave you back.
 *
 * Only resolves inside a Kornekt host (native app, or a K-App embedded
 * via iframe) — same as connect.link(). On a standalone website there's
 * no in-window host to show the prompt: use the confirmUrl your backend
 * also got back from payments.create/checkout.create instead, and send
 * the buyer there directly.
 *
 * Resolves on Approve with {status: 'approved', requestId, amount,
 * currency} — amount/currency come back from the host's own server
 * response, confirming what was actually charged. Rejects with
 * USER_CANCELLED on Decline.
 */
export async function pay(opts: PayOpts): Promise<PayResult> {
  const transport = await getTransport();
  if (transport) return transport.call<PayResult>('payments.pay', opts);
  throw bridgeError(
    'NOT_AVAILABLE',
    'payments.pay() requires running inside the Kornekt app or a Kornekt web frame. ' +
    'On a standalone site, use the confirmUrl from your own backend\'s ' +
    'payments.create/checkout.create call and send the buyer there directly.'
  );
}
