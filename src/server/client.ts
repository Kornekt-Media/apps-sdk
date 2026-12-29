import { sign, nonce, canonicalQueryString, verifyWebhookSignature } from './signing';
import { KornektApiError, KornektConfigError } from './errors';

// Server-to-server client for "Pay with Kornekt" (services/apps) — the
// signed REST bridge a K-App's OWN backend calls, documented in
// kornekt-structure's k-app-payments-setup-guide.html. Standardizes what
// every integrator was otherwise hand-rolling (first proven against a
// real app's own client.js/signing.js) so filling in config is the only
// thing a new integration has to write — not its own copy of HMAC
// signing. This is a separate entry point from the package's default
// export: that one is the browser/embedded bridge (postMessage into a
// Kornekt-hosted iframe), this one is a plain Node HTTP client with zero
// runtime dependencies (native fetch), for an app's own server.

export interface KornektClientConfig {
  /** Your app's own appId, from registration. */
  appId: string;
  /** keyId from an activated AppApiKey — a pending (not yet activated) key is rejected by every call below. */
  apiKeyId: string;
  /** The matching secret, shown exactly once when the key was created. */
  apiKeySecret: string;
  /** Defaults to Kornekt's production API. Override for a local/dev backend-core. */
  baseUrl?: string;
}

export interface ConnectInitiateResult { code: string; expiresAt: string }
export interface ConnectStatusResult { status: 'pending' | 'confirmed' | 'expired'; kornektUserId: string | null }
export interface ConnectLinkResult { success: true; appName?: string; kornektUserId: string }

export interface SignInCredential { proof?: string; accessToken?: string }
export interface VerifiedSignIn { success: true; kornektUserId: string; username: string | null; displayName: string | null }

/** One fixed price per currency — the buyer picks which currency to pay in. */
export interface PaymentAmountEntry {
  currency: string;
  amount: number;
}

export type CreatePaymentParams = {
  /** From a prior connect.confirm — payments.create 409s if this buyer hasn't connected yet. */
  kornektUserId: string;
  productType: 'physical' | 'virtual';
  description?: string;
  meta?: Record<string, unknown>;
  /** Where Kornekt's page offers to take the buyer back to. Must be on your app's own registered address. */
  returnUrl?: string;
} & (
  | { amount: number; currency: string; amounts?: never }
  | { amounts: PaymentAmountEntry[]; amount?: never; currency?: never }
);
export interface CreatePaymentResult {
  requestId: string;
  /** Kornekt's own hosted consent screen — redirect the buyer here. Never build your own payment-confirmation UI around this. */
  confirmUrl: string;
  expiresAt: string;
}
export interface PaymentStatusResult {
  status: 'pending' | 'completed' | 'failed' | 'declined' | string;
  transferReference: string | null;
  platformFee: string | null;
  failureReason: string | null;
}

export interface CreateCheckoutParams {
  amount: number;
  productType: 'physical' | 'virtual';
  productCart?: unknown[];
  pricingName?: string;
  customerEmail?: string;
  successUrl?: string;
  cancelUrl?: string;
  description?: string;
  meta?: Record<string, unknown>;
}
export interface CreateCheckoutResult {
  /** A real Bachs-hosted checkout session — redirect the buyer here. No Kornekt account or session needed on their end. */
  checkoutUrl: string;
  checkoutId: string;
}

export interface CreateChannelParams {
  name: string;
  slug: string;
  description?: string;
  /** Accepted and stored, not yet enforced by Kornekt for anyone — public/business Hub channels included, not just apps'. Reserved for a future access-control pass. */
  visibility?: 'public' | 'members_only';
  /** Only matters for human posting in Kornekt's own UI; irrelevant to this SDK's own channels.post, which always posts as the app itself. */
  postPermission?: 'everyone' | 'members_only' | 'staff_only';
}
export interface CreateChannelResult {
  channel: { _id: string; name: string; slug: string; visibility: string; postPermission: string };
  /** True once your Hub already had 5 channels before this one — see billing below. */
  billed: boolean;
  feeKrn: number;
  freeChannelsRemaining: number;
}
export interface PostToChannelParams {
  /** Text only for now — no media attachments yet. */
  content: string;
}
export interface PostToChannelResult {
  post: { _id: string; content: string; channelId: string; createdAt: string };
}

// apps.kornekt.com is services/apps' own real domain — api.kornekt.com is
// backend-core's separate gateway, which doesn't proxy most of these
// routes at all (confirmed: connect.initiate/status/host-link aren't
// there). Shipped wrong for a while; found reading this file directly
// while fixing the README example right below it.
const DEFAULT_BASE_URL = 'https://apps.kornekt.com/api/apps';

export class KornektClient {
  private readonly appId: string;
  private readonly keyId: string;
  private readonly secret: string;
  private readonly baseUrl: string;

  constructor(config: KornektClientConfig) {
    if (!config.appId || !config.apiKeyId || !config.apiKeySecret) {
      throw new KornektConfigError(
        'KornektClient requires appId, apiKeyId, and apiKeySecret — see createKornektClientFromEnv() for a drop-in reading them from KORNEKT_APP_ID / KORNEKT_APP_API_KEY_ID / KORNEKT_APP_API_KEY_SECRET instead.',
      );
    }
    this.appId = config.appId;
    this.keyId = config.apiKeyId;
    this.secret = config.apiKeySecret;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
  }

  private headersFor(action: string, payload: string): Record<string, string> {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const n = nonce();
    const signature = sign(this.secret, timestamp, n, action, payload);
    return {
      'X-Kornekt-Api-Key': this.keyId,
      'X-Kornekt-Timestamp': timestamp,
      'X-Kornekt-Nonce': n,
      'X-Kornekt-Signature': signature,
    };
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new KornektApiError(data?.message ?? `Kornekt API error (${res.status})`, res.status, data?.code);
    }
    return data as T;
  }

  private async signedPost<T>(action: string, path: string, body: object): Promise<T> {
    // Sign the EXACT string sent as the body — passing that same string,
    // not the object, as the fetch body means it ships byte-for-byte,
    // matching what appApiKeyAuth's own raw-body capture recomputes the
    // signature against. Re-serializing the object a second time risks
    // different key order/whitespace than what actually went on the wire.
    const raw = JSON.stringify(body);
    const headers = { ...this.headersFor(action, raw), 'Content-Type': 'application/json' };
    const res = await fetch(`${this.baseUrl}/${this.appId}${path}`, { method: 'POST', headers, body: raw });
    return this.handleResponse<T>(res);
  }

  private async signedGet<T>(action: string, path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
    const payload = canonicalQueryString(params);
    const headers = this.headersFor(action, payload);
    const qs = payload ? `?${payload}` : '';
    const res = await fetch(`${this.baseUrl}/${this.appId}${path}${qs}`, { method: 'GET', headers });
    return this.handleResponse<T>(res);
  }

  /** Continue with Kornekt — find out, on your server, who really signed in. */
  readonly auth = {
    /**
     * Pass what your page received: `proof` inside Kornekt, or `accessToken`
     * from a website sign-in. Never trust a Kornekt ID sent by a browser.
     * Throws KornektApiError with status 401 when the person has to sign in
     * again: answer your page with a 401 and the SDK's button asks them.
     * Also connects the account for payments.
     */
    verify: (credential: SignInCredential): Promise<VerifiedSignIn> => this.signedPost('signin.verify', '/signin/verify', { proof: credential.proof, accessToken: credential.accessToken }),
  };

  /** Pay-with-Kornekt wallet-balance flow — linking a buyer's Kornekt account. */
  readonly connect = {
    /** Returns a short-lived 6-char code — show it to the buyer, they enter it at kornekt.com/connect (NOT myaccount-app's "Linked Apps" — that page only lists apps already connected, it has no code-entry field). Standalone sites only; an embedded K-App should use the client-side isHostAvailable()/link() instead — no code at all. */
    initiate: (): Promise<ConnectInitiateResult> => this.signedPost('connect.initiate', '/connect/initiate', {}),
    /** Poll this with the same code until status is 'confirmed' — or register a connect.confirmed webhook instead (see webhooks below). */
    status: (code: string): Promise<ConnectStatusResult> => this.signedGet('connect.status', '/connect/status', { code }),
    /** Unifies a standalone site's own auth.signIn() with Connect — pass the OAuth access token your frontend got from that flow, redeemed server-to-server at k-auth's /userinfo, skipping the separate code step entirely. Requires the token to carry openid.read (auth.signIn()'s default scope). */
    linkFromToken: (accessToken: string): Promise<ConnectLinkResult> => this.signedPost('connect.link-from-token', '/connect/link-from-token', { accessToken }),
  };

  /** Pay-with-Kornekt wallet-balance flow — the buyer must already be connected. */
  readonly payments = {
    /** Never charges anything itself — hands back a confirmUrl to redirect the buyer to. 409s if this kornektUserId hasn't connected yet. */
    create: (params: CreatePaymentParams): Promise<CreatePaymentResult> => this.signedPost('payments.create', '/payments', params),
    /** Poll from your own backend — the consent page never redirects the buyer back to you on its own. Or use a payment.completed/failed/declined webhook instead. */
    status: (requestId: string): Promise<PaymentStatusResult> => this.signedGet('payments.status', `/payments/${requestId}`),
  };

  /** Guest/card checkout — no Kornekt account needed on the buyer's end at all. */
  readonly checkout = {
    /** Returns a real Bachs-hosted checkoutUrl. Settles to your app's own resolved wallet (you, or your Business) — there's no poll endpoint for this path, use a webhook. */
    create: (params: CreateCheckoutParams): Promise<CreateCheckoutResult> => this.signedPost('checkout.create', '/checkout-sessions', params),
  };

  /**
   * Channels inside your App's own Hub — lets your app power real Kornekt
   * feeds, not just a payments surface. The first 5 channels per app are
   * free; every one after that costs a flat fee (currently 50 KRN),
   * charged to whichever wallet owns your app (you, or your Business) —
   * same resolved-wallet concept checkout.create settles to. Kornekt has
   * no visibility into, and enforces nothing about, WHICH of your own
   * users may trigger channels.create — that's entirely your own app's
   * business logic on your own backend; Kornekt only enforces the
   * free-threshold + fee, uniformly, regardless of who/what triggered it.
   */
  readonly channels = {
    create: (params: CreateChannelParams): Promise<CreateChannelResult> => this.signedPost('channels.create', '/channels', params),
    /** Text-only for now — no media attachments yet. Always posts as your app itself (postedAsType: 'app'), never as an individual end user. */
    post: (channelId: string, params: PostToChannelParams): Promise<PostToChannelResult> => this.signedPost('channels.post', `/channels/${channelId}/posts`, params),
  };

  /** Verifying an inbound webhook Kornekt sends to your own callback URL — registered separately, through your own Kornekt login, not this client. */
  readonly webhooks = {
    /** `rawBody` must be the exact bytes your server received (not a re-serialized copy), matching the X-Kornekt-Timestamp header's value. */
    verify: (secret: string, timestamp: string, rawBody: string, signature: string): boolean => verifyWebhookSignature(secret, timestamp, rawBody, signature),
  };
}

export function createKornektClient(config: KornektClientConfig): KornektClient {
  return new KornektClient(config);
}

// Drop-in for an app already using the same env var names the original
// hand-rolled integration did (KORNEKT_APP_ID / KORNEKT_APP_API_KEY_ID /
// KORNEKT_APP_API_KEY_SECRET / KORNEKT_APPS_API_URL) — swap the import,
// nothing else has to change.
export function createKornektClientFromEnv(): KornektClient {
  const appId = process.env.KORNEKT_APP_ID;
  const apiKeyId = process.env.KORNEKT_APP_API_KEY_ID;
  const apiKeySecret = process.env.KORNEKT_APP_API_KEY_SECRET;
  if (!appId || !apiKeyId || !apiKeySecret) {
    throw new KornektConfigError(
      'Kornekt integration is not configured — set KORNEKT_APP_ID, KORNEKT_APP_API_KEY_ID, and KORNEKT_APP_API_KEY_SECRET in your environment.',
    );
  }
  return new KornektClient({ appId, apiKeyId, apiKeySecret, baseUrl: process.env.KORNEKT_APPS_API_URL });
}
