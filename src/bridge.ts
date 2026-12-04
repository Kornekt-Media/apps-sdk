import { Runtime, isDevEnvironment } from './detect';
import { stubTransport } from './stubs';
import type { BridgeTransport } from './types';

// Local dev hosts (web-app's Vite server) accepted alongside production —
// without this, a K-App can never be tested locally at all, since the
// handshake would silently time out against a host origin that isn't on
// this list. Dev origins are http, production origins are https; neither
// list grows at runtime from anything attacker-controlled.
const KORNEKT_ORIGINS = [
  'https://kornekt.com', 'https://www.kornekt.com',
  // web-app's real configured dev port (vite.config.ts: server.port 3001)
  'http://localhost:3001', 'http://127.0.0.1:3001',
];
const HANDSHAKE_TIMEOUT_MS = 300;

function createNativeTransport(): BridgeTransport {
  const native = window.__KornektBridge!;
  return { call: native.call.bind(native), on: native.on.bind(native) };
}

/**
 * Mirrors window.__KornektBridge for the web-embedded (iframe) case: the
 * host page isn't able to inject a bridge before content loads the way RN
 * does, so the SDK opens its own postMessage channel to window.parent and
 * confirms a Kornekt host is actually listening before trusting it.
 */
function createWebFrameBridge(): Promise<BridgeTransport | null> {
  return new Promise((resolve) => {
    const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();
    const listeners = new Map<string, Array<(data: unknown) => void>>();
    let acked = false;

    function onMessage(e: MessageEvent) {
      if (!KORNEKT_ORIGINS.includes(e.origin)) return;
      const msg = e.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'kornekt:handshake:ack' && !acked) {
        acked = true;
        clearTimeout(timer);
        resolve(transport);
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject } = pending.get(msg.id)!;
        pending.delete(msg.id);
        msg.error ? reject(msg.error) : res(msg.result);
        return;
      }
      if (msg.event) {
        (listeners.get(msg.event) ?? []).forEach((fn) => fn(msg.data));
      }
    }

    const transport: BridgeTransport = {
      call<T = unknown>(method: string, params?: unknown): Promise<T> {
        return new Promise((res, reject) => {
          const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
          pending.set(id, { resolve: res as (v: unknown) => void, reject });
          window.parent.postMessage({ id, method, params: params ?? {}, version: '1' }, '*');
        });
      },
      on(event, callback) {
        if (!listeners.has(event)) listeners.set(event, []);
        listeners.get(event)!.push(callback);
        return () => {
          const arr = listeners.get(event) ?? [];
          const idx = arr.indexOf(callback);
          if (idx > -1) arr.splice(idx, 1);
        };
      },
    };

    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'kornekt:handshake' }, '*');

    const timer = setTimeout(() => {
      if (!acked) {
        window.removeEventListener('message', onMessage);
        resolve(null);
      }
    }, HANDSHAKE_TIMEOUT_MS);
  });
}

let webFrameTransport: Promise<BridgeTransport | null> | null = null;

/**
 * Resolves the transport to use for this call, or null when there's no
 * Kornekt host to talk to (standalone web / failed handshake) — callers
 * fall back to plain browser APIs in that case.
 */
export function getTransport(): Promise<BridgeTransport | null> {
  if (Runtime.isTest || isDevEnvironment()) return Promise.resolve(stubTransport);
  if (Runtime.isNative) return Promise.resolve(createNativeTransport());
  if (Runtime.isEmbedded) {
    if (!webFrameTransport) webFrameTransport = createWebFrameBridge();
    return webFrameTransport;
  }
  return Promise.resolve(null);
}
