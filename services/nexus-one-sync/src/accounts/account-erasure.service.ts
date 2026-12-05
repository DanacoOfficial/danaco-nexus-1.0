// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/accounts/account-erasure.service.ts
// Responsibility:   Implements account-erasure.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, sessions } from '../database/schema.js';
import { HOME_LOGOUT_SUB_PREFIX, HOME_LOGOUT_TTL_SECONDS } from '../home/home-logout.js';
import { HomeLinks } from '../home/home-links.js';
import { TokensService, VALKEY } from '../tokens/tokens.service.js';

/**
 * Erases the account of a deleted Home account with all its data and audit log, leaving no trace.
 * Its Home tokens issued so far get 401 from now on, linked or not.
 */
@Injectable()
export class AccountErasureService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly links: HomeLinks,
    private readonly tokens: TokensService,
    @Inject(VALKEY) private readonly valkey: Redis,
  ) {}

  /** Idempotent; true when a linked account was deleted. */
  async erase(sub: string): Promise<boolean> {
    await this.valkey.set(
      `${HOME_LOGOUT_SUB_PREFIX}${sub.toLowerCase()}`,
      String(Math.floor(Date.now() / 1000)),
      'EX',
      HOME_LOGOUT_TTL_SECONDS,
    );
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
