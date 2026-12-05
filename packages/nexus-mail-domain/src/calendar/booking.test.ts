// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/booking.test.ts
// Responsibility:   Implements booking.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { bookingEvent, bookingSlots, parseBookingPage, validGuest } from './booking.js';
import { instantToLocal } from './zone.js';

const WARSAW = 'Europe/Warsaw';
const base = {
  slug: 'jan-30',
  timeZone: WARSAW,
  title: 'Rozmowa',
  durationMinutes: 30,
  bufferMinutes: 15,
  minNoticeMinutes: 60,
};
const now = new Date('2026-10-11T10:00:00Z');
const times = (slots: number[]) => slots.map((slot) => instantToLocal(slot, WARSAW).slice(11, 16));

describe('booking page settings', () => {
  it('reads a valid page and fills in the defaults', () => {
    const page = parseBookingPage(base);
    expect(page).toMatchObject({
      slug: 'jan-30',
      durationMinutes: 30,
      days: [1, 2, 3, 4, 5],
      startMinute: 540,
      endMinute: 1020,
      enabled: true,
    });
  });

  it('refuses a bad address, zone or hours', () => {
    expect(parseBookingPage({ ...base, slug: 'Jan!' })).toBeNull();
    expect(parseBookingPage({ ...base, slug: 'ab' })).toBeNull();
    expect(parseBookingPage({ ...base, timeZone: 'Mars/Olympus' })).toBeNull();
    expect(parseBookingPage({ ...base, startMinute: 600, endMinute: 600 })).toBeNull();
    expect(parseBookingPage({ ...base, days: [] })).toBeNull();
    expect(parseBookingPage(null)).toBeNull();
    expect(parseBookingPage('tekst')).toBeNull();
  });

  it('clamps numbers and trims text', () => {
    const page = parseBookingPage({
      ...base,
      durationMinutes: 9_999,
      bufferMinutes: -5,
      maxDaysAhead: 0,
      title: 'x'.repeat(500),
      days: [1, 1, 9, 'x', 3],
      enabled: false,
    });
    expect(page).toMatchObject({
      durationMinutes: 480,
      bufferMinutes: 0,
      maxDaysAhead: 1,
      days: [1, 3],
      enabled: false,
    });
    expect(page?.title).toHaveLength(120);
  });
});

describe('booking slots', () => {
  const page = parseBookingPage(base);
  if (!page) throw new Error('page expected');
  const busy = [{ start: Date.parse('2026-10-12T08:00:00Z'), end: Date.parse('2026-10-12T09:00:00Z') }];

  it('offers working time minus busy periods and their buffer', () => {
    expect(times(bookingSlots(page, busy, now, '2026-10-12'))).toEqual([
      '09:00',
      '11:30',
      '12:00',
      '12:30',
      '13:00',
      '13:30',
      '14:00',
      '14:30',
      '15:00',
      '15:30',
      '16:00',
      '16:30',
    ]);
  });

  it('offers nothing on days off, after the horizon, for a switched-off page or a bad date', () => {
    expect(bookingSlots(page, [], now, '2026-10-17')).toEqual([]);
    expect(bookingSlots(page, [], now, '2026-12-30')).toEqual([]);
    expect(bookingSlots({ ...page, enabled: false }, [], now, '2026-10-12')).toEqual([]);
    expect(bookingSlots(page, [], now, 'jutro')).toEqual([]);
  });

  it('keeps the notice period', () => {
    const early = bookingSlots(page, [], new Date('2026-10-12T06:30:00Z'), '2026-10-12');
    expect(times(early)[0]).toBe('09:30');
  });
});

describe('booking', () => {
  const page = parseBookingPage({ ...base, location: 'Biuro' });
  if (!page) throw new Error('page expected');

  it('creates an event that invites the guest', () => {
    const slot = Date.parse('2026-10-12T07:00:00Z');
    const event = bookingEvent(
      page,
      slot,
      { name: ' Ola ', email: 'ola@example.com', note: 'Pytanie' },
      { address: 'jan@example.com', name: 'Jan' },
      'c1',
    );
    expect(event).toMatchObject({
      title: 'Rozmowa',
      start: '2026-10-12T09:00:00',
      timeZone: WARSAW,
      duration: 'PT30M',
      description: 'Pytanie',
      locations: { l1: { name: 'Biuro' } },
      calendarIds: { c1: true },
      organizerCalendarAddress: 'mailto:jan@example.com',
    });
    expect(event.participants?.['guest']).toMatchObject({
      name: 'Ola',
      calendarAddress: 'mailto:ola@example.com',
    });
    expect(event.participants?.['owner']).toMatchObject({ name: 'Jan' });
  });

  it('names the event after the guest when the page has no title', () => {
    const untitled = parseBookingPage(base);
    if (!untitled) throw new Error('page expected');
    const event = bookingEvent(
      { ...untitled, title: '' },
      0,
      { name: 'Ola', email: 'ola@example.com', note: '' },
      { address: 'jan@example.com' },
      'c1',
    );
    expect(event.title).toBe('Ola');
    expect(event).not.toHaveProperty('description');
    expect(event).not.toHaveProperty('locations');
  });

  it('checks the guest', () => {
    expect(validGuest({ name: 'Ola', email: 'ola@example.com', note: '' })).toBe(true);
    expect(validGuest({ name: ' ', email: 'ola@example.com', note: '' })).toBe(false);
    expect(validGuest({ name: 'Ola', email: 'ola', note: '' })).toBe(false);
    expect(validGuest({ name: 'Ola', email: 'ola@example.com', note: 'x'.repeat(3_000) })).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
