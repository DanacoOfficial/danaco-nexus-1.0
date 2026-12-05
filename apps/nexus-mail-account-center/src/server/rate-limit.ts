// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/server/rate-limit.ts
// Responsibility:   Implements rate-limit.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

/**
 * Limits of the checks that make the platform look up a person's DNS: adding a domain and verifying it. They
 * protect the platform from abuse; they are no limit of using mail (ADR-0107).
 */
export const ATTEMPT_LIMITS = {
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
