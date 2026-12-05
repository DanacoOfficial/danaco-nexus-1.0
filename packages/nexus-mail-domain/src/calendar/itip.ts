// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/itip.ts
// Responsibility:   Implements itip.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, Participant, ParticipationStatus } from '@nexus-mail/jmap-client';
import { parseIcs, serializeIcs } from './ics.js';
import { addMinutesLocal, formatDuration } from './local.js';

export type ItipMethod =
  'REQUEST' | 'REPLY' | 'CANCEL' | 'COUNTER' | 'DECLINECOUNTER' | 'PUBLISH' | 'REFRESH' | 'ADD';

/** An invitation or scheduling message found in a mail attachment. */
export interface Invitation {
  method: ItipMethod;
  uid: string;
  sequence: number;
  event: Omit<CalendarEvent, 'id' | 'calendarIds'>;
  organizer: string | null;
  organizerName: string | null;
  /** The participant key and address of the reader among the attendees, when the reader is invited. */
  me: { key: string; address: string; status: ParticipationStatus } | null;
}

const METHODS: readonly ItipMethod[] = [
  'REQUEST',
  'REPLY',
  'CANCEL',
  'COUNTER',
  'DECLINECOUNTER',
  'PUBLISH',
  'REFRESH',
  'ADD',
];

const bare = (address: string) => address.replace(/^mailto:/i, '').toLowerCase();

/**
 * The first event of an `.ics` or `text/calendar` part, with the reader's place among the attendees.
 * Tasks and documents without events are not invitations.
 */
export function invitationFromIcs(
  text: string,
  myAddresses: readonly string[],
  fallbackZone = 'UTC',
): Invitation | null {
  const document = parseIcs(text, fallbackZone);
  const object = document.objects.find((entry) => entry.kind === 'event');
  const uid = object?.event.uid;
  if (!object || !uid) return null;
  const method = (document.method ?? 'PUBLISH') as ItipMethod;
  if (!METHODS.includes(method)) return null;
  const mine = new Set(myAddresses.map((address) => address.toLowerCase()));
  const participants = object.event.participants ?? {};
  const found = Object.entries(participants).find(([, participant]) =>
    mine.has(bare(participant.calendarAddress)),
  );
  const organizer = object.event.organizerCalendarAddress ?? null;
  const owner = Object.values(participants).find((participant) => participant.calendarAddress === organizer);
  return {
    method,
    uid,
    sequence: object.event.sequence ?? 0,
    event: object.event,
    organizer,
    organizerName: owner?.name ?? null,
    me: found
      ? {
          key: found[0],
          address: found[1].calendarAddress,
          status: found[1].participationStatus ?? 'needs-action',
        }
      : null,
  };
}

/** Whether the message brings something the stored event does not have yet. */
export function invitationNovelty(
  stored: Pick<CalendarEvent, 'sequence' | 'start' | 'duration' | 'status'> | null,
  invitation: Pick<Invitation, 'sequence' | 'event'>,
): 'new' | 'update' | 'known' {
  if (!stored) return 'new';
  if (invitation.sequence > (stored.sequence ?? 0)) return 'update';
  const changed =
    invitation.event.start !== stored.start ||
    invitation.event.duration !== stored.duration ||
    invitation.event.status !== stored.status;
  return changed ? 'update' : 'known';
}

export type ReplyStatus = 'accepted' | 'declined' | 'tentative';

function reduced(
  invitation: Invitation,
  status: ParticipationStatus,
  comment: string | undefined,
): CalendarEvent {
  const me = invitation.me;
  if (!me) throw new RangeError('The reader is not among the attendees');
  const own = invitation.event.participants?.[me.key];
  const participant: Participant = {
    '@type': 'Participant',
    calendarAddress: me.address,
    ...(own?.name ? { name: own.name } : {}),
    roles: { attendee: true },
    participationStatus: status,
    expectReply: false,
    ...(comment ? { participationComment: comment } : {}),
  };
  return {
    ...invitation.event,
    id: invitation.uid,
    calendarIds: {},
    uid: invitation.uid,
    participants: { me: participant },
    ...(invitation.organizer ? { organizerCalendarAddress: invitation.organizer } : {}),
  };
}

/** The iCalendar answer an attendee sends the organizer (RFC 5546 REPLY). */
export function replyIcs(
  invitation: Invitation,
  status: ReplyStatus,
  comment?: string,
  now = new Date(),
): string {
  return serializeIcs([reduced(invitation, status, comment)], { method: 'REPLY', now });
}

export interface Proposal {
  start: string;
  timeZone: string;
  minutes: number;
}

/** The iCalendar proposal of another time an attendee sends the organizer (RFC 5546 COUNTER). */
export function counterIcs(
  invitation: Invitation,
  proposal: Proposal,
  comment?: string,
  now = new Date(),
): string {
  const base = reduced(invitation, 'tentative', comment);
  return serializeIcs(
    [
      {
        ...base,
        start: proposal.start,
        timeZone: proposal.timeZone,
        duration: formatDuration(proposal.minutes),
        showWithoutTime: false,
      },
    ],
    { method: 'COUNTER', now },
  );
}

/** Where a proposed time ends, for showing it next to its start. */
export function proposalEnd(proposal: Proposal): string {
  return addMinutesLocal(proposal.start, proposal.minutes);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
