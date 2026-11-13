import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';

const HOME = process.env['E2E_HOME_URL'] ?? '';
const ACCOUNT_DOMAIN = process.env['E2E_ACCOUNT_DOMAIN'] ?? 'example.edu';

/**
 * Gate of the Account Center phase (decisions of 12.10.2026 on the account starting at Nexus Home): a visitor registers at Nexus Home from the webmail, the address chosen there is
 * both the account and its mailbox (Home asks Mail to create it through the service route), the webmail signs the
 * new account in on its own and the person sends mail to the new address and receives it.
 */
test('registration at Nexus Home → sign-in to the webmail → send and receive', async ({ page }) => {
  const name = `ac${randomBytes(4).toString('hex')}`;
  const address = `${name}@${ACCOUNT_DOMAIN}`;
  const password = `Nx-${randomBytes(12).toString('base64url')}`;

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Nexus Mail' })).toBeVisible();
  await page.getByRole('link', { name: 'Utwórz konto Nexus' }).click();

  // The sign-up page of Nexus Home; the way back to the authorization request travels in `next`.
  await expect(page).toHaveURL(new RegExp(`^${HOME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/zaloz-konto\\?next=`));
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
  await dialog.getByLabel('Nowa wiadomość').fill('Witaj w Nexus Mail.');
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 45_000,
  });
});
