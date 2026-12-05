// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/queue/queue.service.ts
// Responsibility:   Implements queue.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ControlPlaneStore } from '../database/store.js';
import { CLOCK, type Clock, STALWART } from '../tokens.js';

export interface QueueEntry {
  id: string;
  returnPath: string;
  size: number;
  createdAt: string;
  /** `null` while the message is being delivered for the first time; set once an attempt was deferred. */
  nextRetry: string | null;
  recipients: string[];
}

export interface QueueSummary {
  total: number;
  deferred: number;
  oldestAgeSeconds: number | null;
}

/** Recipient addresses of a queued message, whether the server keys the list by address or by index. */
function recipientAddresses(recipients: Record<string, unknown>): string[] {
  return Object.entries(recipients).map(([key, value]) => {
    const address =
      typeof value === 'object' && value !== null ? (value as Record<string, unknown>)['address'] : null;
    return typeof address === 'string' ? address : key;
  });
}

/** The outgoing queue of the mail server: what waits for delivery or a retry, and cancelling a message. */
@Injectable()
export class QueueService {
  constructor(
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
  ) {}

  private async entries(): Promise<QueueEntry[]> {
    const messages = await this.stalwart.queuedMessages();
    return messages
      .map((message) => ({
        id: message.id,
        returnPath: message.returnPath,
        size: message.size,
        createdAt: message.createdAt,
        nextRetry: message.nextRetry,
        recipients: recipientAddresses(message.recipients),
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /** Oldest messages first. */
  async list(limit: number): Promise<QueueEntry[]> {
    return (await this.entries()).slice(0, limit);
  }

  async summary(): Promise<QueueSummary> {
    const entries = await this.entries();
    const created = entries.map((entry) => Date.parse(entry.createdAt)).filter((time) => !Number.isNaN(time));
    return {
      total: entries.length,
      deferred: entries.filter((entry) => entry.nextRetry !== null).length,
      oldestAgeSeconds:
        created.length === 0
          ? null
          : Math.max(0, Math.floor((this.clock().getTime() - Math.min(...created)) / 1000)),
    };
  }

  /** Removes the message from the queue without delivering it; cancelling one that is gone is not an error. */
  async cancel(id: string, actor: string): Promise<void> {
    await this.stalwart.cancelQueuedMessage(id);
    await this.store.audit({ actor, action: 'queue.cancel', target: id });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
