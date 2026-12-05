// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/accounts/accounts.service.ts
// Responsibility:   Implements accounts.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '@nexus/service-kit';
import { eq } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts } from '../database/schema.js';

export type AccountRow = typeof accounts.$inferSelect;

/**
 * Local accounts only own browser data (Sync, sessions, devices, family filters). The person, the
 * password and the plan live at Nexus Home; a row here exists once someone signed in to Nexus One.
 */
@Injectable()
export class AccountsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async findById(id: string): Promise<AccountRow> {
    const [row] = await this.db.select().from(accounts).where(eq(accounts.id, id));
    if (!row) throw new NotFoundError('Account');
    return row;
  }

  async findByEmail(email: string): Promise<AccountRow | undefined> {
    const [row] = await this.db.select().from(accounts).where(eq(accounts.email, email));
    return row;
  }

  /** Account created from an address Home vouches for; it has no password of its own. */
  async createExternal(
    input: { id?: string; email: string; displayName: string; locale: string },
    meta: RequestMeta,
    method: string,
  ): Promise<AccountRow> {
    const id = input.id ?? uuidv7();
    const now = this.clock.now();
    await this.db.insert(accounts).values({
      id,
      email: input.email,
      displayName: input.displayName,
      locale: input.locale,
      homeRegion: this.config.DANACO_NEXUS_1_REGION,
      emailVerifiedAt: now,
    });
    await this.audit.record('account_registered', id, meta, { method });
    return this.findById(id);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
