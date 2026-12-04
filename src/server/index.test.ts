import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { sign, canonicalQueryString, verifyWebhookSignature } from './signing';
import { createKornektClient } from './client';
import { KornektConfigError } from './errors';

describe('sign()', () => {
  it('matches an independently computed HMAC-SHA256 over the canonical string', () => {
    const secret = 'test_secret_abc';
    const timestamp = '1733300000';
    const nonce = 'abc123';
    const action = 'payments.create';
    const payload = JSON.stringify({ amount: 100 });
    const expected = createHmac('sha256', secret).update(`${timestamp}.${nonce}.${action}.${payload}`).digest('hex');
    expect(sign(secret, timestamp, nonce, action, payload)).toBe(expected);
  });
});

describe('canonicalQueryString()', () => {
  it('sorts keys and drops undefined values', () => {
    expect(canonicalQueryString({ b: 2, a: 1, c: undefined })).toBe('a=1&b=2');
  });
});

describe('verifyWebhookSignature()', () => {
  const secret = 'webhook_secret_xyz';
  const timestamp = '1733300000';
  const body = JSON.stringify({ event: 'payment.completed' });
  const validSignature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');

  it('accepts a correctly signed payload', () => {
    expect(verifyWebhookSignature(secret, timestamp, body, validSignature)).toBe(true);
  });

  it('rejects a tampered body', () => {
    expect(verifyWebhookSignature(secret, timestamp, body + 'x', validSignature)).toBe(false);
  });

  it('rejects the wrong secret', () => {
    expect(verifyWebhookSignature('wrong_secret', timestamp, body, validSignature)).toBe(false);
  });
});

describe('createKornektClient()', () => {
  it('throws KornektConfigError when required config is missing', () => {
    // @ts-expect-error — deliberately incomplete config
    expect(() => createKornektClient({})).toThrow(KornektConfigError);
  });

  it('constructs successfully with full config', () => {
    const client = createKornektClient({ appId: 'test_app', apiKeyId: 'kapp_x', apiKeySecret: 'kaps_x' });
    expect(client).toBeTruthy();
    expect(client.connect).toBeDefined();
    expect(client.payments).toBeDefined();
    expect(client.checkout).toBeDefined();
    expect(client.webhooks).toBeDefined();
  });
});
