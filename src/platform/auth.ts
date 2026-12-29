import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { KornektUser, SignInOptions, AuthRedirectResult } from '../types';

export { askToSignInAgain } from '../ui/signInAgain';

const DEFAULT_KAUTH_BASE = 'https://accounts.kornekt.com';

// Mirrors user.ts's own default via AppWindow.tsx's PERMISSION_TO_SCOPES,
// minus kapp.user.read — that scope only has meaning for an app already
// registered in the K-Apps system (services/apps), not a plain OAuthClient
// on a standalone website, which is the only case this file handles.
const DEFAULT_SCOPES = [
  'openid.read',
  'profile.name.display.read',
  'profile.picture.read',
  'profile.username.read',
];

const STATE_KEY = 'kornekt_auth_state';
const VERIFIER_KEY = 'kornekt_auth_verifier';
const REDIRECT_URI_KEY = 'kornekt_auth_redirect_uri';
const CLIENT_ID_KEY = 'kornekt_auth_client_id';
const KAUTH_BASE_KEY = 'kornekt_auth_kauth_base';

function base64UrlEncode(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.byteLength; i++) str += String.fromCharCode(bytes[i]!);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function generateCodeVerifier(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64UrlEncode(new Uint8Array(digest));
}

function stripAuthParamsFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  window.history.replaceState({}, '', url.toString());
}

/**
 * services/auth's buildClaims() only emits a claim for a scope that has one
 * mapped in its scope registry — profile.verified.read has `claim: null`
 * there today, so "verified" genuinely isn't retrievable over OIDC yet.
 * Defaulted to false rather than guessing; native/embedded signIn() (via
 * user.get over the bridge) is unaffected and still returns the real value.
 */
function claimsToUser(claims: Record<string, unknown>): KornektUser {
  return {
    id: String(claims.sub ?? ''),
    displayName: typeof claims.name === 'string' ? claims.name : '',
    handle: typeof claims.preferred_username === 'string' ? claims.preferred_username : '',
    avatar: typeof claims.picture === 'string' ? claims.picture : '',
    verified: false,
  };
}

async function redirectToSignIn(opts: SignInOptions): Promise<never> {
  if (typeof window === 'undefined') {
    throw bridgeError('NOT_AVAILABLE', 'auth.signIn() requires a browser window');
  }
  if (!opts.clientId) {
    throw bridgeError(
      'INTERNAL',
      'auth.signIn() requires a clientId when running on a standalone website — register one at myaccount.kornekt.com/developer (OAuth Clients)'
    );
  }

  const kauthBase = (opts.kauthBase ?? DEFAULT_KAUTH_BASE).replace(/\/$/, '');
  const redirectUri = opts.redirectUri ?? `${window.location.origin}${window.location.pathname}`;
  const scopes = opts.scopes ?? DEFAULT_SCOPES;
  const state = base64UrlEncode(crypto.getRandomValues(new Uint8Array(16)));
  const verifier = generateCodeVerifier();
  const challenge = await generateCodeChallenge(verifier);

  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(REDIRECT_URI_KEY, redirectUri);
  sessionStorage.setItem(CLIENT_ID_KEY, opts.clientId);
  sessionStorage.setItem(KAUTH_BASE_KEY, kauthBase);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: opts.clientId,
    redirect_uri: redirectUri,
    scope: scopes.join(' '),
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  window.location.href = `${kauthBase}/oauth/authorize?${params.toString()}`;

  // The page is navigating away — this never actually resolves.
  return new Promise<never>(() => {});
}

/**
 * Unified "Sign in with Kornekt" entry point.
 *
 * Inside a Kornekt window this shows Kornekt's own "Continue as…" card and
 * resolves with the person and a one-time `proof` for your server to check
 * with kornekt.auth.verify(). A host that doesn't know this yet falls back to
 * user.get(), which gives no proof.
 *
 * On a standalone website (Runtime.isStandalone, i.e. no host to talk to)
 * there is no existing session to resolve from: this does a full top-level
 * redirect to Kornekt's hosted login/consent screen and never resolves —
 * call getRedirectResult() on page load after the user comes back to finish
 * the flow. A popup or iframe can't do this instead: Chrome's CSP blocks a
 * window.opener'd popup from submitting k-auth's login/consent forms at all
 * (confirmed live — see KAppHost.tsx's own header comment), and k-auth's
 * pages already send X-Frame-Options: SAMEORIGIN, so an iframe embed from
 * any other origin is refused before it ever renders.
 */
export async function signIn(opts: SignInOptions = {}): Promise<KornektUser> {
  const transport = await getTransport();
  if (transport) {
    try {
      return await transport.call<KornektUser>('auth.signIn');
    } catch (err) {
      if ((err as { code?: string } | null)?.code !== 'NOT_AVAILABLE') throw err;
      return transport.call<KornektUser>('user.get');
    }
  }
  return redirectToSignIn(opts);
}

/**
 * Call on page load to complete a signIn() redirect. Returns null when this
 * page load isn't a return from one — safe to call unconditionally on every
 * page load, including the very first one before signIn() has ever run.
 */
export async function getRedirectResult(): Promise<AuthRedirectResult | null> {
  if (typeof window === 'undefined') return null;

  const storedState = sessionStorage.getItem(STATE_KEY);
  if (!storedState) return null; // signIn() was never started on this page

  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const errorParam = url.searchParams.get('error');

  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  const redirectUri = sessionStorage.getItem(REDIRECT_URI_KEY);
  const clientId = sessionStorage.getItem(CLIENT_ID_KEY);
  const kauthBase = sessionStorage.getItem(KAUTH_BASE_KEY) ?? DEFAULT_KAUTH_BASE;

  // Always consumed, success or failure, so a page refresh never replays it.
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  sessionStorage.removeItem(REDIRECT_URI_KEY);
  sessionStorage.removeItem(CLIENT_ID_KEY);
  sessionStorage.removeItem(KAUTH_BASE_KEY);

  if (errorParam) {
    stripAuthParamsFromUrl();
    throw bridgeError(
      'USER_CANCELLED',
      url.searchParams.get('error_description') ?? errorParam
    );
  }
  if (!code || !state) return null; // this load isn't a sign-in redirect at all

  stripAuthParamsFromUrl();

  if (state !== storedState) {
    throw bridgeError('INTERNAL', 'OAuth state mismatch — possible CSRF, or a stale/replayed redirect');
  }
  if (!verifier || !redirectUri || !clientId) {
    throw bridgeError('INTERNAL', 'Lost PKCE verifier — sessionStorage was cleared mid-flow');
  }

  const tokenRes = await fetch(`${kauthBase}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit', // no cookie involved — the code+verifier are the credential
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  const tokenBody = await tokenRes.json();
  if (!tokenRes.ok) {
    throw bridgeError('INTERNAL', tokenBody.message ?? tokenBody.error ?? 'Token exchange failed');
  }

  const userinfoRes = await fetch(`${kauthBase}/userinfo`, {
    headers: { Authorization: `Bearer ${tokenBody.access_token}` },
    credentials: 'omit',
  });
  const claims = await userinfoRes.json();
  if (!userinfoRes.ok) {
    throw bridgeError('INTERNAL', claims.error_description ?? claims.error ?? 'Failed to fetch user profile');
  }

  return {
    user: claimsToUser(claims),
    accessToken: tokenBody.access_token,
    refreshToken: tokenBody.refresh_token,
    expiresIn: tokenBody.expires_in,
    scopes: String(tokenBody.scope ?? '').split(' ').filter(Boolean),
  };
}
