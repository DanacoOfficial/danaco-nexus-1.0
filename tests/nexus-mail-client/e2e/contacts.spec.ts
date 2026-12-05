// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/contacts.spec.ts
// Responsibility:   Implements contacts.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/** A contact stored on Stalwart through JMAP for Contacts is suggested while typing a recipient. */
test('suggests a recipient from the address book', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);

  // The card is created the way the contacts view will: ContactCard/set through the BFF.
  const created = await page.evaluate(async () => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const using = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:contacts'];
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:contacts'];
    const books = (await (
      await fetch(`/bff${new URL(session.apiUrl).pathname}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ using, methodCalls: [['AddressBook/get', { accountId, ids: null }, 'a']] }),
      })
    ).json()) as { methodResponses: [string, { list: { id: string }[] }, string][] };
    const book = books.methodResponses[0]![1].list[0]!.id;
    const response = await fetch(`/bff${new URL(session.apiUrl).pathname}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        using,
        methodCalls: [
          [
            'ContactCard/set',
            {
              accountId,
              create: {
                c: {
                  addressBookIds: { [book]: true },
                  name: { full: 'Zofia Kowalczyk' },
                  emails: { e: { address: 'zofia@example.com' } },
                },
              },
            },
            's',
          ],
        ],
      }),
    });
    return JSON.stringify(await response.json());
  });
  expect(created).toContain('"created"');

  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  // Suggestions come from the copy of the address book on this device, which learns the new card a moment later.
  const option = dialog.locator('#nm-contacts option[value="Zofia Kowalczyk <zofia@example.com>"]');
  await expect(async () => {
    await dialog.getByLabel('Do', { exact: true }).fill('');
    await dialog.getByLabel('Do', { exact: true }).fill('zof');
    await expect(option).toHaveCount(1, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
});

/** The contacts module adds a contact on the server, finds it by a fragment and removes it. */
test('adds, finds and removes a contact in the contacts module', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);
  await page.getByRole('navigation', { name: 'Moduły' }).getByRole('button', { name: 'Kontakty' }).click();
  const list = page.getByRole('region', { name: 'Kontakty' });
  await expect(list.getByText('Brak kontaktów.')).toBeVisible();
  await list.getByRole('button', { name: 'Dodaj kontakt' }).click();
  const editor = page.getByRole('dialog', { name: 'Nowy kontakt' });
  await editor.getByLabel('Imię', { exact: true }).fill('Marek');
  await editor.getByLabel('Nazwisko', { exact: true }).fill('Zieliński');
  await editor.getByLabel('Adres e-mail').first().fill('marek@example.com');
  await editor.getByRole('button', { name: 'Zapisz' }).click();
  await expect(editor).toBeHidden();
  await expect(list.getByRole('button', { name: /Marek Zieliński/ })).toBeVisible();

  await list.getByLabel('Szukaj w poczcie').fill('ziel');
  await expect(list.getByText('marek@example.com')).toBeVisible();
  await list.getByRole('button', { name: /Marek Zieliński/ }).click();
  const card = page.getByRole('article', { name: 'Marek Zieliński' });
  await card.getByRole('button', { name: 'Usuń', exact: true }).click();
  await card.getByRole('button', { name: 'Usuń na pewno' }).click();
  await list.getByLabel('Szukaj w poczcie').fill('');
  await expect(list.getByText('Brak kontaktów.')).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
