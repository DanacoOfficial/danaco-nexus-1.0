// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/rate-limit.int.test.ts
// Responsibility:   Implements rate-limit.int.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';
import { RateLimiter } from '../src/rate-limit';
import { VALKEY_IMAGE } from '../src/testing/index';

let container: StartedRedisContainer;
let redis: Redis;

beforeAll(async () => {
  container = await new RedisContainer(VALKEY_IMAGE).start();
  redis = new Redis(container.getConnectionUrl());
});

afterAll(async () => {
  redis.disconnect();
  await container.stop();
});

describe('RateLimiter (Valkey)', () => {
  it('allows up to the limit within the window, then blocks with a reset time', async () => {
    let now = 1_000_000;
    const limiter = new RateLimiter(redis, 'test', () => now);
    const results = [];
    for (let i = 0; i < 4; i += 1) results.push(await limiter.consume('login:1.2.3.4', 3, 60));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3]!.resetSeconds).toBe(60);
    now += 61_000;
    expect((await limiter.consume('login:1.2.3.4', 3, 60)).allowed).toBe(true);
  });

  it('shares limits between limiter instances and can be reset', async () => {
    const a = new RateLimiter(redis, 'shared');
    const b = new RateLimiter(redis, 'shared');
    await a.consume('k', 2, 60);
    await b.consume('k', 2, 60);
    expect((await a.consume('k', 2, 60)).allowed).toBe(false);
    await b.reset('k');
    expect((await a.consume('k', 2, 60)).allowed).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
