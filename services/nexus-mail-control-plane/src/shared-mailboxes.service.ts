// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/shared-mailboxes.service.ts
// Responsibility:   Implements shared-mailboxes.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ControlPlaneStore, type MailboxRow, type SharedRights } from './database/store.js';
import { MailboxesService } from './mailboxes/mailboxes.service.js';
import { DomainProblem } from './problem.js';
import { STALWART } from './tokens.js';

export interface SharedMailboxMember {
  mailboxId: string;
  address: string;
  rights: SharedRights;
}

export interface SharedMailboxView {
  id: string;
  address: string;
  domain: string;
  legalHold: boolean;
  members: SharedMailboxMember[];
}

export interface CreateSharedMailboxInput {
  localPart: string;
  domain: string;
  displayName?: string | undefined;
}

/**
 * Shared mailboxes of an organization (administrator panel phase, ADR-0030): an administrator creates one in a verified
 * domain of the organization and gives the organization's users read, or read and send, access to
 * it. Access is folder sharing on the mail server; the grants are kept here to list them.
 */
@Injectable()
export class SharedMailboxesService {
  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    private readonly store: ControlPlaneStore,
    private readonly mailboxes: MailboxesService,
  ) {}

  private async organizationMailboxes(organizationId: string): Promise<MailboxRow[]> {
    if ((await this.store.organizationRetention(organizationId)) === undefined) {
      throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    }
    return this.store.organizationMailboxes(organizationId);
  }

  private static shared(rows: readonly MailboxRow[], mailboxId: string): MailboxRow {
    const found = rows.find((row) => row.id === mailboxId && row.kind === 'shared');
    if (!found) throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    return found;
  }

  async list(organizationId: string): Promise<SharedMailboxView[]> {
    const rows = await this.organizationMailboxes(organizationId);
    const grants = await this.store.organizationSharedGrants(organizationId);
    return rows
      .filter((row) => row.kind === 'shared')
      .map((row) => ({
        id: row.id,
        address: row.address,
        domain: row.domain,
        legalHold: row.legalHold,
        members: grants
          .filter((grant) => grant.mailboxId === row.id)
          .map((grant) => ({
            mailboxId: grant.memberId,
            address: String(grant.memberAddress),
            rights: grant.rights,
          })),
      }));
  }

  private async view(organizationId: string, mailboxId: string): Promise<SharedMailboxView> {
    const found = (await this.list(organizationId)).find((entry) => entry.id === mailboxId);
    if (!found) throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    return found;
  }

  /** Only in a domain of the organization; the domain must be verified (checked with the address). */
  async create(
    organizationId: string,
    input: CreateSharedMailboxInput,
    actor: string,
  ): Promise<SharedMailboxView> {
    await this.organizationMailboxes(organizationId);
    const domain = await this.store.domain(input.domain.trim().toLowerCase());
    // A domain of another organization is reported as missing, like one that does not exist.
    if (domain?.organizationId !== organizationId) {
      throw new DomainProblem(404, 'domain-not-found', 'Domain not found');
    }
    const created = await this.mailboxes.createShared({ ...input, domain: domain.name }, actor);
    await this.store.audit({
      actor,
      action: 'organization.shared.create',
      target: organizationId,
      details: { mailboxId: created.id },
    });
    return this.view(organizationId, created.id);
  }

  /** Gives (or changes) the access of a user mailbox of the same organization. */
  async grant(
    organizationId: string,
    mailboxId: string,
    memberAddress: string,
    rights: SharedRights,
    actor: string,
  ): Promise<SharedMailboxView> {
    const rows = await this.organizationMailboxes(organizationId);
    const shared = SharedMailboxesService.shared(rows, mailboxId);
    const address = memberAddress.trim().toLowerCase();
    const member = rows.find((row) => row.address === address && row.kind === 'user');
    if (!member) throw new DomainProblem(404, 'member-not-found', 'Member mailbox not found');
    await this.stalwart.shareFolders(shared.id, member.id, rights);
    await this.store.upsertSharedGrant({ mailboxId: shared.id, memberId: member.id, rights });
    await this.store.audit({
      actor,
      action: 'organization.shared.grant',
      target: organizationId,
      details: { mailboxId: shared.id, memberId: member.id, rights },
    });
    return this.view(organizationId, shared.id);
  }

  async revoke(organizationId: string, mailboxId: string, memberId: string, actor: string): Promise<void> {
    const rows = await this.organizationMailboxes(organizationId);
    const shared = SharedMailboxesService.shared(rows, mailboxId);
    const granted = (await this.store.organizationSharedGrants(organizationId)).some(
      (grant) => grant.mailboxId === shared.id && grant.memberId === memberId,
    );
    if (!granted) throw new DomainProblem(404, 'member-not-found', 'Member has no access');
    await this.stalwart.shareFolders(shared.id, memberId, null);
    await this.store.deleteSharedGrant(shared.id, memberId);
    await this.store.audit({
      actor,
      action: 'organization.shared.revoke',
      target: organizationId,
      details: { mailboxId: shared.id, memberId },
    });
  }

  /** Deletes the shared mailbox like any other: refused under legal hold, the address stays reserved. */
  async remove(organizationId: string, mailboxId: string, actor: string): Promise<void> {
    const shared = SharedMailboxesService.shared(await this.organizationMailboxes(organizationId), mailboxId);
    await this.mailboxes.remove(shared.id, actor);
    await this.store.audit({
      actor,
      action: 'organization.shared.delete',
      target: organizationId,
      details: { mailboxId: shared.id },
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
