// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/webmail.spec.ts
// Responsibility:   Implements webmail.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, type Page, test } from '@playwright/test';
import { createUser, signInToMail, type TestUser } from './accounts';

let user: TestUser;

test.beforeAll(async () => {
  user = await createUser();
});

async function signIn(page: Page): Promise<void> {
  // Not signed in: the start page leads to Nexus Home (authorization code + PKCE).
  await signInToMail(page, user);
  await expect(page).toHaveURL(`${process.env['WEBMAIL_URL']}/`);
}

async function compose(page: Page, subject: string, body: string): Promise<void> {
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Treść wiadomości').fill(body);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Wiadomość wysłana.' })).toBeVisible();
}

test('signs in through Nexus Home, sends to itself and reads the message', async ({ page }) => {
  await signIn(page);
  const subject = `Plan kwartalny ${Date.now()}`;
  await compose(page, subject, 'Cześć,\nto jest treść testowa.');

  // The server holds the message for the undo window, then delivers it; push refreshes the list.
  // Search spans all folders, so a message sent to oneself matches twice there: the Sent copy and
  // the delivered one.
  const row = page.getByRole('option', { name: new RegExp(subject) }).first();
  await expect(row).toBeVisible({ timeout: 45_000 });
  await row.click();
  await expect(page.getByRole('heading', { name: subject })).toBeVisible();
  const frame = page.frameLocator(`iframe[title="${subject}"]`);
  await expect(frame.getByText('to jest treść testowa.')).toBeVisible();

  // Search with operators finds it; a query for another sender does not.
  await page.getByRole('searchbox').fill(`from:${user.email} subject:kwartalny`);
  await page.getByRole('searchbox').press('Enter');
  await expect(row).toBeVisible();
  await page.getByRole('searchbox').fill('from:nikt@example.com');
  await page.getByRole('searchbox').press('Enter');
  await expect(page.getByText('Brak wiadomości')).toBeVisible();
});

test('undo returns a sent message to drafts before the server releases it', async ({ page }) => {
  await signIn(page);
  const subject = `Do cofnięcia ${Date.now()}`;
  await compose(page, subject, 'Ta wiadomość nie powinna wyjść.');
  await page.getByRole('button', { name: 'Cofnij' }).click();
  await expect(page.getByText('Wysyłanie anulowane — wiadomość wróciła do szkiców.')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Foldery' })
    .getByRole('button', { name: /Drafts|Szkice/ })
    .click();
  await expect(page.getByRole('option', { name: new RegExp(subject) })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Foldery' })
    .getByRole('button', { name: /Inbox|Odebrane/ })
    .click();
  await page.waitForTimeout(12_000);
  await expect(page.getByRole('option', { name: new RegExp(subject) })).toHaveCount(0);
});

test('signs out and ends the session', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Wyloguj' }).click();
  // The webmail ends its session and Nexus Home's: back on the start page, signing in again needs the password.
  const again = page.getByRole('link', { name: 'Zaloguj się kontem Nexus' });
  await expect(again).toBeVisible();
  const me = await page.request.get('/api/me');
  expect(me.status()).toBe(401);
  await again.click();
  await expect(page).toHaveURL(/\/zaloguj/);
  await expect(page.getByLabel('Hasło')).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
