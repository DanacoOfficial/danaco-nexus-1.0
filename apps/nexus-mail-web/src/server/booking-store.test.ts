// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/booking-store.test.ts
// Responsibility:   Implements booking-store.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { BookingStore, bookingStore, useBookingStore } from './booking-store';
import { KEY, MemoryKv } from './test-support/owner-calendar';

const page = (slug: string) => ({
  slug,
  title: 'Rozmowa',
  description: '',
  durationMinutes: 30,
  bufferMinutes: 0,
  minNoticeMinutes: 60,
  maxDaysAhead: 30,
  timeZone: 'Europe/Warsaw',
  days: [1, 2, 3, 4, 5],
  startMinute: 540,
  endMinute: 1020,
  calendarId: null,
  location: '',
  enabled: true,
});

const record = (subject: string, slug: string) => ({
  subject,
  address: `${subject}@example.com`,
  name: subject,
  page: page(slug),
});

describe('booking pages in the store', () => {
  it('stores a page encrypted and reads it by address and by owner', async () => {
    const kv = new MemoryKv();
    const store = new BookingStore(kv, KEY);
    expect(await store.publish(record('jan', 'jan-30'))).toBe('ok');
    expect(await store.bySlug('jan-30')).toMatchObject({
      subject: 'jan',
      address: 'jan@example.com',
    });
    expect((await store.forOwner('jan'))?.page.slug).toBe('jan-30');
    expect(
      [...kv.data.values()].every((value) => !value.includes('jan@example.com') && !value.includes('jan-30')),
    ).toBe(true);
    expect(await store.bySlug('brak')).toBeNull();
    expect(await store.forOwner('nikt')).toBeNull();
  });

  it('refuses an address that belongs to somebody else and moves a page to a new address', async () => {
    const store = new BookingStore(new MemoryKv(), KEY);
    await store.publish(record('jan', 'jan-30'));
    expect(await store.publish(record('ola', 'jan-30'))).toBe('taken');
    expect(await store.publish(record('jan', 'jan-60'))).toBe('ok');
    expect(await store.bySlug('jan-30')).toBeNull();
    expect((await store.forOwner('jan'))?.page.slug).toBe('jan-60');
  });

  it('removes the page of its owner', async () => {
    const store = new BookingStore(new MemoryKv(), KEY);
    await store.publish(record('jan', 'jan-30'));
    await store.remove('jan');
    expect(await store.bySlug('jan-30')).toBeNull();
    await expect(store.remove('nikt')).resolves.toBeUndefined();
  });

  it('treats a record that cannot be decrypted or read as absent', async () => {
    const kv = new MemoryKv();
    const store = new BookingStore(kv, KEY);
    await store.publish(record('jan', 'jan-30'));
    const other = new BookingStore(kv, Buffer.alloc(32, 7));
    expect(await other.bySlug('jan-30')).toBeNull();
    expect(kv.data.has('nexus-web:booking:slug:jan-30')).toBe(false);
  });

  it('ignores a stored record that is not a valid page or lacks its owner', async () => {
    const kv = new MemoryKv();
    const store = new BookingStore(kv, KEY);
    const writer = store as unknown as { write: (key: string, value: string) => Promise<unknown> };
    await writer.write(
      'nexus-web:booking:slug:zly',
      JSON.stringify({ subject: 'x', address: 'a@b.pl', page: { slug: 'x' } }),
    );
    await writer.write('nexus-web:booking:slug:bez', JSON.stringify({ page: page('bez') }));
    await writer.write('nexus-web:booking:slug:json', 'nie json');
    expect(await store.bySlug('zly')).toBeNull();
    expect(await store.bySlug('bez')).toBeNull();
    expect(await store.bySlug('json')).toBeNull();
  });

  it('limits requests of one visitor per window', async () => {
    const clock = { now: 1_000_000 };
    const store = new BookingStore(new MemoryKv(), KEY, () => clock.now);
    expect(await store.allow('jan-30', 'a', 2, 60)).toBe(true);
    expect(await store.allow('jan-30', 'a', 2, 60)).toBe(true);
    expect(await store.allow('jan-30', 'a', 2, 60)).toBe(false);
    expect(await store.allow('jan-30', 'b', 2, 60)).toBe(true);
    clock.now += 61_000;
    expect(await store.allow('jan-30', 'a', 2, 60)).toBe(true);
  });

  it('can be replaced for tests', () => {
    const store = new BookingStore(new MemoryKv(), KEY);
    useBookingStore(store);
    expect(bookingStore()).toBe(store);
    useBookingStore(null);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
