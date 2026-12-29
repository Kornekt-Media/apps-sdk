// ── Bridge wire protocol ──────────────────────────────────────────────────

export interface BridgeRequest {
  id: string;
  method: string;
  params: unknown;
  version: '1';
}

export interface BridgeError {
  code:
    | 'PERMISSION_DENIED'
    | 'NOT_FOUND'
    | 'NOT_AVAILABLE'
    | 'NOT_AUTHENTICATED'
    | 'VERSION_MISMATCH'
    | 'RATE_LIMITED'
    | 'QUOTA_EXCEEDED'
    | 'USER_CANCELLED'
    | 'TIMEOUT'
    | 'INTERNAL'
    | string;
  message: string;
}

export interface BridgeResponse {
  id: string;
  result?: unknown;
  error?: BridgeError;
}

export interface BridgeEvent {
  event: string;
  data?: unknown;
}

/** Low-level transport implemented by the native bridge or the web-frame bridge. */
export interface BridgeTransport {
  call<T = unknown>(method: string, params?: unknown): Promise<T>;
  on(event: string, callback: (data: unknown) => void): () => void;
}

// ── Lifecycle ──────────────────────────────────────────────────────────────

export type AppSnapshot = Record<string, unknown>;

export type Unsubscribe = () => void;

// ── Navigation / window ───────────────────────────────────────────────────

export interface NavAction {
  id: string;
  icon?: string;
  label?: string;
}

export interface NavBarOpts {
  title?: string;
  subtitle?: string;
  actions?: NavAction[];
  back?: boolean;
}

export interface PipOpts {
  aspectRatio?: '16:9' | '1:1' | '4:3';
}

// ── user.get ───────────────────────────────────────────────────────────────

export interface KornektUser {
  id: string;
  displayName: string;
  handle: string;
  avatar: string;
  verified: boolean;
  /**
   * Only from auth.signIn() inside Kornekt. Send it to your own server and
   * check it there with kornekt.auth.verify({ proof }). It works once, for
   * your app only, for 5 minutes. The id above is NOT proof: anyone can type
   * someone else's.
   */
  proof?: string;
}

// ── payments.pay ───────────────────────────────────────────────────────────
//
// Deliberately carries no amount, currency, or description — your OWN
// backend already fixed those server-side with a signed payments.create
// call (see @kornekt/apps-sdk/server), which is what this requestId
// refers to. The host re-fetches the real amount from Kornekt's own
// server the moment the prompt opens, the same way the standalone
// consent page does — pay() just triggers the UI, it never carries
// anything the guest page could use to misstate what's being charged.

export interface PayOpts {
  requestId: string;
}

export interface PayResult {
  status: 'approved';
  requestId: string;
  amount: number;
  currency: string;
}

// ── connect.link ───────────────────────────────────────────────────────────

export interface ConnectResult {
  connected: true;
  appName?: string;
  // The Kornekt account that just linked. Hand this to your OWN backend
  // (an authenticated call on your own session) so it can attribute the
  // link to one of your accounts — this response is the only place that
  // information reaches you; there's no code and no webhook payload tied
  // to this specific browser session the way the standalone flow has.
  kornektUserId: string;
}

// ── auth.signIn ────────────────────────────────────────────────────────────

export interface SignInOptions {
  /**
   * OAuth client ID registered for this site (myaccount.kornekt.com or
   * web-app's Developer → OAuth Clients page). Required on a standalone
   * website — ignored inside a Kornekt host (native app or embedded K-App
   * frame), since that session is already authenticated and signIn()
   * resolves straight from it instead of redirecting anywhere.
   */
  clientId?: string;
  /**
   * Where Kornekt redirects back to after sign-in. Must exactly match one
   * of this OAuth client's registered Redirect URIs (byte-for-byte,
   * including trailing slash). Defaults to the current page's URL with no
   * query string or hash.
   */
  redirectUri?: string;
  /**
   * Scopes to request, e.g. ['profile.name.display.read',
   * 'profile.picture.read']. See GET {kauthBase}/oauth/scopes for the full
   * catalog. Defaults to a minimal profile set (openid, display name,
   * avatar, username).
   */
  scopes?: string[];
  /**
   * Overrides Kornekt's production auth host. Only needed to test against
   * a self-hosted/local k-auth instance.
   */
  kauthBase?: string;
}

export interface AuthRedirectResult {
  user: KornektUser;
  accessToken: string;
  refreshToken: string;
  /** Seconds until accessToken expires. */
  expiresIn: number;
  /** The scopes actually granted — may be a subset of what signIn() requested. */
  scopes: string[];
}

// ── contacts.pick ──────────────────────────────────────────────────────────

export interface ContactPickOpts {
  multiple?: boolean;
  title?: string;
}

// ── share ──────────────────────────────────────────────────────────────────

export interface ShareContent {
  url?: string;
  title?: string;
  text?: string;
  imageUrl?: string;
}

// ── notifications.send ────────────────────────────────────────────────────

export interface NotificationOpts {
  title: string;
  body: string;
  at?: Date;
  icon?: string;
  data?: Record<string, unknown>;
}

// ── location.get ───────────────────────────────────────────────────────────

export interface LocationOpts {
  highAccuracy?: boolean;
  timeout?: number;
}

export interface Location {
  lat: number;
  lng: number;
  accuracy: number;
  altitude?: number;
}

// ── camera.capture ─────────────────────────────────────────────────────────

export interface CameraOpts {
  mode?: 'photo' | 'video' | 'any';
  source?: 'camera' | 'library' | 'any';
  maxWidth?: number;
  quality?: number;
}

export interface MediaCapture {
  uri: string;
  type: 'image' | 'video';
  mimeType: string;
  width?: number;
  height?: number;
  duration?: number;
  size: number;
}

// ── microphone.record ─────────────────────────────────────────────────────

export interface RecordOpts {
  maxDuration?: number;
  format?: 'aac' | 'webm' | 'auto';
}

export interface AudioCapture {
  uri: string;
  mimeType: string;
  duration: number;
  size: number;
}

/**
 * `microphone.record()` starts recording immediately and returns a controller
 * rather than resolving only once recording finishes — the caller drives the
 * stop point. This resolves an ambiguity between two conflicting descriptions
 * of the same API in the K-Apps platform spec (see apps-architecture-spec).
 */
export interface RecordingController {
  stop(): Promise<AudioCapture>;
  cancel(): void;
}

// ── biometrics.verify ─────────────────────────────────────────────────────

export interface BiometricOpts {
  reason?: string;
}

export interface BiometricResult {
  verified: true;
}
