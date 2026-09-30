import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { createUser } from './accounts';

const CENTER = process.env['ACCOUNT_CENTER_URL'] ?? 'http://127.0.0.1:13101';
const WEBMAIL = process.env['WEBMAIL_URL'] ?? 'http://127.0.0.1:13100';
const ADMIN = process.env['ADMIN_URL'] ?? 'http://127.0.0.1:13102';

/** RFC 6238 code (SHA-1, 6 digits, 30 s) for a base32 secret, as an authenticator app computes it. */
function totp(secret: string, at = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const character of secret.replace(/=+$/, '').toUpperCase())
    bits += alphabet.indexOf(character).toString(2).padStart(5, '0');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const digest = createHmac('sha1', key).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** A code from a later period than `used`: a used code is not accepted twice. */
async function nextCode(page: Page, secret: string, used: string): Promise<string> {
  for (;;) {
    const code = totp(secret);
    if (code !== used) return code;
    await page.waitForTimeout(1000);
  }
}

function accountsSql(statement: string): string {
  return execFileSync('sudo', [
    'docker',
    'exec',
    'nexus-mail-postgres',
    'psql',
    '-U',
    'accounts',
    '-d',
    'nexus_e2e',
    '-tAqc',
    statement,
  ])
    .toString()
    .trim();
}

/**
 * F16 closing scenario on the live stack, one person from start to finish: registration and mailbox in
 * Account Center → authenticator app (TOTP) with backup codes → sign-in again with the second factor →
 * mail sent and received → a server-side Sieve rule files mail → an invitation answered with RSVP →
 * Copilot summarizes → the person, made platform administrator, works in the administration portal.
 */
test('closing scenario: from registration to the administration portal', async ({ browser }) => {
  test.setTimeout(420_000);
  const user = await createUser({ withMailbox: false });
  const localPart = `final${Date.now().toString(36)}`;
  const address = `${localPart}@example.edu`;
  const page = await (await browser.newContext()).newPage();

  // 1. Registration is done; the mailbox is created in Account Center.
  await page.goto(CENTER);
  await page.getByLabel('Adres e-mail').fill(user.email);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Dalej' }).click();
  // The list loads on the client: once it shows, the form is hydrated and keeps what is typed.
  await expect(page.getByText('Nie masz jeszcze skrzynki pocztowej.')).toBeVisible();
  await page.getByLabel('Nazwa', { exact: true }).fill(localPart);
  await expect(page.getByText(`Adres jest dostępny: ${address}`)).toBeVisible();
  await page.getByRole('button', { name: 'Utwórz skrzynkę' }).click();
  await expect(page.getByText('Skrzynka została utworzona.')).toBeVisible();

  // 2. Two-step verification with an authenticator app; backup codes are shown once.
  await page.getByRole('button', { name: 'Włącz aplikację uwierzytelniającą' }).click();
  const secret = (await page.getByTestId('totp-secret').textContent()) ?? '';
  expect(secret).toMatch(/^[A-Z2-7]+=*$/);
  const firstCode = totp(secret);
  await page.getByLabel('Kod z aplikacji').fill(firstCode);
  await page.getByRole('button', { name: 'Potwierdź' }).click();
  await expect(page.getByText('Aplikacja uwierzytelniająca jest włączona.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Kody zapasowe' }).getByRole('listitem')).not.toHaveCount(0);

  // 3. A new sign-in asks for the second factor.
  const mail = await (await browser.newContext()).newPage();
  await mail.goto(WEBMAIL);
  await mail.getByLabel('Adres e-mail').fill(user.email);
  await mail.getByLabel('Hasło').fill(user.password);
  await mail.getByRole('button', { name: 'Dalej' }).click();
  await expect(mail.getByRole('heading', { name: 'Weryfikacja dwuetapowa' })).toBeVisible();
  const loginCode = await nextCode(mail, secret, firstCode);
  await mail.getByLabel('Kod z aplikacji uwierzytelniającej').fill(loginCode);
  await mail.getByRole('button', { name: 'Dalej' }).click();
  await expect(mail.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  // 4. A server-side rule (Sieve), then mail to oneself: one message stays, one is filed by the rule.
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

  // 5. Copilot summarizes the received message on the local model.
  await received.click();
  await mail.getByRole('button', { name: 'Copilot', exact: true }).click();
  const panel = mail.getByRole('dialog', { name: 'Copilot' });
  await panel.getByRole('button', { name: 'Streść' }).click();
  await expect(panel.getByTestId('assistant-answer')).not.toBeEmpty({ timeout: 150_000 });
  await expect(panel.getByRole('button', { name: 'Streść' })).toBeEnabled({ timeout: 150_000 });
  await panel.getByRole('button', { name: 'Zamknij' }).click();

  // 6. An invitation from a colleague reaches the calendar and is accepted (iTIP REPLY via JMAP).
  const colleague = await createUser();
  const colleaguePage = await (await browser.newContext()).newPage();
  await colleaguePage.goto(WEBMAIL);
  await colleaguePage.getByLabel('Adres e-mail').fill(colleague.email);
  await colleaguePage.getByLabel('Hasło').fill(colleague.password);
  await colleaguePage.getByRole('button', { name: 'Dalej' }).click();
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

  // 7. Administration: the person becomes platform administrator and adds a domain to an organization.
  const organization = randomUUID();
  const slug = `final-${randomBytes(3).toString('hex')}`;
  accountsSql(
    `INSERT INTO organizations (id, name, slug) VALUES ('${organization}', 'E2E ${slug}', '${slug}')`,
  );
  accountsSql(`UPDATE users SET roles = '{admin}' WHERE email = '${user.email}'`);
  const admin = await (await browser.newContext()).newPage();
  await admin.goto(ADMIN);
  await admin.getByLabel('Adres e-mail').fill(user.email);
  await admin.getByLabel('Hasło').fill(user.password);
  await admin.getByRole('button', { name: 'Dalej' }).click();
  await admin.getByLabel('Kod z aplikacji uwierzytelniającej').fill(await nextCode(admin, secret, loginCode));
  await admin.getByRole('button', { name: 'Dalej' }).click();
  await expect(admin.getByRole('heading', { name: 'Nexus Mail — administracja' })).toBeVisible();
  await admin.getByLabel('Organizacja').fill(organization);
  // The portal opens on the overview; domains have their own tab.
  await admin.getByRole('tab', { name: 'Domeny' }).click();
  await admin.getByLabel('Nazwa domeny').fill(`${slug}.example.com`);
  await admin.getByRole('button', { name: 'Dodaj domenę' }).click();
  await expect(admin.getByText(`${slug}.example.com — oczekuje na DNS`)).toBeVisible();
});
