// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/encryption.spec.ts
// Responsibility:   Implements encryption.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInAtHome } from './accounts';

/**
 * End-to-end encryption in the webmail (ADR-0096): a key is made in the settings, the backup is confirmed, a message
 * to oneself is encrypted, and it is opened again on the device. The server only ever holds the encrypted message.
 */
test('encrypts a message to oneself and opens it on the device', async ({ page }) => {
  test.setTimeout(240_000);
  const user = await createUser();
  await page.goto('/');
  await page.getByRole('link', { name: 'Zaloguj się kontem Nexus' }).click();
  await signInAtHome(page, user);
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  // A key for the address, protected by a passphrase; it is not used until the backup is confirmed.
  await page.getByRole('button', { name: 'Ustawienia', exact: true }).click();
  await page.getByRole('button', { name: 'Szyfrowanie', exact: true }).click();
  await page.getByLabel('Imię i nazwisko').fill(user.displayName);
  await page.getByLabel('Hasło klucza').fill('haslo-do-klucza-1');
  await page.getByRole('button', { name: 'Utwórz klucz OpenPGP' }).click();
  await expect(page.getByText('Brak potwierdzonej kopii')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Zapisz kopię klucza' }).click();
  await page.getByRole('button', { name: 'Zapisałem kopię' }).click();
  await expect(page.getByText('Brak potwierdzonej kopii')).toHaveCount(0);

  // An encrypted message to oneself.
  await page.getByRole('button', { name: 'Poczta', exact: true }).click();
  const subject = `Poufne ${Date.now()}`;
  const secret = `Treść widoczna tylko na urządzeniu ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Treść wiadomości').fill(secret);
  await dialog.getByLabel('Szyfruj').check();
  await expect(dialog.getByText(`${user.email}: klucz znaleziony`)).toBeVisible({ timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();

  // The list shows the subject; the reader says the message is encrypted and opens it only on request.
  const message = page.getByRole('option', { name: new RegExp(subject) }).first();
  await expect(message).toBeVisible({ timeout: 45_000 });
  await message.click();
  await expect(page.getByText('Wiadomość zaszyfrowana (OpenPGP).')).toBeVisible();
  await page.getByRole('button', { name: 'Odszyfruj na tym urządzeniu' }).click();
  await expect(page.getByText('Odszyfrowano na tym urządzeniu.')).toBeVisible({ timeout: 60_000 });
  await expect(page.frameLocator('iframe[title]').last().getByText(secret)).toBeVisible();

  // The assistant of the open message (menu „Więcej” of the reader) does not read an encrypted message.
  await page.getByRole('article').getByRole('button', { name: 'Więcej', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Nexus', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Nexus' }).getByText('Nexus nie czyta zaszyfrowanych wiadomości.'),
  ).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
