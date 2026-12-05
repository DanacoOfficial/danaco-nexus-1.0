// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/modules.test.ts
// Responsibility:   Implements modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, ContactCard } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { contactForm, contactInput, isContactEmpty, newTask, taskCompletion, taskRow } from './modules.js';

const task = (extra: Partial<CalendarEvent>): CalendarEvent => ({
  id: 't1',
  calendarIds: {},
  '@type': 'Task',
  title: 'Zadanie',
  ...extra,
});
const now = new Date(2026, 9, 11, 12, 0, 0);

describe('taskRow', () => {
  it('marks an open task past its due time as overdue', () => {
    expect(taskRow(task({ due: '2026-10-11T08:00:00' }), now)).toMatchObject({
      overdue: true,
      done: false,
      due: '2026-10-11T08:00:00',
    });
  });

  it('does not mark a future, done or undated task', () => {
    expect(taskRow(task({ due: '2026-10-12T08:00:00' }), now).overdue).toBe(false);
    expect(taskRow(task({ due: '2026-10-01T08:00:00', progress: 'completed' }), now)).toMatchObject({
      overdue: false,
      done: true,
    });
    expect(taskRow(task({ description: 'Notatka' }), now)).toMatchObject({
      overdue: false,
      due: null,
      note: 'Notatka',
    });
  });
});

describe('newTask', () => {
  it('stores a due date with the zone, completing short forms', () => {
    expect(newTask(' Kup mleko ', '2026-10-12', 'cal', 'Europe/Warsaw')).toEqual({
      calendarIds: { cal: true },
      '@type': 'Task',
      title: 'Kup mleko',
      progress: 'needs-action',
      due: '2026-10-12T00:00:00',
      timeZone: 'Europe/Warsaw',
    });
    expect(newTask('x', '2026-10-12T09:30', 'c', 'UTC').due).toBe('2026-10-12T09:30:00');
    expect(newTask('x', '2026-10-12T09:30:10', 'c', 'UTC').due).toBe('2026-10-12T09:30:10');
  });

  it('allows a task without a due date', () => {
    expect(newTask('x', null, 'c', 'UTC')).not.toHaveProperty('due');
  });

  it('completes and reopens', () => {
    expect(taskCompletion(true)).toEqual({ progress: 'completed' });
    expect(taskCompletion(false)).toEqual({ progress: 'needs-action' });
  });
});

describe('contacts', () => {
  const card = {
    id: 'c1',
    addressBookIds: { b: true },
    name: { full: 'Anna Nowak' },
    emails: { e: { address: 'anna@x.pl' } },
    phones: { p: { number: '123' } },
    organizations: { o: { name: 'Firma' } },
    notes: { n: { note: 'VIP' } },
  } as ContactCard;

  it('fills the form from a card, and empty from none', () => {
    expect(contactForm(card)).toEqual({
      name: 'Anna Nowak',
      email: 'anna@x.pl',
      phone: '123',
      organization: 'Firma',
      note: 'VIP',
    });
    expect(contactForm(null)).toEqual({ name: '', email: '', phone: '', organization: '', note: '' });
  });

  it('builds a card without empty fields', () => {
    expect(contactInput(contactForm(card), 'book')).toEqual({
      addressBookIds: { book: true },
      name: { full: 'Anna Nowak' },
      emails: { e1: { address: 'anna@x.pl' } },
      phones: { p1: { number: '123' } },
      organizations: { o1: { name: 'Firma' } },
      notes: { n1: { note: 'VIP' } },
    });
    expect(
      contactInput({ name: '', email: ' a@x.pl ', phone: '', organization: '', note: '' }, 'book'),
    ).toEqual({
      addressBookIds: { book: true },
      emails: { e1: { address: 'a@x.pl' } },
    });
  });

  it('does not save a contact with neither name nor address', () => {
    expect(isContactEmpty(contactForm(null))).toBe(true);
    expect(isContactEmpty({ ...contactForm(null), phone: '1' })).toBe(true);
    expect(isContactEmpty({ ...contactForm(null), email: 'a@x.pl' })).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
