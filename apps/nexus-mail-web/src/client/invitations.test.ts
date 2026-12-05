// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/invitations.test.ts
// Responsibility:   Implements invitations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Invitation, invitationFromIcs } from '@nexus-mail/domain';
import type { EmailBodyPart } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { calendarPart, downloadPath, readCalendarPart, sendCounterProposal } from './invitations';

const part = (extra: Partial<EmailBodyPart>): EmailBodyPart => ({
  partId: null,
  blobId: null,
  size: 10,
  name: null,
  type: 'text/plain',
  charset: null,
  disposition: null,
  cid: null,
  ...extra,
});

const ICS = [
  'BEGIN:VCALENDAR',
  'METHOD:REQUEST',
  'BEGIN:VEVENT',
  'UID:abc-1',
  'DTSTART:20261012T090000Z',
  'DTEND:20261012T100000Z',
  'SUMMARY:Planowanie',
  'ORGANIZER;CN="Anna Nowak":mailto:anna@example.com',
  'ATTENDEE;CN=Jan:mailto:jan@example.com',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

describe('finding the invitation in a message', () => {
  it('prefers a calendar part and falls back to a .ics file', () => {
    const calendar = part({ type: 'text/calendar', partId: '2' });
    const file = part({ type: 'application/octet-stream', name: 'zaproszenie.ICS', blobId: 'b1' });
    expect(calendarPart({ attachments: [file], textBody: [part({}), calendar], htmlBody: [] })).toBe(
      calendar,
    );
    expect(calendarPart({ attachments: [file], textBody: [], htmlBody: [] })).toBe(file);
    expect(calendarPart({ attachments: [], textBody: [part({})], htmlBody: [] })).toBeNull();
  });

  it('reads the text from the body values, else downloads the blob, else fails', async () => {
    const inline = part({ type: 'text/calendar', partId: '2' });
    expect(
      await readCalendarPart(
        { bodyValues: { '2': { value: 'TEKST', isEncodingProblem: false, isTruncated: false } } },
        inline,
        'a1',
      ),
    ).toBe('TEKST');
    const blob = part({ type: 'text/calendar', blobId: 'b/1', name: 'in vite.ics' });
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('Z SIECI')));
    expect(await readCalendarPart({ bodyValues: {} }, blob, 'a1', fetchImpl as never)).toBe('Z SIECI');
    expect(fetchImpl).toHaveBeenCalledWith(downloadPath('a1', 'b/1', 'in vite.ics'));
    expect(downloadPath('a1', 'b/1', 'in vite.ics')).toBe(
      '/bff/jmap/download/a1/b%2F1/in%20vite.ics?accept=text%2Fcalendar',
    );
    await expect(readCalendarPart({ bodyValues: {} }, part({ type: 'text/calendar' }), 'a1')).rejects.toThrow(
      'no content',
    );
    const failing = vi.fn(() => Promise.resolve(new Response('nie', { status: 404 })));
    await expect(readCalendarPart({ bodyValues: {} }, blob, 'a1', failing as never)).rejects.toThrow('404');
  });
});

describe('proposal of another time', () => {
  const invitation = invitationFromIcs(ICS, ['jan@example.com']) as Invitation;

  function deps() {
    const api = {
      saveDraft: vi.fn(() => Promise.resolve('d1')),
      submit: vi.fn(() => Promise.resolve('s1')),
      cancelSubmission: vi.fn(),
      updateEmails: vi.fn(),
      destroyEmails: vi.fn(),
    };
    return {
      api,
      folders: { drafts: 'dr', sent: 'se' },
      identity: { id: 'i1', name: 'Jan', email: 'jan@example.com' },
    };
  }

  it('mails the organizer a draft carrying the iCalendar COUNTER', async () => {
    const d = deps();
    await sendCounterProposal(
      d as never,
      invitation,
      { start: '2026-10-13T14:00:00', timeZone: 'Europe/Warsaw', minutes: 60 },
      { subject: 'Propozycja', body: 'Treść' },
      'Pasuje wtorek',
      new Date('2026-10-01T08:00:00Z'),
    );
    const draft = d.api.saveDraft.mock.calls[0] as unknown as [
      {
        to: { name?: string; email: string }[];
        subject: string;
        calendar: string;
        identity: { email: string };
      },
      string,
    ];
    expect(draft[0].to).toEqual([{ name: 'Anna Nowak', email: 'anna@example.com' }]);
    expect(draft[0].subject).toBe('Propozycja');
    expect(draft[0].calendar).toContain('METHOD:COUNTER');
    expect(draft[0].calendar).toContain('DTSTART;TZID=Europe/Warsaw:20261013T140000');
    expect(draft[0].calendar).toContain('COMMENT:Pasuje wtorek');
    expect(d.api.submit).toHaveBeenCalledOnce();
  });

  it('needs an organizer to send to', async () => {
    const stripped = { ...invitation, organizer: null };
    await expect(
      sendCounterProposal(
        deps() as never,
        stripped,
        { start: '2026-10-13T14:00:00', timeZone: 'UTC', minutes: 30 },
        { subject: 's', body: 'b' },
      ),
    ).rejects.toThrow('no organizer');
  });

  it('sends without the organizer name when the invitation has none', async () => {
    const d = deps();
    const nameless = { ...invitation, organizerName: null };
    await sendCounterProposal(
      d as never,
      nameless,
      { start: '2026-10-13T14:00:00', timeZone: 'UTC', minutes: 30 },
      { subject: 's', body: 'b' },
    );
    const draft = d.api.saveDraft.mock.calls[0] as unknown as [{ to: { email: string }[] }, string];
    expect(draft[0].to).toEqual([{ email: 'anna@example.com' }]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
