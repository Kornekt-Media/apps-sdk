import { describe, expect, it } from 'vitest';
import { KornektApp, Runtime } from './index';

describe('Runtime detection', () => {
  it('falls back to the test/stub runtime under Node', () => {
    expect(Runtime.isTest).toBe(true);
    expect(Runtime.isNative).toBe(false);
  });
});

describe('KornektApp stub behavior (no host bridge, isTest)', () => {
  it('user.get() resolves a stub user', async () => {
    const user = await KornektApp.user.get();
    expect(user.id).toBe('kornekt_dev_001');
    expect(user.handle).toBe('devuser');
  });

  it('storage roundtrips through the stub', async () => {
    await KornektApp.storage.set('k', 'v');
    expect(await KornektApp.storage.get('k')).toBe('v');
    await KornektApp.storage.remove('k');
    expect(await KornektApp.storage.get('k')).toBeNull();
  });

  it('payments.pay() resolves a stub success result', async () => {
    const result = await KornektApp.payments.pay({
      amount: 500,
      currency: 'NGN',
      description: 'Order',
      orderId: 'order_1',
    });
    expect(result.status).toBe('success');
  });

  it('lifecycle subscriptions return an unsubscribe function', () => {
    const unsub = KornektApp.onForeground(() => {});
    expect(typeof unsub).toBe('function');
    unsub();
  });
});
