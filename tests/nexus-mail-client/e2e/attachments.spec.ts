// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/attachments.spec.ts
// Responsibility:   Implements attachments.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/** A file attached in the composer travels with the message and can be downloaded by the recipient. */
test('sends a message with an attachment and shows it in the reader', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);

  const subject = `Umowa ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Dołącz plik').setInputFiles({
    name: 'umowa.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Treść umowy testowej.'),
  });
  await expect(dialog.getByText('umowa.txt')).toBeVisible();
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByText('Wiadomość wysłana.')).toBeVisible();

  const row = page.getByRole('option', { name: new RegExp(subject) }).first();
  await expect(row).toBeVisible({ timeout: 45_000 });
  await row.click();
  await expect(page.getByText('umowa.txt')).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
