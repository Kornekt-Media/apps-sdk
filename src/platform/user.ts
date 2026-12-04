import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { KornektUser } from '../types';

export async function get(): Promise<KornektUser> {
  const transport = await getTransport();
  if (transport) return transport.call<KornektUser>('user.get');
  throw bridgeError(
    'NOT_AUTHENTICATED',
    'No active Kornekt session — user.get() requires running inside the Kornekt app or a Kornekt web frame'
  );
}
