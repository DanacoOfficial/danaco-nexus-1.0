// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/rate-limit.ts
// Responsibility:   Implements rate-limit.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { clientAddress } from './client-address.js';

/** Counters in Valkey (`ioredis` implements this); `ttl` lets a refusal say when the window ends. */
export interface Counters {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
  ttl?(key: string): Promise<number>;
}

export interface Limit {
  name: string;
  points: number;
  windowSeconds: number;
}

/** Verdict of a counter: `retryAfterSeconds` is the time until the window of a spent limit ends. */
export interface Verdict {
  allowed: boolean;
  retryAfterSeconds: number;
}

/** Fixed-window counter: allowed while the key has points left; the window starts with the first hit. */
export async function check(
  counters: Counters,
  limit: Limit,
  key: string,
  namespace = 'nexus-mail:limit',
): Promise<Verdict> {
  const storageKey = `${namespace}:${limit.name}:${key}`;
  const used = await counters.incr(storageKey);
  if (used === 1) await counters.expire(storageKey, limit.windowSeconds);
  if (used <= limit.points) return { allowed: true, retryAfterSeconds: 0 };
  const left = counters.ttl ? await counters.ttl(storageKey) : limit.windowSeconds;
  // A key without expiry (the first `expire` was lost) would block for ever; give it a window again.
  if (left < 0) await counters.expire(storageKey, limit.windowSeconds);
  return { allowed: false, retryAfterSeconds: left > 0 ? left : limit.windowSeconds };
}

/** `consume` of the Account Center: true while the key has points left. */
export async function consume(
  counters: Counters,
  limit: Limit,
  key: string,
  namespace = 'nexus-mail:limit',
): Promise<boolean> {
  return (await check(counters, limit, key, namespace)).allowed;
}

/** `429 Too Many Requests` as RFC 9457 Problem Details with `Retry-After` (RFC 9110 §10.2.3). */
export function tooManyRequests(retryAfterSeconds: number): Response {
  return Response.json(
    { type: 'about:blank', title: 'Too Many Requests', status: 429, retryAfterSeconds },
    {
      status: 429,
      headers: {
        'content-type': 'application/problem+json',
        'cache-control': 'no-store',
        'retry-after': String(retryAfterSeconds),
      },
    },
  );
}

/** Where the limits of a route live and how far the proxies in front of it are trusted. */
export interface RequestLimits {
  counters: Counters;
  /** Reverse proxies in front of the application (`trustedProxyHops`). */
  hops: number;
}

/** Limits of the BFF routes; per client address, so a flood from one place does not lock out others. */
export const ROUTE_LIMITS = {
  login: { name: 'bff:login', points: 20, windowSeconds: 300 },
  callback: { name: 'bff:callback', points: 30, windowSeconds: 300 },
  proxy: { name: 'bff:proxy', points: 1_200, windowSeconds: 60 },
  control: { name: 'bff:control', points: 120, windowSeconds: 60 },
} satisfies Record<string, Limit>;

/**
 * Counts a request against `limit` for the client address; a spent limit answers 429 and the route does
 * not run. Without `limits` the route is not limited (tests, loopback development).
 */
export async function limitRequest(
  limits: RequestLimits | undefined,
  request: Request,
  limit: Limit,
  namespace = 'nexus-mail:limit',
): Promise<Response | null> {
  if (!limits) return null;
  const address = clientAddress(request.headers.get('x-forwarded-for'), limits.hops);
  const verdict = await check(limits.counters, limit, address, namespace);
  return verdict.allowed ? null : tooManyRequests(verdict.retryAfterSeconds);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
