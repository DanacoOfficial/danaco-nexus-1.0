export interface Counters {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
  /** Seconds left of the key's window; the store (Valkey) provides it, a test store may leave it out. */
  ttl?(key: string): Promise<number>;
}

export interface Limit {
  name: string;
  points: number;
  windowSeconds: number;
}

/** Daily limits of mailbox creation (F6): per address, session and browser (device cookie). */
export const CREATE_LIMITS = {
  ip: { name: 'create:ip', points: 10, windowSeconds: 86_400 },
  session: { name: 'create:session', points: 3, windowSeconds: 86_400 },
  device: { name: 'create:device', points: 3, windowSeconds: 86_400 },
  unrecognizedDevice: { name: 'create:unrecognized-device', points: 2, windowSeconds: 86_400 },
} satisfies Record<string, Limit>;

/**
 * Limits of the checks that let a person probe for addresses and domains: the live availability check of an
 * address (a window short enough for typing, long enough to stop a script) and the verification of domains.
 */
export const ATTEMPT_LIMITS = {
  availability: { name: 'availability:session', points: 120, windowSeconds: 600 },
  availabilityIp: { name: 'availability:ip', points: 600, windowSeconds: 600 },
  domain: { name: 'domain:session', points: 30, windowSeconds: 3_600 },
} satisfies Record<string, Limit>;

export interface Attempt {
  allowed: boolean;
  /** Seconds until the window of the exhausted limit ends; zero while attempts are left. */
  retryAfterSeconds: number;
}

/** Fixed-window counter: counts one hit; the window starts with the first hit. */
export async function attempt(counters: Counters, limit: Limit, key: string): Promise<Attempt> {
  const storageKey = `nexus-account-center:limit:${limit.name}:${key}`;
  const used = await counters.incr(storageKey);
  if (used === 1) await counters.expire(storageKey, limit.windowSeconds);
  if (used <= limit.points) return { allowed: true, retryAfterSeconds: 0 };
  const left = counters.ttl ? await counters.ttl(storageKey) : limit.windowSeconds;
  // A key without an expiry (the first hit stopped between the count and the expiry) would block for ever.
  if (left === -1) await counters.expire(storageKey, limit.windowSeconds);
  return { allowed: false, retryAfterSeconds: left > 0 ? left : limit.windowSeconds };
}

/** Fixed-window counter: true while the key has points left; the window starts with the first hit. */
export async function consume(counters: Counters, limit: Limit, key: string): Promise<boolean> {
  return (await attempt(counters, limit, key)).allowed;
}

/** The first refusal of several limits counted together (every limit still counts the hit), or an allowance. */
export async function attemptAll(
  counters: Counters,
  checks: readonly { limit: Limit; key: string }[],
): Promise<Attempt> {
  let refusal: Attempt | null = null;
  for (const { limit, key } of checks) {
    const result = await attempt(counters, limit, key);
    if (!result.allowed && (!refusal || result.retryAfterSeconds > refusal.retryAfterSeconds)) refusal = result;
  }
  return refusal ?? { allowed: true, retryAfterSeconds: 0 };
}
