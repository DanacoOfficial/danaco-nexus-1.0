import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// F14 through the portal origin of the compose stack: one account signs up in the Account
// portal, then uses Nexus Cloud and the assistant with the same session (ADR-0023).
const PASSWORD = 'correct horse battery staple';
const MAILPIT = process.env.NEXUS_MAILPIT ?? 'http://127.0.0.1:8025';

async function mailedToken(page: Page, to: string): Promise<string> {
  let token = '';
  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    expect(messages.length).toBeGreaterThan(0);
    const message = await page.request.get(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`);
    const { Text } = (await message.json()) as { Text: string };
    token = /token=([A-Za-z0-9_-]+)/.exec(Text)![1]!;
  }).toPass({ timeout: 30_000 });
  return token;
}

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

test('one account: sign up, Cloud upload, assistant answer', async ({ page }) => {
  const email = `stack-${Date.now()}@example.test`;

  await page.goto('/register');
  await page.getByLabel('Name').fill('Stack Test');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.goto(`/verify-email?token=${await mailedToken(page, email)}`);
  await page.goto('/signin');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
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
