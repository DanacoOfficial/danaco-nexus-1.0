// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/offline-section.tsx
// Responsibility:   Implements offline-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { OutboxEntry } from '@nexus-mail/sync';
import { useCallback, useEffect, useState } from 'react';
import type { QueuedMessage } from '../compose-panel';
import type { SettingsContext } from './context';

/** Offline use: the state of the connection, messages waiting to be sent, and the local copy. */
export function OfflineSection({ t, online, outbox, clearLocalCopy }: SettingsContext) {
  const [entries, setEntries] = useState<OutboxEntry<QueuedMessage>[] | null>(null);
  const [cleared, setCleared] = useState(false);
  const load = useCallback(() => {
    outbox.list().then(setEntries, () => {
      setEntries([]);
    });
  }, [outbox]);
  useEffect(load, [load]);

  return (
    <div className="flex flex-col gap-4">
      <p role="status">{online ? t.connectionOnline : t.connectionOffline}</p>
      <p className="text-muted">{t.offlineIntro}</p>
      <h3 className="font-semibold">{t.outbox}</h3>
      {entries?.length === 0 ? <p className="text-muted">{t.outboxEmpty}</p> : null}
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {(entries ?? []).map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1 truncate">
              {entry.payload.fields.subject || t.noSubject}{' '}
              <span className="text-muted">({entry.kind === 'send' ? t.outboxSend : t.outboxDraft})</span>
            </span>
            {entry.failure ? (
              <span role="alert" className="text-danger">
                {t.outboxFailed}
              </span>
            ) : null}
            {entry.failure ? (
              <button
                type="button"
                className="rounded-lg px-3 py-1 text-accent hover:bg-hover"
                onClick={() => {
                  outbox.retry(entry.id).then(load, load);
                }}
              >
                {t.retry}
              </button>
            ) : null}
            <button
              type="button"
              className="rounded-lg px-3 py-1 text-danger hover:bg-hover"
              onClick={() => {
                outbox.remove(entry.id).then(load, load);
              }}
            >
              {t.discard}
            </button>
          </li>
        ))}
      </ul>
      <h3 className="font-semibold">{t.localCopy}</h3>
      <p className="text-muted">{t.localCopyHint}</p>
      <button
        type="button"
        className="self-start rounded-lg px-3 py-2 font-semibold text-danger hover:bg-hover"
        onClick={() => {
          clearLocalCopy().then(
            () => {
              setCleared(true);
              load();
            },
            () => {
              setCleared(false);
            },
          );
        }}
      >
        {t.clearLocalCopy}
      </button>
      {cleared ? <p role="status">{t.localCopyCleared}</p> : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
