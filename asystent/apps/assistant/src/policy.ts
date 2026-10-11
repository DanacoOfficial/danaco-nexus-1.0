import { z } from 'zod';

/** True when the person's assistant may use only the local model. */
export type LocalOnlyPolicy = (token: string, subject: string) => Promise<boolean>;

const PolicySchema = z.object({ localOnly: z.boolean() });
const CACHE_MS = 60_000;

/** Asks the control plane which rule applies; when it cannot be asked the answer is "local only". */
export function controlPlanePolicy(
  controlPlaneUrl: string,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
  now: () => number = Date.now,
): LocalOnlyPolicy {
  const cache = new Map<string, { localOnly: boolean; until: number }>();
  return async (token, subject) => {
    const cached = cache.get(subject);
    if (cached && cached.until > now()) return cached.localOnly;
    try {
      const response = await fetchImpl(`${controlPlaneUrl.replace(/\/+$/, '')}/v1/me/assistant-policy`, {
        headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
      });
      if (!response.ok) return true;
      const { localOnly } = PolicySchema.parse(await response.json());
      cache.set(subject, { localOnly, until: now() + CACHE_MS });
      return localOnly;
    } catch {
      return true;
    }
  };
}
