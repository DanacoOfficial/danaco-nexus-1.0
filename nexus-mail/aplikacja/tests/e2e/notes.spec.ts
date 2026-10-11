import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

/** Notes are stored as messages in the Notes folder: written, edited and removed from the panel. */
test('writes, edits and removes a note from the notes panel', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await page.getByRole('button', { name: 'Notatki' }).click();
  const panel = page.getByRole('dialog', { name: 'Notatki' });
  await expect(panel.getByText('Brak notatek.')).toBeVisible();
  await panel.getByLabel('Tytuł notatki').fill('Lista zakupów');
  await panel.getByLabel('Treść').fill('mleko, chleb');
  await panel.getByRole('button', { name: 'Dodaj notatkę' }).click();
  await expect(panel.getByText('mleko, chleb')).toBeVisible();

  await panel.getByText('Lista zakupów').click();
  await panel.getByLabel('Treść').fill('mleko, chleb, masło');
  await panel.getByRole('button', { name: 'Zapisz' }).click();
  await expect(panel.getByText('mleko, chleb, masło')).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(1);

  await panel.getByRole('button', { name: 'Usuń Lista zakupów' }).click();
  await expect(panel.getByText('Brak notatek.')).toBeVisible();
});
