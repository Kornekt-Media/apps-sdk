declare const process: { env?: Record<string, string | undefined> } | undefined;

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(message: string): void };
    __KornektBridge?: {
      call<T = unknown>(method: string, params?: unknown): Promise<T>;
      on(event: string, callback: (data: unknown) => void): () => void;
    };
  }
}

const hasWindow = typeof window !== 'undefined';

const isNative = hasWindow && !!window.ReactNativeWebView && !!window.__KornektBridge;
const isEmbedded = hasWindow && !isNative && window.parent !== window;
const isStandalone = hasWindow && !isNative && !isEmbedded;
const isTest = !hasWindow;

/** Which environment the K-App is currently running in. */
export const Runtime = Object.freeze({
  isNative,
  isEmbedded,
  isStandalone,
  isTest,
});

/** `KORNEKT_ENV=development` forces stub responses even inside a real host. */
export function isDevEnvironment(): boolean {
  return typeof process !== 'undefined' && process.env?.KORNEKT_ENV === 'development';
}
