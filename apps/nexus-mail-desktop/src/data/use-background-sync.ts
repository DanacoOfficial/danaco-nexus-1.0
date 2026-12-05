// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/data/use-background-sync.ts
// Responsibility:   Implements use-background-sync.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useRef } from 'react';
import { type MailAccount, mailboxWithRole, wakeDue } from '@nexus-mail/client-core';
import type { Replica } from './replica.js';

const SYNC_MS = 30_000;

export interface BackgroundSync {
  account: MailAccount;
  replica: Replica;
  ownAccount: MailAccount;
  ownReplica: Replica;
  /** Mail changed in the copy (new messages, changes from other devices): open lists load again. */
  onChanged: () => void;
  /** Reports whether the server answered in the last round. */
  onOnline: (online: boolean) => void;
  onDelivered: (count: number) => void;
  onWoken: (count: number) => void;
  onWaiting: (count: number) => void;
}

/**
 * Keeps the copy of the shown mailbox in step with the server, sends what waits in the outbox, and returns snoozed
 * messages to the Inbox when their time has come. A round runs at once, every half minute and when the system
 * reports that the network is back; rounds never overlap.
 */
export function useBackgroundSync(options: BackgroundSync): { runNow: () => void } {
  const latest = useRef(options);
  latest.current = options;
  const round = useRef<() => void>(() => undefined);

  const { account, replica, ownAccount, ownReplica } = options;
  useEffect(() => {
    let busy = false;
    let stopped = false;
    const run = async () => {
      if (busy || stopped) return;
      busy = true;
      const current = latest.current;
      try {
        const before = await replica.store.state('Email');
        await replica.repository.sync();
        if ((await replica.store.state('Email')) !== before) current.onChanged();
        const online = replica.repository.online;
        current.onOnline(online);
        if (online) {
          const boxes = await replica.repository.mailboxes();
          const woken = await wakeDue(account.mail, boxes, new Date()).catch(() => 0);
          if (woken > 0) {
            current.onWoken(woken);
            current.onChanged();
          }
        }
        const own = await ownReplica.repository.mailboxes();
        const drafts = mailboxWithRole(own, 'drafts');
        const sent = mailboxWithRole(own, 'sent');
        if (online && drafts && sent) {
          const result = await ownReplica.outbox.flush(ownAccount.mail, () => ({
            drafts: drafts.id,
            sent: sent.id,
          }));
          if (result.delivered.length > 0) {
            current.onDelivered(result.delivered.length);
            current.onChanged();
          }
        }
        current.onWaiting(await ownReplica.outbox.waiting());
        const parts = ownReplica.collaboration;
        for (const part of [parts?.planner, parts?.people, parts?.notes]) {
          if (!part) continue;
          if (part.snapshot().online !== online) await part.setOnline(online);
          else if (online) await part.sync();
        }
      } catch {
        // A failed round is tried again at the next one; the screens show what the copy holds.
      } finally {
        busy = false;
      }
    };
    round.current = () => {
      void run();
    };
    void run();
    const timer = window.setInterval(() => void run(), SYNC_MS);
    const back = () => void run();
    window.addEventListener('online', back);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('online', back);
    };
  }, [account, replica, ownAccount, ownReplica]);

  return {
    runNow: () => {
      round.current();
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
