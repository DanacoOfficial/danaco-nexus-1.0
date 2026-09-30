import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

const CENTER = process.env['ACCOUNT_CENTER_URL'] ?? 'http://127.0.0.1:13101';

/**
 * F6 gate: a Nexus account without a mailbox creates one in Account Center, continues to the webmail
 * through single sign-on and sends and receives mail with the new address.
 */
test('registration → mailbox in Account Center → send and receive in the webmail', async ({ page }) => {
  const user = await createUser({ withMailbox: false });
  const localPart = `ac${Date.now().toString(36)}`;
  const address = `${localPart}@example.edu`;

  await page.goto(CENTER);
  await expect(page).toHaveURL(/127\.0\.0\.1:13001\/interaction\//);
  await page.getByLabel('Adres e-mail').fill(user.email);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Dalej' }).click();
  await expect(page.getByText('Nie masz jeszcze skrzynki pocztowej.')).toBeVisible();

  await page.getByLabel('Nazwa', { exact: true }).fill('postmaster');
  await expect(page.locator('#nm-availability')).not.toHaveText(/dostępny/);
  await page.getByLabel('Nazwa', { exact: true }).fill(localPart);
  await expect(page.getByText(`Adres jest dostępny: ${address}`)).toBeVisible();
  await page.getByRole('button', { name: 'Utwórz skrzynkę' }).click();
  await expect(page.getByText('Skrzynka została utworzona.')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: address })).toBeVisible();

  // Single sign-on: the webmail signs in without asking for the password again.
  await page.getByRole('link', { name: 'Przejdź do poczty' }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:13100\/$/);
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  const subject = `Pierwsza wiadomość ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(address);
  await dialog.getByLabel('Do', { exact: true }).fill(address);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Nowa wiadomość').fill('Witaj w Nexus Mail.');
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 45_000,
  });
});
