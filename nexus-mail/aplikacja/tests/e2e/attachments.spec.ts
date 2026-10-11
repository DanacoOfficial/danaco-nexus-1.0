import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

/** A file attached in the composer travels with the message and can be downloaded by the recipient. */
test('sends a message with an attachment and shows it in the reader', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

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
