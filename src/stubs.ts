import type { BridgeTransport } from './types';

const STUB_USER = {
  id: 'kornekt_dev_001',
  displayName: 'Dev User',
  handle: 'devuser',
  avatar: '',
  verified: false,
};

const STUB_LOCATION = { lat: 6.5244, lng: 3.3792, accuracy: 10 }; // Lagos

function memoryStorage(): Map<string, string> {
  const g = globalThis as unknown as { __kornektStubStorage?: Map<string, string> };
  if (!g.__kornektStubStorage) g.__kornektStubStorage = new Map();
  return g.__kornektStubStorage;
}

/**
 * Mock bridge for local development outside a Kornekt host (isTest, or
 * KORNEKT_ENV=development). Lets K-App developers build and preview without
 * a real WebView/iframe host.
 */
export const stubTransport: BridgeTransport = {
  async call<T = unknown>(method: string, params?: unknown): Promise<T> {
    console.debug(`[KornektApp stub] ${method}`, params);
    const p = (params ?? {}) as Record<string, any>;

    switch (method) {
      case 'user.get':
        return STUB_USER as unknown as T;
      case 'auth.signIn':
        return { ...STUB_USER, proof: 'ksp_stub' } as unknown as T;
      case 'location.get':
        return STUB_LOCATION as unknown as T;
      case 'contacts.pick':
        return (p.multiple ? [STUB_USER] : [STUB_USER]) as unknown as T;
      case 'payments.pay':
        // Matches the real PayResult shape (types.ts) — a prior stub shape
        // ({transactionId, status:'success', provider}) predates the
        // requestId-based approve/decline redesign and never got updated.
        return { status: 'approved', requestId: (p.requestId as string) ?? 'req_stub_001', amount: 500, currency: 'NGN' } as unknown as T;
      case 'notifications.send':
        return undefined as unknown as T;
      case 'share':
        return undefined as unknown as T;
      case 'storage.get':
        return (memoryStorage().get(p.key) ?? null) as unknown as T;
      case 'storage.set':
        memoryStorage().set(p.key, p.value);
        return undefined as unknown as T;
      case 'storage.remove':
        memoryStorage().delete(p.key);
        return undefined as unknown as T;
      case 'camera.capture':
        return {
          uri: 'stub://camera/photo.jpg',
          type: 'image',
          mimeType: 'image/jpeg',
          width: 1080,
          height: 1080,
          size: 123456,
        } as unknown as T;
      case 'microphone.record.start':
        return { recordingId: 'rec_stub_001' } as unknown as T;
      case 'microphone.record.stop':
        return { uri: 'stub://mic/recording.m4a', mimeType: 'audio/aac', duration: 4, size: 65536 } as unknown as T;
      case 'biometrics.verify':
        return { verified: true } as unknown as T;
      case 'clipboard.write':
        return undefined as unknown as T;
      case 'clipboard.read':
        return '' as unknown as T;
      default:
        return undefined as unknown as T;
    }
  },
  on() {
    return () => {};
  },
};
