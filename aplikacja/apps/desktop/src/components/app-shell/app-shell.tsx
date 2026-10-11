import { useCallback, useMemo, useState } from 'react';
import { EmptyState } from '@nexus-mail/design-system/web';
import { type ClientTranslator, type MailAccount } from '@nexus-mail/client-core';
import { useReplica } from '../../data/use-replica.js';
import type { Settings } from '../../settings.js';
import type { Incoming } from '../../shell.js';
import type { UpdateService } from '../../updates.js';
import { AppShellBody } from './app-shell-body.js';

export interface AppShellProps {
  account: MailAccount;
  translator: ClientTranslator;
  settings: Settings;
  changeSettings: (patch: Partial<Settings>) => void;
  dark: boolean;
  updates: UpdateService;
  /** `mailto:` links and files that arrived from the system while the shell was open. */
  incoming: readonly Incoming[];
  onIncomingHandled: (item: Incoming) => void;
  onSignedOut: () => void;
  onSignOut: () => void;
}

/**
 * Opens the copies of the mailboxes on this computer (the person's own and, when one is switched to, a delegated one)
 * and shows the app on them; the shell waits for the copies so that no screen reads the server directly.
 */
export function AppShell(props: AppShellProps) {
  const { account, translator } = props;
  const [shownId, setShownId] = useState(account.mail.accountId);
  const delegated = shownId !== account.mail.accountId;
  const shownAccount = useMemo(() => account.forMailbox(shownId), [account, shownId]);

  const ownReplica = useReplica(account, false);
  const delegatedReplica = useReplica(delegated ? shownAccount : null, true);
  const replica = delegated ? delegatedReplica : ownReplica;

  const switchMailbox = useCallback((id: string) => {
    setShownId(id);
  }, []);

  if (!ownReplica || !replica) return <EmptyState title={translator.t('states.loading')} />;
  return (
    <AppShellBody
      {...props}
      shownAccount={shownAccount}
      replica={replica}
      ownReplica={ownReplica}
      switchMailbox={switchMailbox}
    />
  );
}
