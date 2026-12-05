// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/desktop-notifications.test.ts
// Responsibility:   Implements desktop-notifications.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { desktopNotifier, mailChanged } from './desktop-notifications';

describe('desktopNotifier', () => {
  it('is null outside the desktop app', () => {
    expect(desktopNotifier(undefined)).toBeNull();
    expect(desktopNotifier({})).toBeNull();
  });

  it('sends a notification through the Tauri notification plugin', () => {
    const invoke = vi.fn().mockResolvedValue(undefined);
    desktopNotifier({ __TAURI_INTERNALS__: { invoke } })?.('Nexus Mail', 'Nowa wiadomość');
    expect(invoke).toHaveBeenCalledWith('plugin:notification|notify', {
      options: { title: 'Nexus Mail', body: 'Nowa wiadomość' },
    });
  });

  it('ignores a refused notification', async () => {
    const invoke = vi.fn().mockRejectedValue(new Error('denied'));
    desktopNotifier({ __TAURI_INTERNALS__: { invoke } })?.('a', 'b');
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledOnce();
  });
});

describe('mailChanged', () => {
  it('detects Email among the changed types', () => {
    expect(mailChanged({ u1: { Email: 's2', Mailbox: 's3' } })).toBe(true);
    expect(mailChanged({ u1: { CalendarEvent: 's1' } })).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
