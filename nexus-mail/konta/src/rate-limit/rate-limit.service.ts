import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { Errors } from '../common/errors.js';

export const VALKEY = Symbol('VALKEY');

export interface LimitRule {
  /** Namespace of the counter, for example `registration:ip`. */
  name: string;
  points: number;
  durationSeconds: number;
}

/** Fixed-window counters in Valkey shared by every instance of the service. */
@Injectable()
export class RateLimitService {
  private readonly limiters = new Map<string, RateLimiterRedis>();

  constructor(@Inject(VALKEY) private readonly valkey: Redis) {}

  private limiter(rule: LimitRule): RateLimiterRedis {
    const key = `${rule.name}:${rule.points}:${rule.durationSeconds}`;
    let limiter = this.limiters.get(key);
    if (!limiter) {
      limiter = new RateLimiterRedis({
        storeClient: this.valkey,
        keyPrefix: `nexus-accounts:${rule.name}`,
        points: rule.points,
        duration: rule.durationSeconds,
        useRedisPackage: false,
      });
      this.limiters.set(key, limiter);
    }
    return limiter;
  }

  /** Consumes one point; throws `rate_limited` with Retry-After when the budget is spent. */
  async consume(rule: LimitRule, subject: string): Promise<void> {
    try {
      await this.limiter(rule).consume(subject);
    } catch (error) {
      if (error instanceof RateLimiterRes) throw Errors.rateLimited(Math.ceil(error.msBeforeNext / 1000));
      throw error;
    }
  }

  async reset(rule: LimitRule, subject: string): Promise<void> {
    await this.limiter(rule).delete(subject);
  }
}
