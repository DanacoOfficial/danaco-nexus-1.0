// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/home/home-links.ts
// Responsibility:   Implements home-links.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/db.js';
import { externalIdentities } from '../database/schema.js';

/**
 * Value of `external_identities.provider` for Nexus Home accounts. It is the name the links were
 * stored under before Home took over the accounts, so existing links keep working.
 */
export const HOME_PROVIDER = 'danaco-nexus';

/** Which local account (owner of the browser data) belongs to which Nexus Home `sub`. */
@Injectable()
export class HomeLinks {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Local account id linked to a Home `sub`, if the person ever signed in here. */
  async accountOf(sub: string): Promise<string | undefined> {
    const [link] = await this.db
      .select({ accountId: externalIdentities.accountId })
      .from(externalIdentities)
      .where(
        and(
          eq(externalIdentities.provider, HOME_PROVIDER),
          eq(sql`lower(${externalIdentities.subject})`, sub.toLowerCase()),
        ),
      );
    return link?.accountId;
  }

  /** Home `sub` linked to a local account. */
  async subjectOf(accountId: string): Promise<string | undefined> {
    const [link] = await this.db
      .select({ subject: externalIdentities.subject })
      .from(externalIdentities)
      .where(
        and(
          eq(externalIdentities.accountId, accountId),
          eq(externalIdentities.provider, HOME_PROVIDER),
        ),
      );
    return link?.subject;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
