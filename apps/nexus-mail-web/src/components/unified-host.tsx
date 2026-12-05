// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/unified-host.tsx
// Responsibility:   Implements unified-host.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { MailApi } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type ExternalAccount,
  type ExternalAccountsApi,
  type ExternalCapabilities,
  type ExternalDetail,
} from '../client/external-accounts';
import type { Ready } from '../client/connection';
import { type UnifiedEntry, UnifiedInbox } from '@nexus-mail/client-core';
import type { MessageKey } from '../i18n/messages';
import { ExternalAccountWizard } from './external-account-wizard';
import { UnifiedPanel } from './unified-panel';

export interface UnifiedHostProps {
  t: Record<MessageKey, string>;
  ready: Pick<Ready, 'client' | 'mailAccounts'>;
  external: ExternalAccountsApi;
  onOpenAccount: (accountId: string) => void;
  onClose: () => void;
}

/**
 * Builds the combined inbox from the JMAP accounts of the session and the accounts at other providers, and
 * adds the wizard for another account. Accounts load first, so the list never shows a half-known set.
 */
export function UnifiedHost({ t, ready, external, onOpenAccount, onClose }: UnifiedHostProps) {
  const [accounts, setAccounts] = useState<ExternalAccount[] | null>(null);
  const [capabilities, setCapabilities] = useState<ExternalCapabilities | null>(null);
  const [adding, setAdding] = useState(false);

  const reload = useCallback(() => {
    external.list().then(setAccounts, () => {
      setAccounts([]);
    });
  }, [external]);

  useEffect(() => {
    reload();
    external.capabilities().then(setCapabilities, () => {
      setCapabilities(null);
    });
  }, [external, reload]);

  const inbox = useMemo(
    () =>
      accounts === null
        ? null
        : new UnifiedInbox({
            jmap: ready.mailAccounts.map((account) => ({
              api: new MailApi(ready.client, account.id),
              name: account.name,
            })),
            external,
            externalAccounts: accounts,
          }),
    [accounts, ready, external],
  );

  const readMessage = useCallback(
    (entry: UnifiedEntry): Promise<ExternalDetail> =>
      external.message(entry.accountId, entry.folderId, entry.id),
    [external],
  );

  const sendReply = useCallback(
    async (entry: UnifiedEntry, message: ExternalDetail, text: string) => {
      const recipient = message.from;
      if (!recipient) throw new Error('The message has no sender');
      await external.send(entry.accountId, {
        to: [recipient],
        subject: /^re:/i.test(entry.subject) ? entry.subject : `Re: ${entry.subject}`,
        text,
        ...(message.messageId ? { inReplyTo: message.messageId, references: [message.messageId] } : {}),
      });
    },
    [external],
  );

  if (!inbox) return <p role="status">{t.loading}</p>;
  return (
    <>
      <UnifiedPanel
        t={t}
        inbox={inbox}
        readMessage={readMessage}
        sendReply={sendReply}
        onOpenAccount={onOpenAccount}
        onAddAccount={() => {
          setAdding(true);
        }}
        onClose={onClose}
      />
      {adding && capabilities ? (
        <ExternalAccountWizard
          t={t}
          api={external}
          capabilities={capabilities}
          onClose={() => {
            setAdding(false);
          }}
          onAdded={reload}
        />
      ) : null}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
