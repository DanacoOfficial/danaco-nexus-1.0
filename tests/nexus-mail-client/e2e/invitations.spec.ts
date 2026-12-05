// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/invitations.spec.ts
// Responsibility:   Implements invitations.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test, type Page } from '@playwright/test';
import { createUser, signInToMail, type TestUser } from './accounts';

async function signIn(page: Page, user: TestUser) {
  await signInToMail(page, user);
}

function jmap(page: Page, methodCalls: unknown[]) {
  return page.evaluate(async (methodCalls) => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'] ?? '';
    const body = JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'],
      methodCalls,
    }).replaceAll('ACCOUNT', accountId);
    return (await (
      await fetch(`/bff${new URL(session.apiUrl).pathname}`, { method: 'POST', headers, body })
    ).json()) as unknown;
  }, methodCalls);
}

/** An event with a guest on the same server reaches the guest's calendar and event notifications. */
test('invites a guest to an event through the server', async ({ browser }) => {
  test.setTimeout(180_000);
  // The server schedules only meetings still to come, so the meeting is tomorrow.
  const tomorrow = new Date(Date.now() + 86_400_000);
  const day = `${String(tomorrow.getFullYear())}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const organizer = await createUser();
  const guest = await createUser();
  const guestPage = await (await browser.newContext()).newPage();
  await signIn(guestPage, guest);
  const organizerPage = await (await browser.newContext()).newPage();
  await signIn(organizerPage, organizer);
  const calendars = (await jmap(organizerPage, [
    ['Calendar/get', { accountId: 'ACCOUNT', ids: null }, 'c'],
  ])) as {
    methodResponses: [string, { list: { id: string }[] }, string][];
  };
  const created = await jmap(organizerPage, [
    [
      'CalendarEvent/set',
      {
        accountId: 'ACCOUNT',
        sendSchedulingMessages: true,
        create: {
          e: {
            calendarIds: { [calendars.methodResponses[0]![1].list[0]!.id]: true },
            title: 'Spotkanie projektowe',
            start: `${day}T10:00:00`,
            timeZone: 'Europe/Warsaw',
            duration: 'PT1H',
            organizerCalendarAddress: `mailto:${organizer.email}`,
            participants: {
              org: {
                '@type': 'Participant',
                calendarAddress: `mailto:${organizer.email}`,
                roles: { owner: true, attendee: true },
                participationStatus: 'accepted',
              },
              guest: {
                '@type': 'Participant',
                calendarAddress: `mailto:${guest.email}`,
                roles: { attendee: true },
                participationStatus: 'needs-action',
                expectReply: true,
              },
            },
          },
        },
      },
      's',
    ],
  ]);
  expect(JSON.stringify(created)).toContain('"created"');
  let found: unknown = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await guestPage.waitForTimeout(3000);
    found = await jmap(guestPage, [
      ['CalendarEventNotification/get', { accountId: 'ACCOUNT', ids: null }, 'n'],
      ['CalendarEvent/get', { accountId: 'ACCOUNT', ids: null, properties: ['title', 'participants'] }, 'e'],
    ]);
    if (JSON.stringify(found).includes('Spotkanie')) break;
  }
  expect(JSON.stringify(found)).toContain('Spotkanie projektowe');
  expect(JSON.stringify(found)).toContain('"type":"created"');

  // The guest accepts; the organizer's copy of the event learns the answer (iTIP REPLY).
  const guestEvent = (found as { methodResponses: [string, { list?: { id: string }[] }, string][] })
    .methodResponses[1]![1].list![0]!.id;
  const answered = await jmap(guestPage, [
    [
      'CalendarEvent/set',
      {
        accountId: 'ACCOUNT',
        sendSchedulingMessages: true,
        update: { [guestEvent]: { 'participants/guest/participationStatus': 'accepted' } },
      },
      'r',
    ],
  ]);
  expect(JSON.stringify(answered)).toContain('"updated"');
  let status = '';
  for (let attempt = 0; attempt < 8 && status !== 'accepted'; attempt += 1) {
    await organizerPage.waitForTimeout(3000);
    const own = (await jmap(organizerPage, [
      ['CalendarEvent/get', { accountId: 'ACCOUNT', ids: null, properties: ['participants'] }, 'o'],
    ])) as {
      methodResponses: [
        string,
        { list: { participants: Record<string, { participationStatus?: string }> }[] },
        string,
      ][];
    };
    status = own.methodResponses[0]![1].list[0]?.participants['guest']?.participationStatus ?? '';
  }
  expect(status).toBe('accepted');
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
