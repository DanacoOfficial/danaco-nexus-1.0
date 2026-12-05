// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/outbox-notice/outbox-notice.tsx
// Responsibility:   Implements outbox-notice.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Button } from '@nexus-mail/design-system/web';
import type { MessageOutbox, QueuedMessage } from '@nexus-mail/client-core';
import type { OutboxEntry } from '@nexus-mail/sync';
import { useApp } from '../../app-context.js';
import './outbox-notice.css';

export interface OutboxNoticeProps {
  outbox: MessageOutbox;
  /** Changes whenever the mailbox did, so the list of refused messages is read again. */
  revision: number;
  /** Starts a round of synchronisation, which sends the retried message. */
  onRetry: () => void;
}

/** Messages the server refused after they waited in the outbox: the person retries or discards each one. */
export function OutboxNotice({ outbox, revision, onRetry }: OutboxNoticeProps) {
  const { translator } = useApp();
  const t = translator.t;
  const [refused, setRefused] = useState<OutboxEntry<QueuedMessage>[]>([]);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = true;
    void outbox.refused().then((entries) => {
      if (current) setRefused(entries);
    });
    return () => {
      current = false;
    };
  }, [outbox, revision, round]);

  if (refused.length === 0) return null;
  return (
    <ul className="outbox-notice" aria-label={t('offline.waiting', { count: refused.length })}>
      {refused.map((entry) => (
        <li key={entry.id} className="outbox-notice-item" role="alert">
          <span className="outbox-notice-text">
            {t('offline.refused', {
              subject: entry.payload.fields.subject,
              reason: entry.failure ?? '',
            })}
          </span>
          <Button
            size="sm"
            onClick={() => {
              void outbox.retry(entry.id).then(() => {
                setRound((value) => value + 1);
                onRetry();
              });
            }}
          >
            {t('offline.retry')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void outbox.drop(entry.id).then(() => {
                setRound((value) => value + 1);
              });
            }}
          >
            {t('offline.discard')}
          </Button>
        </li>
      ))}
    </ul>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
