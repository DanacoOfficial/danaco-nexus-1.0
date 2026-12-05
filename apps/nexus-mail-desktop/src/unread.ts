// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/unread.ts
// Responsibility:   Implements unread.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ClientTranslator } from '@nexus-mail/client-core';

export interface UnreadPorts {
  /** True while the person looks at the window: no notification is needed then. */
  isForeground: () => boolean;
  notify: (title: string, body: string) => Promise<void>;
  setUnread: (count: number, tooltip: string) => Promise<void>;
}

/**
 * Follows the unread count of the inbox: it shows the count on the tray icon and says "you have new mail"
 * when the count grows while the window is not in front. The notification carries a count only, never a
 * sender or a subject.
 */
export class UnreadTracker {
  private previous: number | null = null;

  constructor(
    private readonly ports: UnreadPorts,
    private readonly translator: () => ClientTranslator,
    private readonly notificationsEnabled: () => boolean,
  ) {}

  async update(unread: number): Promise<void> {
    const t = this.translator();
    await this.ports.setUnread(unread, unread > 0 ? t.t('tray.unread', { count: unread }) : 'Nexus Mail');
    const arrived = this.previous === null ? 0 : Math.max(0, unread - this.previous);
    this.previous = unread;
    if (arrived > 0 && this.notificationsEnabled() && !this.ports.isForeground()) {
      await this.ports.notify('Nexus Mail', t.t('mail.newMessages', { count: arrived }));
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
