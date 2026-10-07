import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { DomainProblem, errorName } from '../problem.js';
import { CLOCK, type Clock, HOME_ACCOUNTS, type HomeAccounts } from '../tokens.js';
import { MailboxesService } from './mailboxes.service.js';

const HOUR_MS = 60 * 60 * 1000;
const ACTOR = 'account-sync';

export interface AccountSyncRun {
  checked: number;
  removed: number;
  /** Deleted accounts whose mailboxes stay because one of them is under legal hold. */
  held: number;
  failed: number;
}

/**
 * Nexus Home does not notify Nexus Mail when an account is deleted, so this job asks Home about
 * mailbox owners not confirmed recently and removes the mailboxes of unknown accounts. A locked
 * account keeps its mailboxes: Home refuses its tokens, so no mail token is issued.
 */
@Injectable()
export class AccountSyncService {
  private readonly logger = new Logger(AccountSyncService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(HOME_ACCOUNTS) private readonly home: HomeAccounts,
    private readonly store: ControlPlaneStore,
    private readonly mailboxes: MailboxesService,
  ) {}

  async run(): Promise<AccountSyncRun> {
    const due = new Date(this.clock().getTime() - this.config.ACCOUNT_SYNC_INTERVAL_HOURS * HOUR_MS);
    const subjects = await this.store.accountsToCheck(due, this.config.ACCOUNT_SYNC_BATCH_SIZE);
    const run: AccountSyncRun = { checked: 0, removed: 0, held: 0, failed: 0 };
    for (const subject of subjects) {
      try {
        const account = await this.home.bySubject(subject);
        if (account.reason === 'konto_nieznane') {
          run.removed += await this.mailboxes.removeAllOf(subject, ACTOR);
        }
        await this.store.markChecked(subject);
        run.checked += 1;
      } catch (error) {
        if (error instanceof DomainProblem && error.type === 'legal-hold') {
          await this.store.markChecked(subject);
          run.held += 1;
        } else {
          this.logger.warn({ event: 'account-sync-failed', error: errorName(error) });
          run.failed += 1;
        }
      }
    }
    return run;
  }
}
