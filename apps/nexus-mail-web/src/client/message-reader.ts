// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/message-reader.ts
// Responsibility:   Implements message-reader.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Email, JmapNetworkError, type MailApi } from '@nexus-mail/jmap-client';
import type { SyncEngine } from '@nexus-mail/sync';

/** A message read in full, and whether it came from the local copy because the server was unreachable. */
export interface ReadResult<T> {
  value: T;
  offline: boolean;
}

type Api = Pick<MailApi, 'emails' | 'conversation'>;

/** A list entry has no body parts; give it empty ones so readers can treat it like a full message. */
function withoutBodies(email: Email): Email {
  return { ...email, textBody: [], htmlBody: [], bodyValues: {}, attachments: [] };
}
type Replica = Pick<SyncEngine, 'cacheBody' | 'cachedBody' | 'localEmails'>;

/** Reads from the server and keeps what it read; offline, a conversation shows what the replica holds. */
export class MessageReader {
  constructor(
    private readonly api: Api,
    private readonly replica: Replica,
  ) {}

  async email(id: string): Promise<ReadResult<Email | null>> {
    try {
      const email = (await this.api.emails([id])).list[0] ?? null;
      if (email) await this.replica.cacheBody(email);
      return { value: email, offline: false };
    } catch (error) {
      if (!(error instanceof JmapNetworkError)) throw error;
      return { value: (await this.replica.cachedBody(id)) ?? null, offline: true };
    }
  }

  async conversation(threadId: string): Promise<ReadResult<Email[]>> {
    try {
      const messages = await this.api.conversation(threadId);
      await Promise.all(messages.map((message) => this.replica.cacheBody(message)));
      return { value: messages, offline: false };
    } catch (error) {
      if (!(error instanceof JmapNetworkError)) throw error;
      const known = (await this.replica.localEmails())
        .filter((email) => email.threadId === threadId)
        .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
      const messages = await Promise.all(
        known.map(async (email) => (await this.replica.cachedBody(email.id)) ?? withoutBodies(email)),
      );
      return { value: messages, offline: true };
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
