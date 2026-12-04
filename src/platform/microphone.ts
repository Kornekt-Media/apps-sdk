import { getTransport } from '../bridge';
import { bridgeError } from '../errors';
import type { AudioCapture, RecordOpts, RecordingController } from '../types';

export async function record(opts: RecordOpts = {}): Promise<RecordingController> {
  const transport = await getTransport();
  if (transport) {
    await transport.call('microphone.record.start', opts);
    return {
      stop() {
        return transport.call<AudioCapture>('microphone.record.stop');
      },
      cancel() {
        transport.call('microphone.record.cancel').catch(() => {});
      },
    };
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw bridgeError('NOT_AVAILABLE', 'Microphone recording is not available in this environment');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err: any) {
    throw bridgeError('PERMISSION_DENIED', err?.message ?? 'Microphone permission was not granted');
  }

  const chunks: BlobPart[] = [];
  const mimeType = opts.format === 'aac' ? 'audio/aac' : 'audio/webm';
  const recorder = new MediaRecorder(stream, MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined);
  const startedAt = Date.now();
  let stopTimer: ReturnType<typeof setTimeout> | undefined;

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.start();

  if (opts.maxDuration) {
    stopTimer = setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, opts.maxDuration * 1000);
  }

  function teardown() {
    if (stopTimer) clearTimeout(stopTimer);
    stream.getTracks().forEach((t) => t.stop());
  }

  return {
    stop(): Promise<AudioCapture> {
      return new Promise((resolve) => {
        recorder.onstop = () => {
          teardown();
          const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
          resolve({
            uri: URL.createObjectURL(blob),
            mimeType: blob.type,
            duration: (Date.now() - startedAt) / 1000,
            size: blob.size,
          });
        };
        if (recorder.state === 'recording') recorder.stop();
      });
    },
    cancel() {
      recorder.onstop = null;
      teardown();
      if (recorder.state === 'recording') recorder.stop();
    },
  };
}
