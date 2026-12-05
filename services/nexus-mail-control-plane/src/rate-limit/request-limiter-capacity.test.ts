// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/rate-limit/request-limiter-capacity.test.ts
// Responsibility:   Implements request-limiter-capacity.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { RequestLimiter, type RateRule } from './request-limiter.js';

const RULE: RateRule = { name: 'capacity', points: 1, windowSeconds: 60 };
const CAPACITY = 50_000;

function limiter() {
  const now = { value: Date.parse('2026-10-11T10:00:00Z') };
  const requests = new RequestLimiter(() => new Date(now.value));
  const fill = (keys: number) => {
    for (let index = 0; index < keys; index += 1) requests.record(RULE, `key-${index}`);
  };
  const isSpent = (key: string): boolean => {
    try {
      requests.assertOpen(RULE, key);
      return false;
    } catch {
      return true;
    }
  };
  return { now, requests, fill, isSpent };
}

describe('RequestLimiter at its capacity', () => {
  it('drops the expired windows first and keeps the live ones', () => {
    const { now, requests, fill, isSpent } = limiter();
    fill(CAPACITY - 1);
    now.value += 30_000;
    requests.record(RULE, 'late-key');
    now.value += 31_000;
    // The window of every key but `late-key` has ended; the table is full, so the next new key clears them.
    requests.record(RULE, 'newcomer');
    expect(isSpent('key-0')).toBe(false);
    expect(isSpent('key-49998')).toBe(false);
    expect(isSpent('late-key')).toBe(true);
    expect(isSpent('newcomer')).toBe(true);
  });

  it('drops the oldest windows when all of them are still live', () => {
    const { requests, fill, isSpent } = limiter();
    fill(CAPACITY);
    requests.record(RULE, 'newcomer');
    expect(isSpent('key-0')).toBe(false);
    expect(isSpent('key-5000')).toBe(false);
    expect(isSpent('key-5001')).toBe(true);
    expect(isSpent(`key-${CAPACITY - 1}`)).toBe(true);
    expect(isSpent('newcomer')).toBe(true);
  });

  it('does not clear anything below its capacity', () => {
    const { requests, fill, isSpent } = limiter();
    fill(CAPACITY - 1);
    requests.record(RULE, 'newcomer');
    expect(isSpent('key-0')).toBe(true);
    expect(isSpent('newcomer')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
