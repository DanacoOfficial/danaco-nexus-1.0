// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/test-support/owner-calendar.ts
// Responsibility:   Implements owner-calendar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { type KeyValue, SessionExpiredError } from '@nexus-mail/bff';
import { BookingStore } from '../booking-store';
import { type BookingContext, BookingGrantError, type BookingGrants } from '../booking';

export class MemoryKv implements KeyValue {
  readonly data = new Map<string, string>();
  get(key: string) {
    return Promise.resolve(this.data.get(key) ?? null);
  }
  set(key: string, value: string) {
    this.data.set(key, value);
    return Promise.resolve('OK');
  }
  del(key: string) {
    this.data.delete(key);
    return Promise.resolve(1);
  }
}

export interface OwnerCalls {
  saved: Record<string, unknown>[];
  availabilityFor: string[];
}

/** A mail server of the booking page's owner: free/busy answers, a default calendar and an event store. */
export function ownerServer(busy: { utcStart: string; utcEnd: string; busyStatus: string }[] = [], known = true) {
  const calls: OwnerCalls = { saved: [], availabilityFor: [] };
  const fetchImpl = ((input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = input instanceof Request ? input.url : input.toString();
    if (url.endsWith('/.well-known/jmap'))
      return Promise.resolve(
        Response.json({
          capabilities: { 'urn:ietf:params:jmap:core': {} },
          accounts: {},
          primaryAccounts: {
            'urn:ietf:params:jmap:principals': 'a1',
            'urn:ietf:params:jmap:calendars': 'a1',
            'urn:ietf:params:jmap:mail': 'a1',
          },
          username: 'jan@example.com',
          apiUrl: 'https://internal.example/jmap/',
          downloadUrl: '',
          uploadUrl: '',
          eventSourceUrl: '',
          state: 's1',
        }),
      );
    const body = JSON.parse(init.body as string) as { methodCalls: [string, Record<string, unknown>, string][] };
    return Promise.resolve(
      Response.json({
        sessionState: 's1',
        methodResponses: body.methodCalls.map(([name, args, id]) => {
          if (name === 'Principal/query') return [name, { ids: known ? ['p1'] : [] }, id];
          if (name === 'Principal/get') return [name, { list: known ? [{ id: 'p1', name: 'Jan', email: 'jan@example.com', type: 'individual' }] : [] }, id];
          if (name === 'Principal/getAvailability') {
            calls.availabilityFor.push(String(args['id']));
            return [name, { list: busy }, id];
          }
          if (name === 'Calendar/get') return [name, { list: [{ id: 'c1', name: 'Osobisty', isDefault: true, isSubscribed: true, sortOrder: 0 }] }, id];
          if (name === 'CalendarEvent/set') {
            calls.saved.push(args);
            return [name, { created: { event: { id: 'e1' } } }, id];
          }
          return ['error', { type: 'unknownMethod' }, id];
        }),
      }),
    );
  }) as typeof fetch;
  return { fetchImpl, calls };
}

export const KEY = randomBytes(32);

/** Everything a booking handler needs, with a session that is alive until `ended` is set. */
export function bookingFixture(options: { busy?: { utcStart: string; utcEnd: string; busyStatus: string }[]; known?: boolean } = {}) {
  const kv = new MemoryKv();
  const clock = { now: Date.parse('2026-10-11T10:00:00Z') };
  const store = new BookingStore(kv, KEY, () => clock.now);
  const server = ownerServer(options.busy, options.known);
  // `ended`: the session of the owner is over; `withdrawn`: the owner took the consent of the booking page back.
  const state = { ended: false, withdrawn: false };
  const sessions = {
    get: (id: string | undefined) =>
      Promise.resolve(id && !state.ended ? { subject: 'sub-1', email: 'jan@example.com', name: 'Jan Kowalski' } : null),
    accessToken: () => {
      if (state.ended) return Promise.reject(new SessionExpiredError());
      return Promise.resolve('home-token');
    },
  };
  const grantCalls = { granted: 0, revoked: 0, tokensFor: [] as string[] };
  const grants: BookingGrants = {
    grant: () => {
      grantCalls.granted += 1;
      return Promise.resolve({ address: 'jan@example.com' });
    },
    revoke: () => {
      grantCalls.revoked += 1;
      return Promise.resolve();
    },
    mailToken: (subject) => {
      grantCalls.tokensFor.push(subject);
      return state.withdrawn ? Promise.reject(new BookingGrantError()) : Promise.resolve('tok');
    },
  };
  return {
    kv,
    store,
    server,
    state,
    clock,
    grantCalls,
    context: (overrides: Partial<BookingContext> = {}): BookingContext => ({
      store,
      sessions: sessions as never,
      oidc: {} as never,
      grants,
      jmapUrl: 'https://internal.example',
      publicOrigin: 'https://mail.example.com',
      sessionId: 'session-1',
      visitor: '203.0.113.7',
      fetch: server.fetchImpl,
      now: () => new Date(clock.now),
      ...overrides,
    }),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
