// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/unread.test.ts
// Responsibility:   Implements unread.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator } from '@nexus-mail/client-core';
import { describe, expect, it, vi } from 'vitest';
import { UnreadTracker } from './unread.js';

function setup(foreground = false, enabled = true) {
  const ports = {
    isForeground: () => foreground,
    notify: vi.fn(() => Promise.resolve()),
    setUnread: vi.fn(() => Promise.resolve()),
  };
  const translator = createClientTranslator('pl', 'UTC');
  return {
    ports,
    tracker: new UnreadTracker(
      ports,
      () => translator,
      () => enabled,
    ),
  };
}

describe('UnreadTracker', () => {
  it('shows the count on the tray without a notification the first time', async () => {
    const { ports, tracker } = setup();
    await tracker.update(3);
    expect(ports.setUnread).toHaveBeenCalledWith(3, '3 nieprzeczytane wiadomości');
    expect(ports.notify).not.toHaveBeenCalled();
  });

  it('announces only the new mail, with no sender or subject', async () => {
    const { ports, tracker } = setup();
    await tracker.update(3);
    await tracker.update(5);
    expect(ports.notify).toHaveBeenCalledWith('Nexus Mail', 'Masz 2 nowe wiadomości.');
    await tracker.update(4);
    await tracker.update(4);
    expect(ports.notify).toHaveBeenCalledTimes(1);
  });

  it('stays quiet while the window is in front or notifications are off', async () => {
    const front = setup(true);
    await front.tracker.update(0);
    await front.tracker.update(2);
    expect(front.ports.notify).not.toHaveBeenCalled();
    const off = setup(false, false);
    await off.tracker.update(0);
    await off.tracker.update(2);
    expect(off.ports.notify).not.toHaveBeenCalled();
  });

  it('clears the tooltip when everything is read', async () => {
    const { ports, tracker } = setup();
    await tracker.update(0);
    expect(ports.setUnread).toHaveBeenCalledWith(0, 'Nexus Mail');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
