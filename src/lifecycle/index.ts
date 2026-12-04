import { getTransport } from '../bridge';
import type { AppSnapshot, Unsubscribe } from '../types';

function subscribe(event: string, callback: (data: unknown) => void): Unsubscribe {
  let unsub: Unsubscribe | null = null;
  let cancelled = false;

  getTransport().then((transport) => {
    if (cancelled || !transport) return;
    unsub = transport.on(event, callback);
  });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function onLaunch(fn: () => void): Unsubscribe {
  return subscribe('lifecycle:launch', () => fn());
}

export function onForeground(fn: () => void): Unsubscribe {
  return subscribe('lifecycle:foreground', () => fn());
}

export function onBackground(fn: () => void): Unsubscribe {
  return subscribe('lifecycle:background', () => fn());
}

export function onClose(fn: () => void): Unsubscribe {
  return subscribe('lifecycle:close', () => fn());
}

export function onPip(fn: (active: boolean) => void): Unsubscribe {
  return subscribe('lifecycle:pip', (data) => fn(Boolean((data as { active?: boolean } | undefined)?.active)));
}

/**
 * `fn` must return synchronously — the host allows only ~500ms to receive
 * the ack before suspending without a snapshot (onResume then fires with
 * `null`). Keep the snapshot small: route, scroll position, draft text —
 * never large payloads like images or file contents.
 */
export function onSuspend(fn: () => AppSnapshot): Unsubscribe {
  let unsub: Unsubscribe | null = null;
  let cancelled = false;

  getTransport().then((transport) => {
    if (cancelled || !transport) return;
    unsub = transport.on('lifecycle:suspend', () => {
      const snapshot = fn();
      transport.call('lifecycle:suspend:ack', { snapshot }).catch(() => {});
    });
  });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function onResume(fn: (snapshot: AppSnapshot | null) => void): Unsubscribe {
  return subscribe('lifecycle:resume', (data) => fn((data as AppSnapshot | undefined) ?? null));
}
