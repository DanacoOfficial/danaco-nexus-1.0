// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/rules.spec.ts
// Responsibility:   Implements rules.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/**
 * Message rules run on the mail server: a rule saved in the webmail becomes the account's Sieve
 * script, and mail that matches it is filed by Stalwart on delivery.
 */
test('a rule saved in the webmail files matching mail on the server', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);

  const marker = `faktura-${Date.now().toString(36)}`;
  await page.getByRole('button', { name: 'Ustawienia', exact: true }).click();
  await page.getByRole('button', { name: 'Reguły wiadomości', exact: true }).click();
  const editor = page.getByRole('region', { name: 'Reguły wiadomości' });
  await editor.getByRole('button', { name: 'Dodaj regułę' }).click();
  await editor.getByLabel('Nazwa reguły').fill('Faktury');
  await editor.getByLabel('Pole').selectOption('subject');
  await editor.getByLabel('Wartość').fill(marker);
  await editor.getByLabel('Przenieś do').selectOption({ label: 'Junk Mail' });
  await editor.getByRole('button', { name: 'Zapisz' }).click();
  await expect(editor.getByText('Zapisano.')).toBeVisible();
  await page.getByRole('button', { name: 'Poczta', exact: true }).click();

  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(`Twoja ${marker}`);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByText('Wiadomość wysłana.')).toBeVisible();

  // After the undo window the delivered copy lands in Junk Mail, not in the Inbox.
  const folders = page.getByRole('navigation', { name: 'Foldery' });
  await folders.getByRole('button', { name: /Junk Mail/ }).click();
  await expect(page.getByRole('option', { name: new RegExp(marker) })).toBeVisible({ timeout: 45_000 });
  await folders.getByRole('button', { name: /Inbox/ }).click();
  await expect(page.getByRole('option', { name: new RegExp(marker) })).toHaveCount(0);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
