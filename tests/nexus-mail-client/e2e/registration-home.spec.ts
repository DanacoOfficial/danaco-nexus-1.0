// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/registration-home.spec.ts
// Responsibility:   Implements registration-home.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';

const HOME = process.env['E2E_HOME_URL'] ?? '';
const ACCOUNT_DOMAIN = process.env['E2E_ACCOUNT_DOMAIN'] ?? 'example.edu';

/**
 * F6 gate (decisions 33 and 34): registration at Home from the webmail; the address is the account and its mailbox,
 * the webmail signs the new account in and it sends and receives mail.
 */
test('registration at Nexus Home → sign-in to the webmail → send and receive', async ({ page }) => {
  const name = `ac${randomBytes(4).toString('hex')}`;
  const address = `${name}@${ACCOUNT_DOMAIN}`;
  const password = `Nx-${randomBytes(12).toString('base64url')}`;

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Nexus Mail' })).toBeVisible();
  await page.getByRole('link', { name: 'Utwórz konto Nexus' }).click();

  // The sign-up page of Nexus Home; the way back to the authorization request travels in `next`.
  await expect(page).toHaveURL(
    new RegExp(`^${HOME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/create-account\\?next=`),
  );
  await page.getByLabel('Nazwa adresu').fill('postmaster');
  await expect(page.getByText('Ta nazwa jest zastrzeżona.')).toBeVisible();
  await page.getByLabel('Nazwa adresu').fill(name);
  await page.getByLabel('Hasło', { exact: true }).fill(password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Załóż konto' }).click();

  // Back in the webmail, signed in on the new account without a second sign-in; the mailbox may need a moment.
  await expect(page).toHaveURL(`${process.env['WEBMAIL_URL'] ?? ''}/`, { timeout: 30_000 });
  for (let attempt = 0; attempt < 10; attempt += 1) {
    if (await page.getByRole('navigation', { name: 'Foldery' }).isVisible()) break;
    await page.getByRole('link', { name: 'Odśwież' }).click();
  }
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  const subject = `Pierwsza wiadomość ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(address);
  await dialog.getByLabel('Do', { exact: true }).fill(address);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Treść wiadomości').fill('Witaj w Nexus Mail.');
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 45_000,
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
