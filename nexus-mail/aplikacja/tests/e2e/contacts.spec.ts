import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

/** A contact stored on Stalwart through JMAP for Contacts is suggested while typing a recipient. */
test('suggests a recipient from the address book', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  // The card is created the way the contacts view will: ContactCard/set through the BFF.
  const created = await page.evaluate(async () => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/.well-known/jmap', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const using = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:contacts'];
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:contacts'];
    const books = (await (
      await fetch(new URL(session.apiUrl).pathname, {
        method: 'POST',
        headers,
        body: JSON.stringify({ using, methodCalls: [['AddressBook/get', { accountId, ids: null }, 'a']] }),
      })
    ).json()) as { methodResponses: [string, { list: { id: string }[] }, string][] };
    const book = books.methodResponses[0]![1].list[0]!.id;
    const response = await fetch(new URL(session.apiUrl).pathname, {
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
  await dialog.getByLabel('Do', { exact: true }).fill('zof');
  await expect(
    dialog.locator('#nm-contacts option[value="Zofia Kowalczyk <zofia@example.com>"]'),
  ).toHaveCount(1);
});

/** The contacts panel adds a contact on the server, finds it by a fragment and removes it. */
test('adds, finds and removes a contact from the contacts panel', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await page.getByRole('button', { name: 'Kontakty' }).click();
  const panel = page.getByRole('dialog', { name: 'Kontakty' });
  await expect(panel.getByText('Brak kontaktów.')).toBeVisible();
  await panel.getByLabel('Imię i nazwisko').fill('Marek Zieliński');
  await panel.getByLabel('Adres e-mail').fill('marek@example.com');
  await panel.getByRole('button', { name: 'Dodaj kontakt' }).click();
  await expect(panel.getByText('Marek Zieliński')).toBeVisible();
  await panel.getByLabel('Szukaj w poczcie').fill('ziel');
  await expect(panel.getByText('marek@example.com')).toBeVisible();
  await panel.getByRole('button', { name: 'Usuń Marek Zieliński' }).click();
  await expect(panel.getByText('Brak kontaktów.')).toBeVisible();
});
