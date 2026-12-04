import { getTransport } from '../bridge';
import { bridgeError } from '../errors';

const PREFIX = 'kornekt:';

function localStorageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
}

export async function get(key: string): Promise<string | null> {
  const transport = await getTransport();
  if (transport) return transport.call<string | null>('storage.get', { key });
  if (!localStorageAvailable()) throw bridgeError('NOT_AVAILABLE', 'No storage available in this environment');
  return localStorage.getItem(PREFIX + key);
}

export async function set(key: string, value: string): Promise<void> {
  const transport = await getTransport();
  if (transport) return transport.call<void>('storage.set', { key, value });
  if (!localStorageAvailable()) throw bridgeError('NOT_AVAILABLE', 'No storage available in this environment');
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    throw bridgeError('QUOTA_EXCEEDED', 'Storage quota exceeded');
  }
}

export async function remove(key: string): Promise<void> {
  const transport = await getTransport();
  if (transport) return transport.call<void>('storage.remove', { key });
  if (!localStorageAvailable()) throw bridgeError('NOT_AVAILABLE', 'No storage available in this environment');
  localStorage.removeItem(PREFIX + key);
}
