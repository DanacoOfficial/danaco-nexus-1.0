// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/invitation-card-answers.test.tsx
// Responsibility:   Implements invitation-card-answers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { CalendarController } from '@nexus-mail/client-core';
import type { CalendarEvent, Email } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { InvitationCard } from './invitation-card';

const t = messages('pl');

function ics(method: string, extra: string[] = [], sequence = 0): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Test//PL',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    'UID:zebranie-1',
    `SEQUENCE:${String(sequence)}`,
    'DTSTAMP:20261001T080000Z',
    'DTSTART;TZID=Europe/Warsaw:20261105T100000',
    'DTEND;TZID=Europe/Warsaw:20261105T120000',
    'SUMMARY:Zebranie zespołu',
    'ORGANIZER:mailto:ola@example.com',
    'ATTENDEE;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:jan@example.com',
    ...extra,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

function message(text: string): Email {
  const part = { partId: '2', blobId: 'b2', type: 'text/calendar', name: 'invite.ics', size: 10 };
  return { id: 'e1', attachments: [], textBody: [part], htmlBody: [], bodyValues: { '2': { value: text } } } as unknown as Email;
}

const stored = (over: Record<string, unknown> = {}) =>
  ({
    id: 'ev1',
    uid: 'zebranie-1',
    title: 'Zebranie zespołu',
    sequence: 0,
    participants: { p1: { calendarAddress: 'mailto:jan@example.com', participationStatus: 'needs-action' } },
    ...over,
  }) as unknown as CalendarEvent;

interface Options {
  found?: CalendarEvent | null;
  afterSave?: CalendarEvent | null;
  calendars?: { id: string; isDefault?: boolean }[];
  online?: boolean;
  zone?: string;
  lookupFails?: boolean;
  respondFails?: boolean;
  removeFails?: boolean;
  onPropose?: () => Promise<void>;
}

function card(text: string, options: Options = {}) {
  let current = options.found ?? null;
  const planner = {
    findByUid: vi.fn(() => (options.lookupFails ? Promise.reject(new Error('x')) : Promise.resolve(current))),
    snapshot: () => ({ calendars: options.calendars ?? [{ id: 'c1', isDefault: true }] }),
    respond: vi.fn((_target: unknown, _key: string, _value: string, _comment: string) =>
      options.respondFails ? Promise.reject(new Error('x')) : Promise.resolve(),
    ),
    saveEvent: vi.fn((_event: unknown) => {
      current = options.afterSave === undefined ? stored() : options.afterSave;
      return Promise.resolve();
    }),
    removeObject: vi.fn((_id: string) => (options.removeFails ? Promise.reject(new Error('x')) : Promise.resolve())),
  };
  const onPropose = options.onPropose ?? vi.fn(() => Promise.resolve());
  const onOpenEvent = vi.fn();
  render(
    <InvitationCard
      t={t}
      locale="pl-PL"
      zone={options.zone ?? 'Europe/Warsaw'}
      message={message(text)}
      accountId="a1"
      addresses={['jan@example.com']}
      planner={planner as unknown as CalendarController}
      online={options.online ?? true}
      onPropose={onPropose as never}
      onOpenEvent={onOpenEvent}
    />,
  );
  return { planner, onPropose, onOpenEvent };
}

const ready = () => screen.findByRole('heading', { name: 'Zebranie zespołu' });
const answer = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(cleanup);

describe('answering an invitation', () => {
  it('puts an invitation that is not in the calendar into the default calendar, and answers it with the comment', async () => {
    const { planner } = card(ics('REQUEST'));
    await ready();
    fireEvent.change(screen.getByLabelText(t.rsvpComment), { target: { value: 'Będę' } });
    answer(t.rsvp_accepted);
    expect(await screen.findByText(t.rsvpSent)).toBeTruthy();
    expect(planner.saveEvent).toHaveBeenCalledWith(expect.objectContaining({ uid: 'zebranie-1', calendarIds: { c1: true } }));
    expect(planner.respond).toHaveBeenCalledWith(expect.objectContaining({ id: 'ev1' }), 'p1', 'accepted', 'Będę');
  });

  it('uses the first calendar when none is the default', async () => {
    const { planner } = card(ics('REQUEST'), { calendars: [{ id: 'c7' }, { id: 'c8' }] });
    await ready();
    answer(t.rsvp_tentative);
    await screen.findByText(t.rsvpSent);
    expect(planner.saveEvent).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { c7: true } }));
  });

  it('says it failed when there is no calendar to put the invitation in', async () => {
    const { planner } = card(ics('REQUEST'), { calendars: [] });
    await ready();
    answer(t.rsvp_declined);
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
    expect(planner.respond).not.toHaveBeenCalled();
  });

  it('says it failed when the stored event does not list the person', async () => {
    const { planner } = card(ics('REQUEST'), { found: stored({ participants: {} }) });
    await ready();
    answer(t.rsvp_accepted);
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
    expect(planner.respond).not.toHaveBeenCalled();
  });

  it('says it failed when the event is gone after it was saved', async () => {
    card(ics('REQUEST'), { afterSave: null });
    await ready();
    answer(t.rsvp_accepted);
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
  });

  it('says it failed when the answer could not be recorded, and answers again without the message', async () => {
    const { planner } = card(ics('REQUEST'), { found: stored(), respondFails: true });
    await ready();
    answer(t.rsvp_accepted);
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
    planner.respond.mockResolvedValueOnce(undefined);
    answer(t.rsvp_accepted);
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('works when the calendar cannot be asked for the invitation', async () => {
    card(ics('REQUEST'), { lookupFails: true });
    expect(await ready()).toBeTruthy();
  });
});

describe('what the card shows', () => {
  it('shows the answer given before, from the stored event', async () => {
    card(ics('REQUEST'), { found: stored({ participants: { p1: { calendarAddress: 'MAILTO:Jan@Example.com', participationStatus: 'accepted' } } }) });
    await ready();
    expect(screen.getByText(t.invitationYourAnswer.replace('{answer}', t.rsvp_accepted))).toBeTruthy();
    expect(screen.getByRole('button', { name: t.rsvp_accepted }).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows a delegated answer as a tentative one', async () => {
    card(ics('REQUEST'), { found: stored({ participants: { p1: { calendarAddress: 'mailto:jan@example.com', participationStatus: 'delegated' } } }) });
    await ready();
    expect(screen.getByText(t.invitationYourAnswer.replace('{answer}', t.rsvp_tentative))).toBeTruthy();
  });

  it('says it is an update when the stored copy is older', async () => {
    card(ics('REQUEST', [], 2), { found: stored({ sequence: 0 }) });
    await ready();
    expect(screen.getByText(t.invitationUpdated)).toBeTruthy();
  });

  it('shows the zone of the event when it differs from the zone of the person', async () => {
    card(ics('REQUEST'), { zone: 'UTC' });
    await ready();
    expect(screen.getByText(/\(Europe\/Warsaw\)/)).toBeTruthy();
  });

  it('shows an event for the whole day without the clock', async () => {
    const text = ics('REQUEST')
      .replace('DTSTART;TZID=Europe/Warsaw:20261105T100000', 'DTSTART;VALUE=DATE:20261105')
      .replace('DTEND;TZID=Europe/Warsaw:20261105T120000', 'DTEND;VALUE=DATE:20261106');
    card(text);
    await ready();
    expect(screen.getByText(new RegExp(t.allDay))).toBeTruthy();
  });

  it('opens the stored event in the calendar', async () => {
    const { onOpenEvent } = card(ics('REQUEST'), { found: stored() });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.invitationOpen }));
    expect(onOpenEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'ev1' }));
  });

  it('says an answer needs a connection and disables it offline', async () => {
    card(ics('REQUEST'), { online: false });
    await ready();
    expect(screen.getByText(t.rsvpNeedsConnection)).toBeTruthy();
    expect((screen.getByRole('button', { name: t.rsvp_accepted }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('offers no answer to a reply or to a message that does not invite the person', async () => {
    card(ics('REPLY'));
    await ready();
    expect(screen.queryByRole('button', { name: t.rsvp_accepted })).toBeNull();
    cleanup();
    card(ics('REQUEST').replace('mailto:jan@example.com', 'mailto:inny@example.com'));
    await ready();
    expect(screen.queryByRole('button', { name: t.rsvp_accepted })).toBeNull();
  });
});

describe('proposing another time', () => {
  async function open() {
    const result = card(ics('REQUEST'));
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.rsvpPropose }));
    return result;
  }

  it('needs a time before it can be sent, and can be closed', async () => {
    await open();
    expect((screen.getByRole('button', { name: t.rsvpProposeSend }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: t.rsvpPropose }));
    expect(screen.queryByRole('button', { name: t.rsvpProposeSend })).toBeNull();
  });

  it('sends the proposal with the length of the event and the comment, and says it was sent', async () => {
    const { onPropose } = await open();
    fireEvent.change(screen.getByLabelText(t.rsvpComment), { target: { value: 'Czy może później?' } });
    fireEvent.change(screen.getByLabelText(t.rsvpProposeTime), { target: { value: '2026-11-06T14:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvpProposeSend }));
    expect(await screen.findByText(t.rsvpProposalSent)).toBeTruthy();
    expect(onPropose).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'zebranie-1' }),
      { start: '2026-11-06T14:00:00', timeZone: 'Europe/Warsaw', minutes: 120 },
      'Czy może później?',
    );
    expect(screen.queryByLabelText(t.rsvpProposeTime)).toBeNull();
  });

  it('says it failed when the proposal could not be sent', async () => {
    cleanup();
    card(ics('REQUEST'), { onPropose: () => Promise.reject(new Error('x')) });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.rsvpPropose }));
    fireEvent.change(screen.getByLabelText(t.rsvpProposeTime), { target: { value: '2026-11-06T14:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvpProposeSend }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
    expect(screen.getByLabelText(t.rsvpProposeTime)).toBeTruthy();
  });

  it('proposes at least a quarter of an hour, and an hour when the event has no length', async () => {
    cleanup();
    const short = ics('REQUEST').replace('DTEND;TZID=Europe/Warsaw:20261105T120000', 'DTEND;TZID=Europe/Warsaw:20261105T100500');
    const { onPropose } = card(short);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.rsvpPropose }));
    fireEvent.change(screen.getByLabelText(t.rsvpProposeTime), { target: { value: '2026-11-06T14:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvpProposeSend }));
    await screen.findByText(t.rsvpProposalSent);
    expect((onPropose as ReturnType<typeof vi.fn>).mock.calls[0]![1]).toMatchObject({ minutes: 15 });
    cleanup();
    const open = ics('REQUEST').replace('DTEND;TZID=Europe/Warsaw:20261105T120000\r\n', '');
    const second = card(open);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.rsvpPropose }));
    fireEvent.change(screen.getByLabelText(t.rsvpProposeTime), { target: { value: '2026-11-06T14:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvpProposeSend }));
    await screen.findByText(t.rsvpProposalSent);
    expect((second.onPropose as ReturnType<typeof vi.fn>).mock.calls[0]![1]).toMatchObject({ minutes: 60 });
  });
});

describe('a cancelled invitation', () => {
  it('says so and offers no answer, but removes the stored event on request', async () => {
    const { planner } = card(ics('CANCEL'), { found: stored() });
    await ready();
    expect(screen.getByText(t.invitationCancelled)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.rsvp_accepted })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.invitationRemove }));
    await waitFor(() => {
      expect(planner.removeObject).toHaveBeenCalledWith('ev1');
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: t.invitationRemove })).toBeNull();
    });
  });

  it('says removing failed', async () => {
    card(ics('CANCEL'), { found: stored(), removeFails: true });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: t.invitationRemove }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
  });

  it('counts an event with the cancelled status as cancelled, and has nothing to remove when it was never stored', async () => {
    card(ics('REQUEST', ['STATUS:CANCELLED']));
    await ready();
    expect(screen.getByText(t.invitationCancelled)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.invitationRemove })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
