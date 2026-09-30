import type { Usage } from '@nexus/assistant-adapters';
import { Inject, Injectable } from '@nestjs/common';
import {
  DomainError,
  planLimits,
  type Principal,
  RateLimitedError,
  RateLimiter,
} from '@nexus/service-kit';
import { and, eq, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/db.js';
import { usageCounters } from '../database/schema.js';

export interface UsageView {
  period: string;
  tokens: number;
  requests: number;
  ownKeyTokens: number;
  monthlyTokenLimit: number;
  requestsPerMinute: number;
}

/** First day of the current UTC month, the accounting period of plan allowances. */
export function currentPeriod(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

export class QuotaExceededError extends DomainError {
  constructor() {
    super(
      'assistant_quota_exceeded',
      429,
      'Monthly assistant allowance used up',
      'Upgrade the plan or add your own provider key',
    );
  }
}

@Injectable()
export class UsageService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly limiter: RateLimiter,
  ) {}

  async get(principal: Principal): Promise<UsageView> {
    const period = currentPeriod();
    const [row] = await this.db
      .select()
      .from(usageCounters)
      .where(
        and(eq(usageCounters.accountId, principal.accountId), eq(usageCounters.period, period)),
      );
    const limits = planLimits(principal.plan);
    return {
      period,
      tokens: row?.tokens ?? 0,
      requests: row?.requests ?? 0,
      ownKeyTokens: row?.ownKeyTokens ?? 0,
      monthlyTokenLimit: limits.assistantMonthlyTokens,
      requestsPerMinute: limits.assistantRequestsPerMinute,
    };
  }

  /** Per-minute request limit of the plan, then the monthly token allowance of hosted models. */
  async admit(principal: Principal, ownKey: boolean): Promise<void> {
    const limits = planLimits(principal.plan);
    const result = await this.limiter.consume(
      `assistant:${principal.accountId}`,
      limits.assistantRequestsPerMinute,
      60,
    );
    if (!result.allowed) throw new RateLimitedError(result.resetSeconds);
    if (ownKey) return;
    const usage = await this.get(principal);
    if (usage.tokens >= usage.monthlyTokenLimit) throw new QuotaExceededError();
  }

  async record(accountId: string, usage: Usage, ownKey: boolean): Promise<void> {
    const tokens = usage.inputTokens + usage.outputTokens;
    await this.db
      .insert(usageCounters)
      .values({
        accountId,
        period: currentPeriod(),
        requests: 1,
        tokens: ownKey ? 0 : tokens,
        ownKeyTokens: ownKey ? tokens : 0,
      })
      .onConflictDoUpdate({
        target: [usageCounters.accountId, usageCounters.period],
        set: {
          requests: sql`${usageCounters.requests} + 1`,
          tokens: ownKey ? sql`${usageCounters.tokens}` : sql`${usageCounters.tokens} + ${tokens}`,
          ownKeyTokens: ownKey
            ? sql`${usageCounters.ownKeyTokens} + ${tokens}`
            : sql`${usageCounters.ownKeyTokens}`,
        },
      });
  }

  async forget(accountId: string): Promise<void> {
    await this.db.delete(usageCounters).where(eq(usageCounters.accountId, accountId));
  }
}
