// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/rate-limit.test.ts
// Responsibility:   Implements rate-limit.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { check, consume, type Counters, limitRequest, tooManyRequests } from './rate-limit.js';

function memoryCounters(ttlOf?: (key: string) => number): Counters & { expirations: Map<string, number> } {
  const values = new Map<string, number>();
  const expirations = new Map<string, number>();
  return {
    expirations,
    incr: (key) => {
      values.set(key, (values.get(key) ?? 0) + 1);
      return Promise.resolve(values.get(key) ?? 0);
    },
    expire: (key, seconds) => {
      expirations.set(key, seconds);
      return Promise.resolve(1);
    },
    ...(ttlOf ? { ttl: (key: string) => Promise.resolve(ttlOf(key)) } : {}),
  };
}

const LIMIT = { name: 'test', points: 2, windowSeconds: 60 };

describe('check', () => {
  it('lets the points through, then refuses with the rest of the window', async () => {
    const counters = memoryCounters(() => 41);
    expect((await check(counters, LIMIT, 'a')).allowed).toBe(true);
    expect((await check(counters, LIMIT, 'a')).allowed).toBe(true);
    expect(await check(counters, LIMIT, 'a')).toEqual({ allowed: false, retryAfterSeconds: 41 });
  });

  it('starts the window with the first hit only', async () => {
    const counters = memoryCounters();
    await check(counters, LIMIT, 'a');
    await check(counters, LIMIT, 'a');
    expect([...counters.expirations.values()]).toEqual([60]);
  });

  it('says the whole window when the counter cannot tell the time left, and repairs a key without expiry', async () => {
    const counters = memoryCounters(() => -1);
    await check(counters, LIMIT, 'a');
    await check(counters, LIMIT, 'a');
    expect(await check(counters, LIMIT, 'a')).toEqual({ allowed: false, retryAfterSeconds: 60 });
    expect(counters.expirations.get('nexus-mail:limit:test:a')).toBe(60);
  });

  it('keeps clients apart', async () => {
    const counters = memoryCounters();
    await consume(counters, LIMIT, 'a');
    await consume(counters, LIMIT, 'a');
    expect(await consume(counters, LIMIT, 'a')).toBe(false);
    expect(await consume(counters, LIMIT, 'b')).toBe(true);
  });
});

describe('tooManyRequests', () => {
  it('answers 429 with Retry-After and Problem Details', async () => {
    const response = tooManyRequests(12);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('12');
    expect(response.headers.get('content-type')).toBe('application/problem+json');
    expect(await response.json()).toMatchObject({ status: 429, retryAfterSeconds: 12 });
  });
});

describe('limitRequest', () => {
  const request = (forwardedFor: string) =>
    new Request('https://poczta.example/auth/login', { headers: { 'x-forwarded-for': forwardedFor } });

  it('does nothing without limits', async () => {
    expect(await limitRequest(undefined, request('203.0.113.9'), LIMIT)).toBeNull();
  });

  it('counts the address the gateway saw, so a forged first entry buys no new points', async () => {
    const limits = { counters: memoryCounters(), hops: 1 };
    expect(await limitRequest(limits, request('1.1.1.1, 203.0.113.9'), LIMIT)).toBeNull();
    expect(await limitRequest(limits, request('2.2.2.2, 203.0.113.9'), LIMIT)).toBeNull();
    const refused = await limitRequest(limits, request('3.3.3.3, 203.0.113.9'), LIMIT);
    expect(refused?.status).toBe(429);
    expect(await limitRequest(limits, request('203.0.113.10'), LIMIT)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
