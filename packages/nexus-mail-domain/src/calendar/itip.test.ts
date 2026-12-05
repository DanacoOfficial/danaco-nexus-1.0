// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/itip.test.ts
// Responsibility:   Implements itip.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { parseIcs } from './ics.js';
import { counterIcs, invitationFromIcs, invitationNovelty, proposalEnd, replyIcs } from './itip.js';

const lines = (...rows: string[]) => rows.join('\r\n');
const REQUEST = lines(
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'METHOD:REQUEST',
  'BEGIN:VEVENT',
  'UID:abc-1',
  'DTSTART;TZID=Europe/Warsaw:20261012T090000',
  'DTEND;TZID=Europe/Warsaw:20261012T103000',
  'SUMMARY:Planowanie',
  'SEQUENCE:1',
  'ORGANIZER;CN="Anna Nowak":mailto:anna@example.com',
  'ATTENDEE;CN=Jan;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:jan@example.com',
  'END:VEVENT',
  'END:VCALENDAR',
);

describe('invitations', () => {
  it('finds the reader among the attendees and the organizer', () => {
    const invitation = invitationFromIcs(REQUEST, ['JAN@example.com'], 'Europe/Warsaw');
    expect(invitation).toMatchObject({
      method: 'REQUEST',
      uid: 'abc-1',
      sequence: 1,
      organizer: 'mailto:anna@example.com',
      organizerName: 'Anna Nowak',
      me: { key: 'p1', address: 'mailto:jan@example.com', status: 'needs-action' },
    });
  });

  it('leaves out the reader who is not invited and documents without an event or UID', () => {
    expect(invitationFromIcs(REQUEST, ['ktos@example.com'])?.me).toBeNull();
    expect(invitationFromIcs('BEGIN:VCALENDAR\r\nEND:VCALENDAR', [])).toBeNull();
    expect(invitationFromIcs(REQUEST.replace('UID:abc-1\r\n', ''), [])).toBeNull();
    expect(invitationFromIcs(REQUEST.replace('METHOD:REQUEST', 'METHOD:BANANA'), [])).toBeNull();
    expect(invitationFromIcs(REQUEST.replace('METHOD:REQUEST\r\n', ''), [])?.method).toBe('PUBLISH');
  });

  it('tells new, changed and known invitations apart', () => {
    const invitation = invitationFromIcs(REQUEST, ['jan@example.com'], 'Europe/Warsaw');
    if (!invitation) throw new Error('invitation expected');
    const stored = { sequence: 1, start: '2026-10-12T09:00:00', duration: 'PT1H30M' };
    expect(invitationNovelty(null, invitation)).toBe('new');
    expect(invitationNovelty(stored, invitation)).toBe('known');
    expect(invitationNovelty({ ...stored, sequence: 0 }, invitation)).toBe('update');
    expect(invitationNovelty({ ...stored, start: '2026-10-12T08:00:00' }, invitation)).toBe('update');
    expect(invitationNovelty({ ...stored, status: 'cancelled' }, invitation)).toBe('update');
  });
});

describe('answers', () => {
  const invitation = invitationFromIcs(REQUEST, ['jan@example.com'], 'Europe/Warsaw');
  if (!invitation) throw new Error('invitation expected');
  const now = new Date('2026-10-01T08:00:00Z');

  it('writes a REPLY with only the reader as attendee and the comment', () => {
    const text = replyIcs(invitation, 'tentative', 'Dołączę później', now);
    expect(text).toContain('METHOD:REPLY');
    expect(text.replace(/\r\n /g, '')).toContain('PARTSTAT=TENTATIVE');
    expect(text).toContain('COMMENT:Dołączę później');
    expect(text).toContain('ORGANIZER:mailto:anna@example.com');
    expect(text).not.toContain('Anna Nowak');
    const back = invitationFromIcs(text, ['jan@example.com']);
    expect(back).toMatchObject({ method: 'REPLY', uid: 'abc-1', me: { status: 'tentative' } });
  });

  it('refuses to answer for a reader who is not invited', () => {
    const stranger = invitationFromIcs(REQUEST, ['ktos@example.com']);
    if (!stranger) throw new Error('invitation expected');
    expect(() => replyIcs(stranger, 'accepted')).toThrow(RangeError);
  });

  it('writes a COUNTER with the proposed time', () => {
    const proposal = { start: '2026-10-13T14:00:00', timeZone: 'Europe/Warsaw', minutes: 45 };
    const text = counterIcs(invitation, proposal, 'Pasuje mi wtorek', now);
    expect(text).toContain('METHOD:COUNTER');
    expect(text).toContain('DTSTART;TZID=Europe/Warsaw:20261013T140000');
    expect(text).toContain('DTEND;TZID=Europe/Warsaw:20261013T144500');
    expect(text).toContain('COMMENT:Pasuje mi wtorek');
    expect(parseIcs(text).objects[0]?.event.start).toBe('2026-10-13T14:00:00');
    expect(proposalEnd(proposal)).toBe('2026-10-13T14:45:00');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
