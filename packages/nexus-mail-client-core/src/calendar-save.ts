// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/calendar-save.ts
// Responsibility:   Implements calendar-save.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventInput, Participant } from '@nexus-mail/jmap-client';
import {
  addDaysLocal,
  addMinutesLocal,
  changesBetween,
  commonSlots,
  DEFAULT_WORK_HOURS,
  diffMinutes,
  instantToLocal,
  type Occurrence,
  type Period,
  zonedToInstant,
} from '@nexus-mail/domain';
import type { CalendarController, SeriesScope } from './collab/calendar-controller.js';

/** The event being edited: the stored event and, for a repeating one, the occurrence the person opened. */
export interface EditedEvent {
  event: CalendarEvent | null;
  occurrence: Pick<Occurrence, 'recurrenceId' | 'localStart' | 'event'> | null;
}

/**
 * Stores what the edit form says. A repeating event asks `scope` to say whether this occurrence, this and the
 * following ones, or the whole series change; the same way the webmail saves it.
 */
export async function saveCalendarEvent(
  controller: Pick<CalendarController, 'saveEvent' | 'editOccurrence'>,
  input: EventInput,
  scope: SeriesScope | null,
  current: EditedEvent,
  zone: string,
): Promise<void> {
  const { event, occurrence } = current;
  if (!event || !occurrence || scope === null || occurrence.recurrenceId === null) {
    await controller.saveEvent(input, event ?? undefined);
    return;
  }
  const own = changesBetween(occurrence.event, input);
  if (scope === 'all') {
    const shift = diffMinutes(input.start ?? occurrence.localStart, occurrence.localStart);
    const shifted = { ...input, start: addMinutesLocal(event.start ?? occurrence.localStart, shift) };
    await controller.editOccurrence(event, occurrence, changesBetween(event, shifted), 'all', zone);
    return;
  }
  if (scope === 'this') Reflect.deleteProperty(own, 'recurrenceRule');
  await controller.editOccurrence(event, occurrence, own, scope, zone);
}

export interface MeetingSearch {
  participants: Record<string, Participant>;
  /** First day searched (`YYYY-MM-DD`) in `zone`. */
  day: string;
  minutes: number;
  zone: string;
  /** The busy periods of the person signed in. */
  own: (from: Date, to: Date) => Period[];
  /** The busy periods of a person or room, or null when nothing is known about the address. */
  busyOf: (address: string, from: Date, to: Date) => Promise<Period[] | null>;
  days?: number;
  limit?: number;
}

/** Times within working hours at which the person and everybody invited are free, as local date-times in `zone`. */
export async function suggestMeetingTimes(
  search: MeetingSearch,
): Promise<{ slots: string[]; unknown: string[] }> {
  const from = zonedToInstant(`${search.day}T00:00:00`, search.zone);
  const to = zonedToInstant(addDaysLocal(`${search.day}T00:00:00`, search.days ?? 14), search.zone);
  const people = Object.entries(search.participants).filter(([key]) => key !== 'owner');
  const answers = await Promise.all(
    people.map(async ([, participant]) => {
      const address = participant.calendarAddress.replace(/^mailto:/i, '');
      return { name: participant.name ?? address, busy: await search.busyOf(address, from, to) };
    }),
  );
  const known = answers.flatMap((answer) => (answer.busy ? [answer.busy] : []));
  const slots = commonSlots(
    [search.own(from, to), ...known],
    { from, to, minutes: search.minutes, hours: { ...DEFAULT_WORK_HOURS, timeZone: search.zone } },
    search.limit ?? 10,
  ).map((slot) => instantToLocal(slot, search.zone));
  return { slots, unknown: answers.flatMap((answer) => (answer.busy ? [] : [answer.name])) };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
