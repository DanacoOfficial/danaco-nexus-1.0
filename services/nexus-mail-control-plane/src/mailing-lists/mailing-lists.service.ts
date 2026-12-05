// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailing-lists/mailing-lists.service.ts
// Responsibility:   Implements mailing-lists.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { DomainsService } from '../domains/domains.service.js';
import { checkLocalPart, normalizeLocalPart, REJECTION_MESSAGES } from '../mailboxes/address-policy.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock, STALWART } from '../tokens.js';

export interface MailingListView {
  id: string;
  address: string;
  recipients: string[];
  description: string | null;
}

const recipientSchema = z.email();
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Distribution lists expand on the mail server; their address shares the namespace of
 * mailboxes, so the same availability rules apply.
 */
@Injectable()
export class MailingListsService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
    private readonly domains: DomainsService,
  ) {}

  private static recipients(values: readonly string[]): string[] {
    const unique = [...new Set(values.map((value) => value.trim().toLowerCase()))];
    for (const recipient of unique) {
      if (!recipientSchema.safeParse(recipient).success) {
        throw new DomainProblem(400, 'invalid-recipient', 'Invalid recipient address', recipient);
      }
    }
    return unique;
  }

  private static view(record: Record<string, unknown>, domain: string): MailingListView {
    return {
      id: String(record['id']),
      address: `${String(record['name'])}@${domain}`,
      recipients: Object.keys(Object(record['recipients']) as object).sort(),
      description: typeof record['description'] === 'string' ? record['description'] : null,
    };
  }

  async list(rawDomain: string): Promise<MailingListView[]> {
    const domain = (await this.domains.requireUsable(rawDomain)).name;
    const domainId = await this.stalwart.domainId(domain);
    const records = await this.stalwart.query('x:MailingList', { domainId }, [
      'name',
      'domainId',
      'recipients',
      'description',
    ]);
    return records
      .filter((record) => String(record['domainId']) === domainId)
      .map((record) => MailingListsService.view(record, domain));
  }

  async create(
    input: {
      localPart: string;
      domain: string;
      recipients: readonly string[];
      description?: string | undefined;
    },
    actor: string,
  ): Promise<MailingListView> {
    const domain = (await this.domains.requireUsable(input.domain)).name;
    const localPart = normalizeLocalPart(input.localPart);
    const rejection = checkLocalPart(localPart);
    const address = `${localPart}@${domain}`;
    if (rejection) {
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
    const recipients = MailingListsService.recipients(input.recipients);
    const id = await this.stalwart.createMailingList(localPart, domain, recipients, input.description);
    await this.store.audit({
      actor,
      action: 'list.create',
      target: address,
      details: { recipients: recipients.length },
    });
    return { id, address, recipients: [...recipients].sort(), description: input.description ?? null };
  }

  async setRecipients(
    id: string,
    rawDomain: string,
    recipients: readonly string[],
    actor: string,
  ): Promise<MailingListView> {
    const list = (await this.list(rawDomain)).find((entry) => entry.id === id);
    if (!list) throw new DomainProblem(404, 'list-not-found', 'Mailing list not found');
    const unique = MailingListsService.recipients(recipients);
    await this.stalwart.setMailingListRecipients(id, unique);
    await this.store.audit({
      actor,
      action: 'list.recipients',
      target: list.address,
      details: { recipients: unique.length },
    });
    return { ...list, recipients: [...unique].sort() };
  }

  /** Groups the person created in Account Center, with their current recipients. */
  async listForSelf(subject: string): Promise<MailingListView[]> {
    const owned = await this.store.listsOwnedBy(subject);
    const views: MailingListView[] = [];
    for (const domain of new Set(owned.map((entry) => entry.domain))) {
      const ids = new Set(owned.filter((entry) => entry.domain === domain).map((entry) => entry.listId));
      views.push(...(await this.list(domain)).filter((list) => ids.has(list.id)));
    }
    return views.sort((a, b) => a.address.localeCompare(b.address));
  }

  /** A person creating a group in a self-service domain, up to the group and member limits. */
  async createForSelf(
    input: {
      localPart: string;
      domain: string;
      recipients: readonly string[];
      description?: string | undefined;
    },
    subject: string,
  ): Promise<MailingListView> {
    const domain = input.domain.trim().toLowerCase();
    if (!this.config.SELF_SERVICE_DOMAINS.includes(domain)) {
      throw new DomainProblem(
        403,
        'domain-not-self-service',
        'Groups in this domain are created by an administrator',
      );
    }
    if ((await this.store.listsOwnedBy(subject)).length >= this.config.SELF_SERVICE_MAX_LISTS) {
      throw new DomainProblem(409, 'list-limit', 'Group limit reached', undefined, {
        limit: this.config.SELF_SERVICE_MAX_LISTS,
      });
    }
    this.checkMembers(input.recipients);
    const created = await this.create({ ...input, domain }, subject);
    await this.store.insertListOwner({
      listId: created.id,
      address: created.address,
      domain,
      ownerSubject: subject,
    });
    return created;
  }

  private checkMembers(recipients: readonly string[]): void {
    if (recipients.length > this.config.SELF_SERVICE_MAX_LIST_MEMBERS) {
      throw new DomainProblem(409, 'member-limit', 'Member limit reached', undefined, {
        limit: this.config.SELF_SERVICE_MAX_LIST_MEMBERS,
      });
    }
  }

  private async requireOwned(id: string, subject: string) {
    const owned = (await this.store.listsOwnedBy(subject)).find((entry) => entry.listId === id);
    if (!owned) throw new DomainProblem(404, 'list-not-found', 'Mailing list not found');
    return owned;
  }

  async setRecipientsForSelf(
    id: string,
    recipients: readonly string[],
    subject: string,
  ): Promise<MailingListView> {
    const owned = await this.requireOwned(id, subject);
    this.checkMembers(recipients);
    return this.setRecipients(id, owned.domain, recipients, subject);
  }

  async removeForSelf(id: string, subject: string): Promise<void> {
    const owned = await this.requireOwned(id, subject);
    await this.remove(id, owned.domain, subject);
    await this.store.deleteListOwner(id);
  }

  async remove(id: string, rawDomain: string, actor: string): Promise<void> {
    const list = (await this.list(rawDomain)).find((entry) => entry.id === id);
    if (!list) throw new DomainProblem(404, 'list-not-found', 'Mailing list not found');
    await this.stalwart.deleteMailingList(id);
    // Like a deleted mailbox: the group address stays reserved, so nobody receives mail meant for it.
    const reusableAfter = new Date(this.clock().getTime() + this.config.ADDRESS_GRACE_DAYS * DAY_MS);
    await this.store.releaseAddress(list.address, reusableAfter);
    await this.store.audit({ actor, action: 'list.delete', target: list.address });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
