import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { NotificationOpts } from '../types';

export async function send(opts: NotificationOpts): Promise<void> {
  const transport = await getTransport();
  if (transport) return transport.call<void>('notifications.send', opts);

  if (opts.at) {
    throw bridgeError('NOT_AVAILABLE', 'Scheduled notifications require running inside the Kornekt app');
  }
  if (typeof Notification === 'undefined') {
    throw bridgeError('NOT_AVAILABLE', 'Notifications are not available in this environment');
  }

  let permission = Notification.permission;
  if (permission === 'default') permission = await Notification.requestPermission();
  if (permission !== 'granted') throw bridgeError('PERMISSION_DENIED', 'Notification permission was not granted');

  new Notification(opts.title, { body: opts.body, icon: opts.icon, data: opts.data });
}
