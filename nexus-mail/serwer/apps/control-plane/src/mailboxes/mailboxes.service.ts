import { Inject, Injectable, Logger } from '@nestjs/common';
import type { MailboxAccount, StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore, type MailboxRow } from '../database/store.js';
import { DomainsService } from '../domains/domains.service.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock, STALWART } from '../tokens.js';
import {
  type AddressRejection,
  checkLocalPart,
  normalizeLocalPart,
  REJECTION_MESSAGES,
} from './address-policy.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Availability {
  address: string;
  available: boolean;
  reason: string | null;
  /** Machine-readable cause for clients that show their own wording; `taken` covers every case of a used address. */
  reasonCode: AddressRejection | 'taken' | null;
}

export interface MailboxView {
  id: string;
  address: string;
  domain: string;
  kind: MailboxRow['kind'];
  ownerSubject: string | null;
  legalHold: boolean;
  usedBytes: number;
  quotaBytes: number;
  suspended: boolean;
  /** The mail server withholds the permissions to delete messages and folders (legal hold, suspension). */
  deletionBlocked: boolean;
  aliases: string[];
}

export interface CreateMailboxInput {
  localPart: string;
  domain: string;
  ownerSubject: string;
  quotaBytes?: number | undefined;
  displayName?: string | undefined;
}

@Injectable()
export class MailboxesService {
  private readonly logger = new Logger(MailboxesService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
    private readonly domains: DomainsService,
  ) {}

  /** Real-time check used while the user types; it never reveals whether a mailbox or a grace period blocks. */
  async availability(rawLocalPart: string, rawDomain: string): Promise<Availability> {
    const localPart = normalizeLocalPart(rawLocalPart);
    const domain = (await this.domains.requireUsable(rawDomain)).name;
    const address = `${localPart}@${domain}`;
    const rejection = checkLocalPart(localPart);
    if (rejection) {
      return { address, available: false, reason: REJECTION_MESSAGES[rejection], reasonCode: rejection };
    }
    if (await this.store.isAddressTaken(address, this.clock())) {
      return { address, available: false, reason: 'This address is not available.', reasonCode: 'taken' };
    }
    return { address, available: true, reason: null, reasonCode: null };
  }

  private async requireAvailable(localPart: string, domain: string): Promise<string> {
    const result = await this.availability(localPart, domain);
    if (!result.available) {
      throw new DomainProblem(409, 'address-unavailable', 'Address not available', String(result.reason), {
        address: result.address,
        reasonCode: result.reasonCode,
      });
    }
    return result.address;
  }

  private async requireRow(id: string): Promise<MailboxRow> {
    const row = await this.store.mailbox(id);
    if (!row) throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    return row;
  }

  /**
   * Records a mailbox just created on the mail server. When the record cannot be written the account is
   * removed again, so a failure between the two steps leaves no account without a row.
   */
  private async recordCreated(id: string, row: MailboxRow): Promise<void> {
    try {
      await this.store.insertMailbox(row);
    } catch (error) {
      await this.stalwart.deleteAccount(id).catch(() => {
        this.logger.error({ event: 'mailbox-rollback-failed', accountId: id });
      });
      throw error;
    }
  }

  private async domainNames(): Promise<Map<string, string>> {
    return new Map((await this.stalwart.listDomains()).map((domain) => [domain.id, domain.name]));
  }

  private static view(
    row: MailboxRow,
    account: MailboxAccount | null,
    domains: Map<string, string>,
  ): MailboxView {
    return {
      id: row.id,
      address: row.address,
      domain: row.domain,
      kind: row.kind,
      ownerSubject: row.ownerSubject,
      legalHold: row.legalHold,
      usedBytes: account?.usedBytes ?? 0,
      quotaBytes: account?.quotaBytes ?? 0,
      suspended: account?.suspended ?? false,
      deletionBlocked: account?.deletionBlocked ?? false,
      aliases: (account?.aliases ?? [])
        .filter((alias) => alias.enabled && domains.has(alias.domainId))
        .map((alias) => `${alias.name}@${domains.get(alias.domainId) ?? ''}`),
    };
  }

  async get(id: string): Promise<MailboxView> {
    const row = await this.requireRow(id);
    return MailboxesService.view(row, await this.stalwart.account(row.id), await this.domainNames());
  }

  async listByOwner(ownerSubject: string): Promise<MailboxView[]> {
    const rows = await this.store.mailboxesOf(ownerSubject);
    const domains = await this.domainNames();
    return Promise.all(
      rows.map(async (row) => MailboxesService.view(row, await this.stalwart.account(row.id), domains)),
    );
  }

  /**
   * Creates a personal mailbox on the mail server before the first login (ADR-0008). Only the service route
   * of Nexus Home reaches it (ADR-0100); there is no new-account throttling or probation (decision 37).
   */
  async create(input: CreateMailboxInput, actor: string): Promise<MailboxView> {
    const address = await this.requireAvailable(input.localPart, input.domain);
    const [localPart, domain] = address.split('@') as [string, string];
    const id = await this.stalwart.createUser({
      name: localPart,
      domain,
      quotaBytes: input.quotaBytes ?? this.config.DEFAULT_QUOTA_BYTES,
      ...(input.displayName ? { description: input.displayName } : {}),
    });
    await this.recordCreated(id, {
      id,
      address,
      domain,
      kind: 'user',
      ownerSubject: input.ownerSubject,
      legalHold: false,
    });
    // The first mailbox of an account becomes the address it signs in to mail with (ADR-0022).
    if ((await this.store.primaryMailboxId(input.ownerSubject)) === null)
      await this.store.setPrimaryMailbox(input.ownerSubject, id);
    await this.store.audit({ actor, action: 'mailbox.create', target: address, details: { id } });
    return this.get(id);
  }

  private readonly accountCreations = new Map<string, Promise<{ mailbox: MailboxView; created: boolean }>>();

  /**
   * The personal mailbox of a Nexus Home account (ADR-0100, decisions 33 and 34): `<login>@PERSONAL_MAIL_DOMAIN`.
   * Idempotent per account: when the account already has a personal mailbox it is returned (`created` false)
   * and nothing changes, so Home may repeat the call after any failure. Calls for one account run one after
   * another, so a retry that overlaps the first request cannot create a second mailbox.
   */
  createForAccount(
    ownerSubject: string,
    login: string,
    actor: string,
    displayName?: string,
  ): Promise<{ mailbox: MailboxView; created: boolean }> {
    const running = this.accountCreations.get(ownerSubject);
    const next: Promise<{ mailbox: MailboxView; created: boolean }> = (running ?? Promise.resolve())
      .catch(() => undefined)
      .then(async () => {
        const localPart = normalizeLocalPart(login);
        const address = `${localPart}@${this.config.PERSONAL_MAIL_DOMAIN}`;
        const existing = (await this.store.mailboxesOf(ownerSubject)).find((row) => row.kind === 'user');
        if (existing) {
          if (existing.address !== address) {
            throw new DomainProblem(
              409,
              'konto_ma_skrzynke',
              'The account already has a mailbox',
              undefined,
              {
                address: existing.address,
              },
            );
          }
          return { mailbox: await this.get(existing.id), created: false };
        }
        const rejection = checkLocalPart(localPart);
        if (rejection) {
          // A name that is taken by role or looks like one is a clash (409); a malformed one breaks the rules (422).
          const clash = rejection === 'reserved' || rejection === 'confusable';
          throw new DomainProblem(
            clash ? 409 : 422,
            clash ? 'adres_zajety' : 'nazwa_niezgodna',
            clash ? 'Address not available' : 'The name does not follow the address rules',
            REJECTION_MESSAGES[rejection],
            { address, reasonCode: rejection },
          );
        }
        if (await this.store.isAddressTaken(address, this.clock())) {
          throw new DomainProblem(
            409,
            'adres_zajety',
            'Address not available',
            'This address is not available.',
            {
              address,
              reasonCode: 'taken',
            },
          );
        }
        const mailbox = await this.create(
          {
            localPart: login,
            domain: this.config.PERSONAL_MAIL_DOMAIN,
            ownerSubject,
            ...(displayName ? { displayName } : {}),
          },
          actor,
        );
        return { mailbox, created: true };
      })
      .finally(() => {
        if (this.accountCreations.get(ownerSubject) === next) this.accountCreations.delete(ownerSubject);
      });
    this.accountCreations.set(ownerSubject, next);
    return next;
  }

  /**
   * Creates a shared mailbox: a group account on the mail server without an owner or a password,
   * used by members through folder sharing (ADR-0030). An administrator creates it in a verified
   * domain. Role names (`biuro`, `kontakt`, `abuse`...) are
   * what shared mailboxes are for, so in a customer's own domain they are allowed; the syntax rules
   * and the post-deletion reservation still apply.
   */
  async createShared(input: Omit<CreateMailboxInput, 'ownerSubject'>, actor: string): Promise<MailboxView> {
    const localPart = normalizeLocalPart(input.localPart);
    const usable = await this.domains.requireUsable(input.domain);
    const domain = usable.name;
    const address = `${localPart}@${domain}`;
    const rejection = checkLocalPart(localPart);
    const roleName = rejection === 'reserved' || rejection === 'confusable';
    if (rejection && !(roleName && usable.kind === 'customer')) {
      throw new DomainProblem(
        409,
        'address-unavailable',
        'Address not available',
        REJECTION_MESSAGES[rejection],
        { address, reasonCode: rejection },
      );
    }
    if (await this.store.isAddressTaken(address, this.clock())) {
      throw new DomainProblem(
        409,
        'address-unavailable',
        'Address not available',
        'This address is not available.',
        { address, reasonCode: 'taken' },
      );
    }
    const id = await this.stalwart.createGroup({
      name: localPart,
      domain,
      quotaBytes: input.quotaBytes ?? this.config.DEFAULT_QUOTA_BYTES,
      ...(input.displayName ? { description: input.displayName } : {}),
    });
    await this.recordCreated(id, {
      id,
      address,
      domain,
      kind: 'shared',
      ownerSubject: null,
      legalHold: false,
    });
    await this.store.audit({
      actor,
      action: 'mailbox.create',
      target: address,
      details: { id, kind: 'shared' },
    });
    return this.get(id);
  }

  /** Domains a person may use themselves: the platform's self-service domains and their own. */
  private async selfServiceDomains(subject: string): Promise<string[]> {
    return [...this.config.SELF_SERVICE_DOMAINS, ...(await this.store.domainsOwnedBy(subject))];
  }

  async setQuota(id: string, quotaBytes: number, actor: string): Promise<MailboxView> {
    const row = await this.requireRow(id);
    await this.stalwart.setQuota(row.id, quotaBytes);
    await this.store.audit({ actor, action: 'mailbox.quota', target: row.address, details: { quotaBytes } });
    return this.get(id);
  }

  async setSuspended(id: string, suspended: boolean, actor: string): Promise<MailboxView> {
    const row = await this.requireRow(id);
    await this.stalwart.setRestrictions(row.id, { suspended, legalHold: row.legalHold });
    await this.store.audit({
      actor,
      action: suspended ? 'mailbox.suspend' : 'mailbox.resume',
      target: row.address,
    });
    return this.get(id);
  }

  /**
   * Legal hold withholds the permissions to delete messages and folders from the account on the mail
   * server, so its owner cannot destroy mail over IMAP, POP3 or JMAP either; the flag in the database
   * additionally stops the retention job, quarantine deletion and mailbox removal of the control plane.
   */
  async setLegalHold(id: string, legalHold: boolean, actor: string): Promise<MailboxView> {
    const row = await this.requireRow(id);
    const suspended = (await this.stalwart.account(row.id))?.suspended ?? false;
    await this.stalwart.setRestrictions(row.id, { suspended, legalHold });
    await this.store.setLegalHold(row.id, legalHold);
    // Trash and Junk are emptied by the server on its own, which no per-account permission stops (ADR-0037).
    await this.stalwart.setTrashExpungeAfter(
      (await this.store.hasLegalHold()) ? null : this.config.TRASH_EXPUNGE_DAYS * DAY_MS,
    );
    await this.store.audit({
      actor,
      action: legalHold ? 'mailbox.hold' : 'mailbox.release',
      target: row.address,
    });
    return this.get(id);
  }

  /** Replaces the aliases; addresses the mailbox already has stay valid without a new availability check. */
  async setAliases(id: string, aliases: readonly string[], actor: string): Promise<MailboxView> {
    const row = await this.requireRow(id);
    const current = new Set((await this.get(id)).aliases);
    const accepted: { name: string; domain: string }[] = [];
    for (const raw of aliases) {
      const separator = raw.lastIndexOf('@');
      const rawLocal = separator < 0 ? raw : raw.slice(0, separator);
      const rawDomain = separator < 0 ? row.domain : raw.slice(separator + 1);
      const domain = (await this.domains.requireUsable(rawDomain)).name;
      const localPart = normalizeLocalPart(rawLocal);
      const address = `${localPart}@${domain}`;
      if (address === row.address) continue;
      if (!current.has(address)) await this.requireAvailable(localPart, domain);
      accepted.push({ name: localPart, domain });
    }
    await this.stalwart.setAliases(row.id, accepted);
    // A dropped alias is reserved like the address of a deleted mailbox, so nobody receives its mail.
    const kept = new Set(accepted.map((alias) => `${alias.name}@${alias.domain}`));
    const reusableAfter = new Date(this.clock().getTime() + this.config.ADDRESS_GRACE_DAYS * DAY_MS);
    for (const address of current) {
      if (!kept.has(address)) await this.store.releaseAddress(address, reusableAfter);
    }
    await this.store.audit({
      actor,
      action: 'mailbox.aliases',
      target: row.address,
      details: { aliases: accepted.map((alias) => `${alias.name}@${alias.domain}`) },
    });
    return this.get(id);
  }

  /**
   * A person editing the aliases of their own mailbox: only in the self-service domains and up to
   * the alias limit. A mailbox of someone else answers as if it did not exist.
   */
  async setAliasesForSelf(id: string, aliases: readonly string[], subject: string): Promise<MailboxView> {
    const row = await this.store.mailbox(id);
    if (row?.ownerSubject !== subject) throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    if (aliases.length > this.config.SELF_SERVICE_MAX_ALIASES) {
      throw new DomainProblem(409, 'alias-limit', 'Alias limit reached', undefined, {
        limit: this.config.SELF_SERVICE_MAX_ALIASES,
      });
    }
    const allowed = await this.selfServiceDomains(subject);
    for (const alias of aliases) {
      const separator = alias.lastIndexOf('@');
      const domain = (separator < 0 ? row.domain : alias.slice(separator + 1)).trim().toLowerCase();
      if (!allowed.includes(domain)) {
        throw new DomainProblem(
          403,
          'domain-not-self-service',
          'Aliases in this domain are created by an administrator',
        );
      }
    }
    return this.setAliases(id, aliases, subject);
  }

  /** Deletion keeps every address reserved for the grace period so nobody receives the old mail. */
  async remove(id: string, actor: string): Promise<void> {
    const row = await this.requireRow(id);
    if (row.legalHold) {
      throw new DomainProblem(409, 'legal-hold', 'Mailbox is under legal hold and cannot be deleted');
    }
    const view = await this.get(id);
    await this.stalwart.deleteAccount(row.id);
    const reusableAfter = new Date(this.clock().getTime() + this.config.ADDRESS_GRACE_DAYS * DAY_MS);
    for (const address of [row.address, ...view.aliases]) {
      await this.store.releaseAddress(address, reusableAfter);
    }
    await this.store.deleteMailbox(row.id);
    // The public key of a deleted address must not stay in the key directory (ADR-0078).
    await this.store.deleteWkdKeyOfAddress(row.address);
    await this.store.audit({ actor, action: 'mailbox.delete', target: row.address });
  }

  /**
   * Removes every mailbox of a deleted Nexus account. A legal hold on any of them refuses the whole
   * request before anything is deleted, so the account sync tries again on its next run.
   */
  async removeAllOf(ownerSubject: string, actor: string): Promise<number> {
    const rows = await this.store.mailboxesOf(ownerSubject);
    if (rows.some((row) => row.legalHold)) {
      throw new DomainProblem(409, 'legal-hold', 'A mailbox of the account is under legal hold');
    }
    for (const row of rows) await this.remove(row.id, actor);
    return rows.length;
  }
}
