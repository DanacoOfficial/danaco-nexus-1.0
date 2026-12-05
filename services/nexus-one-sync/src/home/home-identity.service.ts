// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/home/home-identity.service.ts
// Responsibility:   Implements home-identity.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedError } from '@nexus/service-kit';
import { eq } from 'drizzle-orm';
import { AccountsService, type AccountRow } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, externalIdentities } from '../database/schema.js';
import { HOME_PROVIDER, HomeLinks } from './home-links.js';

export interface HomeClaims {
  /** `sub` at Home. */
  subject: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

/**
 * Maps accounts of Nexus Home onto the browser-data owners of Nexus One. Browser data (Sync,
 * sessions, devices) hangs on the local account; the Home `sub` is what identifies the person. A
 * new account gets the `sub` as its id, so nothing else has to be remembered about the link.
 */
@Injectable()
export class HomeIdentityService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly links: HomeLinks,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Account for a person signed in at Home; the `sub` is the identity. An existing local account
   * found by e-mail is attached only with a confirmed address and only while no other Home
   * account owns it, otherwise anyone could claim another person's data.
   */
  async resolveAccount(claims: HomeClaims, meta: RequestMeta): Promise<AccountRow> {
    const linked = await this.links.accountOf(claims.subject);
    if (linked) return this.accounts.findById(linked);
    const existing = await this.accounts.findByEmail(claims.email);
    if (existing && !claims.emailVerified)
      throw new UnauthorizedError(
        'external_email_unverified',
        'Confirm your e-mail address in Nexus Home to use this Nexus One account',
      );
    if (existing && (await this.links.subjectOf(existing.id)) !== undefined)
      throw new UnauthorizedError(
        'external_account_linked',
        'This e-mail address belongs to a Nexus One account of another Nexus Home account',
      );
    const account =
      existing ??
      (await this.accounts.createExternal(
        { id: claims.subject, email: claims.email, displayName: claims.name, locale: 'en' },
        meta,
        HOME_PROVIDER,
      ));
    await this.db.insert(externalIdentities).values({
      id: uuidv7(),
      accountId: account.id,
      provider: HOME_PROVIDER,
      subject: claims.subject,
      email: claims.email,
    });
    await this.audit.record('external_identity_linked', account.id, meta, {
      provider: HOME_PROVIDER,
    });
    return account;
  }

  /** Name and address from Home; an address another local account holds is left alone. */
  async followHomeProfile(
    accountId: string,
    profile: { email: string | null; name: string | null },
  ): Promise<void> {
    const account = await this.accounts.findById(accountId);
    const changes: Partial<typeof accounts.$inferInsert> = {};
    if (profile.name && profile.name !== account.displayName) changes.displayName = profile.name;
    if (profile.email && profile.email.toLowerCase() !== account.email.toLowerCase()) {
      const holder = await this.accounts.findByEmail(profile.email.toLowerCase());
      if (!holder) changes.email = profile.email.toLowerCase();
    }
    if (Object.keys(changes).length > 0)
      await this.db.update(accounts).set(changes).where(eq(accounts.id, accountId));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
