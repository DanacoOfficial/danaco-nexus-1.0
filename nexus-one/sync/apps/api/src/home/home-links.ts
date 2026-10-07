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
