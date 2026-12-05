// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/booking-store.ts
// Responsibility:   Implements booking-store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type BookingPage, parseBookingPage } from '@nexus-mail/domain';
import { type KeyValue, open, seal } from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { webConfig } from './config';

/** A published booking page and the person whose calendar answers for it (by their consent in the control plane, ADR-0076). */
export interface StoredBooking {
  subject: string;
  address: string;
  name: string;
  page: BookingPage;
}

const RECORD_DAYS = 90;
const PREFIX = 'nexus-web:booking';

/**
 * Booking pages kept in Valkey, encrypted with the session key. The record names the owner and the address of their
 * mailbox, never a session: a visitor without an account sees the owner's free times through the consent the
 * owner gave in the control plane (ADR-0076).
 */
export class BookingStore {
  constructor(
    private readonly kv: KeyValue,
    private readonly key: Buffer,
    private readonly now: () => number = () => Date.now(),
  ) {}

  private slugKey(slug: string): string {
    return `${PREFIX}:slug:${slug}`;
  }

  private ownerKey(subject: string): string {
    return `${PREFIX}:owner:${subject}`;
  }

  private async read(storageKey: string): Promise<string | null> {
    const sealed = await this.kv.get(storageKey);
    if (!sealed) return null;
    try {
      return open(this.key, sealed, storageKey);
    } catch {
      await this.kv.del(storageKey);
      return null;
    }
  }

  private write(storageKey: string, value: string): Promise<unknown> {
    return this.kv.set(storageKey, seal(this.key, value, storageKey), 'EX', RECORD_DAYS * 86_400);
  }

  async bySlug(slug: string): Promise<StoredBooking | null> {
    const text = await this.read(this.slugKey(slug));
    if (!text) return null;
    try {
      const data = JSON.parse(text) as Partial<StoredBooking>;
      const page = parseBookingPage(data.page);
      if (!page || !data.subject || !data.address) return null;
      return {
        subject: data.subject,
        address: data.address,
        name: data.name ?? '',
        page,
      };
    } catch {
      return null;
    }
  }

  async forOwner(subject: string): Promise<StoredBooking | null> {
    const slug = await this.read(this.ownerKey(subject));
    return slug ? this.bySlug(slug) : null;
  }

  /** Stores the page of its owner; a slug that belongs to somebody else is refused. */
  async publish(record: StoredBooking): Promise<'ok' | 'taken'> {
    const existing = await this.bySlug(record.page.slug);
    if (existing && existing.subject !== record.subject) return 'taken';
    const previous = await this.forOwner(record.subject);
    if (previous && previous.page.slug !== record.page.slug)
      await this.kv.del(this.slugKey(previous.page.slug));
    await this.write(this.slugKey(record.page.slug), JSON.stringify(record));
    await this.write(this.ownerKey(record.subject), record.page.slug);
    return 'ok';
  }

  async remove(subject: string): Promise<void> {
    const previous = await this.forOwner(subject);
    if (previous) await this.kv.del(this.slugKey(previous.page.slug));
    await this.kv.del(this.ownerKey(subject));
  }

  /** Counts a request of one visitor; false once the limit of the window is spent. */
  async allow(slug: string, visitor: string, limit: number, windowSeconds: number): Promise<boolean> {
    const storageKey = `${PREFIX}:rate:${slug}:${visitor}`;
    const bucket = Math.floor(this.now() / 1000 / windowSeconds);
    const stored = await this.kv.get(storageKey);
    const [seen, count] = (stored ?? '').split(':').map(Number);
    const used = seen === bucket ? (count ?? 0) : 0;
    if (used >= limit) return false;
    await this.kv.set(storageKey, `${String(bucket)}:${String(used + 1)}`, 'EX', windowSeconds);
    return true;
  }
}

let current: BookingStore | null = null;

export function bookingStore(): BookingStore {
  if (current) return current;
  const config = webConfig();
  const kv: KeyValue = new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3 });
  current = new BookingStore(kv, Buffer.from(config.SESSION_KEY, 'base64'));
  return current;
}

/** Replaces the store (tests and the E2E harness). */
export function useBookingStore(replacement: BookingStore | null): void {
  current = replacement;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
