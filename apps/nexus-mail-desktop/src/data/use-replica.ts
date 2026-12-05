// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/data/use-replica.ts
// Responsibility:   Implements use-replica.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
