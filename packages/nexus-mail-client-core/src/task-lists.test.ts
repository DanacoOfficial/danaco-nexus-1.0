// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/task-lists.test.ts
// Responsibility:   Implements task-lists.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Calendar } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { createTaskList, eventCalendars, taskListCalendars } from './task-lists.js';

const calendar = (id: string, isDefault = false) => ({ id, name: id, isDefault }) as Calendar;
const all = [calendar('c1', true), calendar('c2'), calendar('c3')];

describe('taskListCalendars', () => {
  it('takes the calendars the person marked as lists', () => {
    expect(taskListCalendars(all, ['c3', 'c2']).map((entry) => entry.id)).toEqual(['c2', 'c3']);
  });

  it('falls back to the default calendar, then to the first, then to nothing', () => {
    expect(taskListCalendars(all, []).map((entry) => entry.id)).toEqual(['c1']);
    expect(taskListCalendars([calendar('x'), calendar('y')], ['gone']).map((entry) => entry.id)).toEqual(['x']);
    expect(taskListCalendars([], [])).toEqual([]);
  });
});

describe('eventCalendars', () => {
  it('leaves out the lists of tasks', () => {
    expect(eventCalendars(all, ['c2']).map((entry) => entry.id)).toEqual(['c1', 'c3']);
  });
});

describe('createTaskList', () => {
  it('makes the calendar and marks it in the account next to the earlier lists', async () => {
    const planner = { createCalendar: vi.fn(() => Promise.resolve('c9')) };
    const settings = { update: vi.fn(() => Promise.resolve({} as never)) };
    expect(await createTaskList(planner, settings, ['c2'], ' Zakupy ')).toEqual(['c2', 'c9']);
    expect(planner.createCalendar).toHaveBeenCalledWith('Zakupy', 'teal');
    expect(settings.update).toHaveBeenCalledWith({ taskLists: ['c2', 'c9'] });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
