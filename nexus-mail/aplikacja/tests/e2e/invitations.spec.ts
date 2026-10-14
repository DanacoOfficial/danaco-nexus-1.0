import { expect, test, type Page } from '@playwright/test';
import { createUser, type TestUser } from './accounts';

async function signIn(page: Page, user: TestUser) {
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();
}

function jmap(page: Page, methodCalls: unknown[]) {
  return page.evaluate(async (methodCalls) => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/.well-known/jmap', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'] ?? '';
    const body = JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'],
      methodCalls,
    }).replaceAll('ACCOUNT', accountId);
    return (await (
      await fetch(new URL(session.apiUrl).pathname, { method: 'POST', headers, body })
    ).json()) as unknown;
  }, methodCalls);
}

/** An event with a guest on the same server reaches the guest's calendar and event notifications. */
test('invites a guest to an event through the server', async ({ browser }) => {
  test.setTimeout(180_000);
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
            start: '2026-10-12T10:00:00',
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
