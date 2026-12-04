import type { BridgeError } from './types';

export function bridgeError(code: BridgeError['code'], message: string): BridgeError {
  return { code, message };
}
