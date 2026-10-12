import { Inject, Injectable, Logger } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ControlPlaneStore } from '../database/store.js';
import { DomainsService } from '../domains/domains.service.js';
import { ExternalAccountsStore } from '../external-accounts/external-accounts.store.js';
import { MailingListsService } from '../mailing-lists/mailing-lists.service.js';
import { DomainProblem } from '../problem.js';
import { STALWART } from '../tokens.js';
import { MailboxesService } from './mailboxes.service.js';

/** Actor of the removal steps; their audit entries are deleted at the end (decision 35 deletes audit entries too). */
const STEPS_ACTOR = 'account-purge';

export interface AccountPurge {
  /** Mailboxes removed from the mail server together with their mail. */
  mailboxes: number;
  /** Messages of the account cancelled in the outgoing queue of the mail server. */
  queued: number;
}

/**
 * Immediate removal of everything Nexus Mail holds about a Nexus Home account (decision 35, ADR-0102). The same
 * code runs for the event of Home (`DELETE /v1/service/accounts/{sub}`) and for the account sync job that finds
 * an account Home no longer knows, so both leave the same result. Repeating it on a clean account does nothing.
 */
@Injectable()
export class AccountPurgeService {
  private readonly logger = new Logger(AccountPurgeService.name);

  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    private readonly store: ControlPlaneStore,
    private readonly mailboxes: MailboxesService,
    private readonly lists: MailingListsService,
    private readonly domains: DomainsService,
    private readonly externalAccounts: ExternalAccountsStore,
  ) {}

  /**
   * Order matters: the addresses are collected first, then the outgoing queue and the mail server accounts, then
   * the records of the control plane, and the audit and trace entries last because the steps before write some.
   * A legal hold on any mailbox refuses the whole request before anything is deleted (409 `legal-hold`).
   */
  async purge(subject: string, actor: string, options: { releaseUnused?: boolean } = {}): Promise<AccountPurge> {
    const views = await this.mailboxes.listByOwner(subject);
    if (views.some((view) => view.legalHold)) {
      throw new DomainProblem(409, 'legal-hold', 'A mailbox of the account is under legal hold');
    }
    const addresses = views.flatMap((view) => [view.address, ...view.aliases]);
    const queued = await this.cancelQueued(addresses);
    let mailboxes = 0;
    for (const view of views) {
      try {
        // A mailbox that never held mail and is removed on the request of the unsaved registration is not reserved.
        await this.mailboxes.remove(view.id, STEPS_ACTOR, !(options.releaseUnused === true && view.usedBytes === 0));
        mailboxes += 1;
      } catch (error) {
        // Removed meanwhile by the other path (event and sync job): nothing is left of it.
        if (!(error instanceof DomainProblem && error.type === 'mailbox-not-found')) throw error;
      }
      // Right away, so a failure on a later mailbox does not leave the trace entries of this one behind.
      await this.store.deleteAccountRecords(subject, [view.address, ...view.aliases]);
    }
    await this.externalAccounts.removeAllOf(subject);
    await this.store.deleteBookingGrant(subject);
    await this.store.deleteWkdKeysOf(subject);
    await this.removeGroupsAndDomainsOf(subject);
    await this.store.deleteAccountRecords(subject, addresses);
    // The steps above wrote audit entries naming the addresses and groups; only the neutral record remains.
    await this.store.deleteAuditOfActor(STEPS_ACTOR);
    await this.store.audit({
      actor,
      action: 'account.purge',
      target: 'account',
      details: { mailboxes, queued },
    });
    return { mailboxes, queued };
  }

  /** Messages the account's addresses sent that still wait in the queue must not be delivered after the removal. */
  private async cancelQueued(addresses: readonly string[]): Promise<number> {
    if (addresses.length === 0) return 0;
    const own = new Set(addresses.map((address) => address.toLowerCase()));
    let cancelled = 0;
    for (const message of await this.stalwart.queuedMessages()) {
      if (!own.has(message.returnPath.toLowerCase())) continue;
      await this.stalwart.cancelQueuedMessage(message.id);
      cancelled += 1;
    }
    return cancelled;
  }

  /**
   * Self-service groups and domains of a deleted account. A domain that still holds someone else's mailbox
   * stays (logged) without an owner, like a domain made by an administrator, so the account leaves no row behind
   * and is not found again by the account sync.
   */
  private async removeGroupsAndDomainsOf(subject: string): Promise<void> {
    for (const list of await this.store.listsOwnedBy(subject)) {
      try {
        await this.lists.remove(list.listId, list.domain, STEPS_ACTOR);
      } catch (error) {
        // Already gone from the mail server: only the ownership row is left to clear.
        if (!(error instanceof DomainProblem && error.type === 'list-not-found')) throw error;
      }
      await this.store.deleteListOwner(list.listId);
    }
    for (const domain of await this.store.domainsOwnedBy(subject)) {
      try {
        await this.domains.remove(domain, STEPS_ACTOR);
      } catch (error) {
        if (!(error instanceof DomainProblem && error.type === 'domain-in-use')) throw error;
        // The domain stays for the other mailboxes in it, but no longer belongs to the deleted account.
        this.logger.warn({ event: 'account-purge-domain-in-use', domain });
      }
      await this.store.deleteDomainOwner(domain);
    }
  }
}
