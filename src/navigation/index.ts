import { getTransport } from '../bridge';
import type { NavBarOpts, PipOpts } from '../types';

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

export const pip = {
  /** No-op outside the native host — browser PiP is video-only. */
  enter(opts?: PipOpts): void {
    fireAndForget('pip.enter', opts);
  },
  exit(): void {
    fireAndForget('pip.exit');
  },
};
