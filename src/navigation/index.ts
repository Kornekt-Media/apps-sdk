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
