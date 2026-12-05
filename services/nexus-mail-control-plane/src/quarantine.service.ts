// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/quarantine.service.ts
// Responsibility:   Implements quarantine.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { type MailboxRow, ControlPlaneStore } from './database/store.js';
import { DomainProblem } from './problem.js';
import { STALWART } from './tokens.js';

export interface QuarantinedMessage {
  id: string;
  mailboxId: string;
  /** Address of the mailbox the message was delivered to. */
  mailbox: string;
  from: string;
  subject: string;
  receivedAt: string;
  spamScore: number | null;
}

export interface QuarantineListing {
  messages: QuarantinedMessage[];
  /** Mailboxes the mail server failed on; their messages are missing from the listing. */
  failed: number;
}

/**
 * Quarantine of an organization (administrator panel phase, ADR-0029): spam lands in the Junk folder of each mailbox; an
 * administrator sees only its headers and either releases a message into the Inbox or deletes it.
 */
@Injectable()
export class QuarantineService {
  private readonly logger = new Logger(QuarantineService.name);

  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    private readonly store: ControlPlaneStore,
  ) {}

  private async mailboxes(organizationId: string): Promise<MailboxRow[]> {
    if ((await this.store.organizationRetention(organizationId)) === undefined) {
      throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    }
    return this.store.organizationMailboxes(organizationId);
  }

  private async mailbox(organizationId: string, mailboxId: string): Promise<MailboxRow> {
    const mailbox = (await this.mailboxes(organizationId)).find((row) => row.id === mailboxId);
    if (!mailbox) throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    return mailbox;
  }

  /** Newest quarantined messages across the organization's mailboxes; a failing mailbox is skipped. */
  async list(organizationId: string, limit: number, actor: string): Promise<QuarantineListing> {
    const messages: QuarantinedMessage[] = [];
    let failed = 0;
    for (const mailbox of await this.mailboxes(organizationId)) {
      try {
        for (const email of await this.stalwart.listJunkEmails(mailbox.id, limit)) {
          messages.push({ ...email, mailboxId: mailbox.id, mailbox: mailbox.address });
        }
      } catch {
        failed += 1;
        this.logger.warn({ event: 'quarantine.failed', mailboxId: mailbox.id });
      }
    }
    messages.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    const listed = messages.slice(0, limit);
    await this.store.audit({
      actor,
      action: 'organization.quarantine.read',
      target: organizationId,
      details: { messages: listed.length, failed },
    });
    return { messages: listed, failed };
  }

  async release(organizationId: string, mailboxId: string, emailId: string, actor: string): Promise<void> {
    await this.mailbox(organizationId, mailboxId);
    await this.stalwart.releaseJunkEmail(mailboxId, emailId);
    await this.store.audit({
      actor,
      action: 'organization.quarantine.release',
      target: organizationId,
      details: { mailboxId, emailId },
    });
  }

  /** Deletion is refused for mailboxes under legal hold: their mail must be kept, spam included. */
  async destroy(organizationId: string, mailboxId: string, emailId: string, actor: string): Promise<void> {
    const mailbox = await this.mailbox(organizationId, mailboxId);
    if (mailbox.legalHold) {
      throw new DomainProblem(409, 'legal-hold', 'Mailbox is under legal hold');
    }
    await this.stalwart.destroyJunkEmail(mailboxId, emailId);
    await this.store.audit({
      actor,
      action: 'organization.quarantine.delete',
      target: organizationId,
      details: { mailboxId, emailId },
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
