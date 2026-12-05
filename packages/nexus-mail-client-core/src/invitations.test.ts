// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/invitations.test.ts
// Responsibility:   Implements invitations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { invitationFromIcs } from '@nexus-mail/domain';
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import type { AttachmentView } from './message-view.js';
import {
  answerInvitation,
  type FoundInvitation,
  invitationAttachment,
  proposeAnotherTime,
  readInvitation,
} from './invitations.js';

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

const part = (name: string, type: string): AttachmentView => ({ blobId: `b-${name}`, name, type, size: 10, cid: null });
const view = (attachments: AttachmentView[], inline: AttachmentView[] = []) => ({ attachments, inline });

describe('finding the invitation of a message', () => {
  it('prefers a calendar part to a file named like one, and looks at inline parts too', () => {
    const named = part('zaproszenie.ICS', 'application/octet-stream');
    const typed = part('x.bin', 'Text/Calendar');
    expect(invitationAttachment(view([named, typed]))).toBe(typed);
    expect(invitationAttachment(view([named]))).toBe(named);
    expect(invitationAttachment(view([], [typed]))).toBe(typed);
    expect(invitationAttachment(view([part('a.pdf', 'application/pdf')]))).toBeNull();
  });
});

describe('reading an invitation', () => {
  const planner = (stored: CalendarEvent | null | Error) => ({
    findByUid: vi.fn(() => (stored instanceof Error ? Promise.reject(stored) : Promise.resolve(stored))),
  });
  const download = (text: string) => vi.fn(() => Promise.resolve(new TextEncoder().encode(text)));

  it('returns nothing for a message without an invitation or with one that cannot be read', async () => {
    const none = await readInvitation(view([]), download(REQUEST), planner(null), ['jan@example.com'], 'Europe/Warsaw');
    expect(none).toBeNull();
    const broken = await readInvitation(view([part('a.ics', 'text/calendar')]), download('not a calendar'), planner(null), [], 'UTC');
    expect(broken).toBeNull();
  });

  it('finds the invitation and what the calendar already has about it', async () => {
    const found = await readInvitation(view([part('a.ics', 'text/calendar')]), download(REQUEST), planner(null), ['jan@example.com'], 'Europe/Warsaw');
    expect(found).toMatchObject({ stored: null, novelty: 'new', invitation: { uid: 'abc-1', organizerName: 'Anna Nowak' } });
    const stored = { sequence: 1, start: '2026-10-12T09:00:00', duration: 'PT1H30M' } as unknown as CalendarEvent;
    const known = await readInvitation(view([part('a.ics', 'text/calendar')]), download(REQUEST), planner(stored), ['jan@example.com'], 'Europe/Warsaw');
    expect(known).toMatchObject({ stored, novelty: 'known' });
  });

  it('treats a calendar that cannot be searched as one without the event', async () => {
    const found = await readInvitation(view([part('a.ics', 'text/calendar')]), download(REQUEST), planner(new Error('offline')), ['jan@example.com'], 'Europe/Warsaw');
    expect(found).toMatchObject({ stored: null, novelty: 'new' });
  });
});

/** A lookup that answers with the given values one after another (null is an answer too). */
const lookups = (answers: (CalendarEvent | null)[]) => {
  let call = 0;
  return vi.fn(() => Promise.resolve(answers[Math.min(call++, answers.length - 1)] ?? null));
};

describe('answering an invitation', () => {
  const invitation = invitationFromIcs(REQUEST, ['jan@example.com'], 'Europe/Warsaw')!;
  const found = (stored: CalendarEvent | null): FoundInvitation => ({ invitation, stored, novelty: stored ? 'known' : 'new' });
  const invited = {
    uid: 'abc-1',
    participants: { p1: { calendarAddress: 'MAILTO:Jan@Example.com' } },
  } as unknown as CalendarEvent;
  const planner = (over: Record<string, unknown> = {}) => ({
    findByUid: vi.fn(() => Promise.resolve(invited)),
    saveEvent: vi.fn(() => Promise.resolve()),
    respond: vi.fn(() => Promise.resolve()),
    snapshot: vi.fn(() => ({ calendars: [{ id: 'c1' }, { id: 'c2', isDefault: true }] })),
    ...over,
  });

  it('answers for the attendee whose address is the reader, case aside, and returns the stored event', async () => {
    const controller = planner();
    const result = await answerInvitation(controller as never, found(invited), 'tentative', 'Później', ['jan@example.com']);
    expect(controller.respond).toHaveBeenCalledWith(invited, 'p1', 'tentative', 'Później');
    expect(controller.saveEvent).not.toHaveBeenCalled();
    expect(result).toBe(invited);
  });

  it('adds an event the calendar does not have yet to the default calendar first', async () => {
    const controller = planner({ findByUid: lookups([null, invited]) });
    await answerInvitation(controller as never, found(null), 'accepted', '', ['jan@example.com']);
    expect(controller.saveEvent).toHaveBeenCalledWith(expect.objectContaining({ uid: 'abc-1', calendarIds: { c2: true } }));
    expect(controller.respond).toHaveBeenCalled();
  });

  it('falls back to the first calendar, and refuses when there is none', async () => {
    const first = planner({ findByUid: lookups([null, invited]), snapshot: () => ({ calendars: [{ id: 'c1' }] }) });
    await answerInvitation(first as never, found(null), 'declined', '', ['jan@example.com']);
    expect(first.saveEvent).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { c1: true } }));
    const empty = planner({ findByUid: vi.fn(() => Promise.resolve(null)), snapshot: () => ({ calendars: [] }) });
    await expect(answerInvitation(empty as never, found(null), 'accepted', '', ['jan@example.com'])).rejects.toThrow('no calendar');
  });

  it('refuses to answer for somebody who was not invited', async () => {
    await expect(answerInvitation(planner() as never, found(invited), 'accepted', '', ['ktos@example.com'])).rejects.toThrow('not invited');
    const lost = planner({ findByUid: vi.fn(() => Promise.resolve(null)) });
    await expect(answerInvitation(lost as never, found(invited), 'accepted', '', ['jan@example.com'])).resolves.toBeNull();
  });
});

describe('proposing another time', () => {
  const invitation = invitationFromIcs(REQUEST, ['jan@example.com'], 'Europe/Warsaw')!;
  const deps = () => {
    const api = {
      saveDraft: vi.fn((_draft: unknown) => Promise.resolve('draft-1')),
      submit: vi.fn((_submission: unknown) => Promise.resolve('sub-1')),
      cancelSubmission: vi.fn(() => Promise.resolve(true)),
      updateEmails: vi.fn(() => Promise.resolve({})),
      destroyEmails: vi.fn(() => Promise.resolve({})),
    };
    return { api, folders: { drafts: 'drafts', sent: 'sent' }, identity: { id: 'i1', name: 'Jan', email: 'jan@example.com' } };
  };

  it('mails the organizer a counter proposal at once, with the text next to the calendar part', async () => {
    const dependencies = deps();
    await proposeAnotherTime(dependencies as never, invitation, '2026-10-13T14:00', 'Europe/Warsaw', { subject: 'Inny termin', body: 'Czy wtorek?' }, 'Pasuje mi wtorek');
    const draft = dependencies.api.saveDraft.mock.calls[0]![0] as { to: unknown[]; subject: string; textBody: string; calendar: string };
    expect(draft.to).toEqual([{ name: 'Anna Nowak', email: 'anna@example.com' }]);
    expect(draft).toMatchObject({ subject: 'Inny termin', textBody: 'Czy wtorek?' });
    expect(draft.calendar).toContain('METHOD:COUNTER');
    expect(draft.calendar).toContain('20261013T140000');
    expect(dependencies.api.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        emailId: 'draft-1',
        identityId: 'i1',
        sendAt: { at: expect.any(Date), from: 'jan@example.com', recipients: ['anna@example.com'] },
      }),
    );
  });

  it('addresses an organizer without a name by the address alone, and keeps a proposal at least fifteen minutes long', async () => {
    const dependencies = deps();
    const unnamed = { ...invitation, organizerName: undefined, event: { ...invitation.event, duration: 'PT5M' } };
    await proposeAnotherTime(dependencies as never, unnamed as never, '2026-10-13T14:00', 'UTC', { subject: 'S', body: 'B' });
    const draft = dependencies.api.saveDraft.mock.calls[0]![0] as { to: unknown[]; calendar: string };
    expect(draft.to).toEqual([{ email: 'anna@example.com' }]);
    expect(draft.calendar.replace(/\r\n /g, '')).toMatch(/DTEND[^:]*:20261013T141500/);
  });

  it('proposes an hour when the event has no length', async () => {
    const dependencies = deps();
    const open = { ...invitation, event: { ...invitation.event, duration: undefined } };
    await proposeAnotherTime(dependencies as never, open as never, '2026-10-13T14:00', 'UTC', { subject: 'S', body: 'B' });
    const draft = dependencies.api.saveDraft.mock.calls[0]![0] as { calendar: string };
    expect(draft.calendar.replace(/\r\n /g, '')).toMatch(/DTEND[^:]*:20261013T150000/);
  });

  it('cannot propose to an invitation that names no organizer', async () => {
    await expect(
      proposeAnotherTime(deps() as never, { ...invitation, organizer: null } as never, '2026-10-13T14:00', 'UTC', { subject: 'S', body: 'B' }),
    ).rejects.toThrow('no organizer');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
