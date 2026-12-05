// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/latency.spec.ts
// Responsibility:   Implements latency.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/** A message sent to oneself shows in the open inbox through push, without reloading the page. */
test('delivers a new message to the open inbox within the latency budget', async ({ page }, info) => {
  const user = await createUser();
  await signInToMail(page, user);

  const subject = `Pomiar ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByText('Wiadomość wysłana.')).toBeVisible();
  const started = Date.now();
  await expect(page.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 45_000,
  });
  // The server holds a sent message for the undo window (UNDO_SECONDS = 10) before release.
  const elapsed = Date.now() - started - 10_000;
  info.annotations.push({ type: 'latency-ms', description: String(elapsed) });
  process.stdout.write(`latency-ms ${String(elapsed)}\n`);
  expect(elapsed).toBeLessThan(2_000);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
