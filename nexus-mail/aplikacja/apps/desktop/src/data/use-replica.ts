import { useEffect, useState } from 'react';
import type { MailAccount } from '@nexus-mail/client-core';
import { serverProxy } from '../runtime.js';
import { openReplica, type Replica } from './replica.js';

/**
 * Opens the copy of a mailbox on this computer while the screen needs it and closes it afterwards. The result is null
 * until the copy is open (and for a null account), so screens wait for it instead of reading the server.
 */
export function useReplica(account: MailAccount | null, mailOnly: boolean): Replica | null {
  const [replica, setReplica] = useState<Replica | null>(null);

  useEffect(() => {
    if (!account) {
      setReplica(null);
      return;
    }
    let current = true;
    let opened: Replica | null = null;
    void openReplica(account, localStorage, {
      mailOnly,
      readFeed: (url) => serverProxy.calendarFeed(url),
    }).then((value) => {
      if (current) {
        opened = value;
        setReplica(value);
      } else value.store.close();
    });
    return () => {
      current = false;
      setReplica(null);
      opened?.store.close();
    };
  }, [account, mailOnly]);

  return replica;
}
