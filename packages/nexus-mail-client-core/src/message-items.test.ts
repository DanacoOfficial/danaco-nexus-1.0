// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-items.test.ts
// Responsibility:   Implements message-items.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { createEventFromMessage, createTaskFromMessage, plannerCalendar } from './message-items.js';

describe('quick actions through the offline copy', () => {
  it('answers the calendars from the copy and saves through the controller', async () => {
    const saveEvent = vi.fn(() => Promise.resolve());
    const calendar = plannerCalendar({
      snapshot: () => ({ calendars: [{ id: 'c0' }, { id: 'c1', isDefault: true }] }),
      saveEvent,
    });
    await createTaskFromMessage(calendar, 'Oddzwonić', 'Europe/Warsaw');
    expect(saveEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ '@type': 'Task', title: 'Oddzwonić', calendarIds: { c1: true } }),
    );
    await createEventFromMessage(calendar, 'Omówić ofertę', new Date(2026, 9, 12, 10, 20), 'Europe/Warsaw');
    expect(saveEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Omówić ofertę', start: '2026-10-12T11:00:00', duration: 'PT60M' }),
    );
  });

  it('refuses when there is no calendar', async () => {
    const calendar = plannerCalendar({
      snapshot: () => ({ calendars: [] }),
      saveEvent: () => Promise.resolve(),
    });
    await expect(createTaskFromMessage(calendar, 'x', 'UTC')).rejects.toThrow('no calendar');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
