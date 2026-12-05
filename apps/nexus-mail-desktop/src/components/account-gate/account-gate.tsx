// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/account-gate/account-gate.tsx
// Responsibility:   Implements account-gate.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Button, EmptyState } from '@nexus-mail/design-system/web';
import { describeError, type MailAccount } from '@nexus-mail/client-core';
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { rememberAccount, rememberedAccount } from '../../data/replica.js';
import { openAccount, openOfflineAccount } from '../../runtime.js';

/** How often an app that started offline tries the server again. */
const RECONNECT_MS = 30_000;

export interface AccountGateProps {
  render: (account: MailAccount) => React.ReactNode;
  onSignedOut: () => void;
  retryLabel: string;
  translate: (key: never, params?: never) => string;
}

/**
 * Opens the mail account once signed in; a failed opening is explained with a way to try again. Without a connection
 * the app opens on the copy of the last session and keeps trying the server, so it goes online by itself.
 */
export function AccountGate({ render, onSignedOut, retryLabel, translate }: AccountGateProps) {
  const [account, setAccount] = useState<MailAccount | null>(null);
  const [problem, setProblem] = useState<{ text: string; retry: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const t = translate as unknown as (key: string, params?: Record<string, string>) => string;

  useEffect(() => {
    let current = true;
    openAccount().then(
      (opened) => {
        rememberAccount(localStorage, opened.mail.accountId);
        if (current) {
          setAccount(opened);
          setProblem(null);
        }
      },
      (error: unknown) => {
        const remembered = rememberedAccount(localStorage);
        if (error instanceof JmapNetworkError && remembered) {
          if (current) setAccount((held) => held ?? openOfflineAccount(remembered));
          return;
        }
        const human = describeError(error);
        if (human.signIn) onSignedOut();
        if (current) setProblem({ text: t(human.key, human.params), retry: human.retry });
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, onSignedOut, t]);

  const offline = account?.offline ?? false;
  useEffect(() => {
    if (!offline) return;
    const again = window.setInterval(() => {
      setAttempt((value) => value + 1);
    }, RECONNECT_MS);
    return () => {
      window.clearInterval(again);
    };
  }, [offline]);

  if (account) return <>{render(account)}</>;
  if (problem) {
    return (
      <EmptyState
        title={problem.text}
        {...(problem.retry
          ? {
              action: (
                <Button
                  onClick={() => {
                    setAttempt((value) => value + 1);
                  }}
                >
                  {retryLabel}
                </Button>
              ),
            }
          : {})}
      />
    );
  }
  return <EmptyState title={t('states.loading')} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
