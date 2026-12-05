// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/mailboxes-panel.tsx
// Responsibility:   Implements mailboxes-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Card, Input } from '@nexus-mail/design-system/web';
import { formatSize } from '@nexus-mail/i18n';
import { useState } from 'react';
import { AdminError, type Mailbox } from '../client/admin-client';
import { languageOf } from '../i18n/messages';
import { ConfirmButton } from './confirm-button';
import type { SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const lines = (text: string) =>
  text
    .split(/[\s,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

/**
 * One existing mailbox: space used, sending on or off, legal hold, aliases and deletion. Limits and the quota
 * follow from the plan of the account (ADR-0107) and are neither shown nor edited here.
 */
function MailboxCard({
  mailbox,
  props,
  onChanged,
}: {
  mailbox: Mailbox;
  props: SavingPanelProps;
  onChanged: () => void;
}) {
  const { client, t, onError, onSaved } = props;
  const [aliases, setAliases] = useState(mailbox.aliases.join(', '));
  const [notice, setNotice] = useState<string | null>(null);
  const act = (action: Promise<unknown>) => {
    setNotice(null);
    action.then(() => {
      onSaved();
      onChanged();
    }, onError);
  };
  return (
    <Card as="li">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="break-all">{mailbox.address}</strong>
        <span className="text-muted">{formatSize(languageOf(t), mailbox.usedBytes)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => {
            act(client.setSuspended(mailbox.id, !mailbox.suspended));
          }}
        >
          {mailbox.suspended ? t.resumeSending : t.suspendSending}
        </Button>
        {mailbox.legalHold ? (
          <ConfirmButton
            t={t}
            label={t.releaseHold}
            title={t.confirmHoldTitle}
            description={t.confirmHoldDescription}
            target={mailbox.address}
            onConfirm={() => {
              act(client.setLegalHold(mailbox.id, false));
            }}
          />
        ) : (
          <Button
            onClick={() => {
              act(client.setLegalHold(mailbox.id, true));
            }}
          >
            {t.legalHold}
          </Button>
        )}
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          act(client.setAliases(mailbox.id, lines(aliases)));
        }}
      >
        <Input
          className="min-w-64 flex-1"
          label={`${t.aliases} ${mailbox.address}`}
          labelHidden
          value={aliases}
          onChange={(event) => {
            setAliases(event.target.value);
          }}
        />
        <Button type="submit">{t.saveAliases}</Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <ConfirmButton
          t={t}
          label={t.deleteMailbox}
          title={t.confirmMailboxTitle}
          target={mailbox.address}
          onConfirm={() => {
            setNotice(null);
            client.deleteMailbox(mailbox.id).then(
              () => {
                onSaved();
                onChanged();
              },
              (error: unknown) => {
                if (error instanceof AdminError && error.conflict) setNotice(t.mailboxHeld);
                else onError(error);
              },
            );
          }}
        />
        {notice ? <p role="alert">{notice}</p> : null}
      </div>
    </Card>
  );
}

/** Mailboxes of one user in the organization's domains. */
export function MailboxesPanel(props: SavingPanelProps & { userId: string }) {
  const { client, organization, userId, t, onError } = props;
  const { state, reload } = useResource(
    () => client.mailboxes(organization, userId),
    [client, organization, userId],
    onError,
  );
  return (
    <ResourceView state={state} t={t} onRetry={reload}>
      {(mailboxes: Mailbox[]) =>
        mailboxes.length === 0 ? (
          <p className="text-muted">{t.mailboxesEmpty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {mailboxes.map((mailbox) => (
              <MailboxCard key={mailbox.id} mailbox={mailbox} props={props} onChanged={reload} />
            ))}
          </ul>
        )
      }
    </ResourceView>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
