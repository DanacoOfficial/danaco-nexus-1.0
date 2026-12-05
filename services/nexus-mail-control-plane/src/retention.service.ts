// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/retention.service.ts
// Responsibility:   Implements retention.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { APP_CONFIG, type AppConfig } from './config.js';
import { ControlPlaneStore } from './database/store.js';
import { DomainProblem } from './problem.js';
import { CLOCK, type Clock, STALWART } from './tokens.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RetentionRun {
  /** Mailboxes whose old messages were removed. */
  mailboxes: number;
  /** Mailboxes left untouched because of a legal hold. */
  held: number;
  /** Mailboxes the mail server failed on; the next run retries them. */
  failed: number;
  /** Messages destroyed in total. */
  deleted: number;
}

/**
 * Organization mail retention (administrator panel phase): messages older than the organization's retention period are
 * destroyed from the mailboxes of its domains, except mailboxes under legal hold.
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
  ) {}

  async get(organizationId: string): Promise<{ retentionDays: number | null }> {
    const retentionDays = await this.store.organizationRetention(organizationId);
    if (retentionDays === undefined) {
      throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    }
    return { retentionDays };
  }

  async set(
    organizationId: string,
    retentionDays: number | null,
    actor: string,
  ): Promise<{ retentionDays: number | null }> {
    if (!(await this.store.setOrganizationRetention(organizationId, retentionDays))) {
      throw new DomainProblem(404, 'organization-not-found', 'Organization not found');
    }
    await this.store.audit({
      actor,
      action: 'organization.retention',
      target: organizationId,
      details: { retentionDays },
    });
    return { retentionDays };
  }

  /** The periodic job; a failing mailbox is logged and skipped so the others still get cleaned. */
  async apply(): Promise<RetentionRun> {
    const run: RetentionRun = { mailboxes: 0, held: 0, failed: 0, deleted: 0 };
    const now = this.clock().getTime();
    for (const mailbox of await this.store.retentionMailboxes()) {
      if (mailbox.legalHold) {
        run.held += 1;
        continue;
      }
      const before = new Date(now - mailbox.retentionDays * DAY_MS);
      try {
        const deleted = await this.stalwart.destroyEmailsBefore(
          mailbox.id,
          before,
          this.config.RETENTION_BATCH_SIZE,
        );
        run.mailboxes += 1;
        run.deleted += deleted;
        if (deleted > 0) this.logger.log({ event: 'retention.mailbox', mailboxId: mailbox.id, deleted });
      } catch {
        run.failed += 1;
        this.logger.warn({ event: 'retention.failed', mailboxId: mailbox.id });
      }
    }
    this.logger.log({ event: 'retention.run', ...run });
    return run;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
