// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/account-sessions.ts
// Responsibility:   Implements account-sessions.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { connect, type Ready } from './connection';

type Connector = typeof connect;

/** One live session per opened mail account, so switching accounts does not reconnect or lose state. */
export class AccountSessions {
  private readonly sessions = new Map<string, Promise<Ready>>();

  constructor(private readonly connector: Connector = connect) {}

  open(accountId: string | undefined, onCollaboration: () => void, onMail: () => void): Promise<Ready> {
    const key = accountId ?? '';
    let session = this.sessions.get(key);
    if (!session) {
      session = this.connector(accountId, onCollaboration, onMail);
      this.sessions.set(key, session);
      session.then(
        (ready) => {
          if (!this.sessions.has(ready.api.accountId))
            this.sessions.set(ready.api.accountId, Promise.resolve(ready));
        },
        () => {
          this.sessions.delete(key);
        },
      );
    }
    return session;
  }

  private async opened(): Promise<Ready[]> {
    const settled = await Promise.allSettled(this.sessions.values());
    return [...new Set(settled.flatMap((entry) => (entry.status === 'fulfilled' ? [entry.value] : [])))];
  }

  async stopAll(): Promise<void> {
    for (const ready of await this.opened()) ready.stop();
    this.sessions.clear();
  }

  async forgetAll(): Promise<void> {
    await Promise.all((await this.opened()).map((ready) => ready.forget()));
    this.sessions.clear();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
