export interface Counters {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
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

/** Fixed-window counter: true while the key has points left; the window starts with the first hit. */
export async function consume(counters: Counters, limit: Limit, key: string): Promise<boolean> {
  const storageKey = `nexus-account-center:limit:${limit.name}:${key}`;
  const used = await counters.incr(storageKey);
  if (used === 1) await counters.expire(storageKey, limit.windowSeconds);
  return used <= limit.points;
}
