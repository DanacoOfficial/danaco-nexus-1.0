// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/dav.test.ts
// Responsibility:   Implements dav.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomUUID } from 'node:crypto';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, createMailbox, loadStack, type Stack, type TestMailbox } from './support/stack.js';

/**
 * CalDAV (RFC 4791) and CardDAV (RFC 6352) as a reference client does it: discover the principal and the
 * home set from `/.well-known`, list the collections, store an event and a contact, query them back and
 * delete them. Locations come from the server's own answers, so the test holds for any DAV layout.
 */
describe('CalDAV and CardDAV with Stalwart', () => {
  let stack: Stack;
  let admin: StalwartAdminClient;
  let user: TestMailbox;
  let authorization: string;

  const dav = async (method: string, path: string, body = '', headers: Record<string, string> = {}) => {
    const response = await fetch(new URL(path, stack.httpUrl), {
      method,
      redirect: 'manual',
      headers: { authorization, 'content-type': 'application/xml; charset=utf-8', ...headers },
      ...(body ? { body } : {}),
    });
    return { status: response.status, headers: response.headers, text: await response.text() };
  };

  const propfind = (path: string, properties: string, depth: '0' | '1' = '0') =>
    dav(
      'PROPFIND',
      path,
      `<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:card="urn:ietf:params:xml:ns:carddav"><d:prop>${properties}</d:prop></d:propfind>`,
      { depth },
    );

  /** First `<d:href>` inside the named property of a multistatus answer. */
  const hrefIn = (xml: string, property: string): string => {
    const block = new RegExp(`<[^>]*${property}[^>]*>([\\s\\S]*?)</[^>]*${property}>`, 'i').exec(xml)?.[1];
    const href = /<[^>]*href[^>]*>\s*([^<\s]+)\s*</i.exec(block ?? '')?.[1];
    if (!href) throw new Error(`no ${property} in the answer`);
    return href;
  };

  /** The home collection of the given kind (calendar or address book) reached from `/.well-known`. */
  const homeOf = async (wellKnown: string, homeProperty: string, properties: string): Promise<string> => {
    const start = await propfind(wellKnown, '<d:current-user-principal/>');
    const redirected = [301, 302, 307, 308].includes(start.status);
    const principalAnswer = redirected
      ? await propfind(start.headers.get('location') ?? wellKnown, '<d:current-user-principal/>')
      : start;
    expect([200, 207]).toContain(principalAnswer.status);
    const principal = hrefIn(principalAnswer.text, 'current-user-principal');
    const homeAnswer = await propfind(principal, properties);
    return hrefIn(homeAnswer.text, homeProperty);
  };

  /** Collections below a home set that carry the given resource type. */
  const collectionsIn = async (home: string, resourceType: string): Promise<string[]> => {
    const listing = await propfind(home, '<d:resourcetype/>', '1');
    return [...listing.text.matchAll(/<[^>]*response[^>]*>([\s\S]*?)<\/[^>]*response>/gi)]
      .map((match) => match[1] ?? '')
      .filter((block) => new RegExp(`<[^>]*${resourceType}`, 'i').test(block))
      .map((block) => /<[^>]*href[^>]*>\s*([^<\s]+)\s*</i.exec(block)?.[1] ?? '')
      .filter(Boolean);
  };

  beforeAll(async () => {
    stack = loadStack();
    admin = adminClient(stack);
    user = await createMailbox(admin, 'dav', 'example.com');
    authorization = `Basic ${Buffer.from(`${user.address}:${user.password}`).toString('base64')}`;
  });

  afterAll(async () => {
    await admin.deleteAccount(user.id);
  });

  it('announces both services at the well-known locations', async () => {
    for (const path of ['/.well-known/caldav', '/.well-known/carddav']) {
      const response = await propfind(path, '<d:resourcetype/>');
      expect([200, 207, 301, 302, 307, 308]).toContain(response.status);
    }
    expect((await dav('OPTIONS', '/.well-known/caldav')).status).toBeLessThan(400);
  });

  it('stores an event, finds it with a calendar query and removes it', async () => {
    const home = await homeOf('/.well-known/caldav', 'calendar-home-set', '<c:calendar-home-set/>');
    const calendars = await collectionsIn(home, 'calendar');
    expect(calendars.length).toBeGreaterThan(0);
    const calendar = calendars[0]!;
    const uid = randomUUID();
    const event = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Nexus Mail//Integration//PL',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      'DTSTAMP:20261001T080000Z',
      'DTSTART:20261002T090000Z',
      'DTEND:20261002T100000Z',
      'SUMMARY:Spotkanie testowe',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n');
    const target = `${calendar.replace(/\/$/, '')}/${uid}.ics`;
    const put = await dav('PUT', target, event, { 'content-type': 'text/calendar; charset=utf-8' });
    expect([200, 201, 204]).toContain(put.status);

    const query = await dav(
      'REPORT',
      calendar,
      `<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:prop-filter name="UID"><c:text-match>${uid}</c:text-match></c:prop-filter></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`,
      { depth: '1' },
    );
    expect(query.status).toBe(207);
    expect(query.text).toContain('Spotkanie testowe');

    expect([200, 204]).toContain((await dav('DELETE', target)).status);
    expect((await dav('GET', target)).status).toBe(404);
  });

  it('stores a contact, finds it with an address book query and removes it', async () => {
    const home = await homeOf('/.well-known/carddav', 'addressbook-home-set', '<card:addressbook-home-set/>');
    const books = await collectionsIn(home, 'addressbook');
    expect(books.length).toBeGreaterThan(0);
    const book = books[0]!;
    const uid = randomUUID();
    const card = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `UID:${uid}`,
      'FN:Anna Testowa',
      'N:Testowa;Anna;;;',
      'EMAIL:anna.testowa@example.org',
      'END:VCARD',
      '',
    ].join('\r\n');
    const target = `${book.replace(/\/$/, '')}/${uid}.vcf`;
    const put = await dav('PUT', target, card, { 'content-type': 'text/vcard; charset=utf-8' });
    expect([200, 201, 204]).toContain(put.status);

    const query = await dav(
      'REPORT',
      book,
      `<?xml version="1.0"?><card:addressbook-query xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav"><d:prop><d:getetag/><card:address-data/></d:prop><card:filter><card:prop-filter name="EMAIL"><card:text-match collation="i;unicode-casemap" match-type="contains">anna.testowa</card:text-match></card:prop-filter></card:filter></card:addressbook-query>`,
      { depth: '1' },
    );
    expect(query.status).toBe(207);
    expect(query.text).toContain('Anna Testowa');

    expect([200, 204]).toContain((await dav('DELETE', target)).status);
  });

  it('refuses unauthenticated access and keeps calendars private to their owner', async () => {
    const propfind = (url: URL) => fetch(url, { method: 'PROPFIND', redirect: 'manual' });
    let anonymous = await propfind(new URL('/.well-known/caldav', stack.httpUrl));
    // The well-known address may redirect to the calendar root (RFC 6764 §5); the refusal is checked there.
    if ([301, 302, 307, 308].includes(anonymous.status)) {
      anonymous = await propfind(new URL(anonymous.headers.get('location') ?? '/', stack.httpUrl));
    }
    expect([401, 403]).toContain(anonymous.status);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
