import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { BiometricOpts, BiometricResult } from '../types';

export async function verify(opts: BiometricOpts = {}): Promise<BiometricResult> {
  const transport = await getTransport();
  if (transport) return transport.call<BiometricResult>('biometrics.verify', opts);

  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    throw bridgeError('NOT_AVAILABLE', 'Biometric verification is not available in this environment');
  }

  const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
  if (!available) throw bridgeError('NOT_AVAILABLE', 'No platform authenticator available on this device');

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: { challenge, userVerification: 'required', timeout: 60000 },
    });
    return { verified: true };
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') throw bridgeError('USER_CANCELLED', 'Biometric verification was cancelled');
    throw bridgeError('INTERNAL', err?.message ?? 'Biometric verification failed');
  }
}
