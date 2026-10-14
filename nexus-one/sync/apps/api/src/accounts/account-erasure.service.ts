import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, sessions } from '../database/schema.js';
import { HomeLinks } from '../home/home-links.js';
import { TokensService } from '../tokens/tokens.service.js';

/**
 * Erases the Nexus One account of a Nexus Home account that was deleted (owner decision of
 * 12.10.2026: the account and all its data go at once, the audit log included). Open sessions are
 * revoked first, so their access tokens stop working at once; then the `accounts` row is deleted and
 * every table that points at it (Sync store and entities, devices, sessions, tokens, links to Home,
 * family rows, audit events) follows through `ON DELETE CASCADE`. Nothing is written to the audit
 * log about the erasure: it would be the one trace of the account left behind.
 */
@Injectable()
export class AccountErasureService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly links: HomeLinks,
    private readonly tokens: TokensService,
  ) {}

  /** Whether a Nexus One account was linked to the Home `sub` and is gone now; idempotent. */
  async erase(sub: string): Promise<boolean> {
    const accountId = await this.links.accountOf(sub);
    if (!accountId) return false;
    const open = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.accountId, accountId), isNull(sessions.revokedAt)));
    for (const session of open) await this.tokens.revokeSession(session.id);
    const deleted = await this.db
      .delete(accounts)
      .where(eq(accounts.id, accountId))
      .returning({ id: accounts.id });
    return deleted.length > 0;
  }
}
