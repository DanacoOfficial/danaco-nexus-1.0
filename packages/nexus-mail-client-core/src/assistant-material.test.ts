// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-material.test.ts
// Responsibility:   Implements assistant-material.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, Email } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import {
  calendarMaterial,
  durationMinutes,
  eventEnd,
  keywords,
  mailboxMaterial,
  rescheduleEvent,
  saveTask,
  toAssistantMail,
  unreadMaterial,
} from './assistant-material.js';

const email = (id: string, text: string): Email =>
  ({
    id,
    from: [{ email: 'anna@example.com' }],
    to: [{ email: 'jan@example.com' }],
    subject: `Temat ${id}`,
    receivedAt: '2026-09-30T08:00:00Z',
    preview: 'p',
    textBody: [{ partId: '1', type: 'text/plain' }],
    bodyValues: { '1': { value: text } },
  }) as unknown as Email;

describe('toAssistantMail', () => {
  it('cuts a long text to what the assistant takes per message', () => {
    expect(toAssistantMail(email('1', 'x'.repeat(9000))).text).toHaveLength(4000);
  });
});

describe('keywords', () => {
  it('keeps the words worth searching for, without common words and repeats', () => {
    expect(keywords('Jaka jest kwota faktury od firmy Acme? Kwota faktury 7731')).toEqual([
      'kwota',
      'faktury',
      'firmy',
      'acme',
      '7731',
    ]);
    expect(keywords('Kiedy jest to? What was the plan')).toEqual(['plan']);
    expect(keywords('a b c')).toEqual([]);
  });
});

describe('mailboxMaterial', () => {
  it('asks for messages with every word first and fills up with messages that have any of them', async () => {
    const queryIds = vi.fn<(filter: unknown, limit: number) => Promise<string[]>>((filter) =>
      Promise.resolve((filter as { operator: string }).operator === 'AND' ? ['m1'] : ['m1', 'm2', 'm3']),
    );
    const emails = vi.fn((ids: readonly string[]) =>
      Promise.resolve({ list: ids.map((id) => email(id, `Treść ${id}`)) }),
    );
    const found = await mailboxMaterial({ queryIds, emails } as never, 'Kwota faktury Acme');
    expect(queryIds).toHaveBeenNthCalledWith(
      1,
      { operator: 'AND', conditions: [{ text: 'kwota' }, { text: 'faktury' }, { text: 'acme' }] },
      8,
    );
    expect(queryIds).toHaveBeenNthCalledWith(2, expect.objectContaining({ operator: 'OR' }), 16);
    expect(emails).toHaveBeenCalledWith(['m1', 'm2', 'm3']);
    expect(found.map((mail) => mail.subject)).toEqual(['Temat m1', 'Temat m2', 'Temat m3']);
  });

  it('does not repeat the search for a single word and finds nothing for a question without words', async () => {
    const queryIds = vi.fn(() => Promise.resolve([] as string[]));
    const emails = vi.fn();
    expect(await mailboxMaterial({ queryIds, emails } as never, 'faktura')).toEqual([]);
    expect(queryIds).toHaveBeenCalledTimes(1);
    expect(emails).not.toHaveBeenCalled();
    expect(await mailboxMaterial({ queryIds, emails } as never, 'a?')).toEqual([]);
    expect(queryIds).toHaveBeenCalledTimes(1);
  });
});

describe('unreadMaterial', () => {
  it('takes the newest unread messages of the inbox and shortens their text', async () => {
    const queryIds = vi.fn<(filter: unknown, limit: number) => Promise<string[]>>(() =>
      Promise.resolve(['u1']),
    );
    const emails = vi.fn(() => Promise.resolve({ list: [email('u1', 'y'.repeat(3000))] }));
    const result = await unreadMaterial({ queryIds, emails } as never, 'inbox', 5);
    expect(queryIds).toHaveBeenCalledWith(
      { operator: 'AND', conditions: [{ inMailbox: 'inbox' }, { notKeyword: '$seen' }] },
      5,
    );
    expect(result[0]?.text).toHaveLength(1000);
    expect(await unreadMaterial({ queryIds: () => Promise.resolve([]), emails } as never, 'inbox')).toEqual(
      [],
    );
  });
});

describe('calendar material', () => {
  it('reads durations and computes the end of an event in local time', () => {
    expect(durationMinutes('PT1H30M')).toBe(90);
    expect(durationMinutes('PT45M')).toBe(45);
    expect(durationMinutes('P1DT2H')).toBe(1560);
    expect(durationMinutes('nonsense')).toBe(0);
    expect(durationMinutes(undefined)).toBe(0);
    expect(eventEnd('2026-10-12T23:30:00', 'PT1H')).toBe('2026-10-13T00:30:00');
    expect(eventEnd('2026-10-12T09:00:00', undefined)).toBe('2026-10-12T09:00:00');
  });

  it('lists the events of the coming days, leaving out tasks and all-day entries', async () => {
    const events: Partial<CalendarEvent>[] = [
      {
        id: 'e1',
        title: 'Przegląd',
        start: '2026-10-12T09:00:00',
        duration: 'PT1H',
        locations: { l: { name: 'Sala B' } },
      },
      {
        id: 'e2',
        title: 'Seria',
        start: '2026-10-13T09:00:00',
        duration: 'PT30M',
        recurrenceId: '2026-10-13T09:00:00',
      },
      { id: 't1', '@type': 'Task', title: 'Zadanie', due: '2026-10-12T10:00:00' },
      { id: 'e3', title: 'Cały dzień', start: '2026-10-14T00:00:00', showWithoutTime: true },
      { id: 'e4', title: 'Bez startu' },
    ];
    const calendar = {
      events: vi.fn<(after: string, before: string) => Promise<CalendarEvent[]>>(() =>
        Promise.resolve(events as CalendarEvent[]),
      ),
    };
    const items = await calendarMaterial(calendar, new Date('2026-10-11T08:00:00Z'), 3);
    expect(calendar.events).toHaveBeenCalledWith('2026-10-11T08:00:00.000Z', '2026-10-14T08:00:00.000Z');
    expect(items).toEqual([
      {
        id: 'e1',
        title: 'Przegląd',
        start: '2026-10-12T09:00:00',
        end: '2026-10-12T10:00:00',
        location: 'Sala B',
      },
      {
        id: 'e2#2026-10-13T09:00:00',
        title: 'Seria',
        start: '2026-10-13T09:00:00',
        end: '2026-10-13T09:30:00',
      },
    ]);
  });
});

describe('carrying out confirmed proposals', () => {
  const calendar = () => ({
    calendars: vi.fn(() =>
      Promise.resolve([
        { id: 'c1', isDefault: false },
        { id: 'c2', isDefault: true },
      ]),
    ),
    save: vi.fn<(event: object) => Promise<string>>(() => Promise.resolve('new')),
    update: vi.fn<(id: string, patch: object) => Promise<void>>(() => Promise.resolve()),
  });

  it('saves a task or a reminder in the default calendar', async () => {
    const api = calendar();
    await saveTask(
      api as never,
      { title: 'Odpisać', due: '2026-10-13T09:00:00+02:00', notes: 'Pilne' },
      'Europe/Warsaw',
    );
    expect(api.save).toHaveBeenCalledWith({
      '@type': 'Task',
      calendarIds: { c2: true },
      title: 'Odpisać',
      description: 'Pilne',
      due: '2026-10-13T09:00:00',
      timeZone: 'Europe/Warsaw',
      progress: 'needs-action',
    });
    await saveTask(api as never, { title: 'Bez terminu' }, 'Europe/Warsaw');
    expect(api.save).toHaveBeenLastCalledWith(expect.not.objectContaining({ due: expect.anything() }));
  });

  it('falls back to the first calendar and fails without any', async () => {
    const first = {
      ...calendar(),
      calendars: vi.fn(() => Promise.resolve([{ id: 'c9', isDefault: false }])),
    };
    await saveTask(first as never, { title: 'x' }, 'UTC');
    expect(first.save).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { c9: true } }));
    const none = { ...calendar(), calendars: vi.fn(() => Promise.resolve([])) };
    await expect(saveTask(none as never, { title: 'x' }, 'UTC')).rejects.toThrow('no calendar');
  });

  it('moves a single event and refuses an occurrence of a series', async () => {
    const api = calendar();
    await rescheduleEvent(api as never, {
      eventId: 'e1',
      start: '2026-10-13T09:00:00+02:00',
      durationMinutes: 45,
    });
    expect(api.update).toHaveBeenCalledWith('e1', { start: '2026-10-13T09:00:00', duration: 'PT45M' });
    await expect(
      rescheduleEvent(api as never, {
        eventId: 'e2#2026-10-13T09:00:00',
        start: '2026-10-14T09:00:00',
        durationMinutes: 30,
      }),
    ).rejects.toThrow('recurring');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
