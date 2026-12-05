// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/threads.spec.ts
// Responsibility:   Implements threads.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/** A reply joins the original message's conversation and the reader lists the earlier message. */
test('groups a reply with the original message into one conversation', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);

  const subject = `Spotkanie ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Treść wiadomości').fill('Czy pasuje wtorek?');
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();

  const original = page.getByRole('option', { name: new RegExp(subject) }).first();
  await expect(original).toBeVisible({ timeout: 45_000 });
  await original.click();
  await page.getByRole('button', { name: 'Odpowiedz', exact: true }).click();
  dialog = page.getByRole('dialog');
  // Replies leave out the user's own address; this conversation is with oneself.
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();

  const reply = page.getByRole('option', { name: new RegExp(`Re: ${subject}`) }).first();
  await expect(reply).toBeVisible({ timeout: 45_000 });
  await reply.click();
  // The reader shows the whole conversation; with more than one message it offers to expand them all.
  const conversation = page.getByRole('article', { name: `Re: ${subject}` });
  await expect(conversation.getByRole('button', { name: 'Rozwiń wszystkie' })).toBeVisible({ timeout: 15_000 });
  await expect(conversation.getByRole('button', { name: /Czy pasuje wtorek\?/ }).first()).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
