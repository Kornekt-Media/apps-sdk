import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { ContactPickOpts, KornektUser } from '../types';

export async function pick(opts: ContactPickOpts = {}): Promise<KornektUser[]> {
  const transport = await getTransport();
  if (transport) return transport.call<KornektUser[]>('contacts.pick', opts);
  throw bridgeError(
    'NOT_AVAILABLE',
    'contacts.pick() requires running inside the Kornekt app or a Kornekt web frame'
  );
}
