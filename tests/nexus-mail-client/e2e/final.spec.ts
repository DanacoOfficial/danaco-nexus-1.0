// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/final.spec.ts
// Responsibility:   Implements final.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createUser, signInAtHome, signInToMail } from './accounts';

const WEBMAIL = process.env['WEBMAIL_URL'] ?? '';
const ADMIN = process.env['ADMIN_URL'] ?? '';

/**
 * F16 closing scenario on the live stack: account registered at Nexus Home → sign-in in a new browser session →
 * mail sent and received → a Sieve rule files mail → an invitation answered with RSVP → Nexus summarizes → the
 * platform administrator works in the administration portal.
 */
test('closing scenario: from registration to the administration portal', async ({ browser }) => {
  test.setTimeout(420_000);
  const user = await createUser();
  const address = user.email;

  // 1. Registration at Nexus Home is done: the address of the account is its mailbox (decisions 33 and 34).
  // 2. A new browser session signs in to the webmail at Nexus Home and lands in the new mailbox.
  const mail = await (await browser.newContext()).newPage();
  await signInToMail(mail, user, WEBMAIL);

  // 3. A server-side rule (Sieve), then mail to oneself: one message stays, one is filed by the rule.
  const marker = `faktura-${randomBytes(3).toString('hex')}`;
  await mail.getByRole('button', { name: 'Ustawienia', exact: true }).click();
  await mail.getByRole('button', { name: 'Reguły wiadomości', exact: true }).click();
  const rules = mail.getByRole('region', { name: 'Reguły wiadomości' });
  await rules.getByRole('button', { name: 'Dodaj regułę' }).click();
  await rules.getByLabel('Nazwa reguły').fill('Faktury');
  await rules.getByLabel('Pole').selectOption('subject');
  await rules.getByLabel('Wartość').fill(marker);
  await rules.getByLabel('Przenieś do').selectOption({ label: 'Junk Mail' });
  await rules.getByRole('button', { name: 'Zapisz' }).click();
  await expect(rules.getByText('Zapisano.')).toBeVisible();
  await mail.getByRole('button', { name: 'Poczta', exact: true }).click();

  const send = async (subject: string, text: string) => {
    await mail.getByRole('button', { name: 'Nowa wiadomość' }).click();
    const dialog = mail.getByRole('dialog');
    await expect(dialog.getByRole('combobox').first()).toContainText(address);
    await dialog.getByLabel('Do', { exact: true }).fill(address);
    await dialog.getByLabel('Temat').fill(subject);
    await dialog.getByLabel('Treść wiadomości').fill(text);
    await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
    await expect(mail.getByText('Wiadomość wysłana.')).toBeVisible();
  };
  const subject = `Plan wdrożenia ${Date.now()}`;
  await send(
    subject,
    'Wdrożenie w piątek o 9:00, przegląd kopii zapasowych w czwartek. Zespół infrastruktury.',
  );
  await send(`Twoja ${marker}`, 'Faktura w załączeniu.');
  const folders = mail.getByRole('navigation', { name: 'Foldery' });
  await folders.getByRole('button', { name: /Junk Mail/ }).click();
  await expect(mail.getByRole('option', { name: new RegExp(marker) })).toBeVisible({ timeout: 60_000 });
  await folders.getByRole('button', { name: /Inbox/ }).click();
  const received = mail.getByRole('option', { name: new RegExp(subject) }).first();
  await expect(received).toBeVisible({ timeout: 60_000 });

  // 4. Nexus summarizes the received message (Nexus assistant double of the stack).
  await received.click();
  await mail.getByRole('article').getByRole('button', { name: 'Więcej', exact: true }).click();
  await mail.getByRole('menuitem', { name: 'Nexus', exact: true }).click();
  const panel = mail.getByRole('dialog', { name: 'Nexus' });
  await panel.getByRole('button', { name: 'Streść' }).click();
  await expect(panel.getByTestId('assistant-answer')).not.toBeEmpty({ timeout: 150_000 });
  await expect(panel.getByRole('button', { name: 'Streść' })).toBeEnabled({ timeout: 150_000 });
  await panel.getByRole('button', { name: 'Zamknij' }).click();

  // 5. An invitation from a colleague reaches the calendar and is accepted (iTIP REPLY via JMAP).
  const colleague = await createUser();
  const colleaguePage = await (await browser.newContext()).newPage();
  await signInToMail(colleaguePage, colleague, WEBMAIL);
  // The meeting is tomorrow; the calendar opens the agenda on that day (#/calendar/agenda/<day>).
  const tomorrow = new Date(Date.now() + 86_400_000);
  const day = `${String(tomorrow.getFullYear())}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const invited = await colleaguePage.evaluate(
    async ({ organizer, guest, day }) => {
      const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
      const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
        apiUrl: string;
        primaryAccounts: Record<string, string>;
      };
      const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'] ?? '';
      const call = async (methodCalls: unknown[]) =>
        (await (
          await fetch(`/bff${new URL(session.apiUrl).pathname}`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'],
              methodCalls,
            }),
          })
        ).json()) as { methodResponses: [string, Record<string, unknown>, string][] };
      const calendars = await call([['Calendar/get', { accountId, ids: null }, 'c']]);
      const calendarId = (calendars.methodResponses[0]![1]['list'] as { id: string }[])[0]!.id;
      const created = await call([
        [
          'CalendarEvent/set',
          {
            accountId,
            sendSchedulingMessages: true,
            create: {
              e: {
                calendarIds: { [calendarId]: true },
                title: 'Przegląd wdrożenia',
                start: `${day}T09:00:00`,
                timeZone: 'Europe/Warsaw',
                duration: 'PT1H',
                organizerCalendarAddress: `mailto:${organizer}`,
                participants: {
                  org: {
                    '@type': 'Participant',
                    calendarAddress: `mailto:${organizer}`,
                    roles: { owner: true, attendee: true },
                    participationStatus: 'accepted',
                  },
                  guest: {
                    '@type': 'Participant',
                    calendarAddress: `mailto:${guest}`,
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
      return JSON.stringify(created);
    },
    { organizer: colleague.email, guest: address, day },
  );
  expect(invited).toContain('"created"');
  const entry = mail.getByRole('button', { name: /Przegląd wdrożenia/ });
  await expect(async () => {
    await mail.goto(`${WEBMAIL}/#/calendar/agenda/${day}`);
    await mail.reload();
    await expect(entry).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  await entry.click();
  const invitation = mail.getByRole('dialog');
  // The answer is sent and the window of the event closes.
  await invitation.getByRole('button', { name: 'Przyjmuję', exact: true }).click();
  await expect(invitation).toBeHidden();
  // The organizer's copy learns the answer (iTIP REPLY).
  await expect(async () => {
    const status = await colleaguePage.evaluate(async () => {
      const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
      const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
        apiUrl: string;
        primaryAccounts: Record<string, string>;
      };
      const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'] ?? '';
      const answer = (await (
        await fetch(`/bff${new URL(session.apiUrl).pathname}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'],
            methodCalls: [['CalendarEvent/get', { accountId, ids: null, properties: ['participants'] }, 'o']],
          }),
        })
      ).json()) as {
        methodResponses: [
          string,
          { list: { participants: Record<string, { participationStatus?: string }> }[] },
          string,
        ][];
      };
      return answer.methodResponses[0]![1].list[0]?.participants['guest']?.participationStatus ?? '';
    });
    expect(status).toBe('accepted');
  }).toPass({ timeout: 60_000 });

  // 6. Administration: the platform owner founds an organization and adds a domain to it.
  const slug = `final-${randomBytes(3).toString('hex')}`;
  const login = process.env['E2E_OWNER_EMAIL'] ?? '';
  const password = process.env['E2E_PASSWORD'] ?? '';
  const admin = await (await browser.newContext()).newPage();
  await admin.goto(ADMIN);
  await signInAtHome(admin, { id: '', login, email: login, password, displayName: 'Właściciel Platformy' });
  await expect(admin.getByRole('heading', { name: 'Nexus Mail — administracja' })).toBeVisible();
  await admin.getByLabel('Nazwa nowej organizacji').fill(`E2E ${slug}`);
  await admin.getByRole('button', { name: 'Załóż organizację' }).click();
  await expect(admin.getByText('Zapisano.')).toBeVisible();
  // The portal opens on the overview; domains have their own tab.
  await admin.getByRole('tab', { name: 'Domeny' }).click();
  await admin.getByLabel('Nazwa domeny').fill(`${slug}.example.com`);
  await admin.getByRole('button', { name: 'Dodaj domenę' }).click();
  await expect(admin.getByRole('listitem').filter({ hasText: `${slug}.example.com` }).first()).toContainText(
    'oczekuje na DNS',
  );
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
