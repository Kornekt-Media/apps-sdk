import { getTransport } from '../bridge';
import type { NavBarOpts, PipOpts, Unsubscribe } from '../types';

function fireAndForget(method: string, params?: unknown): void {
  getTransport().then((transport) => {
    transport?.call(method, params).catch(() => {});
  });
}

/** No-op outside the native host — there's no equivalent on web. */
export function minimize(): void {
  fireAndForget('minimize');
}

export function close(): void {
  fireAndForget('close');
}

/** Pass `null` to hide the nav bar. No-op outside the native host. */
export function setNavBar(opts: NavBarOpts | null): void {
  fireAndForget('setNavBar', opts);
}

const LEAVE_WARNING_MS = 10 * 60 * 1000;

/**
 * Warns people before they leave while something important is happening, such
 * as placing an order. Call the function it returns as soon as that ends.
 *
 * Inside Kornekt, Kornekt draws the warning with your message as plain text
 * (up to 120 characters). On your own website the browser shows its own
 * words. "Leave anyway" always works, and it ends by itself after 10 minutes.
 */
export function preventLeave(message: string): Unsubscribe {
  if (typeof window === 'undefined') return () => {};
  const id = Math.random().toString(36).slice(2);
  let ended = false;
  const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
  const ready = getTransport().then(async (transport) => {
    if (ended) return null;
    try {
      if (!transport) throw null;
      await transport.call('preventLeave.set', { id, message: String(message).slice(0, 120) });
      return transport;
    } catch {
      if (!ended) window.addEventListener('beforeunload', warn);
      return null;
    }
  });
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    window.removeEventListener('beforeunload', warn);
    ready.then((transport) => transport?.call('preventLeave.clear', { id }).catch(() => {}));
  };
  const timer = setTimeout(end, LEAVE_WARNING_MS);
  return end;
}

let backHandler: (() => boolean) | null = null;
let backSubscribed = false;

/**
 * Registers how this app responds when Kornekt's back button/gesture
 * fires while this app's window has focus. Return true once you've
 * navigated back inside your own app; return false — or never call
 * this at all — once you're already at your own root screen. Kornekt
 * then takes the press itself and exits this app's window back to its
 * own UI, the same way Android's own back stack falls through to the
 * OS once an app's stack is empty. Only the most recently registered
 * handler is live; register a fresh one as your own internal route
 * changes if "can I go back" needs to change with it.
 */
export function onBackPressed(fn: () => boolean): Unsubscribe {
  backHandler = fn;
  if (!backSubscribed) {
    backSubscribed = true;
    getTransport().then((transport) => {
      if (!transport) return;
      transport.on('navigation:back', () => {
        const handled = backHandler ? backHandler() : false;
        transport.call('navigation:back:ack', { handled }).catch(() => {});
      });
    });
  }
  return () => {
    if (backHandler === fn) backHandler = null;
  };
}

export const pip = {
  /** No-op outside the native host — browser PiP is video-only. */
  enter(opts?: PipOpts): void {
    fireAndForget('pip.enter', opts);
  },
  exit(): void {
    fireAndForget('pip.exit');
  },
};
