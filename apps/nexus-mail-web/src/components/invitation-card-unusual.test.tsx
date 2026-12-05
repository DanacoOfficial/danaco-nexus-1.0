// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/invitation-card-unusual.test.tsx
// Responsibility:   Implements invitation-card-unusual.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { CalendarController } from '@nexus-mail/client-core';
import type { Email } from '@nexus-mail/jmap-client';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { InvitationCard } from './invitation-card';

const t = messages('pl');

const calendar = (...rows: string[]) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Test//PL',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    'UID:u-1',
    'SEQUENCE:0',
    'DTSTAMP:20261001T080000Z',
    'DTSTART;TZID=Europe/Warsaw:20261105T100000',
    'DTEND;TZID=Europe/Warsaw:20261105T110000',
    ...rows,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

const message = (text: string | null, part: Record<string, unknown> = {}): Email =>
  ({
    id: 'e1',
    attachments: [],
    textBody: [{ partId: '2', blobId: 'b2', type: 'text/calendar', name: 'invite.ics', size: 10, ...part }],
    htmlBody: [],
    bodyValues: text ? { '2': { value: text } } : {},
  }) as unknown as Email;

const planner = () =>
  ({
    findByUid: vi.fn(() => Promise.resolve(null)),
    snapshot: () => ({ calendars: [{ id: 'c1', isDefault: true }] }),
  }) as unknown as CalendarController;

function show(email: Email, zone = 'Europe/Warsaw') {
  render(
    <InvitationCard
      t={t}
      locale="pl-PL"
      zone={zone}
      message={email}
      accountId="a1"
      addresses={['jan@example.com']}
      planner={planner()}
      online
      onPropose={vi.fn()}
      onOpenEvent={vi.fn()}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('invitation card in unusual messages', () => {
  it('shows nothing for a calendar part that holds no event', async () => {
    show(message('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR'));
    await Promise.resolve();
    await Promise.resolve();
    expect(screen.queryByLabelText(t.invitation)).toBeNull();
  });

  it('shows nothing when the part cannot be downloaded', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('', { status: 500 })));
    vi.stubGlobal('fetch', fetchMock);
    show(message(null));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(screen.queryByLabelText(t.invitation)).toBeNull();
  });

  it('downloads a part the server did not send inline', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(calendar('SUMMARY:Pobrane', 'ATTENDEE;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:jan@example.com'), { status: 200 })),
    );
    vi.stubGlobal('fetch', fetchMock);
    show(message(null));
    expect(await screen.findByRole('heading', { name: 'Pobrane' })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/bff/jmap/download/a1/b2/invite.ics'));
  });

  it('shows an event without a title, an organizer or a place, and without answers for a person who is not invited', async () => {
    show(message(calendar('SUMMARY:')));
    expect(await screen.findByRole('heading', { name: t.noSubject })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.rsvp_accepted })).toBeNull();
    expect(screen.queryByText(new RegExp(t.invitationFrom.replace('{name}', '.*')))).toBeNull();
  });

  it('shows an event without a time zone as it is', async () => {
    const floating = calendar('SUMMARY:Lokalne').replace('DTSTART;TZID=Europe/Warsaw:20261105T100000', 'DTSTART:20261105T100000');
    show(message(floating));
    expect(await screen.findByRole('heading', { name: 'Lokalne' })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
