import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Mirrors Kornekt's own appApiKeySigning.js exactly — the signature has
// to match byte-for-byte what services/apps' appApiKeyAuth middleware
// recomputes, or every signed call is rejected as 401 "Invalid API key".
// Canonical string: `${timestamp}.${nonce}.${action}.${payload}`, where
// `payload` is the EXACT raw JSON body string for a POST (not a
// re-serialized object — key order/whitespace must match what's sent on
// the wire), or a sorted `key=value&key=value` query string for a GET.
export function sign(secret: string, timestamp: string, nonce: string, action: string, payload: string): string {
  return createHmac('sha256', secret)
    .update(`${timestamp}.${nonce}.${action}.${payload}`)
    .digest('hex');
}

export function nonce(): string {
  return randomBytes(16).toString('hex');
}

export function canonicalQueryString(params: Record<string, string | number | undefined>): string {
  return Object.keys(params)
    .filter((k) => params[k] !== undefined)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
}

// For verifying an INBOUND webhook Kornekt sends to your own callback
// URL — a different, simpler scheme than the outbound API-call signing
// above (no nonce, no action — mirrors webhookSigner.js's own
// hmac-sha256(secret, "{timestamp}.{rawBody}")). `rawBody` must be the
// exact bytes your server received, not a re-serialized copy, for the
// same reason signing a POST body above does.
export function verifyWebhookSignature(secret: string, timestamp: string, rawBody: string, signature: string): boolean {
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature || '', 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
