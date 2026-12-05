// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/export.service.ts
// Responsibility:   Implements export.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { DomainProblem } from '../problem.js';
import { STALWART } from '../tokens.js';

const PAGE_SIZE = 50;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** `asctime` form of an mbox separator line, in UTC: `Thu Oct  1 09:05:00 2026`. */
export function asctime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  const day = String(date.getUTCDate()).padStart(2, ' ');
  return `${DAYS[date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${day} ${time} ${date.getUTCFullYear()}`;
}

function headerValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ');
}

/**
 * One message in the mboxrd format: a `From ` separator, two `X-Nexus-*` headers that carry the folder
 * and keywords the format has no place for, the message with LF line ends and every body line that
 * starts with `From ` (after any `>`) quoted, and a blank line. Message bytes pass through unchanged.
 */
export function formatMboxMessage(
  raw: Buffer,
  meta: { receivedAt: string; folders: string[]; keywords: string[] },
): Buffer {
  const received = new Date(meta.receivedAt);
  const stamp = Number.isNaN(received.getTime()) ? new Date(0) : received;
  const head = [
    `From MAILER-DAEMON ${asctime(stamp)}`,
    `X-Nexus-Folder: ${headerValue(meta.folders.join(', '))}`,
    `X-Nexus-Keywords: ${headerValue(meta.keywords.join(' '))}`,
    '',
  ].join('\n');
  const body = raw
    .toString('latin1')
    .replace(/\r\n/g, '\n')
    .replace(/^(>*From )/gm, '>$1');
  const terminated = body.endsWith('\n') ? body : `${body}\n`;
  return Buffer.concat([Buffer.from(head, 'utf8'), Buffer.from(terminated, 'latin1'), Buffer.from('\n')]);
}

export interface MailboxExport {
  filename: string;
  /** Streams the mailbox in order of arrival; a failure while streaming aborts the download. */
  chunks(): AsyncGenerator<Buffer>;
}

/** Export of a person's own mailbox as an mbox file (data portability). */
@Injectable()
export class MailboxExportService {
  private readonly running = new Set<string>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    private readonly store: ControlPlaneStore,
  ) {}

  /** Checks ownership and starts nothing yet: refusals happen before any byte is sent. */
  async open(mailboxId: string, subject: string): Promise<MailboxExport> {
    const row = await this.store.mailbox(mailboxId);
    // A mailbox of someone else, a shared or an unknown one answers as if it did not exist.
    if (row?.ownerSubject !== subject || row.kind !== 'user') {
      throw new DomainProblem(404, 'mailbox-not-found', 'Mailbox not found');
    }
    if (this.running.has(row.id)) {
      throw new DomainProblem(409, 'export-in-progress', 'An export of this mailbox is already running');
    }
    await this.store.audit({ actor: subject, action: 'mailbox.export', target: row.address });
    const accountId = row.id;
    const stalwart = this.stalwart;
    const maxBytes = this.config.EXPORT_MAX_MESSAGE_BYTES;
    const running = this.running;
    return {
      filename: `${row.address.replace(/[^A-Za-z0-9._@-]/g, '_')}.mbox`,
      async *chunks() {
        running.add(accountId);
        try {
          const folders = await stalwart.folderPaths(accountId);
          let position = 0;
          for (;;) {
            const page = await stalwart.emailPage(accountId, position, PAGE_SIZE);
            if (page.emails.length === 0) return;
            for (const email of page.emails) {
              const raw = await stalwart.downloadBlob(
                accountId,
                { blobId: email.blobId, name: 'message.eml', type: 'message/rfc822' },
                maxBytes,
              );
              yield formatMboxMessage(raw, {
                receivedAt: email.receivedAt,
                folders: email.mailboxIds.map((id) => folders.get(id) ?? id),
                keywords: email.keywords,
              });
            }
            position += page.emails.length;
          }
        } finally {
          running.delete(accountId);
        }
      },
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
