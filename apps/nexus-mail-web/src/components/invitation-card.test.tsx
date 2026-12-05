// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/invitation-card.test.tsx
// Responsibility:   Implements invitation-card.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { CalendarEvent, Email } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CalendarController } from '@nexus-mail/client-core';
import { messages } from '../i18n/messages';
import { InvitationCard } from './invitation-card';

const t = messages('pl');

function ics(method: string, extra = ''): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Test//PL',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    'UID:zebranie-1',
    'SEQUENCE:0',
    'DTSTAMP:20261001T080000Z',
    'DTSTART;TZID=Europe/Warsaw:20261105T100000',
    'DTEND;TZID=Europe/Warsaw:20261105T110000',
    'SUMMARY:Zebranie zespołu',
    'LOCATION:Sala 2',
    'ORGANIZER;CN=Ola:mailto:ola@example.com',
    'ATTENDEE;CN=Jan;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:jan@example.com',
    extra,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

function message(text: string | null): Email {
  const part = { partId: '2', blobId: 'b2', type: 'text/calendar', name: 'invite.ics', size: 10 };
  return {
    id: 'e1',
    attachments: [],
    textBody: text ? [part] : [],
    htmlBody: [],
    bodyValues: text ? { '2': { value: text } } : {},
  } as unknown as Email;
}

const stored = {
  id: 'ev1',
  uid: 'zebranie-1',
  title: 'Zebranie zespołu',
  sequence: 0,
  participants: {
    p1: { calendarAddress: 'mailto:jan@example.com', participationStatus: 'accepted' },
  },
} as unknown as CalendarEvent;

function planner(found: CalendarEvent | null) {
  const calls = {
    respond: vi.fn(() => Promise.resolve()),
    saveEvent: vi.fn(() => Promise.resolve()),
    removeObject: vi.fn(() => Promise.resolve()),
  };
  let current = found;
  const controller = {
    findByUid: vi.fn(() => Promise.resolve(current)),
    snapshot: () => ({ calendars: [{ id: 'c1', isDefault: true }] }),
    respond: calls.respond,
    saveEvent: vi.fn((event: unknown) => {
      current = { ...(stored as object), ...(event as object), id: 'ev2' } as CalendarEvent;
      return calls.saveEvent();
    }),
    removeObject: calls.removeObject,
  };
  return { controller: controller as unknown as CalendarController, calls };
}

function card(
  text: string | null,
  options: { found?: CalendarEvent | null; online?: boolean; onPropose?: () => Promise<void> } = {},
) {
  const { controller, calls } = planner(options.found ?? null);
  const onPropose = options.onPropose ?? vi.fn(() => Promise.resolve());
  const onOpenEvent = vi.fn();
  render(
    <InvitationCard
      t={t}
      locale="pl-PL"
      zone="Europe/Warsaw"
      message={message(text)}
      accountId="a1"
      addresses={['jan@example.com']}
      planner={controller}
      online={options.online ?? true}
      onPropose={onPropose}
      onOpenEvent={onOpenEvent}
    />,
  );
  return { calls, onPropose, onOpenEvent, controller };
}

afterEach(cleanup);

describe('InvitationCard', () => {
  it('shows nothing when the message has no invitation', () => {
    card(null);
    expect(screen.queryByLabelText(t.invitation)).toBeNull();
  });

  it('describes the event and the organizer', async () => {
    card(ics('REQUEST'));
    expect(await screen.findByRole('heading', { name: 'Zebranie zespołu' })).toBeTruthy();
    expect(screen.getByText('Sala 2')).toBeTruthy();
    expect(screen.getByText(t.invitationFrom.replace('{name}', 'Ola'))).toBeTruthy();
    expect(screen.getByText(t.invitation)).toBeTruthy();
  });

  it('adds the event to the default calendar and answers with a comment', async () => {
    const { calls } = card(ics('REQUEST'));
    fireEvent.change(await screen.findByLabelText(t.rsvpComment), { target: { value: 'Będę' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvp_tentative }));
    expect(await screen.findByText(t.rsvpSent)).toBeTruthy();
    expect(calls.saveEvent).toHaveBeenCalled();
    expect(calls.respond).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ev2' }),
      expect.any(String),
      'tentative',
      'Będę',
    );
  });

  it('shows the answer given earlier and opens the stored event', async () => {
    const { onOpenEvent } = card(ics('REQUEST'), { found: stored });
    expect(await screen.findByText(t.invitationYourAnswer.replace('{answer}', t.rsvp_accepted))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.invitationOpen }));
    expect(onOpenEvent).toHaveBeenCalledWith(stored);
    expect(screen.getByRole('button', { name: t.rsvp_accepted }).getAttribute('aria-pressed')).toBe('true');
  });

  it('reports a failed answer', async () => {
    const { controller } = card(ics('REQUEST'), { found: stored });
    (controller.respond as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('x'));
    fireEvent.click(await screen.findByRole('button', { name: t.rsvp_declined }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
  });

  it('sends a proposal of another time', async () => {
    const { onPropose } = card(ics('REQUEST'), { found: stored });
    fireEvent.click(await screen.findByRole('button', { name: t.rsvpPropose }));
    const send = screen.getByRole('button', { name: t.rsvpProposeSend });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(t.rsvpProposeTime), { target: { value: '2026-11-06T12:00' } });
    fireEvent.click(send);
    expect(await screen.findByText(t.rsvpProposalSent)).toBeTruthy();
    expect(onPropose).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'zebranie-1' }),
      { start: '2026-11-06T12:00:00', timeZone: 'Europe/Warsaw', minutes: 60 },
      '',
    );
  });

  it('reports a failed proposal', async () => {
    card(ics('REQUEST'), { found: stored, onPropose: () => Promise.reject(new Error('x')) });
    fireEvent.click(await screen.findByRole('button', { name: t.rsvpPropose }));
    fireEvent.change(screen.getByLabelText(t.rsvpProposeTime), { target: { value: '2026-11-06T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: t.rsvpProposeSend }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.rsvpFailed);
  });

  it('disables the answers offline and says why', async () => {
    card(ics('REQUEST'), { online: false });
    expect(await screen.findByText(t.rsvpNeedsConnection)).toBeTruthy();
    expect((screen.getByRole('button', { name: t.rsvp_accepted }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('marks a cancelled event and removes it from the calendar', async () => {
    const { calls } = card(ics('CANCEL'), { found: stored });
    expect(await screen.findByText(t.invitationCancelled)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.rsvp_accepted })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.invitationRemove }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: t.invitationRemove })).toBeNull();
    });
    expect(calls.removeObject).toHaveBeenCalledWith('ev1');
  });

  it('marks an updated invitation', async () => {
    card(ics('REQUEST', 'X-NEXUS-TEST:1').replace('SEQUENCE:0', 'SEQUENCE:2'), { found: stored });
    expect(await screen.findByText(t.invitationUpdated)).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
