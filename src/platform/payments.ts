import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { PayOpts, PayResult } from '../types';

export async function pay(opts: PayOpts): Promise<PayResult> {
  const transport = await getTransport();
  if (transport) return transport.call<PayResult>('payments.pay', opts);
  throw bridgeError(
    'NOT_AVAILABLE',
    'payments.pay() requires running inside the Kornekt app or a Kornekt web frame'
  );
}
