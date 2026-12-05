// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/status-notices.tsx
// Responsibility:   Implements status-notices.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { RejectedChange } from '../client/mail-state';
import type { MessageKey } from '../i18n/messages';

const REASONS: Record<string, MessageKey> = {
  notFound: 'rejectNotFound',
  forbidden: 'rejectForbidden',
  tooLarge: 'rejectTooLarge',
};

export function rejectionReason(reason: string, t: Record<MessageKey, string>): string {
  const key = REASONS[reason];
  return key ? t[key] : t.rejectUnknown;
}

export interface StatusNoticesProps {
  t: Record<MessageKey, string>;
  online: boolean;
  fromReplica: boolean;
  outbox: number;
  rejections: readonly RejectedChange[];
  rejected: number;
  onDismiss: () => void;
  onOutbox: () => void;
}

/** Notices above the list: no connection, mail waiting to be sent, changes the server refused. */
export function StatusNotices({
  t,
  online,
  fromReplica,
  outbox,
  rejections,
  rejected,
  onDismiss,
  onOutbox,
}: StatusNoticesProps) {
  return (
    <>
      {!online ? (
        <p role="status" className="bg-subtle px-3 py-2 text-muted">
          {t.offline}
          {fromReplica ? ` ${t.showingLocalCopy}` : ''}
        </p>
      ) : null}
      {outbox > 0 ? (
        <p role="status" className="flex items-center justify-between gap-2 bg-subtle px-3 py-2">
          <span>{t.outboxWaiting.replace('{count}', String(outbox))}</span>
          <button type="button" className="font-semibold text-accent" onClick={onOutbox}>
            {t.outboxShow}
          </button>
        </p>
      ) : null}
      {rejected > 0 ? (
        <div role="status" className="flex flex-col gap-1 bg-subtle px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span>{t.changesRejected}</span>
            <button type="button" aria-label={t.close} onClick={onDismiss}>
              <span aria-hidden="true">×</span>
            </button>
          </div>
          {rejections.length > 0 ? (
            <ul className="list-disc pl-5 text-muted">
              {rejections.map((entry) => (
                <li key={`${entry.objectId}-${entry.reason}`}>
                  {entry.subject || t.noSubject} — {rejectionReason(entry.reason, t)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
