import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { ShareContent } from '../types';

export async function share(content: ShareContent): Promise<void> {
  const transport = await getTransport();
  if (transport) return transport.call<void>('share', content);

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: content.title, text: content.text, url: content.url });
      return;
    } catch (err: any) {
      if (err?.name === 'AbortError') throw bridgeError('USER_CANCELLED', 'Share was cancelled');
      throw bridgeError('INTERNAL', err?.message ?? 'Share failed');
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard && content.url) {
    await navigator.clipboard.writeText(content.url);
    return;
  }

  throw bridgeError('NOT_AVAILABLE', 'Sharing is not available in this environment');
}
