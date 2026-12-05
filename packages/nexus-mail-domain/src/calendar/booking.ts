// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/booking.ts
// Responsibility:   Implements booking.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { EventInput } from '@nexus-mail/jmap-client';
import { type Period, freeSlots, mergePeriods } from './availability.js';
import { addDaysLocal, formatDuration, isLocal } from './local.js';
import { instantToLocal, isValidTimeZone, zonedToInstant } from './zone.js';

/** What a person publishes on a booking page: when and for how long others may book them. */
export interface BookingPage {
  slug: string;
  title: string;
  description: string;
  durationMinutes: number;
  bufferMinutes: number;
  minNoticeMinutes: number;
  maxDaysAhead: number;
  timeZone: string;
  /** Days of the week, 0 for Sunday. */
  days: number[];
  startMinute: number;
  endMinute: number;
  /** Calendar that receives the bookings; the default one when null. */
  calendarId: string | null;
  location: string;
  enabled: boolean;
}

export const BOOKING_SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;
export const BOOKING_DURATIONS = [15, 30, 45, 60, 90] as const;

export const DEFAULT_BOOKING_PAGE: Omit<BookingPage, 'slug' | 'timeZone'> = {
  title: '',
  description: '',
  durationMinutes: 30,
  bufferMinutes: 0,
  minNoticeMinutes: 240,
  maxDaysAhead: 30,
  days: [1, 2, 3, 4, 5],
  startMinute: 540,
  endMinute: 1020,
  calendarId: null,
  location: '',
  enabled: true,
};

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const clampInteger = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

/** Reads a stored or submitted configuration; anything invalid is refused with null, out-of-range numbers are clamped. */
export function parseBookingPage(input: unknown): BookingPage | null {
  const data = record(input);
  const slug = data['slug'];
  const zone = data['timeZone'];
  if (typeof slug !== 'string' || !BOOKING_SLUG.test(slug)) return null;
  if (typeof zone !== 'string' || !isValidTimeZone(zone)) return null;
  const days = Array.isArray(data['days'])
    ? [
        ...new Set(
          (data['days'] as unknown[]).filter(
            (day): day is number => Number.isInteger(day) && (day as number) >= 0 && (day as number) <= 6,
          ),
        ),
      ].sort()
    : DEFAULT_BOOKING_PAGE.days;
  const startMinute = clampInteger(data['startMinute'], 0, 1_439, DEFAULT_BOOKING_PAGE.startMinute);
  const endMinute = clampInteger(data['endMinute'], 1, 1_440, DEFAULT_BOOKING_PAGE.endMinute);
  if (endMinute <= startMinute || days.length === 0) return null;
  return {
    slug,
    title: typeof data['title'] === 'string' ? data['title'].slice(0, 120) : '',
    description: typeof data['description'] === 'string' ? data['description'].slice(0, 1_000) : '',
    durationMinutes: clampInteger(data['durationMinutes'], 5, 480, DEFAULT_BOOKING_PAGE.durationMinutes),
    bufferMinutes: clampInteger(data['bufferMinutes'], 0, 120, 0),
    minNoticeMinutes: clampInteger(
      data['minNoticeMinutes'],
      0,
      43_200,
      DEFAULT_BOOKING_PAGE.minNoticeMinutes,
    ),
    maxDaysAhead: clampInteger(data['maxDaysAhead'], 1, 365, DEFAULT_BOOKING_PAGE.maxDaysAhead),
    timeZone: zone,
    days,
    startMinute,
    endMinute,
    calendarId: typeof data['calendarId'] === 'string' ? data['calendarId'] : null,
    location: typeof data['location'] === 'string' ? data['location'].slice(0, 200) : '',
    enabled: data['enabled'] !== false,
  };
}

/** Start instants a guest may pick on a day (a local date in the page's zone), given the owner's busy periods. */
export function bookingSlots(page: BookingPage, busy: readonly Period[], now: Date, date: string): number[] {
  if (!page.enabled || !isLocal(date)) return [];
  const horizon = now.getTime() + page.maxDaysAhead * 86_400_000;
  const from = zonedToInstant(`${date}T00:00:00`, page.timeZone);
  if (from.getTime() > horizon) return [];
  const to = zonedToInstant(addDaysLocal(`${date}T00:00:00`, 1), page.timeZone);
  const padding = page.bufferMinutes * 60_000;
  const padded = mergePeriods(
    busy.map((period) => ({ start: period.start - padding, end: period.end + padding })),
  );
  return freeSlots(padded, {
    from,
    to,
    minutes: page.durationMinutes,
    stepMinutes: Math.min(30, page.durationMinutes),
    hours: {
      days: page.days,
      startMinute: page.startMinute,
      endMinute: page.endMinute,
      timeZone: page.timeZone,
    },
    notBefore: new Date(now.getTime() + page.minNoticeMinutes * 60_000),
  }).filter((slot) => slot <= horizon);
}

export interface Guest {
  name: string;
  email: string;
  note: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validGuest(guest: Guest): boolean {
  return (
    guest.name.trim().length > 0 &&
    guest.name.length <= 200 &&
    EMAIL.test(guest.email) &&
    guest.note.length <= 2_000
  );
}

/** The event created in the owner's calendar for a booked slot; the guest is invited and the server sends the invitation. */
export function bookingEvent(
  page: BookingPage,
  slot: number,
  guest: Guest,
  owner: { address: string; name?: string },
  calendarId: string,
): EventInput {
  return {
    '@type': 'Event',
    calendarIds: { [calendarId]: true },
    title: page.title || guest.name,
    start: instantToLocal(slot, page.timeZone),
    timeZone: page.timeZone,
    duration: formatDuration(page.durationMinutes),
    ...(page.location ? { locations: { l1: { '@type': 'Location', name: page.location } } } : {}),
    ...(guest.note ? { description: guest.note } : {}),
    organizerCalendarAddress: `mailto:${owner.address}`,
    participants: {
      owner: {
        '@type': 'Participant',
        calendarAddress: `mailto:${owner.address}`,
        ...(owner.name ? { name: owner.name } : {}),
        roles: { owner: true, attendee: true },
        participationStatus: 'accepted',
      },
      guest: {
        '@type': 'Participant',
        calendarAddress: `mailto:${guest.email}`,
        name: guest.name.trim(),
        roles: { attendee: true },
        participationStatus: 'accepted',
        expectReply: false,
      },
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
