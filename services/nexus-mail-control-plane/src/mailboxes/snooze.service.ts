// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/snooze.service.ts
// Responsibility:   Implements snooze.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ControlPlaneStore } from '../database/store.js';
import { errorName } from '../problem.js';
import { CLOCK, type Clock, STALWART } from '../tokens.js';

/** Messages moved back in one call for one mailbox; the next run takes the rest. */
const BATCH_SIZE = 200;
/** Mailboxes handled at the same time, so a minute-by-minute run does not flood the mail server. */
const WIDTH = 8;

export interface SnoozeRun {
  /** Mailboxes looked at. */
  checked: number;
  /** Messages returned to the Inbox. */
  woken: number;
  /** Mailboxes the mail server failed on; the next run retries them. */
  failed: number;
}

/**
 * Wakes snoozed messages on the server (ADR-0051): clients put a message in the `Snoozed` folder with its wake-up
 * time in a keyword, and this job returns it to the Inbox when the time has passed, also when no client is open.
 */
@Injectable()
export class SnoozeService {
  private readonly logger = new Logger(SnoozeService.name);

  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
  ) {}

  async wake(): Promise<SnoozeRun> {
    const run: SnoozeRun = { checked: 0, woken: 0, failed: 0 };
    const now = this.clock();
    const ids = await this.store.userMailboxIds();
    for (let start = 0; start < ids.length; start += WIDTH) {
      await Promise.all(
        ids.slice(start, start + WIDTH).map(async (id) => {
          try {
            run.woken += await this.stalwart.wakeSnoozedEmails(id, now, BATCH_SIZE);
          } catch (error) {
            run.failed += 1;
            this.logger.warn({ event: 'snooze-wake-failed', mailboxId: id, error: errorName(error) });
          }
          run.checked += 1;
        }),
      );
    }
    if (run.woken > 0 || run.failed > 0) this.logger.log({ event: 'snooze.run', ...run });
    return run;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
