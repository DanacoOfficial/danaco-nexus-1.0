// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/account-sync.service.ts
// Responsibility:   Implements account-sync.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { errorName } from '../problem.js';
import { CLOCK, type Clock, HOME_ACCOUNTS, type HomeAccounts } from '../tokens.js';
import { AccountPurgeService } from './account-purge.service.js';

const HOUR_MS = 60 * 60 * 1000;
const ACTOR = 'account-sync';

export interface AccountSyncRun {
  checked: number;
  removed: number;
  /** Deleted accounts of which a mailbox stays because it is under legal hold (the rest is removed). */
  held: number;
  failed: number;
}

/**
 * Safety net next to the event of Nexus Home (`DELETE /v1/service/accounts/{sub}`, ADR-0102): the job asks Home
 * about mailbox owners not confirmed recently and removes everything of unknown accounts, in case the event was
 * lost. A locked account keeps its mailboxes: Home refuses its tokens, so no mail token is issued.
 */
@Injectable()
export class AccountSyncService {
  private readonly logger = new Logger(AccountSyncService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(HOME_ACCOUNTS) private readonly home: HomeAccounts,
    private readonly store: ControlPlaneStore,
    private readonly purge: AccountPurgeService,
  ) {}

  async run(): Promise<AccountSyncRun> {
    const due = new Date(this.clock().getTime() - this.config.ACCOUNT_SYNC_INTERVAL_HOURS * HOUR_MS);
    const subjects = await this.store.accountsToCheck(due, this.config.ACCOUNT_SYNC_BATCH_SIZE);
    const run: AccountSyncRun = { checked: 0, removed: 0, held: 0, failed: 0 };
    for (const subject of subjects) {
      try {
        const account = await this.home.bySubject(subject);
        if (account.reason === 'konto_nieznane') {
          const removed = await this.purge.purge(subject, ACTOR);
          run.removed += removed.mailboxes;
          if (removed.held > 0) {
            // The mailbox under hold stays; the next round removes it once the hold is lifted.
            await this.store.markChecked(subject);
            run.held += 1;
            continue;
          }
        } else {
          await this.store.markChecked(subject);
        }
        run.checked += 1;
      } catch (error) {
        this.logger.warn({ event: 'account-sync-failed', error: errorName(error) });
        run.failed += 1;
      }
    }
    // The address of a deleted account returns to the pool when its reservation ends (ADR-0102).
    await this.store.deleteExpiredReservations(this.clock());
    return run;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
