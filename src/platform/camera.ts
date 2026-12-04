import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { CameraOpts, MediaCapture } from '../types';

export async function capture(opts: CameraOpts = {}): Promise<MediaCapture> {
  const transport = await getTransport();
  if (transport) return transport.call<MediaCapture>('camera.capture', opts);

  if (typeof document === 'undefined') {
    throw bridgeError('NOT_AVAILABLE', 'Camera capture is not available in this environment');
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = opts.mode === 'video' ? 'video/*' : opts.mode === 'photo' ? 'image/*' : 'image/*,video/*';
    if (opts.source === 'camera') input.capture = 'environment';

    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        reject(bridgeError('USER_CANCELLED', 'No file selected'));
        return;
      }
      const uri = URL.createObjectURL(file);
      const type: MediaCapture['type'] = file.type.startsWith('video') ? 'video' : 'image';

      if (type === 'image') {
        const img = new Image();
        img.onload = () => resolve({ uri, type, mimeType: file.type, width: img.width, height: img.height, size: file.size });
        img.onerror = () => resolve({ uri, type, mimeType: file.type, size: file.size });
        img.src = uri;
      } else {
        resolve({ uri, type, mimeType: file.type, size: file.size });
      }
    };

    input.oncancel = () => reject(bridgeError('USER_CANCELLED', 'Capture was cancelled'));
    input.click();
  });
}
