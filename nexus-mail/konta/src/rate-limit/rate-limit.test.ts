import { describe, expect, it } from 'vitest';
import { RateLimitService } from './rate-limit.service.js';

describe('rate limits', () => {
  it('passes storage failures through instead of reporting an exhausted budget', async () => {
    const broken = new Proxy(
      {},
      {
        get: (_target, key) =>
          key === 'then'
            ? undefined
            : () => {
                throw new Error('valkey down');
              },
      },
    );
    const limits = new RateLimitService(broken as never);
    const outcome = await limits.consume({ name: 'x', points: 1, durationSeconds: 1 }, 's').then(
      () => 'passed',
      (error: unknown) => error,
    );
    expect(outcome).toBeInstanceOf(Error);
    expect(outcome).not.toMatchObject({ code: 'rate_limited' });
  });
});
