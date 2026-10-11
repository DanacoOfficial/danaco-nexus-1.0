import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createUser, signInAtHome } from './accounts';

const CENTER = process.env['ACCOUNT_CENTER_URL'] ?? '';
const WEBMAIL = process.env['WEBMAIL_URL'] ?? '';
const ADMIN = process.env['ADMIN_URL'] ?? '';

/**
 * F16 closing scenario on the live stack, one person from start to finish: Nexus Home account and
 * mailbox in Account Center → sign-in again in a new browser session → mail sent and received → a
 * server-side Sieve rule files mail → an invitation answered with RSVP → Nexus summarizes → the
 * platform owner works in the administration portal.
 */
test('closing scenario: from registration to the administration portal', async ({ browser }) => {
  test.setTimeout(420_000);
  const user = await createUser({ withMailbox: false });
  const localPart = `final${Date.now().toString(36)}`;
  const address = `${localPart}@example.edu`;
  const page = await (await browser.newContext()).newPage();

  // 1. Registration is done; the mailbox is created in Account Center.
  await page.goto(CENTER);
  await signInAtHome(page, user);
  // The list loads on the client: once it shows, the form is hydrated and keeps what is typed.
  await expect(page.getByRole('heading', { name: 'Załóż pierwszą skrzynkę' })).toBeVisible();
  await page.getByLabel('Nazwa', { exact: true }).fill(localPart);
  await expect(page.getByText(`Adres jest dostępny: ${address}`)).toBeVisible();
  await page.getByRole('button', { name: 'Utwórz skrzynkę' }).click();
  await expect(page.getByText(`Skrzynka ${address} jest gotowa`)).toBeVisible();

  // 2. A new browser session signs in to the webmail at Nexus Home and lands in the new mailbox.
  const mail = await (await browser.newContext()).newPage();
  await mail.goto(WEBMAIL);
  await signInAtHome(mail, user);
  await expect(mail.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  // 3. A server-side rule (Sieve), then mail to oneself: one message stays, one is filed by the rule.
  const marker = `faktura-${randomBytes(3).toString('hex')}`;
  await mail.getByRole('button', { name: 'Reguły wiadomości' }).click();
  const rules = mail.getByRole('dialog', { name: 'Reguły wiadomości' });
  await rules.getByRole('button', { name: 'Dodaj regułę' }).click();
  await rules.getByLabel('Nazwa reguły').fill('Faktury');
  await rules.getByLabel('Pole').selectOption('subject');
  await rules.getByLabel('Wartość').fill(marker);
  await rules.getByLabel('Foldery').selectOption({ label: 'Junk Mail' });
  await rules.getByRole('button', { name: 'Zapisz' }).click();
  await expect(rules.getByText('Zapisano.')).toBeVisible();
  await rules.getByRole('button', { name: 'Zamknij' }).click();

  const send = async (subject: string, text: string) => {
    await mail.getByRole('button', { name: 'Nowa wiadomość' }).click();
    const dialog = mail.getByRole('dialog');
    await expect(dialog.getByRole('combobox').first()).toContainText(address);
    await dialog.getByLabel('Do', { exact: true }).fill(address);
    await dialog.getByLabel('Temat').fill(subject);
    await dialog.getByLabel('Nowa wiadomość').fill(text);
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
  await mail.getByRole('button', { name: 'Nexus', exact: true }).click();
  const panel = mail.getByRole('dialog', { name: 'Nexus' });
  await panel.getByRole('button', { name: 'Streść' }).click();
  await expect(panel.getByTestId('assistant-answer')).not.toBeEmpty({ timeout: 150_000 });
  await expect(panel.getByRole('button', { name: 'Streść' })).toBeEnabled({ timeout: 150_000 });
  await panel.getByRole('button', { name: 'Zamknij' }).click();

  // 5. An invitation from a colleague reaches the calendar and is accepted (iTIP REPLY via JMAP).
  const colleague = await createUser();
  const colleaguePage = await (await browser.newContext()).newPage();
  await colleaguePage.goto(WEBMAIL);
  await signInAtHome(colleaguePage, colleague);
  await expect(colleaguePage.getByRole('navigation', { name: 'Foldery' })).toBeVisible();
  // The agenda shows the current week, so the meeting is tomorrow.
  const tomorrow = new Date(Date.now() + 86_400_000);
  const day = `${String(tomorrow.getFullYear())}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const invited = await colleaguePage.evaluate(
    async ({ organizer, guest, day }) => {
      const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
      const session = (await (await fetch('/.well-known/jmap', { headers })).json()) as {
        apiUrl: string;
        primaryAccounts: Record<string, string>;
      };
      const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'] ?? '';
      const call = async (methodCalls: unknown[]) =>
        (await (
          await fetch(new URL(session.apiUrl).pathname, {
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
  const agenda = mail.getByRole('dialog', { name: 'Kalendarz' });
  const invitation = agenda.getByRole('listitem').filter({ hasText: 'Przegląd wdrożenia' });
  await expect(async () => {
    await mail.getByRole('button', { name: 'Kalendarz' }).click();
    await expect(invitation.getByRole('button', { name: 'Przyjmij' })).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 60_000 });
  await invitation.getByRole('button', { name: 'Przyjmij' }).click();
  await expect(invitation.getByRole('button', { name: 'Przyjmij' })).toHaveCount(0);
  // The organizer's copy learns the answer (iTIP REPLY).
  await expect(async () => {
    const status = await colleaguePage.evaluate(async () => {
      const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
      const session = (await (await fetch('/.well-known/jmap', { headers })).json()) as {
        apiUrl: string;
        primaryAccounts: Record<string, string>;
      };
      const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'] ?? '';
      const answer = (await (
        await fetch(new URL(session.apiUrl).pathname, {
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
  await agenda
    .getByRole('button', { name: 'Zamknij' })
    .click()
    .catch(() => undefined);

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
  await expect(admin.getByText(`${slug}.example.com — oczekuje na DNS`)).toBeVisible();
});
