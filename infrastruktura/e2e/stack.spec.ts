import { expect, test } from '@playwright/test';
import { expectAccessible, registerAccount, signInOnPortal } from './helpers';

// F14 through the portal origin of the compose stack: one account signs up in the Account
// portal, then uses Nexus Cloud and the assistant with the same session (ADR-0023).
test('one account: sign up, Cloud upload, assistant answer', async ({ page }) => {
  const email = `stack-${Date.now()}@example.test`;

  await registerAccount(page, email, 'Stack Test');
  await page.goto('/signin');
  await signInOnPortal(page, email);
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();

  // Nexus Cloud: the Account session opens the portal, a file uploads and passes the scan.
  await page.goto('/cloud/');
  await expect(page.getByRole('heading', { name: 'Files', level: 1 })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel('Upload files').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Trip to Kraków in May.\n'),
  });
  await expect(page.getByText('notes.txt uploaded')).toBeVisible({ timeout: 60_000 });
  const row = page.getByRole('row', { name: /notes\.txt/ });
  await expect(row).toBeVisible();
  await expect(row.getByText('Scanning')).toHaveCount(0, { timeout: 90_000 });

  // An edit link (ADR-0037): someone without an account uploads a new version of the file.
  await page.getByRole('button', { name: 'Actions for notes.txt' }).click();
  await page.getByRole('menuitem', { name: 'Share' }).click();
  await page.getByLabel('People with the link can').selectOption('edit');
  await page.getByRole('button', { name: 'Create link' }).click();
  const shareUrl = (await page.locator('code').first().textContent())!.trim();
  const guest = await page.context().browser()!.newPage();
  await guest.goto(shareUrl);
  await guest.getByLabel('Upload a new version').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Trip to Kraków in June.\n'),
  });
  await expect(guest.getByText('New version saved.')).toBeVisible();
  await guest.close();

  // Assistant: a question answered by the local model through the gateway.
  await page.goto('/assistant/');
  await expect(page.getByRole('heading', { name: 'New chat', level: 1 })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel('Message').fill('Reply with one word: hello');
  await page.getByRole('button', { name: 'Send' }).click();
  const answer = page.getByRole('list', { name: 'Conversations' }).getByRole('listitem').last();
  await expect(page.getByRole('progressbar', { name: 'Copilot is writing' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Copilot is writing' })).toHaveCount(0, {
    timeout: 150_000,
  });
  await expect(answer).toHaveText(/^Copilot\s*\S+/);
});
