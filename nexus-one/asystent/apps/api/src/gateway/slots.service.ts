import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '@nexus/service-kit';
import type { Redis } from 'ioredis';
import { setTimeout as delay } from 'node:timers/promises';
import { ASSISTANT_CONFIG, type AssistantConfig } from '../config.js';
import { VALKEY } from './catalog.service.js';

const ACQUIRE = `
local global = tonumber(redis.call('GET', KEYS[1]) or '0')
local account = tonumber(redis.call('GET', KEYS[2]) or '0')
if global >= tonumber(ARGV[1]) or account >= tonumber(ARGV[2]) then return 0 end
redis.call('INCR', KEYS[1])
redis.call('INCR', KEYS[2])
redis.call('PEXPIRE', KEYS[1], ARGV[3])
redis.call('PEXPIRE', KEYS[2], ARGV[3])
return 1
`;

const RELEASE = `
for _, key in ipairs(KEYS) do
  if tonumber(redis.call('DECR', key)) <= 0 then redis.call('DEL', key) end
end
return 1
`;

const POLL_MS = 100;

export class QueueTimeoutError extends DomainError {
  constructor(readonly retryAfterSeconds: number) {
    super(
      'queue_timeout',
      429,
      'The assistant is busy',
      'No capacity became free in time; retry shortly',
    );
  }
}

/**
 * Concurrency limits shared by all replicas (PRD AI-06): a global cap protects the providers and
 * a per-account cap keeps one user from starving others. Requests wait in line for a bounded
 * time. Counters expire, so a crashed replica cannot leak slots for longer than one request.
 */
@Injectable()
export class SlotsService {
  constructor(
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(ASSISTANT_CONFIG) private readonly config: AssistantConfig,
  ) {}

  private keys(accountId: string): [string, string] {
    return ['assistant:slots', `assistant:slots:${accountId}`];
  }

  async acquire(accountId: string, signal?: AbortSignal): Promise<() => Promise<void>> {
    const keys = this.keys(accountId);
    const deadline = Date.now() + this.config.ASSISTANT_QUEUE_WAIT_MS;
    const ttl = this.config.ASSISTANT_TIMEOUT_MS * 2;
    for (;;) {
      const granted = await this.valkey.eval(
        ACQUIRE,
        2,
        ...keys,
        this.config.ASSISTANT_MAX_CONCURRENT,
        this.config.ASSISTANT_MAX_CONCURRENT_PER_ACCOUNT,
        ttl,
      );
      if (granted === 1) {
        let released = false;
        return async () => {
          if (released) return;
          released = true;
          await this.valkey.eval(RELEASE, 2, ...keys);
        };
      }
      if (Date.now() + POLL_MS > deadline) throw new QueueTimeoutError(5);
      await delay(POLL_MS, undefined, { signal });
    }
  }
}
