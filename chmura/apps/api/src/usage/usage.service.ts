import { Inject, Injectable } from '@nestjs/common';
import { DomainError, planLimits } from '@nexus/service-kit';
import { eq, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Transaction } from '../database/db.js';
import { usage } from '../database/schema.js';

export class QuotaExceededError extends DomainError {
  constructor(needed: number, available: number) {
    super(
      'quota_exceeded',
      413,
      'Storage quota exceeded',
      `The file needs ${needed} bytes; ${Math.max(0, available)} bytes are free`,
      {
        needed,
        available: Math.max(0, available),
      },
    );
  }
}

/**
 * Storage accounting against the plan quota (plan from the access token, ADR-0015). Uploads
 * reserve their full length when created, so concurrent uploads cannot jointly exceed the quota.
 */
@Injectable()
export class UsageService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async get(accountId: string, plan: string) {
    const [row] = await this.db.select().from(usage).where(eq(usage.accountId, accountId));
    const limits = planLimits(plan);
    return {
      plan,
      bytesUsed: row?.bytesUsed ?? 0,
      bytesReserved: row?.bytesReserved ?? 0,
      quotaBytes: limits.cloudQuotaBytes,
      maxUploadBytes: limits.maxUploadBytes,
    };
  }

  async reserve(tx: Transaction, accountId: string, plan: string, bytes: number): Promise<void> {
    const limits = planLimits(plan);
    if (bytes > limits.maxUploadBytes) {
      throw new DomainError(
        'file_too_large',
        413,
        'File too large',
        `The plan allows files up to ${limits.maxUploadBytes} bytes`,
      );
    }
    await tx.insert(usage).values({ accountId }).onConflictDoNothing();
    const [row] = await tx.select().from(usage).where(eq(usage.accountId, accountId)).for('update');
    const available = limits.cloudQuotaBytes - row!.bytesUsed - row!.bytesReserved;
    if (bytes > available) throw new QuotaExceededError(bytes, available);
    await tx
      .update(usage)
      .set({ bytesReserved: sql`${usage.bytesReserved} + ${bytes}` })
      .where(eq(usage.accountId, accountId));
  }

  /** Moves a completed upload from reserved to used. */
  async commit(tx: Transaction, accountId: string, bytes: number): Promise<void> {
    await tx
      .update(usage)
      .set({
        bytesReserved: sql`greatest(${usage.bytesReserved} - ${bytes}, 0)`,
        bytesUsed: sql`${usage.bytesUsed} + ${bytes}`,
      })
      .where(eq(usage.accountId, accountId));
  }

  async release(tx: Transaction | Database, accountId: string, bytes: number): Promise<void> {
    await tx
      .update(usage)
      .set({ bytesReserved: sql`greatest(${usage.bytesReserved} - ${bytes}, 0)` })
      .where(eq(usage.accountId, accountId));
  }

  async free(tx: Transaction | Database, accountId: string, bytes: number): Promise<void> {
    await tx
      .update(usage)
      .set({ bytesUsed: sql`greatest(${usage.bytesUsed} - ${bytes}, 0)` })
      .where(eq(usage.accountId, accountId));
  }
}
