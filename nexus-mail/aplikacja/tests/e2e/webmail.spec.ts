import { expect, type Page, test } from '@playwright/test';
import { createUser, signInAtHome, type TestUser } from './accounts';

let user: TestUser;

test.beforeAll(async () => {
  user = await createUser();
});

async function signIn(page: Page): Promise<void> {
  await page.goto('/');
  // Not signed in: the BFF sends the browser to Nexus Home (authorization code + PKCE).
  await signInAtHome(page, user);
  await expect(page).toHaveURL(`${process.env['WEBMAIL_URL']}/`);
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();
}

async function compose(page: Page, subject: string, body: string): Promise<void> {
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Nowa wiadomość').fill(body);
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
  // The webmail ends its session and Nexus Home's; signing in again needs the password.
  await expect(page).toHaveURL(/\/zaloguj/);
  const me = await page.request.get('/api/me');
  expect(me.status()).toBe(401);
});
