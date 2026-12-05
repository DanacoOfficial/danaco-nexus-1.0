// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/rate-limit.test.ts
// Responsibility:   Implements rate-limit.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { RATE_RULES, RequestLimiter, Throttled } from './rate-limit.js';

const rule = { name: 'test', points: 2, windowSeconds: 10 };

describe('RequestLimiter', () => {
  it('refuses the request over the points, says when the window ends and reopens with it', () => {
    let now = 1_000_000;
    const limiter = new RequestLimiter(() => now);
    limiter.take(rule, 'a');
    limiter.take(rule, 'a');
    expect(() => {
      limiter.take(rule, 'a');
    }).toThrow(Throttled);
    now += 4_000;
    try {
      limiter.take(rule, 'a');
    } catch (error) {
      expect((error as Throttled).retryAfterSeconds).toBe(6);
    }
    limiter.take(rule, 'b');
    now += 7_000;
    limiter.take(rule, 'a');
  });

  it('counts recorded failures and refuses before the next request when the key is spent', () => {
    const limiter = new RequestLimiter(() => 0);
    for (let call = 0; call < RATE_RULES.badToken.points; call += 1) {
      limiter.assertOpen(RATE_RULES.badToken, 'x');
      limiter.record(RATE_RULES.badToken, 'x');
    }
    expect(() => {
      limiter.assertOpen(RATE_RULES.badToken, 'x');
    }).toThrow(Throttled);
    limiter.assertOpen(RATE_RULES.badToken, 'y');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
