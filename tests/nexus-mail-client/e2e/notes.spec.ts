// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/notes.spec.ts
// Responsibility:   Implements notes.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/** Notes are stored as messages in the Notes folder: written, edited (saved as typed) and removed in the module. */
test('writes, edits and removes a note in the notes module', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);
  await page.getByRole('navigation', { name: 'Moduły' }).getByRole('button', { name: 'Notatki' }).click();
  const list = page.getByRole('region', { name: 'Notatki' });
  await expect(list.getByText('Brak notatek.')).toBeVisible();

  await list.getByRole('button', { name: 'Dodaj notatkę' }).click();
  const note = page.getByRole('article');
  await note.getByLabel('Tytuł notatki').fill('Lista zakupów');
  await note.getByRole('textbox', { name: 'Treść wiadomości' }).fill('mleko, chleb');
  await expect(list.getByText('mleko, chleb')).toBeVisible();

  await note.getByRole('textbox', { name: 'Treść wiadomości' }).fill('mleko, chleb, masło');
  await expect(list.getByText('mleko, chleb, masło')).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(1);

  await note.getByRole('button', { name: 'Usuń', exact: true }).click();
  await expect(list.getByText('Brak notatek.')).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
