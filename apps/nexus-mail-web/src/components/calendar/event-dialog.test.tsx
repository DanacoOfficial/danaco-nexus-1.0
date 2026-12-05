// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/event-dialog.test.tsx
// Responsibility:   Implements event-dialog.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { expandEvent } from '@nexus-mail/domain';
import type { Calendar, CalendarEvent } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../../i18n/messages';
import { EventDialog, type EventDialogProps } from './event-dialog';

const t = messages('pl');
const calendars: Calendar[] = [
  { id: 'c1', name: 'Osobisty', isDefault: true, isSubscribed: true, sortOrder: 0 },
  { id: 'c2', name: 'Praca', isSubscribed: true, sortOrder: 1 },
];
const defaults = {
  calendarId: 'c1',
  timeZone: 'Europe/Warsaw',
  start: '2026-10-12T09:00:00',
  minutes: 60,
  reminder: null,
};
const base: CalendarEvent = {
  id: 'e1',
  calendarIds: { c1: true },
  title: 'Spotkanie',
  start: '2026-10-12T09:00:00',
  timeZone: 'Europe/Warsaw',
  duration: 'PT1H',
};

function props(extra: Partial<EventDialogProps> = {}): EventDialogProps {
  return {
    t,
    locale: 'pl-PL',
    zone: 'Europe/Warsaw',
    calendars,
    me: { address: 'jan@example.com', name: 'Jan' },
    addresses: ['jan@example.com'],
    event: null,
    occurrence: null,
    defaults,
    readOnly: false,
    online: true,
    suggest: () => Promise.resolve([]),
    resources: null,
    own: () => [],
    busyOf: () => Promise.resolve(null),
    onSave: vi.fn(() => Promise.resolve()),
    onDelete: vi.fn(() => Promise.resolve()),
    onRespond: vi.fn(() => Promise.resolve()),
    onClose: vi.fn(),
    ...extra,
  };
}

afterEach(cleanup);

describe('EventDialog: a new event', () => {
  it('asks for a title, then saves what the form says and closes', async () => {
    const p = props();
    render(<EventDialog {...p} />);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.eventTitleMissing);
    expect(p.onSave).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'Plan' } });
    fireEvent.change(screen.getByLabelText(t.eventCalendar), { target: { value: 'c2' } });
    fireEvent.change(screen.getByLabelText(t.eventLocation), { target: { value: 'Sala A' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(p.onClose).toHaveBeenCalledOnce();
    });
    expect(p.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Plan',
        calendarIds: { c2: true },
        start: '2026-10-12T09:00:00',
        locations: { l1: expect.objectContaining({ name: 'Sala A' }) },
      }),
      null,
    );
  });

  it('refuses an end before the start and says when saving failed', async () => {
    const p = props({ onSave: vi.fn(() => Promise.reject(new Error('x'))) });
    render(<EventDialog {...p} />);
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'Plan' } });
    fireEvent.change(screen.getByLabelText(t.eventEnd, { selector: 'input[type="time"]' }), {
      target: { value: '08:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.eventEndBeforeStart);
    fireEvent.change(screen.getByLabelText(t.eventEnd, { selector: 'input[type="time"]' }), {
      target: { value: '10:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(t.saveFailed);
    });
    expect(p.onClose).not.toHaveBeenCalled();
  });

  it('turns the times off for an all-day event and moves the end with the start', () => {
    const p = props();
    render(<EventDialog {...p} />);
    fireEvent.click(screen.getByLabelText(t.allDay));
    expect(screen.queryByLabelText(t.eventStart, { selector: 'input[type="time"]' })).toBeNull();
    expect(screen.queryByText(t.eventZone)).toBeNull();
    fireEvent.change(screen.getAllByLabelText(t.eventStart)[0] as HTMLElement, {
      target: { value: '2026-10-20' },
    });
    expect((screen.getAllByLabelText(t.eventEnd)[0] as HTMLInputElement).value).toBe('2026-10-20');
  });

  it('invites a person and shows that invitations follow', () => {
    render(<EventDialog {...props()} />);
    const input = screen.getByLabelText(t.eventGuests);
    fireEvent.change(input, { target: { value: 'anna@example.com' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText(t.eventInvitationsNote)).toBeTruthy();
  });

  it('shows the start in the zone of the screen when the event is kept in another zone', () => {
    render(<EventDialog {...props({ defaults: { ...defaults, timeZone: 'America/New_York' } })} />);
    expect(screen.getByText(/Twojej strefie \(Europe\/Warsaw\)/)).toBeTruthy();
  });
});

describe('EventDialog: an existing event', () => {
  it('deletes a single event at once', async () => {
    const p = props({
      event: base,
      occurrence:
        expandEvent(
          base,
          new Date('2026-10-12T00:00:00Z'),
          new Date('2026-10-13T00:00:00Z'),
          'Europe/Warsaw',
        )[0] ?? null,
    });
    render(<EventDialog {...p} />);
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(p.onDelete).toHaveBeenCalledWith(null);
    });
  });

  const series: CalendarEvent = { ...base, recurrenceRule: { frequency: 'daily' } };
  const occurrence =
    expandEvent(
      series,
      new Date('2026-10-14T00:00:00Z'),
      new Date('2026-10-15T00:00:00Z'),
      'Europe/Warsaw',
    )[0] ?? null;

  it('asks for the scope of a change to a series before saving it', async () => {
    const p = props({ event: series, occurrence });
    render(<EventDialog {...p} />);
    expect((screen.getAllByLabelText(t.eventStart)[0] as HTMLInputElement).value).toBe('2026-10-14');
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    fireEvent.click(screen.getByLabelText(t.seriesScope_following));
    fireEvent.click(screen.getAllByRole('button', { name: t.save }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(p.onSave).toHaveBeenCalledWith(
        expect.objectContaining({ start: '2026-10-14T09:00:00' }),
        'following',
      );
    });
  });

  it('asks for the scope of a removal and leaves out "following" for the first occurrence', async () => {
    const p = props({ event: series, occurrence });
    render(<EventDialog {...p} />);
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    expect(screen.getByRole('heading', { name: t.seriesDeleteTitle })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: t.delete }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(p.onDelete).toHaveBeenCalledWith('this');
    });
    cleanup();
    const first =
      expandEvent(
        series,
        new Date('2026-10-12T00:00:00Z'),
        new Date('2026-10-13T00:00:00Z'),
        'Europe/Warsaw',
      )[0] ?? null;
    render(<EventDialog {...props({ event: series, occurrence: first })} />);
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    expect(screen.queryByLabelText(t.seriesScope_following)).toBeNull();
  });

  it('lets a guest answer with a comment and not change the event', async () => {
    const invited: CalendarEvent = {
      ...base,
      organizerCalendarAddress: 'mailto:anna@example.com',
      participants: {
        owner: { calendarAddress: 'mailto:anna@example.com', name: 'Anna', roles: { owner: true } },
        p1: { calendarAddress: 'mailto:jan@example.com', participationStatus: 'needs-action' },
      },
    };
    const p = props({ event: invited });
    render(<EventDialog {...p} />);
    expect(screen.queryByRole('button', { name: t.save })).toBeNull();
    expect(screen.getByText(t.rsvpInvited.replace('{name}', 'Anna'))).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.rsvpComment), { target: { value: 'Będę' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvp_tentative }));
    await waitFor(() => {
      expect(p.onRespond).toHaveBeenCalledWith('p1', 'tentative', 'Będę');
    });
  });

  it('cannot answer without a connection and is read only for a calendar one may not change', () => {
    const invited: CalendarEvent = {
      ...base,
      organizerCalendarAddress: 'mailto:anna@example.com',
      participants: { p1: { calendarAddress: 'mailto:jan@example.com', participationStatus: 'accepted' } },
    };
    render(<EventDialog {...props({ event: invited, online: false })} />);
    expect(screen.getByText(t.rsvpNeedsConnection)).toBeTruthy();
    expect((screen.getByRole('button', { name: t.rsvp_accepted }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    render(<EventDialog {...props({ event: base, readOnly: true })} />);
    expect(screen.queryByRole('button', { name: t.save })).toBeNull();
    expect(screen.queryByRole('button', { name: t.delete })).toBeNull();
  });
});

describe('EventDialog: the scheduling assistant', () => {
  it('suggests free times and moves the event to the chosen one', async () => {
    const withGuest: CalendarEvent = {
      ...base,
      start: '2026-10-12T09:00:00',
      participants: { p1: { calendarAddress: 'mailto:anna@example.com', name: 'Anna' } },
    };
    const p = props({ event: withGuest, busyOf: () => Promise.resolve([]) });
    render(<EventDialog {...p} />);
    fireEvent.click(screen.getByRole('tab', { name: t.eventAssistant }));
    const suggestions = await screen.findByText(t.schedulingSuggestions);
    expect(suggestions).toBeTruthy();
    const slot = (await screen.findAllByRole('button', { name: /09:00/ }))[0] as HTMLElement;
    fireEvent.click(slot);
    expect(screen.getByRole('tab', { name: t.eventDetails }).getAttribute('aria-selected')).toBe('true');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
