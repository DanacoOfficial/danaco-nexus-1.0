// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/event-dialog/event-dialog.test.tsx
// Responsibility:   Implements event-dialog.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { ContactsController, EventDraftDefaults } from '@nexus-mail/client-core';
import type { Calendar, CalendarEvent, EventInput, PrincipalsApi } from '@nexus-mail/jmap-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  button,
  check,
  cleanup,
  click,
  control,
  enter,
  has,
  hasButton,
  render,
  settle,
  t,
} from '../../test-support/dom.js';
import { EventDialog, type EventDialogProps } from './event-dialog.js';
import { accessibilityViolations } from '../../../../../tests/nexus-mail-client/setup/accessibility.js';

const DEFAULTS: EventDraftDefaults = {
  calendarId: 'c1',
  timeZone: 'Europe/Warsaw',
  start: '2026-11-09T10:00:00',
  minutes: 60,
  reminder: null,
};
const calendars = [
  { id: 'c1', name: 'Praca' },
  { id: 'c2', name: 'Dom' },
] as unknown as Calendar[];

const event = (over: Record<string, unknown> = {}): CalendarEvent =>
  ({
    id: 'ev1',
    '@type': 'Event',
    title: 'Spotkanie',
    calendarIds: { c1: true },
    start: '2026-11-09T10:00:00',
    duration: 'PT1H',
    timeZone: 'Europe/Warsaw',
    ...over,
  }) as unknown as CalendarEvent;

function props(over: Partial<EventDialogProps> = {}) {
  const handlers = {
    onSave: vi.fn((_input: EventInput, _scope: unknown, _current: unknown) => Promise.resolve()),
    onDelete: vi.fn((_scope: unknown) => Promise.resolve()),
    onRespond: vi.fn((_key: string, _status: string, _comment: string) => Promise.resolve()),
    onClose: vi.fn(),
  };
  const value: EventDialogProps = {
    calendars,
    event: null,
    occurrence: null,
    defaults: DEFAULTS,
    objects: [],
    zone: 'Europe/Warsaw',
    readOnly: false,
    people: null,
    principals: null,
    ...handlers,
    ...over,
  };
  return { value, handlers };
}

const app = {
  identities: [{ name: 'Anna Nowak', email: 'anna@example.pl' }] as never,
  ownAddress: 'anna@example.pl',
};
const show = (value: EventDialogProps) => render(<EventDialog {...value} />, app);

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(async () => {
  await cleanup();
});

describe('new event', () => {
  it('has no axe violations (WCAG 2.2 AA) when new and when editing an event', async () => {
    await show(props().value);
    expect(await accessibilityViolations(document.body)).toEqual([]);
    await cleanup();
    await show(props({ event: event() }).value);
    expect(await accessibilityViolations(document.body)).toEqual([]);
  }, 30_000);

  it('has the title of a new event, offers the calendars and asks for a title before saving', async () => {
    const { value, handlers } = props();
    await show(value);
    expect(has(t('calendar.newEvent'))).toBe(true);
    expect(hasButton(t('calendar.deleteEvent'))).toBe(false);
    expect(
      [...(control(t('calendar.calendar')) as HTMLSelectElement).options].map((option) => option.text),
    ).toEqual(['Praca', 'Dom']);
    await click(button(t('actions.save')));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('calendar.titleRequired'));
    expect(handlers.onSave).not.toHaveBeenCalled();
  });

  it('saves what the form says, closes, and clears the message at the next change', async () => {
    const { value, handlers } = props();
    await show(value);
    await click(button(t('actions.save')));
    await enter(control(t('calendar.eventTitle')), 'Przegląd');
    expect(document.querySelector('[role="alert"]')).toBeNull();
    await enter(control(t('calendar.calendar')), 'c2');
    await enter(control(t('calendar.location')), 'Sala 3');
    await enter(control(t('calendar.link')), 'https://meet.example.pl/x');
    await enter(control(t('calendar.description')), 'Opis');
    await enter(control(t('calendar.showAs')), 'free');
    await enter(control(t('calendar.privacy')), 'private');
    await enter(control(t('calendar.start')), '2026-11-10');
    await enter(control(t('calendar.startTime')), '11:00');
    await enter(control(t('calendar.end')), '2026-11-10');
    await enter(control(t('calendar.endTime')), '12:30');
    await enter(control(t('calendar.timeZone')), 'UTC');
    await click(button(t('actions.save')));
    await settle();
    const [input, scope, current] = handlers.onSave.mock.calls[0]!;
    expect(input).toMatchObject({
      title: 'Przegląd',
      calendarIds: { c2: true },
      start: '2026-11-10T11:00:00',
      timeZone: 'UTC',
      duration: 'PT1H30M',
      freeBusyStatus: 'free',
      privacy: 'private',
      locations: { l1: { name: 'Sala 3' } },
      virtualLocations: { v1: { uri: 'https://meet.example.pl/x' } },
      description: 'Opis',
    });
    expect([scope, current]).toEqual([null, { event: null, occurrence: null }]);
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('asks for an event that ends after it starts', async () => {
    const { value, handlers } = props();
    await show(value);
    await enter(control(t('calendar.eventTitle')), 'X');
    await enter(control(t('calendar.endTime')), '09:00');
    await click(button(t('actions.save')));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('calendar.invalidRange'));
    expect(handlers.onSave).not.toHaveBeenCalled();
  });

  it('hides the times and the zone of an all-day event', async () => {
    const { value } = props();
    await show(value);
    await check(control(t('calendar.allDay')) as HTMLInputElement, true);
    for (const label of ['calendar.startTime', 'calendar.endTime', 'calendar.timeZone'] as const)
      expect(has(t(label))).toBe(false);
  });

  it('says saving failed and lets the person try again', async () => {
    const { value, handlers } = props();
    handlers.onSave.mockRejectedValueOnce(new Error('server'));
    await show(value);
    await enter(control(t('calendar.eventTitle')), 'X');
    await click(button(t('actions.save')));
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('calendar.saveFailed'));
    expect(handlers.onClose).not.toHaveBeenCalled();
    await click(button(t('actions.save')));
    await settle();
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('has no calendar to choose with a single calendar, and closes without saving', async () => {
    const { value, handlers } = props({ calendars: [calendars[0]!] });
    await show(value);
    expect(has(t('calendar.calendar'))).toBe(false);
    await click(button(t('actions.cancel')));
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('adds reminders and a repeating rule through the fields it contains', async () => {
    const { value, handlers } = props();
    await show(value);
    await enter(control(t('calendar.eventTitle')), 'Cykl');
    await enter(control(t('reminders.add')), '15');
    await enter(control(t('calendar.repeat')), 'weekly');
    await click(button(t('actions.save')));
    await settle();
    const [input] = handlers.onSave.mock.calls[0]!;
    expect(input.recurrenceRule).toMatchObject({ frequency: 'weekly' });
    expect(Object.keys(input.alerts ?? {})).toHaveLength(1);
  });

  it('refuses a series that ends before it starts', async () => {
    const { value } = props({
      event: event({ recurrenceRule: { frequency: 'daily', until: '2026-11-01T23:59:59' } }),
    });
    await show(value);
    await click(button(t('actions.save')));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('calendar.untilBeforeStart'));
  });
});

describe('existing event', () => {
  it('shows its title, deletes it and closes', async () => {
    const { value, handlers } = props({ event: event() });
    await show(value);
    expect(has('Spotkanie')).toBe(true);
    await click(button(t('calendar.deleteEvent')));
    await settle();
    expect(handlers.onDelete).toHaveBeenCalledWith(null);
    expect(handlers.onClose).toHaveBeenCalled();
  });

  it('names an event without a title', async () => {
    const { value } = props({ event: event({ title: '' }) });
    await show(value);
    expect(has(t('calendar.untitled'))).toBe(true);
  });

  it('asks which occurrences of a series a change applies to', async () => {
    const stored = event({ recurrenceRule: { frequency: 'daily' } });
    const occurrence = {
      recurrenceId: '2026-11-10T10:00:00',
      localStart: '2026-11-10T10:00:00',
      localEnd: '2026-11-10T11:00:00',
      event: stored,
    };
    const { value, handlers } = props({ event: stored, occurrence: occurrence as never });
    await show(value);
    const scope = control(t('calendar.scope')) as HTMLSelectElement;
    expect(scope.value).toBe('all');
    await enter(scope, 'following');
    await click(button(t('actions.save')));
    await settle();
    expect(handlers.onSave.mock.calls[0]![1]).toBe('following');
    await cleanup();
    const second = props({ event: stored, occurrence: occurrence as never });
    await show(second.value);
    await enter(control(t('calendar.scope')), 'this');
    await click(button(t('calendar.deleteEvent')));
    await settle();
    expect(second.handlers.onDelete).toHaveBeenCalledWith('this');
  });

  it('does not ask about occurrences for a series opened without one', async () => {
    const { value } = props({ event: event({ recurrenceRule: { frequency: 'daily' } }) });
    await show(value);
    expect(has(t('calendar.scope'))).toBe(false);
  });

  it('answers an invitation with a comment', async () => {
    const invited = event({
      participants: {
        p1: {
          '@type': 'Participant',
          calendarAddress: 'mailto:anna@example.pl',
          roles: { attendee: true },
          participationStatus: 'needs-action',
        },
      },
    });
    const { value, handlers } = props({ event: invited });
    await show(value);
    await enter(control(t('calendar.respondComment')), 'Będę');
    await click(button(t('calendar.tentative')));
    await settle();
    expect(handlers.onRespond).toHaveBeenCalledWith('p1', 'tentative', 'Będę');
    expect(handlers.onClose).toHaveBeenCalled();
    await cleanup();
    const other = props({ event: invited });
    await show(other.value);
    await click(button(t('calendar.decline')));
    await click(button(t('calendar.accept')));
    await settle();
    expect(other.handlers.onRespond).toHaveBeenCalledTimes(1);
  });

  it('only shows an event the person may not change, with nothing to edit or save', async () => {
    const { value } = props({ event: event(), readOnly: true });
    await show(value);
    expect(hasButton(t('actions.save'))).toBe(false);
    expect(hasButton(t('calendar.deleteEvent'))).toBe(false);
    expect(has(t('calendar.guests'))).toBe(false);
    expect(has(t('reminders.title'))).toBe(false);
    expect((control(t('calendar.eventTitle')) as HTMLInputElement).disabled).toBe(true);
  });
});

describe('guests', () => {
  const people = (found: { name: string; email: string }[] | Error) => ({
    suggest: vi.fn((_text: string, _limit: number) =>
      found instanceof Error ? Promise.reject(found) : Promise.resolve(found),
    ),
  });

  it('adds a guest by a valid address and removes them again', async () => {
    const { value, handlers } = props();
    await show(value);
    const add = button(t('calendar.addGuest'));
    expect(add.disabled).toBe(true);
    await enter(control(t('calendar.guestAddress')), 'ola@example.pl');
    expect(add.disabled).toBe(false);
    await click(add);
    expect(has(/ola@example.pl/)).toBe(true);
    expect((control(t('calendar.guestAddress')) as HTMLInputElement).value).toBe('');
    await enter(control(t('calendar.eventTitle')), 'Z gośćmi');
    await click(button(t('actions.save')));
    await settle();
    const [input] = handlers.onSave.mock.calls[0]!;
    expect(Object.keys(input.participants ?? {})).toContain('owner');
    await cleanup();
    const again = props();
    await show(again.value);
    await enter(control(t('calendar.guestAddress')), 'ola@example.pl');
    await click(button(t('calendar.addGuest')));
    await click(button(t('calendar.removeGuest', { name: 'mailto:ola@example.pl' })));
    expect(has(/ola@example.pl/)).toBe(false);
  });

  it('suggests people from the address book after two characters and adds the chosen one', async () => {
    const book = people([
      { name: 'Ola Kowalska', email: 'ola@example.pl' },
      { name: '', email: 'ewa@example.pl' },
    ]);
    const { value } = props({ people: book as unknown as ContactsController });
    await show(value);
    await enter(control(t('calendar.guestAddress')), 'o');
    expect(book.suggest).not.toHaveBeenCalled();
    await enter(control(t('calendar.guestAddress')), 'ol');
    await settle();
    expect(book.suggest).toHaveBeenCalledWith('ol', 6);
    expect(hasButton('ewa@example.pl')).toBe(true);
    await click(button('Ola Kowalska <ola@example.pl>'));
    expect(has(/Ola Kowalska/)).toBe(true);
    expect(hasButton('ewa@example.pl')).toBe(false);
  });

  it('shows no suggestions when the address book cannot be read', async () => {
    const { value } = props({ people: people(new Error('down')) as unknown as ContactsController });
    await show(value);
    await enter(control(t('calendar.guestAddress')), 'ola');
    await settle();
    expect(hasButton(/@/)).toBe(false);
  });

  it('offers rooms of the organisation and adds the chosen one as a resource', async () => {
    const principals = {
      resources: vi.fn(() => Promise.resolve([{ id: 'r1', name: 'Sala Duża', email: 'sala@example.pl' }])),
    };
    const { value } = props({ principals: principals as unknown as PrincipalsApi });
    await show(value);
    await click(button(t('calendar.rooms')));
    await settle();
    await enter(control(t('calendar.rooms')), 'sala@example.pl');
    expect(has(/Sala Duża/)).toBe(true);
    await enter(control(t('calendar.rooms')), 'unknown@example.pl');
    expect(has(/unknown/)).toBe(false);
  });

  it('shows an empty list of rooms when they cannot be read', async () => {
    const principals = { resources: vi.fn(() => Promise.reject(new Error('down'))) };
    const { value } = props({ principals: principals as unknown as PrincipalsApi });
    await show(value);
    await click(button(t('calendar.rooms')));
    await settle();
    expect((control(t('calendar.rooms')) as HTMLSelectElement).options).toHaveLength(1);
  });

  it('finds a time at which everybody is free, and puts the chosen one into the form', async () => {
    const principals = {
      resources: vi.fn(),
      byEmail: vi.fn((address: string) =>
        Promise.resolve(address === 'ola@example.pl' ? { id: 'p1' } : null),
      ),
      availability: vi.fn(() => Promise.resolve([])),
    };
    const { value } = props({ principals: principals as unknown as PrincipalsApi });
    await show(value);
    expect(hasButton(t('calendar.findTime'))).toBe(false);
    for (const address of ['ola@example.pl', 'ewa@example.pl']) {
      await enter(control(t('calendar.guestAddress')), address);
      await click(button(t('calendar.addGuest')));
    }
    await click(button(t('calendar.findTime')));
    await settle();
    expect(principals.byEmail).toHaveBeenCalledTimes(2);
    expect(principals.availability).toHaveBeenCalledWith('p1', expect.any(String), expect.any(String));
    expect(document.querySelector('[role="status"]')?.textContent).toContain(
      t('calendar.unknownBusy', { names: 'ewa@example.pl' }),
    );
    const slots = [...document.querySelectorAll<HTMLButtonElement>('[role="status"] button')];
    expect(slots.length).toBeGreaterThan(0);
    await click(slots[1]!);
    expect((control(t('calendar.startTime')) as HTMLInputElement).value).toMatch(/^\d\d:\d\d$/);
    expect((control(t('calendar.start')) as HTMLInputElement).value).toMatch(/^2026-11-\d\d$/);
  });

  it('says when nobody is free, and when the search fails', async () => {
    const principals = {
      resources: vi.fn(),
      byEmail: vi.fn(() => Promise.resolve({ id: 'p1' })),
      availability: vi.fn(() =>
        Promise.resolve([
          { start: '2026-11-09T00:00:00Z', end: '2026-12-31T23:59:59Z', status: 'confirmed' },
        ]),
      ),
    };
    const { value } = props({ principals: principals as unknown as PrincipalsApi });
    await show(value);
    await enter(control(t('calendar.guestAddress')), 'ola@example.pl');
    await click(button(t('calendar.addGuest')));
    await click(button(t('calendar.findTime')));
    await settle();
    const status = document.querySelector('[role="status"]')?.textContent ?? '';
    expect(status.length).toBeGreaterThan(0);
    principals.availability.mockRejectedValue(new Error('down'));
    await click(button(t('calendar.findTime')));
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('calendar.findTimeFailed'));
  });

  it('finds a time of one hour when the end of the event is not a date, in the zone of the app for an event without a zone', async () => {
    const principals = {
      resources: vi.fn(),
      byEmail: vi.fn(() => Promise.resolve(null)),
      availability: vi.fn(() => Promise.resolve([])),
    };
    const { value } = props({
      event: event({ timeZone: null }),
      principals: principals as unknown as PrincipalsApi,
    });
    await show(value);
    expect((control(t('calendar.timeZone')) as HTMLSelectElement).value).toBe('Europe/Warsaw');
    await enter(control(t('calendar.end')), '');
    await enter(control(t('calendar.guestAddress')), 'ola@example.pl');
    await click(button(t('calendar.addGuest')));
    await click(button(t('calendar.findTime')));
    await settle();
    const slots = [...document.querySelectorAll<HTMLButtonElement>('[role="status"] button')];
    expect(slots.length).toBeGreaterThan(0);
    await click(slots[0]!);
    expect((control(t('calendar.end')) as HTMLInputElement).value).toMatch(/^2026-/);
  });

  it('finds a time without a directory of the organisation, treating every guest as busy at an unknown time', async () => {
    const { value } = props();
    await show(value);
    await enter(control(t('calendar.guestAddress')), 'ola@example.pl');
    await click(button(t('calendar.addGuest')));
    await click(button(t('calendar.findTime')));
    await settle();
    expect(document.querySelector('[role="status"]')?.textContent).toContain(
      t('calendar.unknownBusy', { names: 'ola@example.pl' }),
    );
  });
});

describe('the organizer', () => {
  it('saves an event of a person who has no identity with an empty name', async () => {
    const { value, handlers } = props();
    await render(<EventDialog {...value} />, { ownAddress: 'anna@example.pl' });
    await enter(control(t('calendar.eventTitle')), 'Bez imienia');
    await click(button(t('actions.save')));
    await settle();
    expect(handlers.onSave).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
