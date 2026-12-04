import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { Location, LocationOpts } from '../types';

export async function get(opts: LocationOpts = {}): Promise<Location> {
  const transport = await getTransport();
  if (transport) return transport.call<Location>('location.get', opts);

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw bridgeError('NOT_AVAILABLE', 'Geolocation is not available in this environment');
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          altitude: pos.coords.altitude ?? undefined,
        }),
      (err) => {
        if (err.code === err.TIMEOUT) reject(bridgeError('TIMEOUT', err.message));
        else if (err.code === err.PERMISSION_DENIED) reject(bridgeError('PERMISSION_DENIED', err.message));
        else reject(bridgeError('INTERNAL', err.message));
      },
      { enableHighAccuracy: opts.highAccuracy ?? false, timeout: opts.timeout ?? 10000 }
    );
  });
}
