import { describe, expect, it } from 'vitest';
import { RequestLimiter, Throttled } from './rate-limit.js';

/** One request per window, so a key that is taken again shows whether its window survived. */
const single = { name: 'single', points: 1, windowSeconds: 10 };

/** The number of windows after which the limiter starts to drop old ones. */
const CAPACITY = 50_000;

function fill(limiter: RequestLimiter, count: number, prefix: string): void {
  for (let index = 0; index < count; index += 1) limiter.take(single, `${prefix}${index}`);
}

describe('RequestLimiter at capacity', () => {
  it('drops the expired windows and keeps the running ones', () => {
    let now = 0;
    const limiter = new RequestLimiter(() => now);
    fill(limiter, CAPACITY / 2, 'old-');
    now = 8_000;
    fill(limiter, CAPACITY / 2, 'young-');
    now = 11_000;
    limiter.take(single, 'newcomer');
    expect(() => {
      limiter.take(single, 'young-0');
    }).toThrow(Throttled);
    expect(() => {
      limiter.take(single, `young-${CAPACITY / 2 - 1}`);
    }).toThrow(Throttled);
    expect(() => {
      limiter.take(single, 'old-0');
    }).not.toThrow();
  });

  it('drops the oldest windows down to nine tenths of the capacity when none has expired', () => {
    let now = 0;
    const limiter = new RequestLimiter(() => now);
    fill(limiter, CAPACITY, 'key-');
    now = 5_000;
    limiter.take(single, 'newcomer');
    const headroom = CAPACITY / 10;
    expect(() => {
      limiter.take(single, 'key-0');
    }).not.toThrow();
    expect(() => {
      limiter.take(single, `key-${headroom}`);
    }).not.toThrow();
    expect(() => {
      limiter.take(single, `key-${headroom + 1}`);
    }).toThrow(Throttled);
    expect(() => {
      limiter.take(single, `key-${CAPACITY - 1}`);
    }).toThrow(Throttled);
  });
});
