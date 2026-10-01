import type { StringKey } from './i18n.js';
import { ServiceError } from './services.js';

const ERRORS: Record<string, StringKey> = {
  network_error: 'offline',
  assistant_quota_exceeded: 'assistantQuota',
  queue_timeout: 'assistantBusy',
  rate_limited: 'assistantBusy',
};

/** Message for a failed assistant request (shared by the side panel and the new tab page). */
export function errorKey(error: unknown): StringKey {
  if (error instanceof ServiceError)
    return (
      ERRORS[error.code] ??
      (error.code.startsWith('provider_') ? 'assistantProviderError' : 'errorTitle')
    );
  if (
    error instanceof Error &&
    error.name === 'BridgeError' &&
    (error as { code?: string }).code === 'signed_out'
  )
    return 'signedOut';
  return 'errorTitle';
}
