import { getTransport } from '../bridge';
import { bridgeError } from '../errors';

export async function write(text: string): Promise<void> {
  const transport = await getTransport();
  if (transport) return transport.call<void>('clipboard.write', { text });
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    throw bridgeError('NOT_AVAILABLE', 'Clipboard is not available in this environment');
  }
  await navigator.clipboard.writeText(text);
}

export async function read(): Promise<string> {
  const transport = await getTransport();
  if (transport) return transport.call<string>('clipboard.read');
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    throw bridgeError('NOT_AVAILABLE', 'Clipboard is not available in this environment');
  }
  try {
    return await navigator.clipboard.readText();
  } catch (err: any) {
    throw bridgeError('PERMISSION_DENIED', err?.message ?? 'Clipboard read was denied');
  }
}
