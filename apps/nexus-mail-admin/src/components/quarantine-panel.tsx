// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/quarantine-panel.tsx
// Responsibility:   Implements quarantine-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, DataTable } from '@nexus-mail/design-system/web';
import type { QuarantineListing } from '../client/admin-client';
import { count } from '../i18n/messages';
import { ConfirmButton } from './confirm-button';
import type { SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

/** Quarantined (Junk) messages: headers only; the content is never shown (ADR-0029). */
export function QuarantinePanel({ client, organization, t, onError, onSaved }: SavingPanelProps) {
  const { state, reload } = useResource(
    () => client.quarantine(organization),
    [client, organization],
    onError,
  );
  const act = (action: Promise<void>) => {
    action.then(() => {
      onSaved();
      reload();
    }, onError);
  };
  return (
    <ResourceView state={state} t={t} onRetry={reload}>
      {(listing: QuarantineListing) => (
        <div className="flex flex-col gap-3">
          {listing.failed > 0 ? <p>{count(t, 'quarantinePartial', listing.failed)}</p> : null}
          {listing.messages.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
          {listing.messages.length > 0 ? (
            <DataTable
              label={t.quarantine}
              rows={listing.messages}
              rowKey={(message) => `${message.mailboxId}/${message.id}`}
              columns={[
                {
                  id: 'at',
                  header: t.when,
                  cell: (message) => message.receivedAt.replace('T', ' ').slice(0, 19),
                },
                {
                  id: 'mailbox',
                  header: t.quarantineMailbox,
                  breakAnywhere: true,
                  cell: (message) => message.mailbox,
                },
                { id: 'from', header: t.sender, breakAnywhere: true, cell: (message) => message.from || '—' },
                { id: 'subject', header: t.quarantineSubject, cell: (message) => message.subject || '—' },
                {
                  id: 'score',
                  header: t.quarantineScore,
                  cell: (message) => (message.spamScore === null ? '—' : String(message.spamScore)),
                },
                {
                  id: 'actions',
                  header: t.columnActions,
                  headerHidden: true,
                  cell: (message) => (
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          act(client.releaseQuarantined(organization, message.mailboxId, message.id));
                        }}
                      >
                        {t.quarantineRelease}
                      </Button>
                      <ConfirmButton
                        t={t}
                        label={t.quarantineDelete}
                        title={t.confirmQuarantineTitle}
                        confirmLabel={t.confirmQuarantineAction}
                        target={message.subject || message.from || message.id}
                        onConfirm={() => {
                          act(client.deleteQuarantined(organization, message.mailboxId, message.id));
                        }}
                      />
                    </div>
                  ),
                },
              ]}
            />
          ) : null}
        </div>
      )}
    </ResourceView>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
